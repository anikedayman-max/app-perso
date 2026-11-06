import { useIsMutating, useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  groceryItems,
  groceryMealPlans,
  groceryProfile,
  mondayOf,
  zonedToday,
  buildWeek,
  swapMeal,
  LOCAL_MODEL,
  type GroceryCategory,
  type GroceryItem,
  type GroceryMealPlan,
  type GroceryProfile,
  type GroceryStore,
  type MealPlanOutput,
  type PlanContext,
} from '@perso/shared';
import { supabase } from '../../lib/supabase';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const currentWeek = () => mondayOf(zonedToday(TZ));

const keys = {
  items: ['grocery', 'items'] as const,
  profile: ['grocery', 'profile'] as const,
  plan: (week: string) => ['grocery', 'plan', week] as const,
};

// --------------------------------------------------------------- lectures

export function useItems() {
  return useQuery({
    queryKey: keys.items,
    queryFn: async () => {
      const { data, error } = await supabase.from('grocery_items').select('*').order('created_at');
      if (error) throw error;
      return groceryItems.row.array().parse(data);
    },
  });
}

export function useProfile() {
  return useQuery({
    queryKey: keys.profile,
    queryFn: async () => {
      const { data, error } = await supabase.from('grocery_profile').select('*').maybeSingle();
      if (error) throw error;
      return data ? groceryProfile.row.parse(data) : null;
    },
  });
}

export function useMealPlan(week: string) {
  return useQuery({
    queryKey: keys.plan(week),
    queryFn: async () => {
      const { data, error } = await supabase.from('grocery_meal_plans').select('*').eq('week_start', week).maybeSingle();
      if (error) throw error;
      return data ? groceryMealPlans.row.parse(data) : null;
    },
  });
}

// --------------------------------------------------------------- liste

/**
 * Mutations optimistes sur la liste. En magasin le réseau est mauvais : on
 * coche localement tout de suite ; TanStack Query met la mutation en pause
 * tant que le navigateur est hors ligne et la rejoue au retour du réseau, et
 * retente si le réseau "en ligne" est en fait mort (sous-sol). Limite connue :
 * une coche faite hors ligne est perdue si iOS tue l'app avant le retour du
 * réseau. Si ça arrive en pratique -> Dexie (CLAUDE.md §7), pas avant.
 */
function useItemMutation<V>(run: (v: V) => Promise<void>, optimistic: (items: GroceryItem[], v: V) => GroceryItem[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    retry: 5,
    retryDelay: (n) => Math.min(2000 * 2 ** n, 30_000),
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: keys.items });
      const prev = qc.getQueryData<GroceryItem[]>(keys.items);
      if (prev) qc.setQueryData(keys.items, optimistic(prev, v));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.items, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.items }),
  });
}

export interface NewItem {
  name: string;
  quantity: string | null;
  store: GroceryStore;
  category: GroceryCategory;
}

export function useAddItem() {
  return useItemMutation(
    async (v: NewItem & { id: string }) => {
      const { error } = await supabase.from('grocery_items').insert(v);
      if (error) throw error;
    },
    (items, v) => {
      const now = new Date().toISOString();
      // id généré côté client : la ligne optimiste et la ligne en base sont
      // la même, un rejeu ne crée pas de doublon (conflit de clé primaire).
      return [
        ...items,
        { ...v, user_id: '', created_at: now, updated_at: now, source: 'manual', meal_plan_id: null, checked_at: null },
      ];
    },
  );
}

export function useToggleItem() {
  return useItemMutation(
    async (v: { id: string; checked_at: string | null }) => {
      const { error } = await supabase.from('grocery_items').update({ checked_at: v.checked_at }).eq('id', v.id);
      if (error) throw error;
    },
    (items, v) => items.map((x) => (x.id === v.id ? { ...x, checked_at: v.checked_at } : x)),
  );
}

export function useDeleteItem() {
  return useItemMutation(
    async (id: string) => {
      const { error } = await supabase.from('grocery_items').delete().eq('id', id);
      if (error) throw error;
    },
    (items, id) => items.filter((x) => x.id !== id),
  );
}

/** Vide le caddie : supprime tout ce qui est coché. */
export function useClearChecked() {
  return useItemMutation(
    async () => {
      const { error } = await supabase.from('grocery_items').delete().not('checked_at', 'is', null);
      if (error) throw error;
    },
    (items) => items.filter((x) => !x.checked_at),
  );
}

// --------------------------------------------------------------- profil

const PROFILE_FIELDS = ['goal', 'kcal_target', 'protein_g_target', 'training_days', 'meals_per_day', 'dislikes', 'store_notes'] as const;
export type ProfileInput = Pick<GroceryProfile, Exclude<(typeof PROFILE_FIELDS)[number], 'store_notes'>> & {
  /** Absent à la création : le défaut SQL (notes magasins) s'applique. */
  store_notes?: string;
};
/** Ne garde que les colonnes éditables (pas id, user_id, horodatages). */
export const pickProfile = (p: GroceryProfile): ProfileInput =>
  Object.fromEntries(PROFILE_FIELDS.map((k) => [k, p[k]])) as ProfileInput;

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: ProfileInput) => {
      // user_id rempli par default auth.uid() ; unique(user_id) -> upsert.
      const { error } = await supabase.from('grocery_profile').upsert(v, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.profile }),
  });
}

// --------------------------------------------------------------- génération

/**
 * Menus + liste composés localement (planificateur sans LLM, instantané,
 * fonctionne hors ligne une fois la base relue). Le menu "Claude" du
 * dimanche arrive par l'agent hebdomadaire via le worker (endpoints /agent).
 */
const GEN_KEY = ['grocery', 'generate'] as const;

/** Une génération est en cours (quel que soit l'écran qui l'a lancée). */
export const useGenerating = () => useIsMutating({ mutationKey: GEN_KEY }) > 0;

/** Erreur de la dernière génération, si elle a échoué (survit au démontage de l'écran). */
export function useLastGenerateError(): Error | null {
  const states = useMutationState({ filters: { mutationKey: GEN_KEY }, select: (m) => m.state });
  const last = states.at(-1);
  return last?.status === 'error' ? (last.error as Error) : null;
}

/** Écrit le menu de la semaine puis remplace les articles générés non cochés. */
async function persistPlan(week: string, plan: MealPlanOutput, model: string) {
  const { data: saved, error } = await supabase
    .from('grocery_meal_plans')
    .upsert({ week_start: week, summary: plan.summary, days: plan.days, model, created_at: new Date().toISOString() }, { onConflict: 'user_id,week_start' })
    .select('id')
    .single();
  if (error) throw error;
  const del = await supabase.from('grocery_items').delete().eq('source', 'plan').is('checked_at', null);
  if (del.error) throw del.error;
  if (plan.shopping.length) {
    const ins = await supabase.from('grocery_items').insert(plan.shopping.map((s) => ({ ...s, source: 'plan', meal_plan_id: saved.id })));
    if (ins.error) throw ins.error;
  }
}

const toCtx = (p: ProfileInput, week: string, seed?: string): PlanContext => ({ profile: p, weekStart: week, seed });

export function useGeneratePlan(week: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: GEN_KEY,
    mutationFn: async (profile?: ProfileInput) => {
      const p = profile ?? qc.getQueryData<GroceryProfile | null>(keys.profile);
      if (!p) throw new Error('Renseigne d’abord ton profil.');
      await persistPlan(week, buildWeek(toCtx(p, week, String(Date.now()))), LOCAL_MODEL);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.plan(week) });
      void qc.invalidateQueries({ queryKey: keys.items });
    },
  });
}

/** Remplace un repas par une recette équivalente et recalcule la liste. */
export function useSwapMeal(week: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ plan, day, meal }: { plan: GroceryMealPlan; day: number; meal: number }) => {
      const p = qc.getQueryData<GroceryProfile | null>(keys.profile);
      if (!p) throw new Error('Profil introuvable.');
      const next = swapMeal(plan, toCtx(p, week), day, meal);
      if (!next) throw new Error('Ce repas ne vient pas de la base de recettes.');
      await persistPlan(week, next, plan.model);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: keys.plan(week) });
      void qc.invalidateQueries({ queryKey: keys.items });
    },
  });
}
