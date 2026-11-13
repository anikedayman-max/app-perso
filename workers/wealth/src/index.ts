import { assertEnv, createAdminClient, isAgentRequest } from '@perso/workers-shared';
import { wealthScanRequest } from '@perso/shared';
import { REQUIRED, REQUIRED_SCAN_BASE, type Env } from './env';
import { readCapture } from './scan';
import { agentContext, agentPutSnapshot } from './agent';
import { flexConfigured, syncFlex } from './flex';

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function corsHeaders(env: Env, origin: string | null): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim());
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
}

/**
 * POST /scan { image, entity, currency } -- lit les soldes d'une capture
 * d'écran (Workers AI, gratuit) et renvoie une proposition, sans rien écrire en
 * base : le hub la fait valider puis enregistre lui-même (comptes manuels,
 * RLS). La capture n'est ni stockée ni loguée.
 */
async function scan(request: Request, env: Env, cors: Record<string, string>) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401, cors);
  assertEnv(env, REQUIRED_SCAN_BASE);
  const db = createAdminClient(env);
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || auth.user?.id !== env.OWNER_USER_ID) return json({ error: 'unauthorized' }, 401, cors);

  const parsed = wealthScanRequest.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return json({ error: 'bad_request' }, 400, cors);
  const { image, entity } = parsed.data;
  if (!env.AI) return json({ error: 'scan_failed' }, 502, cors);
  try {
    // Libellés des comptes marocains déjà suivis : le modèle les reprend à l'identique.
    const { data: known, error } = await db
      .from('wealth_accounts')
      .select('name')
      .eq('entity', entity)
      .eq('zone', 'ma')
      .eq('source', 'manual')
      .eq('archived', false);
    if (error) throw error;
    const read = await readCapture({ AI: env.AI, CAPTURE_MODEL: env.CAPTURE_MODEL }, image, (known ?? []).map((a: { name: string }) => a.name));
    console.log(JSON.stringify({ job: 'wealth:scan', event: 'done', accounts: read.accounts.length, in: read.inputTokens, out: read.outputTokens }));
    return json({ accounts: read.accounts, note: read.note }, 200, cors);
  } catch (err) {
    const msg = String(err);
    console.error(JSON.stringify({ job: 'wealth:scan', event: 'error', error: msg.slice(0, 300) }));
    // Code lisible côté hub, jamais le détail brut. 4006 = allocation gratuite du jour épuisée.
    const code = /4006|daily free allocation/i.test(msg) ? 'ai_quota' : 'scan_failed';
    return json({ error: code }, 502, cors);
  }
}

/**
 * Relevé Flex en fin de passage de l'agent : un seul déclencheur quotidien
 * pour toutes les sources, sans cron (CLAUDE.md §8). Un échec Flex ne fait
 * pas échouer le dépôt de l'agent : il est rapporté dans la réponse.
 */
async function runFlex(env: Env, db: ReturnType<typeof createAdminClient>) {
  if (!flexConfigured(env)) return { status: 'not_configured' as const };
  try {
    return { status: 'ok' as const, ...(await syncFlex(env, db)) };
  } catch (err) {
    const error = String(err).slice(0, 300);
    console.error(JSON.stringify({ job: 'wealth:flex', event: 'error', error }));
    return { status: 'error' as const, error };
  }
}

export default {
  /**
   * GET /agent/context   -- comptes synchronisés connus, format attendu
   * PUT /agent/snapshot  -- valeurs et lignes IBKR / Qonto à une date (validées, puis écrites).
   *                         Si le Flex est configuré, relève aussi le compte IBKR pro.
   * POST /agent/flex     -- relève seulement le compte IBKR pro (Flex Web Service)
   * Serveur à serveur uniquement (pas de CORS) : jeton agt_… (CLAUDE.md §2).
   *
   * POST /scan           -- depuis le hub : lit les soldes d'une capture, Workers AI (JWT de
   *                         session, OWNER_USER_ID, CORS limité à ALLOWED_ORIGINS).
   */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/scan') {
      const cors = corsHeaders(env, request.headers.get('origin'));
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (request.method !== 'POST') return json({ error: 'not_found' }, 404, cors);
      return scan(request, env, cors);
    }
    if (!url.pathname.startsWith('/agent/')) return json({ error: 'not_found' }, 404);
    if (!(await isAgentRequest(request, env.AGENT_TOKEN_SHA256))) return json({ error: 'unauthorized' }, 401);
    assertEnv(env, REQUIRED);
    const db = createAdminClient(env);
    try {
      if (url.pathname === '/agent/context' && request.method === 'GET') return json(await agentContext(env, db), 200);
      if (url.pathname === '/agent/snapshot' && request.method === 'PUT') {
        const body = await request.json().catch(() => null);
        const written = await agentPutSnapshot(env, db, body);
        return json({ ok: true, ...written, flex: await runFlex(env, db) }, 200);
      }
      if (url.pathname === '/agent/flex' && request.method === 'POST') {
        const flex = await runFlex(env, db);
        return json({ ok: flex.status !== 'error', flex }, flex.status === 'error' ? 502 : 200);
      }
      return json({ error: 'not_found' }, 404);
    } catch (err) {
      const msg = String(err);
      console.error(JSON.stringify({ job: 'wealth:agent', event: 'error', error: msg.slice(0, 500) }));
      // Le détail de validation (chemins de champs uniquement) aide l'agent à corriger.
      if (/invalid/.test(msg)) return json({ error: 'invalid_snapshot', detail: msg.slice(0, 2000) }, 422);
      return json({ error: 'failed' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
