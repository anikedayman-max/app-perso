import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DEFAULT_NEWS_PROFILE,
  newsDigests,
  newsItems,
  newsProfile,
  zonedToday,
  type NewsItem,
  type NewsProfileInput,
} from '@perso/shared';
import { supabase } from '../../lib/supabase';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const today = () => zonedToday(TZ);

export const keys = {
  all: ['news'] as const,
  latest: ['news', 'digest', 'latest'] as const,
  digest: (day: string) => ['news', 'digest', day] as const,
  digests: ['news', 'digests'] as const,
  items: (digestId: string) => ['news', 'items', digestId] as const,
  starred: ['news', 'items', 'starred'] as const,
  profile: ['news', 'profile'] as const,
};

// --------------------------------------------------------------- lectures

export function useLatestDigest() {
  return useQuery({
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
