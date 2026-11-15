import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  RULES_MODEL,
  addDays,
  buildProgram,
  cycleWeek,
  mondayOf,
  rebuildDay,
  swapInDay,
  trainingPrograms,
  trainingProfile,
  trainingSessions,
  zonedToday,
  type DayChoice,
  type ProgramOutput,
  type TrainingProfile,
  type TrainingProgram,
  type TrainingSession,
} from '@perso/shared';
import { supabase } from '../../lib/supabase';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const today = () => zonedToday(TZ);
export const currentWeek = () => mondayOf(today());

export const keys = {
  profile: ['training', 'profile'] as const,
  program: (week: string) => ['training', 'program', week] as const,
  sessions: ['training', 'sessions'] as const,
};

// --------------------------------------------------------------- lectures

export function useProfile() {
  return useQuery({
    queryKey: keys.profile,
    queryFn: async () => {
      const { data, error } = await supabase.from('training_profile').select('*').maybeSingle();
      if (error) throw error;
      return data ? trainingProfile.row.parse(data) : null;
    },
  });
}

export function useProgram(week: string) {
  return useQuery({
    queryKey: keys.program(week),
    queryFn: async () => {
      const { data, error } = await supabase.from('training_programs').select('*').eq('week_start', week).maybeSingle();
      if (error) throw error;
      return data ? trainingPrograms.row.parse(data) : null;
    },
  });
}

/**
 * Historique : 6 mois. Mono-utilisateur, ~4 séances/semaine -> ~100 lignes,
 * quelques dizaines de Ko. Lu une fois, filtré en mémoire par les écrans
 * (progression, records, recommandations).
 */
export function useSessions() {
  return useQuery({
    queryKey: keys.sessions,
    queryFn: async () => {
      const since = addDays(today(), -183);
      const { data, error } = await supabase.from('training_sessions').select('*').gte('day', since).order('started_at', { ascending: false }).limit(400);
      if (error) throw error;
      return trainingSessions.row.array().parse(data);
    },
  });
}

// --------------------------------------------------------------- profil

export type ProfileInput = Pick<TrainingProfile, 'goal' | 'level' | 'days_per_week' | 'session_min' | 'location' | 'equipment' | 'preferred_days' | 'split' | 'notes'>;
const FIELDS = ['goal', 'level', 'days_per_week', 'session_min', 'location', 'equipment', 'preferred_days', 'split', 'notes'] as const;
export const pickProfile = (p: TrainingProfile): ProfileInput => Object.fromEntries(FIELDS.map((k) => [k, p[k]])) as ProfileInput;

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: ProfileInput) => {
      const { error } = await supabase.from('training_profile').upsert(v, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.profile }),
  });
}

// --------------------------------------------------------------- programme

async function persistProgram(p: ProgramOutput, model: string) {
  const { error } = await supabase
    .from('training_programs')
    .upsert({ ...p, model, created_at: new Date().toISOString() }, { onConflict: 'user_id,week_start' });
  if (error) throw error;
}

/** Programme de la semaine par le planificateur local (instantané, hors LLM). */
export function useGenerateProgram(week: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (profile?: ProfileInput) => {
      const p = profile ?? qc.getQueryData<TrainingProfile | null>(keys.profile);
      if (!p) throw new Error('Renseigne d’abord ton profil.');
      const history = qc.getQueryData<TrainingSession[]>(keys.sessions) ?? [];
      await persistProgram(buildProgram({ profile: p, weekStart: week, history }), RULES_MODEL);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.program(week) }),
  });
}

/** Remplace un exercice dans le programme (toutes les séances suivantes de la semaine le voient). */
export function useSwapExercise(week: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { program: TrainingProgram; dayIdx: number; bi: number; ii: number; ex: string }) => {
      const days = v.program.days.map((d, i) => (i === v.dayIdx ? swapInDay(d, v.bi, v.ii, v.ex) : d));
      const { error } = await supabase.from('training_programs').update({ days }).eq('id', v.program.id);
      if (error) throw error;
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.program(week) });
      const prev = qc.getQueryData<TrainingProgram | null>(keys.program(week));
      if (prev) qc.setQueryData(keys.program(week), { ...prev, days: prev.days.map((d, i) => (i === v.dayIdx ? swapInDay(d, v.bi, v.ii, v.ex) : d)) });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.program(week), ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.program(week) }),
  });
}

/** Change le type d'un jour (Push, Pull, Legs, muscles ciblés, repos...). */
export function useRebuildDay(week: string) {
  const qc = useQueryClient();
  const apply = (program: TrainingProgram, dayIdx: number, choice: DayChoice) => {
    const profile = qc.getQueryData<TrainingProfile | null>(keys.profile);
    if (!profile) throw new Error('Renseigne d’abord ton profil.');
    const history = qc.getQueryData<TrainingSession[]>(keys.sessions) ?? [];
    const cycle = cycleWeek({ profile, weekStart: week, history });
    return program.days.map((d, i) => (i === dayIdx ? rebuildDay(program, dayIdx, choice, profile, cycle) : d));
  };
  return useMutation({
    mutationFn: async (v: { program: TrainingProgram; dayIdx: number; choice: DayChoice }) => {
      const days = apply(v.program, v.dayIdx, v.choice);
      const { error } = await supabase.from('training_programs').update({ days }).eq('id', v.program.id);
      if (error) throw error;
    },
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.program(week) });
      const prev = qc.getQueryData<TrainingProgram | null>(keys.program(week));
      if (prev) qc.setQueryData(keys.program(week), { ...prev, days: apply(prev, v.dayIdx, v.choice) });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.program(week), ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.program(week) }),
  });
}

// --------------------------------------------------------------- séances

export type SessionUpsert = Omit<TrainingSession, 'user_id' | 'created_at' | 'updated_at'>;

/** Écriture idempotente (id client) : rejouable sans doublon après une coupure. */
export async function upsertSession(s: SessionUpsert) {
  const { error } = await supabase.from('training_sessions').upsert(s, { onConflict: 'id' });
  if (error) throw error;
}

export function useDeleteSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('training_sessions').delete().eq('id', id);
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.sessions }),
  });
}
