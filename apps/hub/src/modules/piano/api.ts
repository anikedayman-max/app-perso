import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, computeProgress, phraseMastery, pianoLog, pianoProfile, pianoStat, zonedToday, type PianoKind, type PianoLog, type PianoProfile, type PianoStat } from '@perso/shared';
import { supabase } from '../../lib/supabase';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const today = () => zonedToday(TZ);

export const keys = {
  profile: ['piano', 'profile'] as const,
  stats: ['piano', 'stats'] as const,
  recent: ['piano', 'recent'] as const,
};

// --------------------------------------------------------------- lectures

export function useProfile() {
  return useQuery({
    queryKey: keys.profile,
    queryFn: async () => {
      const { data, error } = await supabase.from('piano_profile').select('*').maybeSingle();
      if (error) throw error;
      return data ? pianoProfile.row.parse(data) : null;
    },
  });
}

/** Agrégats par exercice (vue piano_stats) : base de la progression par niveaux. */
export function useStats() {
  return useQuery({
    queryKey: keys.stats,
    queryFn: async () => {
      const { data, error } = await supabase.from('piano_stats').select('kind, ref, sessions, best, good, seconds, last_day');
      if (error) throw error;
      return pianoStat.array().parse(data);
    },
  });
}

/** Journal des 60 derniers jours : minutes jouées, jours d'affilée, fait aujourd'hui. */
export function useRecentLog() {
  return useQuery({
    queryKey: keys.recent,
    queryFn: async () => {
      const { data, error } = await supabase.from('piano_log').select('*').gte('day', addDays(today(), -60)).order('created_at', { ascending: false }).limit(1000);
      if (error) throw error;
      return pianoLog.row.array().parse(data);
    },
  });
}

/** Progression du parcours, recalculée à chaque changement des agrégats. */
export function useProgress() {
  const stats = useStats();
  const profile = useProfile();
  const styles = profile.data?.styles ?? ['oriental', 'flamenco', 'neoclassique'];
  return { ...stats, progress: stats.data ? computeProgress(stats.data, styles) : undefined };
}

export function useMastery() {
  const stats = useStats();
  return { ...stats, data: stats.data ? phraseMastery(stats.data) : undefined };
}

// --------------------------------------------------------------- écritures

export type ProfileInput = Pick<PianoProfile, 'styles' | 'minutes_per_session' | 'note_names' | 'octave_free'>;
export const pickProfile = (p: PianoProfile): ProfileInput => ({ styles: p.styles, minutes_per_session: p.minutes_per_session, note_names: p.note_names, octave_free: p.octave_free });

export const DEFAULT_PROFILE: ProfileInput = { styles: ['oriental', 'flamenco', 'neoclassique'], minutes_per_session: 20, note_names: 'solfege', octave_free: true };

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: ProfileInput) => {
      const { error } = await supabase.from('piano_profile').upsert(v, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.profile }),
  });
}

export interface LogInput {
  kind: PianoKind;
  ref: string;
  score?: number | null;
  tempo_pct?: number | null;
  duration_s: number;
}

/**
 * Ajout au journal, avec mise à jour optimiste des agrégats et du journal
 * récent : la progression du niveau bouge tout de suite. Hors ligne, la
 * mutation attend le réseau.
 */
export function useAddLog() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: 'offlineFirst',
    mutationFn: async (v: LogInput) => {
      const row = { day: today(), kind: v.kind, ref: v.ref, score: v.score ?? null, tempo_pct: v.tempo_pct ?? null, duration_s: Math.min(14400, Math.max(0, Math.round(v.duration_s))) };
      const { error } = await supabase.from('piano_log').insert(row);
      if (error) throw error;
    },
    onMutate: async (v) => {
      await Promise.all([qc.cancelQueries({ queryKey: keys.stats }), qc.cancelQueries({ queryKey: keys.recent })]);
      const prevStats = qc.getQueryData<PianoStat[]>(keys.stats);
      const prevRecent = qc.getQueryData<PianoLog[]>(keys.recent);
      const day = today();
      const secs = Math.round(v.duration_s);
      const good = (v.score ?? 0) >= 85 && (v.tempo_pct ?? 100) >= 90 ? 1 : 0;
      const stats = [...(prevStats ?? [])];
      const i = stats.findIndex((s) => s.kind === v.kind && s.ref === v.ref);
      if (i >= 0) {
        const s = stats[i]!;
        stats[i] = { ...s, sessions: s.sessions + 1, best: v.score == null ? s.best : Math.max(s.best ?? 0, v.score), good: s.good + good, seconds: s.seconds + secs, last_day: day };
      } else stats.push({ kind: v.kind, ref: v.ref, sessions: 1, best: v.score ?? null, good, seconds: secs, last_day: day });
      qc.setQueryData(keys.stats, stats);
      const row: PianoLog = { id: crypto.randomUUID(), user_id: '00000000-0000-0000-0000-000000000000', created_at: new Date().toISOString(), day, kind: v.kind, ref: v.ref, score: v.score ?? null, tempo_pct: v.tempo_pct ?? null, duration_s: secs };
      qc.setQueryData<PianoLog[]>(keys.recent, [row, ...(prevRecent ?? [])]);
      return { prevStats, prevRecent };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prevStats) qc.setQueryData(keys.stats, ctx.prevStats);
      if (ctx?.prevRecent) qc.setQueryData(keys.recent, ctx.prevRecent);
    },
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: keys.stats }), qc.invalidateQueries({ queryKey: keys.recent })]),
  });
}
