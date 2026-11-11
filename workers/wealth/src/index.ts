import { assertEnv, createAdminClient, isAgentRequest } from '@perso/workers-shared';
import { REQUIRED, type Env } from './env';
import { agentContext, agentPutSnapshot } from './agent';

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export default {
  /**
   * GET /agent/context   -- comptes synchronisés connus, format attendu
   * PUT /agent/snapshot  -- valeurs et lignes IBKR / Qonto à une date (validées, puis écrites)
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
        return json({ ok: true, ...(await agentPutSnapshot(env, db, body)) }, 200);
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
