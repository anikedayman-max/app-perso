import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PIANO_RULES_MODEL,
  addDays,
  buildPianoPlan,
  mondayOf,
  phraseMastery,
  pianoLog,
  pianoPlans,
  pianoProfile,
  zonedToday,
  type PianoKind,
  type PianoLog,
  type PianoProfile,
} from '@perso/shared';
import { supabase } from '../../lib/supabase';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const today = () => zonedToday(TZ);
export const currentWeek = () => mondayOf(today());

export const keys = {
  profile: ['piano', 'profile'] as const,
  log: ['piano', 'log'] as const,
  plan: (week: string) => ['piano', 'plan', week] as const,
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

/**
 * Journal des 120 derniers jours : quelques centaines de lignes de ~100 octets,
 * lu une fois et filtré en mémoire (maîtrise, semaine, séance du jour).
 */
export function useLog() {
  return useQuery({
    queryKey: keys.log,
    queryFn: async () => {
      const { data, error } = await supabase.from('piano_log').select('*').gte('day', addDays(today(), -120)).order('created_at', { ascending: false }).limit(2000);
      if (error) throw error;
      return pianoLog.row.array().parse(data);
    },
  });
}

export function usePlan(week: string) {
  return useQuery({
    queryKey: keys.plan(week),
    queryFn: async () => {
      const { data, error } = await supabase.from('piano_plans').select('*').eq('week_start', week).maybeSingle();
      if (error) throw error;
      return data ? pianoPlans.row.parse(data) : null;
    },
  });
}

export function useMastery() {
  const log = useLog();
  return { ...log, data: log.data ? phraseMastery(log.data) : undefined };
}

// --------------------------------------------------------------- écritures

export type ProfileInput = Pick<PianoProfile, 'level' | 'styles' | 'minutes_per_session' | 'days_per_week' | 'note_names' | 'octave_free' | 'notes'>;
const FIELDS = ['level', 'styles', 'minutes_per_session', 'days_per_week', 'note_names', 'octave_free', 'notes'] as const;
export const pickProfile = (p: PianoProfile): ProfileInput => Object.fromEntries(FIELDS.map((k) => [k, p[k]])) as ProfileInput;

export const DEFAULT_PROFILE: ProfileInput = {
  level: 2,
  styles: ['oriental', 'flamenco'],
  minutes_per_session: 20,
  days_per_week: 5,
  note_names: 'solfege',
  octave_free: true,
  notes: '',
};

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
 * Ajout au journal. Mise à jour optimiste : la coche de la séance du jour
 * apparaît tout de suite ; hors ligne, la mutation attend le réseau.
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
      await qc.cancelQueries({ queryKey: keys.log });
      const prev = qc.getQueryData<PianoLog[]>(keys.log);
      const now = new Date().toISOString();
      const optimistic: PianoLog = { id: crypto.randomUUID(), user_id: '00000000-0000-0000-0000-000000000000', created_at: now, day: today(), kind: v.kind, ref: v.ref, score: v.score ?? null, tempo_pct: v.tempo_pct ?? null, duration_s: Math.round(v.duration_s) };
      qc.setQueryData<PianoLog[]>(keys.log, [optimistic, ...(prev ?? [])]);
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.log, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.log }),
  });
}

/** Plan de la semaine par les règles locales (instantané). L'agent hebdomadaire le remplace s'il passe. */
export function useGeneratePlan(week: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (profile?: ProfileInput) => {
      const p = profile ?? qc.getQueryData<PianoProfile | null>(keys.profile);
      if (!p) throw new Error('Renseigne d’abord ton profil.');
      const log = qc.getQueryData<PianoLog[]>(keys.log) ?? [];
      // Première semaine = celle de création du profil : le cycle des thèmes part du Hijaz.
      const created = 'created_at' in p ? (p as PianoProfile).created_at : null;
      const startWeek = created ? mondayOf(zonedToday(TZ, new Date(created))) : week;
      const plan = buildPianoPlan({ profile: p, weekStart: week, log, startWeek });
      const { error } = await supabase
        .from('piano_plans')
        .upsert({ ...plan, model: PIANO_RULES_MODEL, created_at: new Date().toISOString() }, { onConflict: 'user_id,week_start' });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.plan(week) }),
  });
}
