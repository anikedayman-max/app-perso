/**
 * Module Piano -- le parcours par niveaux.
 *
 * Tu montes de niveau en réussissant des objectifs (phrases maîtrisées,
 * techniques travaillées, minutes de Jam, morceaux repiqués), jamais selon le
 * jour de la semaine. La progression se recalcule à partir des agrégats du
 * journal (vue piano_stats) : elle est monotone, et un objectif réussi en
 * avance compte déjà quand tu arrives au niveau qui le demande.
 */
import { JAM_BY_ID, PHRASES, PHRASE_BY_ID, TECHNIQUE_BY_ID, WORKSHOP_BY_ID } from './piano-content';
import type { Mastery } from './piano-listen';
import { PIECE_BY_ID } from './piano-repertoire';
import type { PianoStat } from './piano';
import type { PianoStyle } from './piano-theory';
import { addDays } from './time';

export type Objective =
  | { kind: 'echo'; ref: string }
  | { kind: 'atelier'; ref: string }
  | { kind: 'jam'; ref: string; minutes: number }
  | { kind: 'morceau'; ref: string };

export interface PathLevel {
  n: number;
  title: string;
  /** Ce que ce niveau t'apporte, en une phrase. */
  goal: string;
  objectives: Objective[];
}

const e = (ref: string): Objective => ({ kind: 'echo', ref });
const a = (ref: string): Objective => ({ kind: 'atelier', ref });
const j = (ref: string, minutes = 5): Objective => ({ kind: 'jam', ref, minutes });
const m = (ref: string): Objective => ({ kind: 'morceau', ref });

export const PATH: PathLevel[] = [
  { n: 1, title: 'Premiers pas en Hijaz', goal: 'Le son oriental sous les doigts : le grand écart et le bourdon.', objectives: [e('hijaz-ecart'), e('hijaz-appel'), a('tech-bourdon'), j('jam-hijaz-maqsum')] },
  { n: 2, title: 'Le geste oriental', goal: 'La note écrasée, et la main gauche en arpèges pour le néo-classique.', objectives: [a('tech-ecrasee'), e('hijaz-quinte'), e('hijaz-ecrase'), e('hijaz-dialogue'), a('tech-arpeges-neo'), e('neo-montee'), j('jam-neo-am')] },
  { n: 3, title: 'Nahawand, la mélancolie', goal: 'Le mode des chansons d’amour, et la pédale bien changée.', objectives: [e('nahawand-melancolie'), e('nahawand-descente'), e('nahawand-sensible'), a('tech-pedale'), j('jam-nahawand-re'), m('mariage-d-amour'), m('gymnopedie')] },
  { n: 4, title: 'Premiers pas flamencos', goal: 'La cadence andalouse et la plainte Fa → Mi.', objectives: [a('tech-andalouse'), e('flamenco-cadence'), e('flamenco-plainte'), e('neo-respire'), j('jam-tangos'), m('entre-dos-aguas')] },
  { n: 5, title: 'Kurd et faux quarts de ton', goal: 'Changer de couleur en une touche, et tromper l’oreille.', objectives: [e('kurd-douceur'), e('kurd-retour'), e('bayati-quart'), a('tech-quart'), a('tech-modulation'), j('jam-bayati-wahda'), j('jam-kurd-baladi', 3)] },
  { n: 6, title: 'La main gauche néo-classique', goal: 'Balancier et arpèges : la base d’Einaudi et de Tiersen.', objectives: [a('tech-balancier'), e('neo-balancier'), e('neo-lumineux'), e('neo-mi-mineur'), j('jam-neo-em'), m('comptine'), m('nuvole-bianche')] },
  { n: 7, title: 'Les rythmes de l’Orient', goal: '10 temps, 6/8 et mordants : la musique qui danse.', objectives: [e('nahawand-dix'), e('kurd-balancement'), e('ajam-fete'), e('ajam-chaabi'), e('hijaz-mordant'), a('tech-mordant'), j('jam-nahawand-samai'), j('jam-chaabi', 3), a('atelier-lamma-bada'), m('lamma-bada')] },
  { n: 8, title: 'Falsetas et rumba', goal: 'Les phrases de guitare flamenca et le coup de rasgueado.', objectives: [e('flamenco-falseta'), e('flamenco-rumba'), a('tech-rasgueado'), j('jam-rumba'), m('malaguena')] },
  { n: 9, title: 'Les modes colorés', goal: 'Hijaz Kar, Nikriz, Bayati : la palette complète.', objectives: [e('hijazkar-double'), e('hijazkar-meditation'), e('nikriz-boheme'), e('hijaz-sequence'), e('bayati-priere'), j('jam-hijazkar-saidi'), j('jam-nikriz-malfuf', 3), m('misirlou')] },
  { n: 10, title: 'L’émotion néo-classique', goal: 'Ostinato, suspensions et montée en puissance.', objectives: [e('neo-ostinato'), e('neo-suspension'), e('neo-octaves'), a('tech-dynamiques'), a('tech-octaves'), j('jam-neo-fa'), m('primavera'), m('experience')] },
  { n: 11, title: 'Flamenco en 12 temps', goal: 'Le compás de la soleá et des bulerías, et le picado.', objectives: [e('flamenco-solea'), e('flamenco-bulerias'), e('flamenco-picado'), a('tech-picado'), j('jam-bulerias'), j('jam-solea'), m('orobroy')] },
  { n: 12, title: 'Voyager entre les tonalités', goal: 'Tes modes sur d’autres toniques : Sol, Ré.', objectives: [a('tech-transposer'), e('hijaz-sol-transpose'), e('nahawand-re'), e('nahawand-hijaz'), j('jam-hijaz-sol'), j('jam-kurd-chaabi'), m('hava-nagila')] },
  { n: 13, title: 'Virtuosité', goal: 'Cascades, trilles et phrases rapides.', objectives: [e('hijaz-cascade'), e('hijaz-sol-descente'), e('kurd-cascade'), e('hijazkar-serpent'), e('nikriz-danse'), e('nahawand-arpege'), a('tech-trille'), m('danza-fuego')] },
  { n: 14, title: 'Ta signature', goal: 'Taqsim, fusion Orient-Andalousie et tes morceaux réinventés.', objectives: [e('flamenco-orientale'), e('hijaz-chaabi'), a('tech-taqsim'), a('atelier-mariage'), a('atelier-ton-morceau'), j('jam-neo-dm'), m('enta-omri'), m('li-beirut')] },
];

// --------------------------------------------------------------- objectifs

export function objectiveStyle(o: Objective): PianoStyle | 'tous' {
  if (o.kind === 'echo') return PHRASE_BY_ID[o.ref]!.style;
  if (o.kind === 'jam') return JAM_BY_ID[o.ref]!.style;
  if (o.kind === 'morceau') return PIECE_BY_ID[o.ref]!.style;
  return TECHNIQUE_BY_ID[o.ref]?.style ?? 'oriental'; // ateliers morceau : orientaux
}

export function objectiveTitle(o: Objective): string {
  if (o.kind === 'echo') return PHRASE_BY_ID[o.ref]!.title;
  if (o.kind === 'jam') return JAM_BY_ID[o.ref]!.title;
  if (o.kind === 'morceau') return PIECE_BY_ID[o.ref]!.title;
  return TECHNIQUE_BY_ID[o.ref]?.title ?? WORKSHOP_BY_ID[o.ref]!.title;
}

/** Ce qu'il faut faire pour valider l'objectif. */
export function objectiveTask(o: Objective): string {
  if (o.kind === 'echo') return 'Réussir 2 fois (≥ 85) au tempo';
  if (o.kind === 'jam') return `${o.minutes} min de Jam`;
  if (o.kind === 'morceau') return 'Repiquer et travailler le morceau';
  return 'Travailler la technique';
}

export type StatIndex = Map<string, PianoStat>;
export const statIndex = (stats: PianoStat[]): StatIndex => new Map(stats.map((s) => [`${s.kind}:${s.ref}`, s]));

export interface ObjectiveStatus {
  objective: Objective;
  /** Faux si le style de l'objectif n'est pas dans ton profil. */
  required: boolean;
  done: boolean;
  /** 0-1. */
  progress: number;
  /** Détail affichable : meilleur score, minutes jouées… */
  detail: string | null;
}

export function objectiveStatus(o: Objective, idx: StatIndex, styles: PianoStyle[]): ObjectiveStatus {
  const st = objectiveStyle(o);
  const required = st === 'tous' || styles.includes(st);
  const s = idx.get(`${o.kind}:${o.ref}`);
  let done = false;
  let progress = 0;
  let detail: string | null = null;
  if (o.kind === 'echo') {
    const manual = idx.has(`valide:${o.ref}`);
    const good = s?.good ?? 0;
    done = manual || good >= 2;
    progress = done ? 1 : good >= 1 ? 0.5 : s ? 0.2 : 0;
    detail = manual ? 'validée à la main' : s ? `meilleur ${s.best ?? 0} · ${good}/2 réussites` : null;
  } else if (o.kind === 'jam') {
    const secs = s?.seconds ?? 0;
    progress = Math.min(1, secs / (o.minutes * 60));
    done = progress >= 1;
    detail = secs ? `${Math.floor(secs / 60)}/${o.minutes} min` : null;
  } else {
    done = (s?.sessions ?? 0) >= 1;
    progress = done ? 1 : 0;
  }
  return { objective: o, required, done, progress, detail };
}

// --------------------------------------------------------------- progression

export interface LevelProgress {
  level: PathLevel;
  items: ObjectiveStatus[];
  /** Tous les objectifs requis sont atteints (ou aucun n'est requis). */
  done: boolean;
  /** Aucun objectif ne correspond à tes styles : niveau passé. */
  skipped: boolean;
  /** 0-1, sur les objectifs requis. */
  fraction: number;
}

export interface PathProgress {
  levels: LevelProgress[];
  /** Index du niveau en cours (premier non terminé) ; = PATH.length quand tout est fini. */
  current: number;
  /** Numéro de niveau à afficher (1 à 14, 15 = parcours terminé). */
  levelNumber: number;
}

export function computeProgress(stats: PianoStat[], styles: PianoStyle[]): PathProgress {
  const idx = statIndex(stats);
  const levels = PATH.map((level) => {
    const items = level.objectives.map((o) => objectiveStatus(o, idx, styles));
    const req = items.filter((i) => i.required);
    const fraction = req.length ? req.reduce((s, i) => s + i.progress, 0) / req.length : 1;
    return { level, items, done: req.every((i) => i.done), skipped: req.length === 0, fraction };
  });
  const current = levels.findIndex((l) => !l.done);
  const cur = current < 0 ? PATH.length : current;
  return { levels, current: cur, levelNumber: cur + 1 };
}

// --------------------------------------------------------------- séance du moment

export interface SessionItem {
  objective: Objective;
  reason: 'niveau' | 'revision' | 'libre';
  /** Estimation en minutes. */
  minutes: number;
}

const PRIORITY: Record<Objective['kind'], number> = { atelier: 0, echo: 1, morceau: 3, jam: 4 };
const estimate = (o: Objective, st?: ObjectiveStatus) =>
  o.kind === 'jam' ? Math.max(2, Math.ceil(o.minutes * (1 - (st?.progress ?? 0)))) : o.kind === 'morceau' ? 8 : o.kind === 'atelier' ? 5 : 4;

/**
 * Ce que tu fais en t'asseyant au piano, quel que soit le jour : les
 * objectifs restants du niveau en cours (technique d'abord, puis phrases
 * commencées, nouvelles, morceau, Jam en fin de séance), plus une phrase
 * acquise à réviser si elle n'a pas été jouée depuis quelques jours.
 */
export function nextSession(progress: PathProgress, stats: PianoStat[], minutes: number, today: string): SessionItem[] {
  const slots = minutes <= 10 ? 3 : minutes <= 20 ? 4 : minutes <= 30 ? 5 : 6;
  const idx = statIndex(stats);
  const out: SessionItem[] = [];
  const lvl = progress.levels[progress.current];

  if (lvl) {
    const todo = lvl.items.filter((i) => i.required && !i.done);
    const started = (i: ObjectiveStatus) => (i.progress > 0 ? 0 : 1);
    todo.sort((x, y) => PRIORITY[x.objective.kind] - PRIORITY[y.objective.kind] || started(x) - started(y));
    const jam = todo.find((i) => i.objective.kind === 'jam');
    const others = todo.filter((i) => i !== jam);
    const room = jam ? slots - 1 : slots;
    for (const i of others.slice(0, room)) out.push({ objective: i.objective, reason: 'niveau', minutes: estimate(i.objective, i) });
    if (jam) out.push({ objective: jam.objective, reason: 'niveau', minutes: estimate(jam.objective, jam) });
  }

  // Révision espacée : une phrase acquise d'un niveau précédent, pas jouée depuis 3 jours.
  if (minutes >= 20 || !lvl) {
    const limit = addDays(today, -3);
    const reviews = progress.levels
      .slice(0, progress.current)
      .flatMap((l) => l.items)
      .filter((i) => i.required && i.done && i.objective.kind === 'echo')
      .map((i) => ({ i, last: idx.get(`echo:${i.objective.ref}`)?.last_day ?? '' }))
      .filter((r) => r.last <= limit)
      .sort((x, y) => x.last.localeCompare(y.last));
    const n = lvl ? 1 : Math.max(1, slots - 1);
    for (const r of reviews.slice(0, n)) out.push({ objective: r.i.objective, reason: 'revision', minutes: 3 });
  }

  // Parcours terminé : un Jam libre, le moins joué.
  if (!lvl) {
    const jams = progress.levels.flatMap((l) => l.items).filter((i) => i.required && i.objective.kind === 'jam');
    const least = jams.sort((x, y) => (idx.get(`jam:${x.objective.ref}`)?.seconds ?? 0) - (idx.get(`jam:${y.objective.ref}`)?.seconds ?? 0))[0];
    if (least) out.push({ objective: { kind: 'jam', ref: least.objective.ref, minutes: 10 }, reason: 'libre', minutes: 10 });
  }
  return out;
}

/** Maîtrise de chaque phrase Écho d'après les agrégats. */
export function phraseMastery(stats: PianoStat[]): Record<string, Mastery> {
  const idx = statIndex(stats);
  return Object.fromEntries(
    PHRASES.map((p) => {
      const s = idx.get(`echo:${p.id}`);
      const m: Mastery = idx.has(`valide:${p.id}`) || (s?.good ?? 0) >= 2 ? 'acquis' : s ? 'en_cours' : 'nouveau';
      return [p.id, m];
    }),
  );
}

/** Niveau du parcours qui introduit un exercice (badge « Niv. N » dans les listes). */
export const LEVEL_OF: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  for (const l of PATH) for (const o of l.objectives) out[`${o.kind}:${o.ref}`] ??= l.n;
  return out;
})();
