import { assertEnv, createAdminClient } from '@perso/workers-shared';
import { mealPlanRequest, mondayOf, zonedToday } from '@perso/shared';
import { REQUIRED, type Env } from './env';
import { generateMealPlan } from './plan';
import { agentProfile, agentPutPlan, isAgent } from './agent';

function corsHeaders(env: Env, origin: string | null): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

export default {
  /**
   * POST /plan { week_start?: 'YYYY-MM-DD' } -- génère menus + liste de la
   * semaine. Même modèle d'auth que workers/day : JWT Supabase + OWNER_USER_ID.
   */
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(env, request.headers.get('origin'));

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    // Agent hebdomadaire (serveur à serveur : pas de CORS).
    if (url.pathname.startsWith('/agent/')) {
      if (!(await isAgent(request, env))) return json({ error: 'unauthorized' }, 401, {});
      assertEnv(env, REQUIRED);
      const db = createAdminClient(env);
      try {
        if (url.pathname === '/agent/profile' && request.method === 'GET') return json(await agentProfile(env, db), 200, {});
        if (url.pathname === '/agent/plan' && request.method === 'PUT') {
          const body = await request.json().catch(() => null);
          return json({ ok: true, ...(await agentPutPlan(env, db, body)) }, 200, {});
        }
        return json({ error: 'not_found' }, 404, {});
      } catch (err) {
        const msg = String(err);
        console.error(JSON.stringify({ job: 'grocery:agent', event: 'error', error: msg }));
        // Renvoie le détail de validation à l'agent pour qu'il corrige son JSON
        // (aucune donnée sensible dedans : uniquement des chemins de champs).
        const status = /no_profile/.test(msg) ? 409 : /ZodError|invalid|Expected|Too/i.test(msg) ? 422 : 500;
        return json({ error: status === 422 ? 'invalid_plan' : status === 409 ? 'no_profile' : 'failed', detail: msg.slice(0, 1500) }, status, {});
      }
    }

    if (url.pathname !== '/plan' || request.method !== 'POST') return json({ error: 'not_found' }, 404, cors);

    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'unauthorized' }, 401, cors);

    assertEnv(env, REQUIRED);
    const db = createAdminClient(env);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || auth.user?.id !== env.OWNER_USER_ID) return json({ error: 'unauthorized' }, 401, cors);

    const parsed = mealPlanRequest.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'bad_request' }, 400, cors);
    const weekStart = mondayOf(parsed.data.week_start ?? zonedToday(env.TIMEZONE));

    try {
      return json(await generateMealPlan(env, db, weekStart), 200, cors);
    } catch (err) {
      const msg = String(err);
      console.error(JSON.stringify({ job: 'grocery:plan', event: 'error', error: msg }));
      const code = /no_profile/.test(msg)
        ? 'no_profile'
        : /credit balance/i.test(msg)
          ? 'anthropic_credit'
          : /Anthropic 401/.test(msg)
            ? 'anthropic_key'
            : 'plan_failed';
      return json({ error: code }, code === 'no_profile' ? 409 : 502, cors);
    }
  },
} satisfies ExportedHandler<Env>;
