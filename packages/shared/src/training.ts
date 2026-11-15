import { z } from 'zod';
import { defineTable } from './base';
import { EQUIPMENT, exerciseIds } from './training-exercises';

const isoTs = z.iso.datetime({ offset: true });

export const GOALS = ['force', 'muscle', 'seche', 'forme'] as const;
export type TrainingGoal = (typeof GOALS)[number];
export const GOAL_LABELS: Record<TrainingGoal, string> = {
  force: 'Force',
  muscle: 'Prise de muscle',
  seche: 'Sèche',
  forme: 'Forme & cardio',
};

export const LEVELS = ['debutant', 'intermediaire', 'avance'] as const;
export type TrainingLevel = (typeof LEVELS)[number];
export const LEVEL_LABELS: Record<TrainingLevel, string> = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' };

/** Organisation de la semaine. auto = choisie selon l'objectif et le nombre de séances. */
export const SPLITS = ['auto', 'full', 'upper_lower', 'ppl', 'split_muscle'] as const;
export type TrainingSplit = (typeof SPLITS)[number];
export const SPLIT_LABELS: Record<TrainingSplit, string> = { auto: 'Auto', full: 'Full body', upper_lower: 'Haut / Bas', ppl: 'Push / Pull / Legs', split_muscle: 'Split par muscle' };

/** Type de séance choisi pour un jour (recomposition à la demande). */
export const FOCUSES = ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'custom', 'circuit', 'mobility', 'rest'] as const;
export type SessionFocus = (typeof FOCUSES)[number];
export const FOCUS_LABELS: Record<SessionFocus, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  upper: 'Haut du corps',
  lower: 'Bas du corps',
  full: 'Full body',
  custom: 'Muscles ciblés',
  circuit: 'Circuit cardio',
  mobility: 'Mobilité',
  rest: 'Repos',
};

/** Groupes musculaires proposés pour une séance ciblée. */
export const MUSCLES = ['pecs', 'dos', 'epaules', 'biceps', 'triceps', 'quadriceps', 'ischios', 'fessiers', 'mollets', 'abdos'] as const;
export type MuscleGroup = (typeof MUSCLES)[number];
export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  pecs: 'Pectoraux',
  dos: 'Dos',
  epaules: 'Épaules',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quadriceps: 'Quadriceps',
  ischios: 'Ischios',
  fessiers: 'Fessiers',
  mollets: 'Mollets',
  abdos: 'Abdos',
};

export const trainingProfile = defineTable({
  updated_at: isoTs,
  goal: z.enum(GOALS),
  level: z.enum(LEVELS),
  days_per_week: z.number().int().min(2).max(6),
  session_min: z.number().int().min(20).max(120),
  location: z.enum(['salle', 'maison']),
  equipment: z.array(z.enum(EQUIPMENT)),
  /** Jours préférés (0 = lundi). Vide = répartition automatique. */
  preferred_days: z.array(z.number().int().min(0).max(6)),
  split: z.enum(SPLITS).default('auto'),
  /** Douleurs à ménager, envies, contraintes : texte libre lu par l'agent. */
  notes: z.string().max(1000),
});
export type TrainingProfile = z.infer<typeof trainingProfile.row>;

// --------------------------------------------------------------- programme

const exId = z.string().refine((id) => exerciseIds.includes(id), { message: 'exercice inconnu (voir le catalogue)' });

export const programItem = z.object({
  ex: exId,
  sets: z.number().int().min(1).max(10),
  /** Fourchette de répétitions [min, max] (mode reps). */
  reps: z.tuple([z.number().int().min(1).max(50), z.number().int().min(1).max(50)]).nullable().default(null),
  /** Durée d'effort par série (mode time), en secondes. */
  time_s: z.number().int().min(5).max(600).nullable().default(null),
  /** Repos après chaque série, en secondes. */
  rest_s: z.number().int().min(0).max(600),
  note: z.string().max(160).optional(),
});
export type ProgramItem = z.infer<typeof programItem>;

export const BLOCK_TYPES = ['warmup', 'main', 'circuit', 'cooldown'] as const;
export const programBlock = z.object({
  type: z.enum(BLOCK_TYPES),
  title: z.string().min(1).max(60),
  /** Circuit : nombre de tours ; les items s'enchaînent (time_s d'effort, rest_s de transition). */
  rounds: z.number().int().min(1).max(10).optional(),
  round_rest_s: z.number().int().min(0).max(300).optional(),
  items: z.array(programItem).min(1).max(12),
});
export type ProgramBlock = z.infer<typeof programBlock>;

export const DAY_KINDS = ['strength', 'circuit', 'mobility', 'rest'] as const;
export type DayKind = (typeof DAY_KINDS)[number];
export const programDay = z.object({
  day: z.iso.date(),
  kind: z.enum(DAY_KINDS),
  title: z.string().min(1).max(60),
  focus: z.string().max(120),
  est_min: z.number().int().min(0).max(180),
  blocks: z.array(programBlock).max(6),
});
export type ProgramDay = z.infer<typeof programDay>;

export const trainingPrograms = defineTable({
  week_start: z.iso.date(),
  summary: z.string(),
  /** Mot du coach (agent hebdomadaire) : bilan de la semaine passée. */
  coach_note: z.string().nullable(),
  deload: z.boolean(),
  days: z.array(programDay),
  model: z.string(),
});
export type TrainingProgram = z.infer<typeof trainingPrograms.row>;

/** Ce que l'agent hebdomadaire dépose (validé par le worker training). */
export const programOutput = z.object({
  week_start: z.iso.date(),
  summary: z.string().min(1).max(600),
  coach_note: z.string().max(1200).nullable().default(null),
  deload: z.boolean().default(false),
  days: z.array(programDay).length(7),
});
export type ProgramOutput = z.infer<typeof programOutput>;

// --------------------------------------------------------------- séances

export const loggedSet = z.object({
  reps: z.number().int().min(0).max(200).nullable(),
  kg: z.number().min(0).max(500).nullable(),
  time_s: z.number().int().min(0).max(3600).nullable(),
  /** Ressenti : 6 facile, 7-8 correct, 9 dur, 10 échec. */
  rpe: z.number().min(5).max(10).nullable(),
  at: isoTs,
});
export type LoggedSet = z.infer<typeof loggedSet>;

export const sessionEntry = z.object({
  ex: z.string(),
  /** Objectif au moment de la séance, pour juger la progression. */
  target: z.object({ reps: z.tuple([z.number(), z.number()]).nullable(), time_s: z.number().nullable(), kg: z.number().nullable() }),
  sets: z.array(loggedSet),
});
export type SessionEntry = z.infer<typeof sessionEntry>;

export const trainingSessions = defineTable({
  updated_at: isoTs,
  day: z.iso.date(),
  week_start: z.iso.date(),
  title: z.string(),
  kind: z.enum(DAY_KINDS),
  started_at: isoTs,
  finished_at: isoTs.nullable(),
  duration_s: z.number().int().min(0),
  entries: z.array(sessionEntry),
  /** 1 (épuisé) à 5 (en pleine forme). */
  feeling: z.number().int().min(1).max(5).nullable(),
  notes: z.string().max(1000),
});
export type TrainingSession = z.infer<typeof trainingSessions.row>;
