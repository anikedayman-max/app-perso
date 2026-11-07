// Open Food Facts : lecture d'un produit par code-barres et conversion en
// ligne nutrition_foods. Données sous licence ODbL (source citée dans l'app).

/** Champs demandés : le reste de la fiche (ingrédients, images…) ne sert pas et coûterait du CPU au parsing. */
const FIELDS = ['code', 'product_name', 'product_name_fr', 'brands', 'serving_size', 'serving_quantity', 'serving_quantity_unit', 'nutriments'];

/** Nutriments retenus, tels que nommés par Open Food Facts (valeurs pour 100 g). */
const NUTRIMENTS = {
  protein_g: 'proteins_100g',
  carbs_g: 'carbohydrates_100g',
  fat_g: 'fat_100g',
  fiber_g: 'fiber_100g',
  sugar_g: 'sugars_100g',
  salt_g: 'salt_100g',
} as const;

export interface OffFood {
  name: string;
  brand: string | null;
  kcal: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  salt_g: number | null;
  serving_g: number | null;
  serving_label: string | null;
}

export type OffResult =
  | { kind: 'found'; food: OffFood }
  /** Produit connu mais sans énergie exploitable : le front propose de le compléter. */
  | { kind: 'incomplete'; name: string | null; brand: string | null }
  | { kind: 'not_found' };

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};
const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;
const text = (v: unknown, max: number): string | null => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  return s ? s.slice(0, max) : null;
};

/**
 * Convertit la réponse de /api/v2/product/{ean} en aliment. Pure, testable.
 * Bornes = contraintes de la table : kcal 0-900, nutriments 0-100 g. Une
 * valeur hors bornes (erreur de saisie fréquente sur OFF) devient inconnue.
 */
export function normalizeOff(body: unknown): OffResult {
  const product = (body as { product?: Record<string, unknown> } | null)?.product;
  if (!product || typeof product !== 'object') return { kind: 'not_found' };

  const name = text(product.product_name_fr, 200) ?? text(product.product_name, 200);
  const brand = text(String(product.brands ?? '').split(',')[0], 120);
  const n = (product.nutriments ?? {}) as Record<string, unknown>;

  const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g']);
  const kcalRaw = num(n['energy-kcal_100g']) ?? (kj === null ? null : kj / 4.184);
  if (!name || kcalRaw === null || kcalRaw < 0 || kcalRaw > 900) return { kind: 'incomplete', name, brand };

  const per100 = (key: string, d: number) => {
    const v = num(n[key]);
    return v === null || v < 0 || v > 100 ? null : round(v, d);
  };

  const unit = text(product.serving_quantity_unit, 8)?.toLowerCase() ?? 'g';
  const servingQ = num(product.serving_quantity);
  const serving_g = servingQ !== null && servingQ > 0 && servingQ <= 2000 && unit === 'g' ? round(servingQ, 1) : null;
  const label = text(product.serving_size, 40);

  return {
    kind: 'found',
    food: {
      name,
      brand,
      kcal: round(kcalRaw, 1),
      protein_g: per100(NUTRIMENTS.protein_g, 1),
      carbs_g: per100(NUTRIMENTS.carbs_g, 1),
      fat_g: per100(NUTRIMENTS.fat_g, 1),
      fiber_g: per100(NUTRIMENTS.fiber_g, 1),
      sugar_g: per100(NUTRIMENTS.sugar_g, 1),
      salt_g: per100(NUTRIMENTS.salt_g, 2),
      serving_g,
      serving_label: serving_g === null ? null : (label ?? '1 portion'),
    },
  };
}

/** Interroge Open Food Facts. Lève une erreur si le service ne répond pas (≠ produit inconnu). */
export async function fetchOff(ean: string, userAgent: string): Promise<OffResult> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${ean}?fields=${FIELDS.join(',')}`;
  const res = await fetch(url, { headers: { 'user-agent': userAgent, accept: 'application/json' } });
  // 404 = code inconnu d'OFF : réponse normale, pas une panne.
  if (res.status === 404) return { kind: 'not_found' };
  if (!res.ok) throw new Error(`Open Food Facts ${res.status}`);
  return normalizeOff(await res.json());
}
