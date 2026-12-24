import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import {
  DEFAULT_NEWS_PROFILE,
  newsDigests,
  newsItems,
  newsProfile,
  newsRefreshState,
  zonedToday,
  weeklyDigest,
  lastCompleteNewsWeek,
  type NewsItem,
  type NewsProfileInput,
} from '@perso/shared';
import { supabase } from '../../lib/supabase';

const TZ = 'Europe/Paris';
export const today = () => zonedToday(TZ);
const live = { staleTime: 30_000, refetchInterval: 60_000, refetchOnWindowFocus: 'always' as const };

export const keys = {
  all: ['news'] as const,
  latest: ['news', 'digest', 'latest'] as const,
  digest: (day: string) => ['news', 'digest', day] as const,
  digests: ['news', 'digests'] as const,
  items: (digestId: string) => ['news', 'items', digestId] as const,
  starred: ['news', 'items', 'starred'] as const,
  profile: ['news', 'profile'] as const,
  refresh: ['news', 'refresh-state'] as const,
  weekly: ['news', 'weekly'] as const,
};

// --------------------------------------------------------------- lectures

export function useLatestDigest() {
  return useQuery({
    ...live,
    queryKey: keys.latest,
    queryFn: async () => {
      const { data, error } = await supabase.from('news_digests').select('*').order('day', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data ? newsDigests.row.parse(data) : null;
    },
  });
}

export function useDigest(day: string) {
  return useQuery({
    ...live,
    queryKey: keys.digest(day),
    queryFn: async () => {
      const { data, error } = await supabase.from('news_digests').select('*').eq('day', day).maybeSingle();
      if (error) throw error;
      return data ? newsDigests.row.parse(data) : null;
    },
  });
}

/** 90 jours de rétention : au plus ~90 lignes de quelques centaines d'octets. */
export function useDigests() {
  return useQuery({
    ...live,
    queryKey: keys.digests,
    queryFn: async () => {
      const { data, error } = await supabase.from('news_digests').select('*').order('day', { ascending: false }).limit(120);
      if (error) throw error;
      return newsDigests.row.array().parse(data);
    },
  });
}

const sortItems = (a: NewsItem, b: NewsItem) =>
  b.importance - a.importance || (b.published_at ?? '').localeCompare(a.published_at ?? '');

export function useItems(digestId: string | undefined) {
  return useQuery({
    ...live,
    queryKey: keys.items(digestId ?? 'none'),
    enabled: !!digestId,
    queryFn: async () => {
      const { data, error } = await supabase.from('news_items').select('*').eq('digest_id', digestId!);
      if (error) throw error;
      return newsItems.row.array().parse(data).sort(sortItems);
    },
  });
}

export function useStarred() {
  return useQuery({
    ...live,
    queryKey: keys.starred,
    queryFn: async () => {
      const { data, error } = await supabase.from('news_items').select('*').eq('starred', true).order('day', { ascending: false }).limit(200);
      if (error) throw error;
      return newsItems.row.array().parse(data);
    },
  });
}

/** Profil enregistré, ou null : l'agent utilise alors DEFAULT_NEWS_PROFILE. */
export function useProfile() {
  return useQuery({
    queryKey: keys.profile,
    queryFn: async () => {
      const { data, error } = await supabase.from('news_profile').select('*').maybeSingle();
      if (error) throw error;
      return data ? newsProfile.row.parse(data) : null;
    },
  });
}

// Only our authenticated worker collects external sources; the hub reads Supabase.
const NEWS_ENDPOINT = `${(import.meta.env.VITE_NEWS_WORKER_URL || 'https://news.aniked-ayman.workers.dev').replace(/\/$/, '')}/refresh`;

export function useRefreshState() {
  return useQuery({
    ...live,
    queryKey: keys.refresh,
    queryFn: async () => {
      const { data, error } = await supabase.from('news_refresh_state').select('*').maybeSingle();
      if (error) throw error;
      return data ? newsRefreshState.parse(data) : null;
    },
  });
}

export function useRefreshNews(weekly = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<{ status: 'updated' | 'current' | 'busy' | 'cooldown'; day: string }> => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error('Session expirée : reconnecte-toi pour actualiser la veille.');
      const response = await fetch(weekly ? `${NEWS_ENDPOINT}/weekly` : NEWS_ENDPOINT, {
        method: 'POST', headers: { authorization: `Bearer ${data.session.access_token}` }, signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) {
        throw new Error(response.status === 401 ? 'Session expirée : reconnecte-toi.' : 'Collecte indisponible pour le moment. Le dernier bulletin reste consultable.');
      }
      return await response.json();
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

export function useWeeklyDigests() {
  return useQuery({
    ...live, queryKey: keys.weekly,
    queryFn: async () => {
      const { data, error } = await supabase.from('news_weekly_digests').select('*')
        .not('completed_at', 'is', null).order('week_start', { ascending: false }).limit(26);
      if (error) throw error;
      return weeklyDigest.array().parse(data);
    },
  });
}

export function useWeeklyState() {
  const { start } = lastCompleteNewsWeek();
  return useQuery({
    ...live, queryKey: ['news', 'weekly-state', start],
    queryFn: async () => {
      const { data, error } = await supabase.from('news_weekly_digests')
        .select('run_id,started_at,last_error,completed_at').eq('week_start', start).maybeSingle();
      if (error) throw error;
      return data as { run_id: string | null; started_at: string; last_error: string | null; completed_at: string | null } | null;
    },
  });
}

export function useSourceStatus() {
  return useQuery({
    ...live, queryKey: ['news', 'sources-status'],
    queryFn: async () => {
      const { data, error } = await supabase.from('news_source_status')
        .select('source,status,checked_at,last_success_at,item_count').order('checked_at', { ascending: false }).limit(25);
      if (error) throw error;
      const rows = data as { source: string; status: 'ok' | 'unsupported' | 'error'; checked_at: string; last_success_at: string | null; item_count: number }[];
      return rows.filter((row) => row.checked_at === rows[0]?.checked_at).sort((a, b) => a.source.localeCompare(b.source));
    },
  });
}

/** Share the mutation with the button so a catch-up also shows progress and errors. */
export function useDailyNews(now: number) {
  const latest = useLatestDigest();
  const state = useRefreshState();
  const refresh = useRefreshNews();
  const attempted = useRef('');
  const day = today();
  const current = latest.data?.day === day;
  const running = !!state.data?.run_id && now - Date.parse(state.data.started_at) < 5 * 60_000;
  const busy = refresh.isPending || running;
  const ready = latest.isSuccess && state.isSuccess && !busy && !current;
  const mutate = refresh.mutate;
  useEffect(() => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(now));
    if (!ready || hour < 7 || !navigator.onLine || attempted.current === day) return;
    attempted.current = day;
    mutate();
  }, [ready, day, now, mutate]);

  return { latest, state, refresh, busy, current, day };
}

export const profileOrDefault = (p: NewsProfileInput | null | undefined): NewsProfileInput =>
  p ? { topics: p.topics, sources: p.sources, max_items: p.max_items, notes: p.notes } : DEFAULT_NEWS_PROFILE;

// --------------------------------------------------------------- écritures

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: NewsProfileInput) => {
      const { error } = await supabase.from('news_profile').upsert(v, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.profile }),
  });
}

type ItemPatch = Partial<Pick<NewsItem, 'read_at' | 'starred'>>;

/**
 * Lu / favori : mise à jour optimiste de toutes les listes en cache, puis
 * écriture (seules ces deux colonnes sont modifiables, droits par colonne).
 * Hors ligne, TanStack met la mutation en pause et la rejoue au retour du
 * réseau tant que l'app reste ouverte : pas de file persistante ici (§7).
 */
export function useUpdateItem() {
  const qc = useQueryClient();
  const apply = (id: string, patch: ItemPatch) =>
    qc.setQueriesData<NewsItem[]>({ queryKey: ['news', 'items'] }, (list) => list?.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: ItemPatch }) => {
      const { error } = await supabase.from('news_items').update(patch).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ['news', 'items'] });
      const snapshot = qc.getQueriesData<NewsItem[]>({ queryKey: ['news', 'items'] });
      apply(id, patch);
      return { snapshot };
    },
    onError: (_e, _v, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: (_d, _e, { patch }) => {
      if ('starred' in patch) qc.invalidateQueries({ queryKey: keys.starred });
    },
  });
}
