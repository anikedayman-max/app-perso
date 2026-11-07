import { assertEnv, createAdminClient, isAgentRequest } from '@perso/workers-shared';
import { REQUIRED, type Env } from './env';
import { agentContext, agentPutProgram } from './agent';

const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export default {
  /**
   * GET /agent/context  -- profil, assiduité, séances récentes, catalogue, proposition des règles
   * PUT /agent/program  -- programme de la semaine visée (validé, puis écrit en base)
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
      if (url.pathname === '/agent/program' && request.method === 'PUT') {
        const body = await request.json().catch(() => null);
        return json({ ok: true, ...(await agentPutProgram(env, db, body)) }, 200);
      }
      return json({ error: 'not_found' }, 404);
    } catch (err) {
      const msg = String(err);
      console.error(JSON.stringify({ job: 'training:agent', event: 'error', error: msg }));
      // Le détail de validation (chemins de champs uniquement) aide l'agent à corriger.
      if (/no_profile/.test(msg)) return json({ error: 'no_profile' }, 409);
      if (/invalid/.test(msg)) return json({ error: 'invalid_program', detail: msg.slice(0, 2000) }, 422);
      return json({ error: 'failed' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
