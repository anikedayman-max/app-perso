import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { latestByAccount, wealthAccounts, wealthGoals, wealthHoldings, wealthScanResponse, wealthSnapshots, zonedToday, type WealthAccount, type WealthCategory, type WealthEntity, type WealthScanResponse, type WealthSnapshot, type WealthZone } from '@perso/shared';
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
      // Supabase limite la taille de chaque page. Garder les relevés récents même après plusieurs années.
      const rows: WealthSnapshot[] = [];
      const size = 500;
      for (let offset = 0; ; offset += size) {
        const { data, error } = await supabase.from('wealth_snapshots').select('*')
          .order('as_of', { ascending: false }).order('id').range(offset, offset + size - 1);
        if (error) throw error;
        rows.push(...wealthSnapshots.row.array().parse(data));
        if (data.length < size) return rows;
      }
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

// ------------------------------------------------- lecture d'une capture

/** URL publique du worker wealth (notre worker, pas une API tierce). */
const WORKER_URL = import.meta.env.VITE_WEALTH_WORKER_URL?.replace(/\/$/, '') ?? null;

const SCAN_ERRORS: Record<string, string> = {
  ai_quota: 'Limite gratuite de lecture atteinte pour aujourd’hui : réessaie demain ou saisis les soldes à la main.',
  unauthorized: 'Session expirée : déconnecte-toi puis reconnecte-toi.',
  bad_request: 'Capture illisible ou trop lourde : réessaie avec une autre image.',
  scan_failed: 'La lecture a échoué. Réessaie dans un instant.',
};

/**
 * Envoie la capture (JPEG base64, déjà réduite) au worker wealth, qui renvoie
 * une proposition de soldes. Rien n'est écrit : l'écran de validation décide.
 */
export function useScanCapture() {
  return useMutation({
    mutationFn: async (v: { image: string; entity: WealthEntity; currency: string }): Promise<WealthScanResponse> => {
      if (!WORKER_URL) throw new Error('VITE_WEALTH_WORKER_URL n’est pas configurée.');
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Session expirée');
      const res = await fetch(`${WORKER_URL}/scan`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(v),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) return wealthScanResponse.parse(body);
      throw new Error(SCAN_ERRORS[body.error ?? ''] ?? `Lecture impossible (${res.status})`);
    },
  });
}

export function useMadRate(enabled: boolean) {
  return useQuery({
    queryKey: ['eur-mad', today()],
    enabled,
    staleTime: 3600000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const response = await fetch('/api/eur-mad', { signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw new Error('Taux indisponible');
      const { date, rate } = await response.json() as { date: string; rate: number };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(rate) || rate <= 0 ||
          !(Math.abs(Date.now() - Date.parse(date)) <= 7 * 86400000)) throw new Error('Taux indisponible');
      return { date, rate: String(Number(rate.toFixed(6))).replace('.', ',') };
    },
  });
}

export type Balance = Pick<WealthSnapshot, 'account_id' | 'as_of' | 'value' | 'value_eur'>;
export type NewBank = Pick<WealthAccount, 'id' | 'entity' | 'name' | 'category'>;

export function useSaveBalances() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ balances, create }: { balances: Balance[]; create: NewBank[] }) => {
      // IDs stables pour que la reprise d'un import interrompu ne duplique pas les comptes.
      if (create.length) {
        const { error } = await supabase.from('wealth_accounts').upsert(
          create.map((a) => ({ ...a, currency: 'MAD', zone: 'ma', source: 'manual' })),
          { onConflict: 'id', ignoreDuplicates: true },
        );
        if (error) throw error;
      }
      const { error } = await supabase.from('wealth_snapshots').upsert(balances, { onConflict: 'account_id,as_of' });
      if (error) throw new Error(create.length
        ? 'Comptes créés, soldes non enregistrés. Réessaie sans quitter la page.'
        : error.message);
    },
    onSuccess: invalidate,
  });
}
