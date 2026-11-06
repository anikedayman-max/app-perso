import type { SupabaseClient } from '@supabase/supabase-js';
import { summarize } from '@perso/workers-shared';
import { addDays, groceryProfile, mealPlanOutput, type MealPlanOutput } from '@perso/shared';
import type { Env } from './env';

const DEFAULT_MODEL = 'claude-haiku-5-5';

const SYSTEM = `Tu prépares les repas d'une semaine et la liste de courses d'une personne seule qui fait du sport et veut manger sainement.

Règles nutrition :
- Cuisine simple, maison, peu d'ultra-transformés. Recettes faisables en 20-30 min en semaine.
- Chaque repas principal contient une source de protéines. Plus de protéines et de glucides les jours d'entraînement.
- Si des repères chiffrés sont donnés (kcal, protéines), vise-les en moyenne ; sinon reste raisonnable pour un adulte sportif.
- "kcal", "protein_g", "carbs_g", "fat_g" sont des estimations entières par repas.
- "prep_min" : temps de préparation total en minutes.
- "recipe" : la méthode en 1 à 2 phrases courtes avec les quantités clés (ex. "150 g de poulet poêlé, 80 g de riz complet, brocolis vapeur ; sauce yaourt-citron.").
- "title" : nom court et appétissant du plat (pas de quantités).
- Respecte les aliments à éviter. Réutilise les mêmes ingrédients d'un jour à l'autre pour limiter le gaspillage.
- Répartis les jours d'entraînement sur la semaine ("training": true).

Règles courses :
- "shopping" agrège tous les ingrédients de la semaine (quantités totales, ex. "1 kg", "12", "2 barquettes").
- N'inclus pas les basiques de placard (sel, poivre, huile, épices) sauf s'ils sont inhabituels.
- "store" ∈ lidl | aldi | jardin_du_val | g20 | any. Suis STRICTEMENT les notes magasins de l'utilisateur. G20 seulement si les notes le justifient.
- "category" ∈ fruits_legumes | proteines | laitiers | feculents | epicerie | surgeles | boissons | autre.

"summary" : 2-3 phrases en français sur la logique de la semaine.

Réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"summary": string, "days": [{"day": "YYYY-MM-DD", "training": bool, "meals": [{"slot": string, "title": string, "kcal": int, "protein_g": int, "carbs_g": int, "fat_g": int, "prep_min": int, "recipe": string}]}], "shopping": [{"name": string, "quantity": string|null, "store": string, "category": string}]}`;

function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error(`Réponse Claude sans JSON : ${text.slice(0, 200)}`);
  return JSON.parse(text.slice(start, end + 1));
}

/** Tronque les textes trop longs avant validation : un dépassement ne doit pas faire échouer toute la semaine. */
function clip(raw: unknown): unknown {
  const r = raw as { days?: { meals?: Record<string, unknown>[] }[] };
  for (const d of r.days ?? [])
    for (const m of d.meals ?? []) {
      if (typeof m.title === 'string') m.title = m.title.slice(0, 160);
      if (typeof m.recipe === 'string') m.recipe = m.recipe.slice(0, 400);
      for (const k of ['kcal', 'protein_g', 'carbs_g', 'fat_g', 'prep_min'])
        if (typeof m[k] === 'number') m[k] = Math.round(m[k] as number);
    }
  return raw;
}

/** Force les 7 dates de la semaine (Claude peut se tromper de jour). */
function sanitize(plan: MealPlanOutput, weekStart: string): MealPlanOutput {
  return { ...plan, days: plan.days.map((d, i) => ({ ...d, day: addDays(weekStart, i) })) };
}

export async function generateMealPlan(env: Env, db: SupabaseClient, weekStart: string) {
  const { data: profileRow, error: profileError } = await db
    .from('grocery_profile')
    .select('*')
    .eq('user_id', env.OWNER_USER_ID)
    .maybeSingle();
  if (profileError) throw new Error(`lecture grocery_profile: ${profileError.message}`);
  if (!profileRow) throw new Error('no_profile');
  const profile = groceryProfile.row.parse(profileRow);

  const input = {
    semaine_du: weekStart,
    jours: Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    objectif: profile.goal || 'manger sainement, soutenir l’entraînement',
    reperes: { kcal_jour: profile.kcal_target, proteines_g_jour: profile.protein_g_target },
    jours_entrainement: profile.training_days,
    repas_par_jour: profile.meals_per_day,
    a_eviter: profile.dislikes || null,
    notes_magasins: profile.store_notes,
  };

  const model = env.CLAUDE_MODEL || DEFAULT_MODEL;
  const { text } = await summarize(env, { system: SYSTEM, input: JSON.stringify(input), maxTokens: 9000 });
  const plan = sanitize(mealPlanOutput.parse(clip(extractJson(text))), weekStart);

  return persistPlan(env, db, weekStart, plan, model);
}


/** Écrit le menu (upsert sur la semaine) et remplace les articles générés non cochés. */
export async function persistPlan(env: Env, db: SupabaseClient, weekStart: string, plan: MealPlanOutput, model: string) {
  const { data: saved, error } = await db
    .from('grocery_meal_plans')
    .upsert(
      {
        user_id: env.OWNER_USER_ID,
        week_start: weekStart,
        summary: plan.summary,
        days: plan.days,
        model,
        created_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,week_start' },
    )
    .select()
    .single();
  if (error) throw new Error(`upsert grocery_meal_plans: ${error.message}`);

  // Remplace les articles générés non cochés ; ne touche ni aux ajouts
  // manuels ni à ce qui est déjà dans le caddie.
  const del = await db
    .from('grocery_items')
    .delete()
    .eq('user_id', env.OWNER_USER_ID)
    .eq('source', 'plan')
    .is('checked_at', null);
  if (del.error) throw new Error(`purge grocery_items: ${del.error.message}`);

  if (plan.shopping.length > 0) {
    const ins = await db.from('grocery_items').insert(
      plan.shopping.map((s) => ({
        user_id: env.OWNER_USER_ID,
        name: s.name,
        quantity: s.quantity,
        store: s.store,
        category: s.category,
        source: 'plan',
        meal_plan_id: saved.id,
      })),
    );
    if (ins.error) throw new Error(`insert grocery_items: ${ins.error.message}`);
  }

  return { id: saved.id as string, week_start: weekStart, items: plan.shopping.length };
}

/** Validation d'un menu venu de l'extérieur (agent) : mêmes garde-fous que pour l'API. */
export function parseExternalPlan(raw: unknown, weekStart: string): MealPlanOutput {
  return sanitize(mealPlanOutput.parse(clip(raw)), weekStart);
}
