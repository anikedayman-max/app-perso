import type { NutritionActivity, NutritionEntry, NutritionFood, NutritionProfile, NutritionWeight } from '@perso/shared';

/** Arrondis du cahier des charges : kcal à l'unité, grammes au dixième. */
export const roundKcal = (n: number) => Math.round(n);
export const roundG = (n: number) => Math.round(n * 10) / 10;

const scale = (per100: number | null, grams: number) => (per100 === null ? null : roundG((per100 * grams) / 100));

export interface Portion {
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}

/** Valeurs d'une portion : valeur pour 100 g × grammes ÷ 100. Un nutriment inconnu reste null. */
export function portion(food: Pick<NutritionFood, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>, grams: number): Portion {
  return {
    kcal: roundKcal((food.kcal * grams) / 100),
    protein_g: scale(food.protein_g, grams),
    carbs_g: scale(food.carbs_g, grams),
    fat_g: scale(food.fat_g, grams),
  };
}

export interface Totals {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

/** Totaux d'une liste d'entrées ; un nutriment inconnu compte pour 0. */
export function totals(entries: Pick<NutritionEntry, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>[]): Totals {
  const t = entries.reduce<Totals>(
    (acc, e) => ({
      kcal: acc.kcal + e.kcal,
      protein_g: acc.protein_g + (e.protein_g ?? 0),
      carbs_g: acc.carbs_g + (e.carbs_g ?? 0),
      fat_g: acc.fat_g + (e.fat_g ?? 0),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
  return { kcal: roundKcal(t.kcal), protein_g: roundG(t.protein_g), carbs_g: roundG(t.carbs_g), fat_g: roundG(t.fat_g) };
}

/** "12,5" ou "12.5" -> 12.5 ; vide ou invalide -> null. */
export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const numFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
/** 12.5 -> "12,5" ; null -> "–". */
export const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '–' : numFmt.format(n));

// --------------------------------------------------------------- objectifs


/** Facteurs d'activité appliqués au métabolisme de base. */
export const ACTIVITY_FACTOR: Record<NutritionActivity, number> = {
  sedentaire: 1.2,
  leger: 1.375,
  actif: 1.55,
  tres_actif: 1.725,
  extreme: 1.9,
};

/** kcal d'1 kg de masse grasse (approximation usuelle). */
export const KCAL_PER_KG = 7700;
/** Cible jamais en dessous (même borne que grocery_profile.kcal_target). */
export const KCAL_FLOOR = 1200;

export interface Targets {
  bmr: number;
  tdee: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  /** Vrai si la cible calculée a été relevée au plancher. */
  floored: boolean;
  /** Vrai si kcal vient de kcal_override. */
  overridden: boolean;
}

type ProfileInput = Pick<NutritionProfile, 'sex' | 'birth_year' | 'height_cm' | 'activity' | 'goal' | 'rate_kg_week' | 'kcal_override' | 'protein_g_kg' | 'fat_pct'>;

/** Champs manquants pour calculer les cibles (vide = calculable). */
export function missingForTargets(p: ProfileInput | null | undefined, weightKg: number | null): string[] {
  const m: string[] = [];
  if (!p?.sex) m.push('sexe');
  if (!p?.birth_year) m.push('année de naissance');
  if (!p?.height_cm) m.push('taille');
  if (weightKg === null) m.push('poids');
  return m;
}

/**
 * Cibles du jour (cahier des charges, règles de calcul) :
 * 1. Mifflin-St Jeor : 10 × poids + 6,25 × taille − 5 × âge + 5 (homme) / −161 (femme)
 * 2. dépense = BMR × facteur d'activité
 * 3. objectif = dépense ± rythme × 7 700 / 7, jamais sous 1 200 kcal ; ou kcal_override
 * 4. protéines = g/kg × poids, lipides = % des kcal, glucides = le reste
 * null si le profil n'est pas complet.
 */
export function targets(p: ProfileInput | null | undefined, weightKg: number | null, year: number = new Date().getFullYear()): Targets | null {
  if (!p || missingForTargets(p, weightKg).length > 0) return null;
  const w = weightKg!;
  const age = year - p.birth_year!;
  const bmr = 10 * w + 6.25 * p.height_cm! - 5 * age + (p.sex === 'homme' ? 5 : -161);
  const tdee = bmr * ACTIVITY_FACTOR[p.activity];
  const rate = Math.min(Math.max(p.rate_kg_week, 0), 1);
  const delta = p.goal === 'maintenir' ? 0 : ((p.goal === 'perdre' ? -1 : 1) * rate * KCAL_PER_KG) / 7;
  const computed = tdee + delta;
  const overridden = p.kcal_override !== null;
  const floored = !overridden && computed < KCAL_FLOOR;
  const kcal = overridden ? p.kcal_override! : Math.max(KCAL_FLOOR, computed);

  const protein = p.protein_g_kg * w;
  const fat = (kcal * p.fat_pct) / 100 / 9;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);
  return {
    bmr: roundKcal(bmr),
    tdee: roundKcal(tdee),
    kcal: roundKcal(kcal),
    protein_g: Math.round(protein),
    carbs_g: Math.round(carbs),
    fat_g: Math.round(fat),
    floored,
    overridden,
  };
}

/** Poids de référence : moyenne des 7 dernières pesées (lisse l'eau et le sel). null sans pesée. */
export function referenceWeight(weights: Pick<NutritionWeight, 'day' | 'weight_kg'>[]): number | null {
  const last = [...weights].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 7);
  if (last.length === 0) return null;
  return roundG(last.reduce((s, x) => s + x.weight_kg, 0) / last.length);
}

/** Moyenne mobile sur 7 jours calendaires (pesées présentes dans la fenêtre), pour la courbe. */
export function movingAverage(weights: Pick<NutritionWeight, 'day' | 'weight_kg'>[]): { day: string; avg: number }[] {
  const sorted = [...weights].sort((a, b) => a.day.localeCompare(b.day));
  const t = (d: string) => Date.parse(`${d}T00:00:00Z`) / 864e5;
  return sorted.map((x) => {
    const win = sorted.filter((y) => t(y.day) <= t(x.day) && t(y.day) > t(x.day) - 7);
    return { day: x.day, avg: roundG(win.reduce((s, y) => s + y.weight_kg, 0) / win.length) };
  });
}
