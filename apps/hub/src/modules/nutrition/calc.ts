import type { NutritionEntry, NutritionFood } from '@perso/shared';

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
