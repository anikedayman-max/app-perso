import { addDays } from './time';
import type { GroceryProfile, Meal, MealDay, MealPlanOutput } from './grocery';
import { INGREDIENTS, RECIPES, SLOT_LABELS, type IngredientId, type Recipe, type Slot } from './grocery-recipes';

/**
 * Planificateur local du module Courses : compose 7 jours de repas à partir
 * de RECIPES, sans LLM. Déterministe pour une (semaine, graine) donnée :
 * "Régénérer" change la graine.
 */

export const LOCAL_MODEL = 'recettes';

type Goal = 'muscle' | 'seche' | 'forme';
const GOAL_LABEL: Record<Goal, string> = { muscle: 'prise de muscle', seche: 'sèche', forme: 'forme et équilibre' };

export function goalOf(text: string): Goal {
  const t = text.toLowerCase();
  if (/s[eè]che|d[ée]ficit|perte de poids|maigrir/.test(t)) return 'seche';
  if (/muscle|masse|surplus|prise/.test(t)) return 'muscle';
  return 'forme';
}

const SLOTS_BY_COUNT: Record<number, Slot[]> = {
  2: ['dejeuner', 'diner'],
  3: ['petit_dej', 'dejeuner', 'diner'],
  4: ['petit_dej', 'dejeuner', 'collation', 'diner'],
  5: ['petit_dej', 'collation', 'dejeuner', 'collation', 'diner'],
  6: ['petit_dej', 'collation', 'dejeuner', 'collation', 'diner', 'collation'],
};

/** Jours de séance répartis sur la semaine (0 = lundi). */
export function trainingDays(n: number): Set<number> {
  const s = new Set<number>();
  for (let i = 0; i < Math.min(n, 7); i++) s.add(Math.min(6, Math.round((i * 7) / Math.max(n, 1))));
  return s;
}

function rng(seedStr: string) {
  let h = 2166136261;
  for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

/** Recettes à exclure d'après le champ "À éviter" (mots séparés par virgules). */
function isDisliked(r: Recipe, dislikes: string[]): boolean {
  if (dislikes.length === 0) return false;
  const hay = norm([r.title, ...r.ing.map(([id]) => INGREDIENTS[id].name)].join(' '));
  return dislikes.some((d) => hay.includes(d));
}

export interface PlanContext {
  profile: Pick<GroceryProfile, 'goal' | 'kcal_target' | 'protein_g_target' | 'training_days' | 'meals_per_day' | 'dislikes'>;
  weekStart: string;
  seed?: string;
}

/** Facteur de portion : objectif chiffré si présent, sinon selon l'objectif. */
function portionFactor(ctx: PlanContext, slots: Slot[]): number {
  const goal = goalOf(ctx.profile.goal);
  if (ctx.profile.kcal_target) {
    const base = slots.reduce((a, s) => a + avg(RECIPES.filter((r) => r.slot === s).map((r) => r.kcal)), 0);
    return clamp(ctx.profile.kcal_target / base, 0.7, 1.6);
  }
  return goal === 'muscle' ? 1.25 : goal === 'seche' ? 0.9 : 1;
}
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const round = (x: number) => Math.round(x);

export function toMeal(r: Recipe, factor: number): Meal {
  return {
    slot: SLOT_LABELS[r.slot],
    title: r.title,
    kcal: round(r.kcal * factor),
    protein_g: round(r.p * factor),
    carbs_g: round(r.c * factor),
    fat_g: round(r.f * factor),
    prep_min: r.prep,
    recipe: r.how,
    recipe_id: r.id,
  };
}

/** Choisit une recette pour un créneau en favorisant les ingrédients déjà achetés. */
function pick(
  slot: Slot,
  opts: { rand: () => number; goal: Goal; training: boolean; dislikes: string[]; used: Map<string, number>; pantry: Set<IngredientId>; avoid: Set<string> },
): Recipe {
  const candidates = RECIPES.filter((r) => r.slot === slot && !isDisliked(r, opts.dislikes) && !opts.avoid.has(r.id));
  const pool = candidates.length ? candidates : RECIPES.filter((r) => r.slot === slot);
  let best = pool[0]!;
  let bestScore = -Infinity;
  for (const r of pool) {
    const uses = opts.used.get(r.id) ?? 0;
    if (uses >= 2) continue;
    const shared = r.ing.filter(([id]) => opts.pantry.has(id)).length / r.ing.length;
    const score =
      opts.rand() +
      0.6 * shared -
      0.8 * uses +
      (opts.training && r.tags?.includes('carb') ? 0.6 : 0) +
      (!opts.training && opts.goal === 'seche' && r.tags?.includes('light') ? 0.5 : 0) +
      (opts.goal === 'muscle' && r.p >= 40 ? 0.2 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best;
}

export function buildWeek(ctx: PlanContext): MealPlanOutput {
  const slots = SLOTS_BY_COUNT[clamp(ctx.profile.meals_per_day, 2, 6)]!;
  const goal = goalOf(ctx.profile.goal);
  const rand = rng(`${ctx.weekStart}:${ctx.seed ?? ''}`);
  const train = trainingDays(ctx.profile.training_days);
  const factor = portionFactor(ctx, slots);
  const dislikes = ctx.profile.dislikes
    .split(/[,;\n]/)
    .map((s) => norm(s.trim()))
    .filter((s) => s.length >= 3);

  const used = new Map<string, number>();
  const pantry = new Set<IngredientId>();
  const days: MealDay[] = [];
  const recipeIds: string[] = [];

  for (let d = 0; d < 7; d++) {
    const training = train.has(d);
    const today = new Set<string>();
    const meals: Meal[] = [];
    for (const slot of slots) {
      // Pas deux fois la même recette le même jour ni deux jours de suite au même créneau.
      const prev = days[d - 1]?.meals.find((m) => m.slot === SLOT_LABELS[slot])?.recipe_id;
      const r = pick(slot, { rand, goal, training, dislikes, used, pantry, avoid: new Set([...today, ...(prev ? [prev] : [])]) });
      today.add(r.id);
      used.set(r.id, (used.get(r.id) ?? 0) + 1);
      for (const [id] of r.ing) pantry.add(id);
      meals.push(toMeal(r, factor));
      recipeIds.push(r.id);
    }
    days.push({ day: addDays(ctx.weekStart, d), training, meals });
  }

  return { summary: summarize(days, goal, train), days, shopping: shoppingFor(days, factor) };
}

/** Remplace un repas par une autre recette du même créneau, puis recalcule la liste. */
export function swapMeal(plan: { days: MealDay[] }, ctx: PlanContext, dayIdx: number, mealIdx: number): MealPlanOutput | null {
  const slots = SLOTS_BY_COUNT[clamp(ctx.profile.meals_per_day, 2, 6)]!;
  const factor = portionFactor(ctx, slots);
  const day = plan.days[dayIdx];
  const meal = day?.meals[mealIdx];
  const current = RECIPES.find((r) => r.id === meal?.recipe_id);
  if (!day || !meal || !current) return null;
  const used = new Map<string, number>();
  for (const d of plan.days) for (const m of d.meals) if (m.recipe_id) used.set(m.recipe_id, (used.get(m.recipe_id) ?? 0) + 1);
  const pantry = new Set<IngredientId>(plan.days.flatMap((d) => d.meals.flatMap((m) => RECIPES.find((r) => r.id === m.recipe_id)?.ing.map(([id]) => id) ?? [])));
  const r = pick(current.slot, {
    rand: Math.random,
    goal: goalOf(ctx.profile.goal),
    training: day.training,
    dislikes: [],
    used,
    pantry,
    avoid: new Set([current.id, ...day.meals.map((m) => m.recipe_id ?? '')]),
  });
  const days = plan.days.map((d, i) => (i !== dayIdx ? d : { ...d, meals: d.meals.map((m, j) => (j === mealIdx ? toMeal(r, factor) : m)) }));
  return { summary: summarize(days, goalOf(ctx.profile.goal), new Set(days.flatMap((d, i) => (d.training ? [i] : [])))), days, shopping: shoppingFor(days, factor) };
}

const DOW = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];

function summarize(days: MealDay[], goal: Goal, train: Set<number>): string {
  const kcal = round(avg(days.map((d) => d.meals.reduce((a, m) => a + m.kcal, 0))));
  const p = round(avg(days.map((d) => d.meals.reduce((a, m) => a + m.protein_g, 0))));
  const counts = new Map<IngredientId, number>();
  for (const d of days) for (const m of d.meals) for (const [id] of RECIPES.find((r) => r.id === m.recipe_id)?.ing ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
  const staples = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id]) => INGREDIENTS[id].name.toLowerCase());
  const sessions = [...train].sort().map((i) => DOW[i]).join(', ');
  return `Semaine ${GOAL_LABEL[goal]} : environ ${kcal} kcal et ${p} g de protéines par jour${sessions ? `, plus de glucides les jours de séance (${sessions})` : ''}. Ingrédients mutualisés pour limiter le gaspillage : ${staples.join(', ')}.`;
}

/** Agrège les ingrédients de la semaine en une liste rangée par magasin/rayon. */
export function shoppingFor(days: MealDay[], factor: number): MealPlanOutput['shopping'] {
  const totals = new Map<IngredientId, number>();
  for (const d of days)
    for (const m of d.meals) {
      const r = RECIPES.find((x) => x.id === m.recipe_id);
      if (!r) continue;
      for (const [id, q] of r.ing) {
        const scaled = INGREDIENTS[id].unit === 'pc' ? q : q * factor;
        totals.set(id, (totals.get(id) ?? 0) + scaled);
      }
    }
  return [...totals.entries()].map(([id, q]) => {
    const ing = INGREDIENTS[id];
    return { name: ing.name, quantity: formatQty(q, ing.unit), store: ing.store, category: ing.category };
  });
}

export function formatQty(q: number, unit: 'g' | 'ml' | 'pc'): string {
  if (unit === 'pc') return String(Math.ceil(q - 0.01));
  const big = unit === 'g' ? 'kg' : 'L';
  if (q >= 1000) return `${(Math.round(q / 100) / 10).toString().replace('.', ',')} ${big}`;
  const step = q >= 300 ? 50 : 10;
  return `${Math.max(step, Math.round(q / step) * step)} ${unit}`;
}
