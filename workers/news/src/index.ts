import { assertEnv, createAdminClient, isAgentRequest, runJob } from '@perso/workers-shared';
import { REQUIRED, type Env } from './env';
import { agentContext, agentPutDigest } from './agent';
import { cronDigest } from './cron';
import { isMorningReady } from './schedule';
import { weeklyDigestJob } from './weekly';

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export default {
  /**
   * GET /agent/context -- profil de veille, fenêtre de temps, URL déjà présentées
   * PUT /agent/digest  -- digest du jour (validé, dédupliqué, puis écrit en base)
   * Serveur à serveur uniquement (pas de CORS) : jeton agt_… (CLAUDE.md §2).
   */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/refresh') return refresh(request, env);
    if (url.pathname === '/refresh/weekly') return refresh(request, env, true);
    if (!url.pathname.startsWith('/agent/')) return json({ error: 'not_found' }, 404);
    if (!(await isAgentRequest(request, env.AGENT_TOKEN_SHA256))) return json({ error: 'unauthorized' }, 401);
    assertEnv(env, REQUIRED);
    const db = createAdminClient(env);
    try {
      if (url.pathname === '/agent/context' && request.method === 'GET') return json(await agentContext(env, db), 200);
      if (url.pathname === '/agent/digest' && request.method === 'PUT') {
        const body = await request.json().catch(() => null);
        return json({ ok: true, ...(await agentPutDigest(env, db, body)) }, 200);
      }
      return json({ error: 'not_found' }, 404);
    } catch (err) {
      const msg = String(err);
      console.error(JSON.stringify({ job: 'news:agent', event: 'error', error: msg.slice(0, 500) }));
      // Le détail de validation (chemins de champs uniquement) aide l'agent à corriger.
      if (/invalid/.test(msg)) return json({ error: 'invalid_digest', detail: msg.slice(0, 2000) }, 422);
      return json({ error: 'failed' }, 500);
    }
  },

  /** Cron quotidien : digest autonome via l'API (voir cron.ts). */
  async scheduled(controller, env) {
    await runJob('news:cron', controller, async () => {
      assertEnv(env, REQUIRED);
      if (!isMorningReady(env.TIMEZONE)) return;
      const db = createAdminClient(env);
      // Weekly retries must still run when today's feed collection fails.
      const daily = await Promise.allSettled([cronDigest(env, db)]);
      await weeklyDigestJob(env, db);
      if (daily[0]?.status === 'rejected') throw daily[0].reason;
    });
  },
} satisfies ExportedHandler<Env>;

async function refresh(request: Request, env: Env, weekly = false): Promise<Response> {
  const origin = request.headers.get('origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  const headers: Record<string, string> = { 'content-type': 'application/json', vary: 'origin', 'cache-control': 'no-store' };
  if (origin && !allowed.includes(origin)) return new Response(JSON.stringify({ error: 'forbidden_origin' }), { status: 403, headers });
  if (origin) headers['access-control-allow-origin'] = origin;
  headers['access-control-allow-methods'] = 'POST, OPTIONS';
  headers['access-control-allow-headers'] = 'authorization, content-type';
  const respond = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond({ error: 'method_not_allowed' }, 405);
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return respond({ error: 'unauthorized' }, 401);
  try {
    assertEnv(env, REQUIRED);
    const db = createAdminClient(env);
    const { data, error } = await db.auth.getUser(token);
    if (error || data.user?.id !== env.OWNER_USER_ID) return respond({ error: 'unauthorized' }, 401);
    return respond(await (weekly ? weeklyDigestJob(env, db) : cronDigest(env, db)), 200);
  } catch {
    console.error(JSON.stringify({ job: 'news:refresh', event: 'failed' }));
    return respond({ error: 'refresh_failed' }, 502);
  }
}
