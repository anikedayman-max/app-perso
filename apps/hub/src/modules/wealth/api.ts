import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { latestByAccount, wealthAccounts, wealthGoals, wealthHoldings, wealthSnapshots, zonedToday, type WealthCategory, type WealthEntity, type WealthSnapshot, type WealthZone } from '@perso/shared';
import { supabase } from '../../lib/supabase';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const today = () => zonedToday(TZ);

const keys = {
  all: ['wealth'] as const,
  accounts: ['wealth', 'accounts'] as const,
  snapshots: ['wealth', 'snapshots'] as const,
  holdings: (accountId: string) => ['wealth', 'holdings', accountId] as const,
  positions: (key: string) => ['wealth', 'positions', key] as const,
  goals: ['wealth', 'goals'] as const,
};

// ---------------------------------------------------------------- lecture

export function useAccounts() {
  return useQuery({
    queryKey: keys.accounts,
    queryFn: async () => {
      const { data, error } = await supabase.from('wealth_accounts').select('*').order('name');
      if (error) throw error;
      return wealthAccounts.row.array().parse(data);
    },
  });
}

/** Toutes les valeurs : quelques centaines de lignes par an, pas besoin de paginer. */
export function useSnapshots() {
  return useQuery({
    queryKey: keys.snapshots,
    queryFn: async () => {
      const { data, error } = await supabase.from('wealth_snapshots').select('*').order('as_of');
      if (error) throw error;
      return wealthSnapshots.row.array().parse(data);
    },
  });
}

/** Lignes du dernier relevé d'un compte. */
export function useHoldings(accountId: string) {
  return useQuery({
    queryKey: keys.holdings(accountId),
    queryFn: async () => {
      const { data: last, error: e1 } = await supabase
        .from('wealth_holdings')
        .select('as_of')
        .eq('account_id', accountId)
        .order('as_of', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (e1) throw e1;
      if (!last) return [];
      const { data, error } = await supabase.from('wealth_holdings').select('*').eq('account_id', accountId).eq('as_of', last.as_of).order('value_eur', { ascending: false });
      if (error) throw error;
      return wealthHoldings.row.array().parse(data);
    },
  });
}

/**
 * Lignes du dernier relevé de chaque compte actif. Le worker date les lignes
 * comme la valeur du compte : on part du dernier snapshot de chaque compte.
 */
export function useLatestHoldings(accountIds: string[], snapshots: WealthSnapshot[] | undefined) {
  const latest = latestByAccount((snapshots ?? []).filter((s) => accountIds.includes(s.account_id)));
  const pairs = [...latest.entries()].map(([id, l]) => `${id}@${l.as_of}`).sort();
  return useQuery({
    queryKey: keys.positions(pairs.join(',')),
    enabled: snapshots !== undefined,
    queryFn: async () => {
      if (!pairs.length) return [];
      const ids = [...latest.keys()];
      const dates = [...new Set([...latest.values()].map((l) => l.as_of))];
      const { data, error } = await supabase.from('wealth_holdings').select('*').in('account_id', ids).in('as_of', dates);
      if (error) throw error;
      const want = new Set(pairs);
      return wealthHoldings.row.array().parse(data).filter((h) => want.has(`${h.account_id}@${h.as_of}`));
    },
  });
}

export function useGoals() {
  return useQuery({
    queryKey: keys.goals,
    queryFn: async () => {
      const { data, error } = await supabase.from('wealth_goals').select('*').order('target_date');
      if (error) throw error;
      return wealthGoals.row.array().parse(data);
    },
  });
}

export function useSaveGoal() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, ...v }: { id?: string; name: string; target_eur: number; target_date: string; scope: WealthCategory | null; entity: WealthEntity | null; expected_return: number }) => {
      const { error } = id ? await supabase.from('wealth_goals').update(v).eq('id', id) : await supabase.from('wealth_goals').insert(v);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useDeleteGoal() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('wealth_goals').delete().eq('id', id);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

// ------------------------------------------------------- écriture (manuel)
// La RLS n'autorise l'écriture que sur les comptes source = 'manual'.

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: keys.all });
}

/**
 * Compte manuel, dans sa devise. La valeur de départ est facultative ;
 * value_eur est la contre-valeur calculée par l'écran (taux saisi).
 */
export function useCreateAccount() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (v: {
      name: string;
      institution: string | null;
      category: WealthCategory;
      entity: WealthEntity;
      zone: WealthZone;
      currency: string;
      first: { as_of: string; value: number; value_eur: number } | null;
    }) => {
      const { data, error } = await supabase
        .from('wealth_accounts')
        .insert({ name: v.name, institution: v.institution, category: v.category, entity: v.entity, zone: v.zone, currency: v.currency, source: 'manual' })
        .select('id')
        .single();
      if (error) throw error;
      if (v.first) {
        const { error: e2 } = await supabase.from('wealth_snapshots').insert({ account_id: data.id, ...v.first });
        if (e2) throw e2;
      }
      return data.id as string;
    },
    onSettled: invalidate,
  });
}

export function useUpdateAccount() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, ...patch }: { id: string; name?: string; institution?: string | null; category?: WealthCategory; entity?: WealthEntity; zone?: WealthZone; archived?: boolean }) => {
      const { error } = await supabase.from('wealth_accounts').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useDeleteAccount() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('wealth_accounts').delete().eq('id', id);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

/** Une valeur par compte et par jour : la dernière saisie l'emporte. */
export function useSaveSnapshot() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (v: { account_id: string; as_of: string; value: number; value_eur: number }) => {
      const { error } = await supabase.from('wealth_snapshots').upsert(v, { onConflict: 'account_id,as_of' });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useDeleteSnapshot() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('wealth_snapshots').delete().eq('id', id);
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}
