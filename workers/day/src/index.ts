import { assertEnv, createAdminClient, runJob } from '@perso/workers-shared';
import { planRequest, zonedToday } from '@perso/shared';
import { REQUIRED, type Env } from './env';
import { syncCalendar } from './sync';
import { generatePlan } from './plan';

const MORNING_CRON = '0 5 * * *';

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
  async scheduled(controller, env, ctx) {
    assertEnv(env, REQUIRED);
    const db = createAdminClient(env);
    const morning = controller.cron === MORNING_CRON;
    ctx.waitUntil(
      runJob(morning ? 'day:morning' : 'day:sync', controller, async () => {
        const res = await syncCalendar(env, db);
        console.log(JSON.stringify({ job: 'day:sync', ...res }));
        if (morning) await generatePlan(env, db, zonedToday(env.TIMEZONE));
      }),
    );
  },

  /**
   * POST /plan { day?: 'YYYY-MM-DD' } -- régénère le plan à la demande.
   * Authentification : le JWT de session Supabase de l'app, vérifié auprès
   * de Supabase Auth, et réservé au compte OWNER_USER_ID.
   */
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(env, request.headers.get('origin'));

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (url.pathname !== '/plan' || request.method !== 'POST') return json({ error: 'not_found' }, 404, cors);

    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'unauthorized' }, 401, cors);

    assertEnv(env, REQUIRED);
    const db = createAdminClient(env);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || auth.user?.id !== env.OWNER_USER_ID) return json({ error: 'unauthorized' }, 401, cors);

    const parsed = planRequest.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'bad_request' }, 400, cors);
    const day = parsed.data.day ?? zonedToday(env.TIMEZONE);

    try {
      await syncCalendar(env, db);
      const plan = await generatePlan(env, db, day);
      return json(plan, 200, cors);
    } catch (err) {
      const msg = String(err);
      console.error(JSON.stringify({ job: 'day:plan', event: 'error', error: msg }));
      // Code d'erreur lisible côté front, sans jamais renvoyer le détail brut.
      const code = /credit balance/i.test(msg)
        ? 'anthropic_credit'
        : /Anthropic 401/.test(msg)
          ? 'anthropic_key'
          : /invalid_grant|invalid_client|Google token/.test(msg)
            ? 'google_auth'
            : 'plan_failed';
      return json({ error: code }, 502, cors);
    }
  },
} satisfies ExportedHandler<Env>;
