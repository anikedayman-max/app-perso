import { z } from 'zod';
import { defineTable } from './base';

const isoTs = z.iso.datetime({ offset: true });

// Constantes préfixées NUTRITION_ : index.ts réexporte tous les modules avec
// `export *`, un GOALS ou MEALS nu entrerait en collision.

export const NUTRITION_MEALS = ['petit_dej', 'dejeuner', 'diner', 'collation'] as const;
export const nutritionMeal = z.enum(NUTRITION_MEALS);
export type NutritionMeal = z.infer<typeof nutritionMeal>;
export const NUTRITION_MEAL_LABELS: Record<NutritionMeal, string> = {
  petit_dej: 'Petit-déjeuner',
  dejeuner: 'Déjeuner',
  diner: 'Dîner',
  collation: 'Collations',
};

export const NUTRITION_ACTIVITIES = ['sedentaire', 'leger', 'actif', 'tres_actif', 'extreme'] as const;
export type NutritionActivity = (typeof NUTRITION_ACTIVITIES)[number];
export const NUTRITION_ACTIVITY_LABELS: Record<NutritionActivity, string> = {
  sedentaire: 'Sédentaire',
  leger: 'Légèrement actif (1 à 3 séances/sem)',
  actif: 'Actif (3 à 5 séances/sem)',
  tres_actif: 'Très actif (6 à 7 séances/sem)',
  extreme: 'Extrêmement actif',
};

export const NUTRITION_GOALS = ['perdre', 'maintenir', 'prendre'] as const;
export type NutritionGoal = (typeof NUTRITION_GOALS)[number];
export const NUTRITION_GOAL_LABELS: Record<NutritionGoal, string> = {
  perdre: 'Perdre du poids',
  maintenir: 'Maintenir',
  prendre: 'Prendre du poids',
};

export const NUTRITION_FOOD_SOURCES = ['ciqual', 'off', 'custom', 'ai'] as const;
export type NutritionFoodSource = (typeof NUTRITION_FOOD_SOURCES)[number];

export const NUTRITION_SCAN_STATUSES = ['propose', 'valide', 'rejete'] as const;
export type NutritionScanStatus = (typeof NUTRITION_SCAN_STATUSES)[number];

/** Grammes pour 100 g (ou par portion), inconnu = null, jamais 0 par défaut. */
const per100 = z.number().min(0).max(100).nullable();

export const nutritionProfile = defineTable({
  updated_at: isoTs,
  sex: z.enum(['homme', 'femme']).nullable(),
  birth_year: z.number().int().min(1920).max(2015).nullable(),
  height_cm: z.number().int().min(120).max(230).nullable(),
  activity: z.enum(NUTRITION_ACTIVITIES),
  goal: z.enum(NUTRITION_GOALS),
  /** kg par semaine, ignoré si goal = 'maintenir'. */
  rate_kg_week: z.number().min(0).max(1),
  /** Remplace la cible calculée quand il est renseigné. */
  kcal_override: z.number().int().min(1200).max(5000).nullable(),
  protein_g_kg: z.number().min(0.8).max(3),
  fat_pct: z.number().int().min(15).max(45),
});
export type NutritionProfile = z.infer<typeof nutritionProfile.row>;

export const nutritionFoods = defineTable({
  updated_at: isoTs,
  source: z.enum(NUTRITION_FOOD_SOURCES),
  /** alim_code Ciqual, EAN Open Food Facts, null pour un aliment perso. */
  source_ref: z.string().max(32).nullable(),
  name: z.string().min(1).max(200),
  brand: z.string().max(120).nullable(),
  category: z.string().max(120).nullable(),
  kcal: z.number().min(0).max(900),
  protein_g: per100,
  carbs_g: per100,
  fat_g: per100,
  fiber_g: per100,
  sugar_g: per100,
  salt_g: per100,
  serving_g: z.number().positive().max(2000).nullable(),
  serving_label: z.string().max(40).nullable(),
  is_favorite: z.boolean(),
});
export type NutritionFood = z.infer<typeof nutritionFoods.row>;
/** Colonne générée en base (lecture seule), absente des insertions. */
export const nutritionFoodRow = nutritionFoods.row.extend({ search_text: z.string() });

export const nutritionEntries = defineTable({
  updated_at: isoTs,
  day: z.iso.date(),
  meal: nutritionMeal,
  food_id: z.uuid().nullable(),
  name: z.string().min(1).max(200),
  quantity_g: z.number().positive().max(5000),
  kcal: z.number().min(0),
  protein_g: z.number().min(0).nullable(),
  carbs_g: z.number().min(0).nullable(),
  fat_g: z.number().min(0).nullable(),
});
export type NutritionEntry = z.infer<typeof nutritionEntries.row>;

export const nutritionWeights = defineTable({
  updated_at: isoTs,
  day: z.iso.date(),
  weight_kg: z.number().min(25).max(350),
});
export type NutritionWeight = z.infer<typeof nutritionWeights.row>;

/** Un aliment estimé sur une photo de repas. */
export const nutritionScanItem = z.object({
  name: z.string().min(1).max(200),
  quantity_g: z.number().positive().max(5000),
  kcal: z.number().min(0).max(5000),
  protein_g: z.number().min(0).max(500).nullable(),
  carbs_g: z.number().min(0).max(500).nullable(),
  fat_g: z.number().min(0).max(500).nullable(),
  /** 0 à 1 : sert à signaler les estimations douteuses dans l'écran Photo. */
  confidence: z.number().min(0).max(1),
});
export type NutritionScanItem = z.infer<typeof nutritionScanItem>;

export const nutritionScans = defineTable({
  updated_at: isoTs,
  day: z.iso.date(),
  meal: nutritionMeal,
  items: z.array(nutritionScanItem),
  note: z.string().max(500).nullable(),
  model: z.string(),
  status: z.enum(NUTRITION_SCAN_STATUSES),
});
export type NutritionScan = z.infer<typeof nutritionScans.row>;

/** Ce que Claude doit renvoyer pour une photo (validé côté worker avant écriture). */
export const nutritionScanOutput = z.object({
  items: z.array(nutritionScanItem).max(20),
  /** Remarque courte : "sauce non visible, estimation basse". */
  note: z.string().max(500).nullable().default(null),
});
export type NutritionScanOutput = z.infer<typeof nutritionScanOutput>;

/** EAN-8, UPC-A, EAN-13 ou GTIN-14. */
export const nutritionEan = z.string().regex(/^\d{8}$|^\d{12,14}$/, 'code-barres EAN attendu');

/** Corps de POST /barcode sur le worker nutrition. */
export const barcodeRequest = z.object({ ean: nutritionEan });

/**
 * Corps de POST /scan sur le worker nutrition. Image JPEG en base64, réduite
 * à 1024 px côté front : 1 Mo de JPEG ≈ 1,4 M caractères en base64.
 */
export const scanRequest = z.object({
  image: z.string().min(100).max(1_400_000).regex(/^[A-Za-z0-9+/]+={0,2}$/, 'base64 attendu'),
  day: z.iso.date(),
  meal: nutritionMeal,
});
