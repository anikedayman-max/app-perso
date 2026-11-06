import type { SupabaseClient } from '@supabase/supabase-js';
import { addDays, groceryProfile, mondayOf, zonedToday } from '@perso/shared';
import type { Env } from './env';
import { parseExternalPlan, persistPlan } from './plan';

/**
 * Endpoints de l'agent hebdomadaire (tâche planifiée Claude, abonnement Pro).
 * Périmètre volontairement étroit : lire le profil courses, déposer un menu.
 *
 * Auth : jeton Bearer dont seul le SHA-256 est connu du worker
 * (AGENT_TOKEN_SHA256, valeur publique dans wrangler.jsonc). Un SHA-256 d'un
 * jeton aléatoire de 256 bits ne permet pas de retrouver le jeton.
 * Rotation : générer un nouveau jeton, changer le hash, redéployer.
 */

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Comparaison à temps constant (évite de laisser fuiter le préfixe commun). */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isAgent(request: Request, env: Env): Promise<boolean> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!env.AGENT_TOKEN_SHA256 || !token.startsWith('agt_')) return false;
  return safeEqual(await sha256Hex(token), env.AGENT_TOKEN_SHA256.toLowerCase());
}

/** Semaine visée : le dimanche, la semaine qui commence demain ; sinon la semaine en cours. */
export const targetWeek = (env: Env) => mondayOf(addDays(zonedToday(env.TIMEZONE), 1));

export async function agentProfile(env: Env, db: SupabaseClient) {
  const { data, error } = await db.from('grocery_profile').select('*').eq('user_id', env.OWNER_USER_ID).maybeSingle();
  if (error) throw new Error(`lecture grocery_profile: ${error.message}`);
  if (!data) throw new Error('no_profile');
  const p = groceryProfile.row.parse(data);
  const week = targetWeek(env);
  return {
    week_start: week,
    days: Array.from({ length: 7 }, (_, i) => addDays(week, i)),
    profile: {
      goal: p.goal,
      kcal_target: p.kcal_target,
      protein_g_target: p.protein_g_target,
      training_days: p.training_days,
      meals_per_day: p.meals_per_day,
      dislikes: p.dislikes,
      store_notes: p.store_notes,
    },
    stores: ['lidl', 'aldi', 'jardin_du_val', 'g20', 'any'],
    categories: ['fruits_legumes', 'proteines', 'laitiers', 'feculents', 'epicerie', 'surgeles', 'boissons', 'autre'],
  };
}

export async function agentPutPlan(env: Env, db: SupabaseClient, body: unknown) {
  const b = (body ?? {}) as { week_start?: unknown };
  const week = typeof b.week_start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.week_start) ? mondayOf(b.week_start) : targetWeek(env);
  const plan = parseExternalPlan(body, week);
  return persistPlan(env, db, week, plan, 'agent:claude');
}
