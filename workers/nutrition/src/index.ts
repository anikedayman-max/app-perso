import { assertEnv, createAdminClient } from '@perso/workers-shared';
import { barcodeRequest, nutritionFoods } from '@perso/shared';
import { REQUIRED, type Env } from './env';
import { fetchOff } from './off';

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
   * POST /barcode { ean } -- renvoie l'aliment correspondant au code-barres.
   * Cherche d'abord dans nutrition_foods (produit déjà scanné), sinon
   * interroge Open Food Facts et enregistre le produit (source = off).
   * Réponses : 200 { food } · 404 { error: 'not_found' } · 422 { error: 'incomplete', name, brand }
   * Authentification : JWT de session Supabase, réservé à OWNER_USER_ID
   * (même modèle que workers/day).
   */
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(env, request.headers.get('origin'));

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (url.pathname !== '/barcode' || request.method !== 'POST') return json({ error: 'not_found' }, 404, cors);

    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'unauthorized' }, 401, cors);

    assertEnv(env, REQUIRED);
    const db = createAdminClient(env);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || auth.user?.id !== env.OWNER_USER_ID) return json({ error: 'unauthorized' }, 401, cors);

    const parsed = barcodeRequest.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'bad_request' }, 400, cors);
    const { ean } = parsed.data;

    try {
      // Déjà en base (scanné avant, ou aliment perso créé avec ce code) : pas d'appel externe.
      const existing = await db
        .from('nutrition_foods')
        .select('*')
        .eq('user_id', env.OWNER_USER_ID)
        .in('source', ['off', 'custom'])
        .eq('source_ref', ean)
        .limit(1)
        .maybeSingle();
      if (existing.error) throw existing.error;
      if (existing.data) return json({ food: nutritionFoods.row.parse(existing.data) }, 200, cors);

      const off = await fetchOff(ean, env.OFF_USER_AGENT);
      if (off.kind === 'not_found') return json({ error: 'not_found' }, 404, cors);
      if (off.kind === 'incomplete') return json({ error: 'incomplete', name: off.name, brand: off.brand }, 422, cors);

      const row = nutritionFoods.insert
        .omit({ updated_at: true, is_favorite: true })
        .parse({ user_id: env.OWNER_USER_ID, source: 'off', source_ref: ean, category: null, ...off.food });
      // upsert : deux scans simultanés du même produit ne lèvent pas de conflit.
      const saved = await db.from('nutrition_foods').upsert(row, { onConflict: 'user_id,source,source_ref' }).select('*').single();
      if (saved.error) throw saved.error;
      console.log(JSON.stringify({ job: 'nutrition:barcode', event: 'off_saved', ean }));
      return json({ food: nutritionFoods.row.parse(saved.data) }, 200, cors);
    } catch (err) {
      console.error(JSON.stringify({ job: 'nutrition:barcode', event: 'error', ean, error: String(err) }));
      return json({ error: /Open Food Facts/.test(String(err)) ? 'off_unavailable' : 'barcode_failed' }, 502, cors);
    }
  },
} satisfies ExportedHandler<Env>;
