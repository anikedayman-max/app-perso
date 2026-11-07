import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, nutritionEntries, nutritionFoods, zonedToday, type NutritionEntry, type NutritionFood, type NutritionMeal } from '@perso/shared';
import { supabase } from '../../lib/supabase';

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

/** Aliment perso (source = custom). Renvoie son id pour ouvrir sa fiche. */
export function useCreateFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: NewFood) => {
      const { data, error } = await supabase
        .from('nutrition_foods')
        .insert({ ...v, source: 'custom' })
        .select('id')
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.foods }),
  });
}

export const MEAL_ORDER: NutritionMeal[] = ['petit_dej', 'dejeuner', 'diner', 'collation'];

/** Repas proposé par défaut selon l'heure (ajout rapide). */
export function mealForNow(now: Date = new Date()): NutritionMeal {
  const h = now.getHours();
  if (h < 11) return 'petit_dej';
  if (h < 15) return 'dejeuner';
  if (h >= 18 && h < 23) return 'diner';
  return 'collation';
}
