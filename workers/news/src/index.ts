import { assertEnv, createAdminClient, isAgentRequest, runJob } from '@perso/workers-shared';
import { REQUIRED, type Env } from './env';
import { agentContext, agentPutDigest } from './agent';
import { cronDigest } from './cron';

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export default {
  /**
   * GET /agent/context -- profil de veille, fenêtre de temps, URL déjà présentées
   * PUT /agent/digest  -- digest du jour (validé, dédupliqué, puis écrit en base)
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
      await cronDigest(env, createAdminClient(env));
    });
  },
} satisfies ExportedHandler<Env>;
