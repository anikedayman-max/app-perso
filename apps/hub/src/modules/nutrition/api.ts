import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDays,
  nutritionEntries,
  nutritionFoods,
  nutritionProfile,
  nutritionWeights,
  zonedToday,
  type NutritionEntry,
  type NutritionFood,
  type NutritionMeal,
  type NutritionProfile,
  type NutritionScan,
  nutritionScans,
} from '@perso/shared';
import { supabase } from '../../lib/supabase';
import { missingForTargets, referenceWeight, targets } from './calc';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const today = () => zonedToday(TZ);
export { addDays };

const keys = {
  all: ['nutrition'] as const,
  entries: (day: string) => ['nutrition', 'entries', day] as const,
  foods: ['nutrition', 'foods'] as const,
  food: (id: string) => ['nutrition', 'foods', 'one', id] as const,
  favorites: ['nutrition', 'foods', 'favorites'] as const,
  custom: ['nutrition', 'foods', 'custom'] as const,
  recent: ['nutrition', 'foods', 'recent'] as const,
  search: (q: string) => ['nutrition', 'foods', 'search', q] as const,
  profile: ['nutrition', 'profile'] as const,
  weights: ['nutrition', 'weights'] as const,
};

const foodRows = nutritionFoods.row.array();

// --------------------------------------------------------------- journal

export function useEntries(day: string) {
  return useQuery({
    queryKey: keys.entries(day),
    queryFn: async () => {
      const { data, error } = await supabase.from('nutrition_entries').select('*').eq('day', day).order('created_at');
      if (error) throw error;
      return nutritionEntries.row.array().parse(data);
    },
  });
}

/**
 * Mutations optimistes sur le journal d'un jour (même principe que la liste
 * de courses) : l'écran se met à jour tout de suite, TanStack Query rejoue la
 * mutation au retour du réseau. id généré côté client : un rejeu ne crée pas
 * de doublon. Pas de Dexie (CLAUDE.md §7) : une saisie hors ligne est perdue
 * si iOS tue l'app avant le retour du réseau.
 */
function useEntryMutation<V>(day: string, run: (v: V) => Promise<void>, optimistic: (entries: NutritionEntry[], v: V) => NutritionEntry[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    retry: 5,
    retryDelay: (n) => Math.min(2000 * 2 ** n, 30_000),
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: keys.entries(day) });
      const prev = qc.getQueryData<NutritionEntry[]>(keys.entries(day));
      if (prev) qc.setQueryData(keys.entries(day), optimistic(prev, v));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.entries(day), ctx.prev);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.entries(day) });
      void qc.invalidateQueries({ queryKey: keys.recent });
    },
  });
}

export type NewEntry = Pick<NutritionEntry, 'id' | 'meal' | 'food_id' | 'name' | 'quantity_g' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>;

export function useAddEntry(day: string) {
  return useEntryMutation(
    day,
    async (v: NewEntry) => {
      const { error } = await supabase.from('nutrition_entries').insert({ ...v, day });
      if (error) throw error;
    },
    (entries, v) => {
      const now = new Date().toISOString();
      return [...entries, { ...v, day, user_id: '', created_at: now, updated_at: now }];
    },
  );
}

export type EntryPatch = Pick<NutritionEntry, 'id' | 'meal' | 'quantity_g' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>;

export function useUpdateEntry(day: string) {
  return useEntryMutation(
    day,
    async ({ id, ...patch }: EntryPatch) => {
      const { error } = await supabase.from('nutrition_entries').update(patch).eq('id', id);
      if (error) throw error;
    },
    (entries, v) => entries.map((e) => (e.id === v.id ? { ...e, ...v } : e)),
  );
}

export function useDeleteEntry(day: string) {
  return useEntryMutation(
    day,
    async (id: string) => {
      const { error } = await supabase.from('nutrition_entries').delete().eq('id', id);
      if (error) throw error;
    },
    (entries, id) => entries.filter((e) => e.id !== id),
  );
}

// --------------------------------------------------------------- aliments

/** Recherche dans le catalogue (RPC nutrition_search : accents, casse, petites fautes). */
export function useSearchFoods(q: string) {
  const query = q.trim();
  return useQuery({
    queryKey: keys.search(query),
    enabled: query.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('nutrition_search', { q: query, max_results: 40 });
      if (error) throw error;
      return foodRows.parse(data);
    },
  });
}

export function useFood(id: string | undefined) {
  return useQuery({
    queryKey: keys.food(id ?? ''),
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('nutrition_foods').select('*').eq('id', id!).maybeSingle();
      if (error) throw error;
      return data ? nutritionFoods.row.parse(data) : null;
    },
  });
}

export function useFavoriteFoods() {
  return useQuery({
    queryKey: keys.favorites,
    queryFn: async () => {
      const { data, error } = await supabase.from('nutrition_foods').select('*').eq('is_favorite', true).order('name');
      if (error) throw error;
      return foodRows.parse(data);
    },
  });
}

export function useCustomFoods() {
  return useQuery({
    queryKey: keys.custom,
    queryFn: async () => {
      const { data, error } = await supabase.from('nutrition_foods').select('*').eq('source', 'custom').order('name');
      if (error) throw error;
      return foodRows.parse(data);
    },
  });
}

export interface RecentFood {
  food: NutritionFood;
  /** Dernière quantité saisie : proposée par défaut sur la fiche. */
  lastQuantity: number;
}

/** Les 20 derniers aliments mangés, du plus récent au plus ancien, sans doublon. */
export function useRecentFoods() {
  return useQuery({
    queryKey: keys.recent,
    queryFn: async (): Promise<RecentFood[]> => {
      const { data, error } = await supabase
        .from('nutrition_entries')
        .select('food_id, quantity_g')
        .not('food_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      const lastQty = new Map<string, number>();
      for (const r of data as { food_id: string; quantity_g: number }[]) {
        if (!lastQty.has(r.food_id)) lastQty.set(r.food_id, r.quantity_g);
        if (lastQty.size === 20) break;
      }
      if (lastQty.size === 0) return [];
      const foods = await supabase.from('nutrition_foods').select('*').in('id', [...lastQty.keys()]);
      if (foods.error) throw foods.error;
      const byId = new Map(foodRows.parse(foods.data).map((f) => [f.id, f]));
      return [...lastQty].flatMap(([id, q]) => {
        const food = byId.get(id);
        return food ? [{ food, lastQuantity: q }] : [];
      });
    },
  });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_favorite }: { id: string; is_favorite: boolean }) => {
      const { error } = await supabase.from('nutrition_foods').update({ is_favorite }).eq('id', id);
      if (error) throw error;
    },
    onMutate: ({ id, is_favorite }) => {
      qc.setQueryData<NutritionFood | null>(keys.food(id), (f) => (f ? { ...f, is_favorite } : f));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.foods }),
  });
}

export type NewFood = Pick<
  NutritionFood,
  'name' | 'brand' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'fiber_g' | 'sugar_g' | 'salt_g' | 'serving_g' | 'serving_label'
>;

/**
 * Aliment perso (source = custom). Renvoie son id pour ouvrir sa fiche.
 * ean : code-barres d'un produit inconnu d'Open Food Facts, gardé en
 * source_ref pour que le prochain scan le retrouve sans appel externe.
 */
export function useCreateFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ ean, ...v }: NewFood & { ean?: string | null }) => {
      const { data, error } = await supabase
        .from('nutrition_foods')
        .insert({ ...v, source: 'custom', source_ref: ean ?? null })
        .select('id')
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.foods }),
  });
}

// --------------------------------------------------------------- code-barres

/** URL publique du worker nutrition (notre worker, pas une API tierce). */
const WORKER_URL = import.meta.env.VITE_NUTRITION_WORKER_URL?.replace(/\/$/, '') ?? null;

export type BarcodeResult =
  | { kind: 'found'; food: NutritionFood }
  | { kind: 'not_found' }
  /** Fiche Open Food Facts sans énergie exploitable : on propose de la compléter. */
  | { kind: 'incomplete'; name: string | null; brand: string | null };

const BARCODE_ERRORS: Record<string, string> = {
  off_unavailable: 'Open Food Facts ne répond pas. Réessaie dans un instant ou crée l’aliment à la main.',
  unauthorized: 'Session expirée : déconnecte-toi puis reconnecte-toi.',
};

/**
 * Code-barres -> aliment. D'abord la base (produit déjà scanné ou aliment
 * perso enregistré avec ce code : instantané, marche hors ligne), puis le
 * worker nutrition, qui interroge Open Food Facts et enregistre le produit.
 */
export function useBarcodeLookup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ean: string): Promise<BarcodeResult> => {
      const local = await supabase.from('nutrition_foods').select('*').in('source', ['off', 'custom']).eq('source_ref', ean).limit(1).maybeSingle();
      if (local.error) throw local.error;
      if (local.data) return { kind: 'found', food: nutritionFoods.row.parse(local.data) };

      if (!WORKER_URL) throw new Error('Produit absent de ta base, et VITE_NUTRITION_WORKER_URL n’est pas configurée pour interroger Open Food Facts.');
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Session expirée');
      const res = await fetch(`${WORKER_URL}/barcode`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ ean }),
      });
      const body = (await res.json().catch(() => ({}))) as { food?: unknown; error?: string; name?: string | null; brand?: string | null };
      if (res.ok && body.food) return { kind: 'found', food: nutritionFoods.row.parse(body.food) };
      if (res.status === 404 && body.error === 'not_found') return { kind: 'not_found' };
      if (res.status === 422) return { kind: 'incomplete', name: body.name ?? null, brand: body.brand ?? null };
      throw new Error(BARCODE_ERRORS[body.error ?? ''] ?? `Recherche impossible (${res.status})`);
    },
    onSuccess: (r) => {
      if (r.kind === 'found') qc.setQueryData(keys.food(r.food.id), r.food);
    },
  });
}

// --------------------------------------------------------------- photo du repas

const SCAN_ERRORS: Record<string, string> = {
  anthropic_credit: 'Crédit API Anthropic épuisé : recharge sur platform.claude.com > Billing.',
  anthropic_key: 'Clé Anthropic refusée : vérifie ANTHROPIC_API_KEY dans le worker nutrition.',
  unauthorized: 'Session expirée : déconnecte-toi puis reconnecte-toi.',
  bad_request: 'Photo illisible ou trop lourde : réessaie.',
};

/** Envoie la photo (JPEG base64, déjà réduite) au worker nutrition, qui renvoie l'estimation enregistrée. */
export function useAnalyzePhoto() {
  return useMutation({
    mutationFn: async (v: { image: string; day: string; meal: NutritionMeal }): Promise<NutritionScan> => {
      if (!WORKER_URL) throw new Error('VITE_NUTRITION_WORKER_URL n’est pas configurée.');
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Session expirée');
      const res = await fetch(`${WORKER_URL}/scan`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(v),
      });
      const body = (await res.json().catch(() => ({}))) as { scan?: unknown; error?: string };
      if (res.ok && body.scan) return nutritionScans.row.parse(body.scan);
      throw new Error(SCAN_ERRORS[body.error ?? ''] ?? `Analyse impossible (${res.status})`);
    },
  });
}

/**
 * Valide une estimation : crée les entrées du journal (food_id null, valeurs
 * corrigées par l'utilisateur) puis marque le scan "valide". Rejeter = statut
 * "rejete", rien n'est écrit au journal.
 */
export function useResolveScan(day: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { scanId: string; entries: Omit<NewEntry, 'food_id'>[] | null }) => {
      if (v.entries && v.entries.length > 0) {
        const ins = await supabase.from('nutrition_entries').insert(v.entries.map((e) => ({ ...e, food_id: null, day })));
        if (ins.error) throw ins.error;
      }
      const upd = await supabase.from('nutrition_scans').update({ status: v.entries ? 'valide' : 'rejete' }).eq('id', v.scanId);
      if (upd.error) throw upd.error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.entries(day) }),
  });
}

// --------------------------------------------------------------- profil

export function useProfile() {
  return useQuery({
    queryKey: keys.profile,
    queryFn: async () => {
      const { data, error } = await supabase.from('nutrition_profile').select('*').maybeSingle();
      if (error) throw error;
      return data ? nutritionProfile.row.parse(data) : null;
    },
  });
}

export const PROFILE_FIELDS = ['sex', 'birth_year', 'height_cm', 'activity', 'goal', 'rate_kg_week', 'kcal_override', 'protein_g_kg', 'fat_pct'] as const;
export type ProfileInput = Pick<NutritionProfile, (typeof PROFILE_FIELDS)[number]>;
/** Valeurs par défaut = défauts SQL de la migration. */
export const DEFAULT_PROFILE: ProfileInput = {
  sex: null,
  birth_year: null,
  height_cm: null,
  activity: 'leger',
  goal: 'maintenir',
  rate_kg_week: 0.5,
  kcal_override: null,
  protein_g_kg: 1.6,
  fat_pct: 30,
};
export const pickProfile = (p: NutritionProfile | null | undefined): ProfileInput =>
  p ? (Object.fromEntries(PROFILE_FIELDS.map((k) => [k, p[k]])) as ProfileInput) : DEFAULT_PROFILE;

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: ProfileInput) => {
      // user_id rempli par default auth.uid() ; unique(user_id) -> upsert.
      const { error } = await supabase.from('nutrition_profile').upsert(v, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.profile }),
  });
}

// --------------------------------------------------------------- poids

/** Pesées des 120 derniers jours (courbe 90 jours + moyenne mobile au début). */
export function useWeights() {
  return useQuery({
    queryKey: keys.weights,
    queryFn: async () => {
      const { data, error } = await supabase.from('nutrition_weights').select('*').gte('day', addDays(today(), -120)).order('day');
      if (error) throw error;
      return nutritionWeights.row.array().parse(data);
    },
  });
}

/** Une pesée par jour : unique(user_id, day) -> upsert, la dernière saisie l'emporte. */
export function useSaveWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { day: string; weight_kg: number }) => {
      const { error } = await supabase.from('nutrition_weights').upsert(v, { onConflict: 'user_id,day' });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.weights }),
  });
}

export function useDeleteWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('nutrition_weights').delete().eq('id', id);
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.weights }),
  });
}

/** Cibles du jour à partir du profil et du poids de référence (moyenne des 7 dernières pesées). */
export function useTargets() {
  const profile = useProfile();
  const weights = useWeights();
  const weightKg = referenceWeight(weights.data ?? []);
  return {
    isPending: profile.isPending || weights.isPending,
    error: profile.error ?? weights.error,
    profile: profile.data ?? null,
    weightKg,
    missing: missingForTargets(profile.data, weightKg),
    targets: targets(profile.data, weightKg),
  };
}

export const MEAL_ORDER: NutritionMeal[] =['petit_dej', 'dejeuner', 'diner', 'collation'];

/** Repas proposé par défaut selon l'heure (ajout rapide). */
export function mealForNow(now: Date = new Date()): NutritionMeal {
  const h = now.getHours();
  if (h < 11) return 'petit_dej';
  if (h < 15) return 'dejeuner';
  if (h >= 18 && h < 23) return 'diner';
  return 'collation';
}
