import { z } from 'zod';
import { defineTable } from './base';
import { PIANO_REFS } from './piano-content';
import { STYLES, modeIds } from './piano-theory';

const isoTs = z.iso.datetime({ offset: true });

export const PIANO_KINDS = ['echo', 'jam', 'atelier'] as const;
export type PianoKind = (typeof PIANO_KINDS)[number];
export const PIANO_KIND_LABELS: Record<PianoKind, string> = { echo: 'Écho', jam: 'Jam', atelier: 'Atelier' };

export const NOTE_NAME_OPTIONS = ['solfege', 'lettres', 'aucun'] as const;

export const pianoProfile = defineTable({
  updated_at: isoTs,
  /** 1 Fondation, 2 Couleur, 3 Virtuose. */
  level: z.number().int().min(1).max(3),
  styles: z.array(z.enum(STYLES)).min(1),
  minutes_per_session: z.number().int().min(10).max(90),
  days_per_week: z.number().int().min(1).max(7),
  note_names: z.enum(NOTE_NAME_OPTIONS),
  /** Écho : une note juste à l'octave près compte comme juste. */
  octave_free: z.boolean(),
  /** Morceaux joués, envies, difficultés : texte libre lu par l'agent. */
  notes: z.string().max(1000),
});
export type PianoProfile = z.infer<typeof pianoProfile.row>;

/** Journal : une ligne par exercice travaillé (tentative Écho, session Jam, atelier fait). */
export const pianoLog = defineTable({
  day: z.iso.date(),
  kind: z.enum(PIANO_KINDS),
  ref: z.string().min(1).max(60),
  /** Écho : score 0-100. */
  score: z.number().int().min(0).max(100).nullable(),
  /** Écho : tempo joué, en % du tempo de la phrase. */
  tempo_pct: z.number().int().min(25).max(150).nullable(),
  duration_s: z.number().int().min(0).max(4 * 3600),
});
export type PianoLog = z.infer<typeof pianoLog.row>;

const refOk = (v: { kind: PianoKind; ref: string }) => (PIANO_REFS[v.kind] as string[]).includes(v.ref);

export const pianoPlanItem = z
  .object({
    kind: z.enum(PIANO_KINDS),
    ref: z.string(),
    minutes: z.number().int().min(1).max(60),
    /** Consigne du coach pour cet exercice (facultatif). */
    note: z.string().max(200).optional(),
  })
  .refine(refOk, { message: 'référence inconnue pour ce type (voir le catalogue)' });
export type PianoPlanItem = z.infer<typeof pianoPlanItem>;

export const pianoPlanDay = z.object({
  day: z.iso.date(),
  rest: z.boolean(),
  title: z.string().max(60),
  items: z.array(pianoPlanItem).max(8),
});
export type PianoPlanDay = z.infer<typeof pianoPlanDay>;

export const pianoPlans = defineTable({
  week_start: z.iso.date(),
  /** Mode travaillé en profondeur cette semaine. */
  theme: z.enum(modeIds as [string, ...string[]]),
  summary: z.string(),
  coach_note: z.string().nullable(),
  days: z.array(pianoPlanDay),
  model: z.string(),
});
export type PianoPlan = z.infer<typeof pianoPlans.row>;

/** Ce que dépose l'agent hebdomadaire (validé par le worker piano). */
export const pianoPlanOutput = z.object({
  week_start: z.iso.date(),
  theme: z.enum(modeIds as [string, ...string[]]),
  summary: z.string().min(1).max(600),
  coach_note: z.string().max(1200).nullable().default(null),
  days: z.array(pianoPlanDay).length(7),
});
export type PianoPlanOutput = z.infer<typeof pianoPlanOutput>;
