import { z } from 'zod';
import { defineTable } from './base';
import { addDays } from './time';

const isoTs = z.iso.datetime({ offset: true });

export const STORES = ['lidl', 'aldi', 'jardin_du_val', 'g20', 'any'] as const;
export const groceryStore = z.enum(STORES);
export type GroceryStore = z.infer<typeof groceryStore>;
export const STORE_LABELS: Record<GroceryStore, string> = {
  lidl: 'Lidl',
  aldi: 'Aldi',
  jardin_du_val: 'Jardin du Val',
  g20: 'G20',
  any: 'Indifférent',
};

export const CATEGORIES = [
  'fruits_legumes',
  'proteines',
  'laitiers',
  'feculents',
  'epicerie',
  'surgeles',
  'boissons',
  'autre',
] as const;
export const groceryCategory = z.enum(CATEGORIES);
export type GroceryCategory = z.infer<typeof groceryCategory>;
export const CATEGORY_LABELS: Record<GroceryCategory, string> = {
  fruits_legumes: 'Fruits & légumes',
  proteines: 'Protéines',
  laitiers: 'Laitiers',
  feculents: 'Féculents',
  epicerie: 'Épicerie',
  surgeles: 'Surgelés',
  boissons: 'Boissons',
  autre: 'Autre',
};

export const groceryProfile = defineTable({
  updated_at: isoTs,
  goal: z.string().max(1000),
  kcal_target: z.number().int().min(1200).max(5000).nullable(),
  protein_g_target: z.number().int().min(30).max(400).nullable(),
  training_days: z.number().int().min(0).max(7),
  meals_per_day: z.number().int().min(2).max(6),
  dislikes: z.string().max(500),
  store_notes: z.string().max(2000),
});
export type GroceryProfile = z.infer<typeof groceryProfile.row>;

export const groceryItems = defineTable({
  updated_at: isoTs,
  name: z.string().min(1).max(120),
  quantity: z.string().max(40).nullable(),
  store: groceryStore,
  category: groceryCategory,
  source: z.enum(['manual', 'plan']),
  meal_plan_id: z.uuid().nullable(),
  checked_at: isoTs.nullable(),
});
export type GroceryItem = z.infer<typeof groceryItems.row>;

export const meal = z.object({
  slot: z.string().min(1).max(30), // "Petit-déjeuner", "Déjeuner", "Collation", "Dîner"
  title: z.string().min(1).max(160),
  kcal: z.number().int().min(0).max(3000),
  protein_g: z.number().int().min(0).max(300),
  // Champs ajoutés après la v1 : optionnels pour relire les anciens menus.
  carbs_g: z.number().int().min(0).max(500).optional(),
  fat_g: z.number().int().min(0).max(300).optional(),
  prep_min: z.number().int().min(0).max(240).optional(),
  recipe: z.string().max(400).optional(),
  /** Recette de la base locale (absent pour un menu composé par Claude). */
  recipe_id: z.string().max(60).optional(),
});
export type Meal = z.infer<typeof meal>;

export const mealDay = z.object({
  day: z.iso.date(),
  training: z.boolean(),
  meals: z.array(meal).min(1).max(6),
});
export type MealDay = z.infer<typeof mealDay>;

export const groceryMealPlans = defineTable({
  week_start: z.iso.date(),
  summary: z.string(),
  days: z.array(mealDay),
  model: z.string(),
});
export type GroceryMealPlan = z.infer<typeof groceryMealPlans.row>;

/** Ce que Claude doit renvoyer (validé côté worker avant écriture). */
export const mealPlanOutput = z.object({
  summary: z.string().min(1).max(800),
  days: z.array(mealDay).length(7),
  shopping: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        quantity: z.string().max(40).nullable().default(null),
        store: groceryStore,
        category: groceryCategory,
      }),
    )
    .max(80),
});
export type MealPlanOutput = z.infer<typeof mealPlanOutput>;

/** Corps de POST /plan sur le worker grocery. */
export const mealPlanRequest = z.object({ week_start: z.iso.date().optional() });

/** Lundi de la semaine contenant `day` ('YYYY-MM-DD'). */
export function mondayOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = dimanche
  return addDays(day, -((dow + 6) % 7));
}
