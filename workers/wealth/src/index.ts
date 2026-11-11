import { assertEnv, createAdminClient, isAgentRequest } from '@perso/workers-shared';
import { REQUIRED, type Env } from './env';
import { agentContext, agentPutSnapshot } from './agent';
import { flexConfigured, syncFlex } from './flex';

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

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
   */
  async fetch(request, env) {
    const url = new URL(request.url);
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
