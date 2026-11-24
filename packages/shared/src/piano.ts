import { z } from 'zod';
import { defineTable } from './base';
import { STYLES } from './piano-theory';

const isoTs = z.iso.datetime({ offset: true });

/**
 * Types d'entrée du journal :
 *  echo    tentative Écho (score, tempo)
 *  jam     session Jam (durée)
 *  atelier technique ou atelier morceau travaillé
 *  morceau morceau célèbre travaillé (onglet Morceaux)
 *  valide  phrase Écho validée à la main (quand le micro décroche)
 */
export const PIANO_KINDS = ['echo', 'jam', 'atelier', 'morceau', 'valide'] as const;
export type PianoKind = (typeof PIANO_KINDS)[number];
export const PIANO_KIND_LABELS: Record<PianoKind, string> = { echo: 'Écho', jam: 'Jam', atelier: 'Atelier', morceau: 'Morceau', valide: 'Validé' };

export const NOTE_NAME_OPTIONS = ['solfege', 'lettres', 'aucun'] as const;

export const pianoProfile = defineTable({
  updated_at: isoTs,
  styles: z.array(z.enum(STYLES)).min(1),
  /** Durée habituelle d'une séance : nombre d'exercices proposés. */
  minutes_per_session: z.number().int().min(10).max(90),
  note_names: z.enum(NOTE_NAME_OPTIONS),
  /** Écho : une note juste à l'octave près compte comme juste. */
  octave_free: z.boolean(),
});
export type PianoProfile = z.infer<typeof pianoProfile.row>;

/** Journal : une ligne par exercice travaillé. */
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

/**
 * Vue piano_stats : le journal agrégé par (kind, ref), quelques dizaines de
 * lignes quelle que soit l'ancienneté. La progression par niveaux se calcule
 * dessus : elle ne dépend que de ce qui a été réussi, jamais du calendrier.
 */
export const pianoStat = z.object({
  kind: z.enum(PIANO_KINDS),
  ref: z.string(),
  sessions: z.number().int(),
  best: z.number().int().nullable(),
  /** Tentatives Écho réussies : score ≥ 85 à au moins 90 % du tempo. */
  good: z.number().int(),
  seconds: z.number().int(),
  last_day: z.iso.date(),
});
export type PianoStat = z.infer<typeof pianoStat>;
