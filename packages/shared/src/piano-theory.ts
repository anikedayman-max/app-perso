/**
 * Module Piano -- théorie "sans théorie" : modes (maqamat jouables au piano,
 * phrygien flamenco, mineur néo-classique), rythmes, noms de notes en
 * solfège et notation texte des phrases. Pur TypeScript, aucune dépendance :
 * consommé par le hub (lecture, affichage, scoring) et le worker piano
 * (validation de l'agent).
 *
 * Convention MIDI : Do4 (C4) = 60, La4 = 440 Hz = 69.
 */

// --------------------------------------------------------------- notes

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11] as const;
const SOLFEGE: Record<string, string> = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

/** Orthographe par défaut d'une classe de hauteur (contexte oriental : Mi♭, Fa♯, Si♭). */
const DEFAULT_SPELL: [letter: number, acc: number][] = [
  [0, 0], [0, 1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0],
];

export type NoteNames = 'solfege' | 'lettres' | 'aucun';

const accSign = (acc: number) => (acc > 0 ? '♯'.repeat(acc) : acc < 0 ? '♭'.repeat(-acc) : '');

/** "C4", "Eb4", "F#3", "Db5" -> numéro MIDI. Lève une erreur si invalide. */
export function noteToMidi(name: string): number {
  const m = /^([A-Ga-g])(#{1,2}|b{1,2})?(-?\d)$/.exec(name.trim());
  if (!m) throw new Error(`note invalide : ${name}`);
  const letter = LETTERS.indexOf(m[1]!.toUpperCase() as (typeof LETTERS)[number]);
  const acc = m[2] ? (m[2][0] === '#' ? m[2].length : -m[2].length) : 0;
  return (Number(m[3]) + 1) * 12 + LETTER_PC[letter]! + acc;
}

export const midiToFreq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const freqToMidi = (f: number) => 69 + 12 * Math.log2(f / 440);
export const pc = (midi: number) => ((midi % 12) + 12) % 12;
export const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(pc(midi));

/** Orthographe [indice de lettre, altération] d'une classe de hauteur. */
export type Spelling = Map<number, [number, number]>;

/** Nom affichable d'une note. `spelling` (issu d'un mode) prime sur l'orthographe par défaut. */
export function noteLabel(midi: number, names: NoteNames = 'solfege', opts: { spelling?: Spelling; octave?: boolean } = {}): string {
  if (names === 'aucun') return '';
  const [li, acc] = opts.spelling?.get(pc(midi)) ?? DEFAULT_SPELL[pc(midi)]!;
  const letter = LETTERS[li]!;
  const base = names === 'solfege' ? SOLFEGE[letter]! : letter;
  if (!opts.octave) return base + accSign(acc);
  // L'octave suit la lettre (Si♯3 = Do4) : on la recalcule depuis la hauteur écrite.
  const octave = Math.floor((midi - LETTER_PC[li]! - acc) / 12) - 1;
  return `${base}${accSign(acc)}${octave}`;
}

// --------------------------------------------------------------- modes

export const STYLES = ['oriental', 'flamenco', 'neoclassique'] as const;
export type PianoStyle = (typeof STYLES)[number];
export const STYLE_LABELS: Record<PianoStyle, string> = { oriental: 'Oriental', flamenco: 'Flamenco', neoclassique: 'Néo-classique' };

export interface PianoMode {
  id: string;
  name: string;
  /** Autres noms courants. */
  aka?: string;
  style: PianoStyle;
  /** Intervalles depuis la tonique, en demi-tons (7 notes). */
  intervals: number[];
  /** Tonique conseillée (MIDI) : une position confortable au piano. */
  root: number;
  /** Degrés d'appui (0 = tonique) : notes "fortes" allumées en Jam. */
  strong: number[];
  /** Le caractère en une phrase. */
  feel: string;
  /** Comment le trouver sous les doigts, sans théorie. */
  shape: string;
  /** Mode approché : le piano n'a pas de quart de ton. */
  approx?: string;
}

export const MODES: PianoMode[] = [
  {
    id: 'hijaz',
    name: 'Hijaz',
    aka: 'Hedjaz, phrygien dominant',
    style: 'oriental',
    intervals: [0, 1, 4, 5, 7, 8, 10],
    root: 62,
    strong: [0, 3],
    feel: 'Le son "oriental" par excellence : tendu, chaud, un peu désertique.',
    shape: 'Sur Ré : Ré, Mi♭, Fa♯, Sol, La, Si♭, Do. Tout tient dans le grand écart Mi♭ → Fa♯ : c’est lui qui fait l’Orient.',
  },
  {
    id: 'nahawand',
    name: 'Nahawand',
    aka: 'Mineur harmonique',
    style: 'oriental',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    root: 60,
    strong: [0, 4],
    feel: 'Mélancolique et romantique : le mode des grandes chansons d’amour.',
    shape: 'Sur Do : Do, Ré, Mi♭, Fa, Sol, La♭, Si. En montant, le Si tire vers le Do ; en redescendant, on peut le remplacer par Si♭.',
  },
  {
    id: 'kurd',
    name: 'Kurd',
    aka: 'Phrygien',
    style: 'oriental',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    root: 62,
    strong: [0, 3],
    feel: 'Sombre et doux à la fois, sans la tension du Hijaz.',
    shape: 'Sur Ré : Ré, Mi♭, Fa, Sol, La, Si♭, Do. C’est le Hijaz avec un Fa naturel : passe de l’un à l’autre pour sentir la différence.',
  },
  {
    id: 'bayati',
    name: 'Bayati (approché)',
    style: 'oriental',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    root: 62,
    strong: [0, 3],
    feel: 'Le mode le plus joué du monde arabe, intime et chantant.',
    shape: 'Sur Ré : Ré, Mi (écrasé avec Mi♭), Fa, Sol, La, Si♭, Do. Sa 2e note est un quart de ton : on la simule en écrasant Mi♭ et Mi.',
    approx: 'Le vrai Mi du Bayati est entre Mi♭ et Mi. Au piano, écrase les deux touches presque ensemble, ou fais un aller-retour très rapide.',
  },
  {
    id: 'nikriz',
    name: 'Nikriz',
    style: 'oriental',
    intervals: [0, 2, 3, 6, 7, 9, 10],
    root: 60,
    strong: [0, 4],
    feel: 'Mystérieux, un peu bohème, entre Balkans et Orient.',
    shape: 'Sur Do : Do, Ré, Mi♭, Fa♯, Sol, La, Si♭. L’écart Mi♭ → Fa♯ est déplacé plus haut que dans le Hijaz.',
  },
  {
    id: 'hijazkar',
    name: 'Hijaz Kar',
    aka: 'Double harmonique',
    style: 'oriental',
    intervals: [0, 1, 4, 5, 7, 8, 11],
    root: 60,
    strong: [0, 4],
    feel: 'Deux fois le grand écart : spectaculaire, très "Mille et une nuits".',
    shape: 'Sur Do : Do, Ré♭, Mi, Fa, Sol, La♭, Si. Deux blocs identiques : Do-Ré♭-Mi-Fa puis Sol-La♭-Si-Do.',
  },
  {
    id: 'ajam',
    name: 'Ajam',
    aka: 'Majeur',
    style: 'oriental',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    root: 60,
    strong: [0, 4],
    feel: 'Lumineux et festif : mariages, chaâbi joyeux.',
    shape: 'Sur Do : toutes les touches blanches. La couleur orientale vient alors des ornements et du rythme.',
  },
  {
    id: 'flamenco',
    name: 'Phrygien flamenco',
    aka: 'Mode de Mi',
    style: 'flamenco',
    intervals: [0, 1, 4, 5, 7, 8, 10],
    root: 64,
    strong: [0, 3],
    feel: 'Le cœur du flamenco. Mêmes écarts que le Hijaz : c’est le pont direct entre la musique arabe et l’Andalousie.',
    shape: 'Sur Mi : Mi, Fa, Sol♯, La, Si, Do, Ré (et Sol naturel quand l’accord de Sol passe). Fais tourner La mineur, Sol, Fa, Mi majeur : la mélodie vit dans ces notes.',
  },
  {
    id: 'mineur',
    name: 'Mineur naturel',
    aka: 'Éolien',
    style: 'neoclassique',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    root: 69,
    strong: [0, 2, 4],
    feel: 'Le terrain d’Einaudi et de Pamart : simple, ouvert, émouvant.',
    shape: 'Sur La : toutes les touches blanches en partant du La. La main gauche fait tout le travail en arpèges.',
  },
  {
    id: 'majeur',
    name: 'Majeur',
    aka: 'Ionien',
    style: 'neoclassique',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    root: 65,
    strong: [0, 2, 4],
    feel: 'Lumineux et nostalgique à la fois quand il passe par l’accord mineur (I, V, vi, IV).',
    shape: 'Sur Fa : Fa, Sol, La, Si♭, Do, Ré, Mi. Une seule touche noire : le Si♭.',
  },
];

export const MODE_BY_ID: Record<string, PianoMode> = Object.fromEntries(MODES.map((m) => [m.id, m]));
export const modeIds = MODES.map((m) => m.id);

/** Notes (MIDI) d'un mode entre `lo` et `hi` inclus, pour une tonique donnée. */
export function modeNotes(mode: PianoMode, root: number, lo: number, hi: number): number[] {
  const pcs = new Set(mode.intervals.map((i) => pc(root + i)));
  const out: number[] = [];
  for (let n = lo; n <= hi; n++) if (pcs.has(pc(n))) out.push(n);
  return out;
}

/** Degré (0-6) d'une note dans le mode, ou -1 si hors mode. */
export function degreeOf(mode: PianoMode, root: number, midi: number): number {
  return mode.intervals.indexOf(pc(midi - root));
}

/** Orthographe correcte d'un mode heptatonique : une lettre par degré (Sol♯ et pas La♭ en Mi phrygien). */
export function modeSpelling(mode: PianoMode, root: number): Spelling {
  const [rootLetter, rootAcc] = DEFAULT_SPELL[pc(root)]!;
  // Une tonique noire s'écrit avec la lettre la plus naturelle pour le mode : Ré♭ plutôt que Do♯.
  const map: Spelling = new Map();
  mode.intervals.forEach((iv, deg) => {
    const li = (rootLetter + deg) % 7;
    const natural = LETTER_PC[li]!;
    const target = pc(root + iv);
    let acc = target - natural;
    if (acc > 6) acc -= 12;
    if (acc < -6) acc += 12;
    map.set(target, [li, deg === 0 ? rootAcc : acc]);
  });
  return map;
}

// --------------------------------------------------------------- rythmes

export type Kit = 'darbouka' | 'palmas' | 'aucun';

export interface PianoRhythm {
  id: string;
  name: string;
  style: PianoStyle;
  kit: Kit;
  /** Un caractère par pas : D grave (dum / cajón), T aigu (tak / palma forte), k fantôme, . silence. */
  pattern: string;
  /** Pas par temps (2 = croches, 4 = doubles). */
  stepsPerBeat: number;
  bpm: number;
  /** Comment le compter, à voix haute. */
  count: string;
  /** Mesure affichée. */
  meter: string;
}

export const RHYTHMS: PianoRhythm[] = [
  { id: 'maqsum', name: 'Maqsum', style: 'oriental', kit: 'darbouka', pattern: 'DT.TD.T.DTkTD.Tk', stepsPerBeat: 2, bpm: 100, meter: '4/4', count: 'DOUM-tak . tak-DOUM . tak .' },
  { id: 'baladi', name: 'Baladi', style: 'oriental', kit: 'darbouka', pattern: 'DD.TD.T.DDkTD.Tk', stepsPerBeat: 2, bpm: 96, meter: '4/4', count: 'DOUM-DOUM . tak-DOUM . tak .' },
  { id: 'saidi', name: 'Saïdi', style: 'oriental', kit: 'darbouka', pattern: 'DT.DD.T.DTkDD.Tk', stepsPerBeat: 2, bpm: 108, meter: '4/4', count: 'DOUM-tak . DOUM-DOUM . tak .' },
  { id: 'malfuf', name: 'Malfuf', style: 'oriental', kit: 'darbouka', pattern: 'D..T..T.D.kT.kT.', stepsPerBeat: 4, bpm: 104, meter: '2/4', count: 'DOUM . . tak . . tak .' },
  { id: 'samai', name: 'Samai thaqil (10/8)', style: 'oriental', kit: 'darbouka', pattern: 'D..T.DDT..', stepsPerBeat: 2, bpm: 132, meter: '10/8', count: 'DOUM . . tak . DOUM-DOUM-tak . .' },
  { id: 'chaabi', name: 'Chaâbi (6/8)', style: 'oriental', kit: 'darbouka', pattern: 'D.kT.kD.TTkT', stepsPerBeat: 3, bpm: 72, meter: '6/8', count: 'DOUM . ka tak . ka (×2)' },
  { id: 'wahda', name: 'Wahda', style: 'oriental', kit: 'darbouka', pattern: 'D...T.k.D.k.T.kk', stepsPerBeat: 4, bpm: 84, meter: '4/4', count: 'DOUM . . . tak . ka .' },
  { id: 'tangos', name: 'Tangos', style: 'flamenco', kit: 'palmas', pattern: 'D.kTkTkTD.kTkTkT', stepsPerBeat: 2, bpm: 104, meter: '4/4', count: '(1) 2 3 4 : le 1 est silencieux, on frappe 2, 3, 4' },
  { id: 'rumba', name: 'Rumba', style: 'flamenco', kit: 'palmas', pattern: 'D..T..T.k.T.T.k.', stepsPerBeat: 4, bpm: 96, meter: '4/4', count: 'UN . . deux . . trois . (tresillo)' },
  { id: 'bulerias', name: 'Bulerías (12)', style: 'flamenco', kit: 'palmas', pattern: 'DkkTkkDkTkTk', stepsPerBeat: 1, bpm: 200, meter: '12 temps', count: '12 1 2 3 4 5 6 7 8 9 10 11 : accents sur 12, 3, 6, 8, 10' },
  { id: 'solea', name: 'Soleá (12)', style: 'flamenco', kit: 'palmas', pattern: 'kkTkkTkTkTkD', stepsPerBeat: 1, bpm: 150, meter: '12 temps', count: '1 2 3 4 5 6 7 8 9 10 11 12 : accents sur 3, 6, 8, 10, 12' },
  { id: 'libre', name: 'Sans percussion', style: 'neoclassique', kit: 'aucun', pattern: '........', stepsPerBeat: 2, bpm: 72, meter: '4/4', count: 'Laisse respirer : la main gauche donne le temps.' },
];

export const RHYTHM_BY_ID: Record<string, PianoRhythm> = Object.fromEntries(RHYTHMS.map((r) => [r.id, r]));
export const rhythmBeats = (r: PianoRhythm) => r.pattern.length / r.stepsPerBeat;

// --------------------------------------------------------------- notation

/**
 * Une note jouée. Temps en temps (noires) depuis le début de la phrase.
 * grace : appoggiature écrasée (jouée juste avant la note suivante) ;
 * orn : note d'ornement (trille, mordant, accord roulé) ;
 * ni l'une ni l'autre n'est exigée au scoring : le micro ne les voit pas toujours.
 */
export interface PNote {
  midi: number;
  start: number;
  dur: number;
  vel: number;
  hand: 'r' | 'l';
  grace?: boolean;
  orn?: boolean;
}

/** Décalage d'une note d'ornement ou d'un arpège roulé, en temps (indépendant de l'écriture). */
const ORN_STEP = 0.125;
const ROLL_STEP = 0.06;

/**
 * Notation texte d'une phrase (une main), séparée par des espaces :
 *   D4:1        note (nom anglais + octave) d'une durée d'un temps
 *   D4          même durée que la précédente
 *   r:1         silence
 *   ~Eb4        note écrasée, jouée juste avant la note suivante
 *   !D4 / _D4   accent / note douce
 *   [D3 A3]:2   accord plaqué
 *   {E3 B3 E4}:2 accord roulé (du grave à l'aigu, façon rasgueado)
 *   tr(D4,Eb4):2 trille : alternance rapide sur toute la durée
 *   mo(D4,Eb4):1 mordant : D-Eb-D rapide puis D tenu
 */
export function parsePhrase(src: string, hand: 'r' | 'l' = 'r'): PNote[] {
  const out: PNote[] = [];
  const tokens = src.match(/(\[[^\]]*\]|\{[^}]*\}|\w+\([^)]*\))(:[\d.]+)?|\S+/g) ?? [];
  let t = 0;
  let lastDur = 1;
  let pendingGrace: number[] = [];

  const durOf = (tok: string) => {
    const m = /:([\d.]+)$/.exec(tok);
    if (m) {
      const d = Number(m[1]);
      if (!(d > 0)) throw new Error(`durée invalide : ${tok}`);
      lastDur = d;
    }
    return lastDur;
  };
  const flushGrace = () => {
    pendingGrace.forEach((g, i) => out.push({ midi: g, start: Math.max(0, t - ORN_STEP * (pendingGrace.length - i) * 0.5), dur: ORN_STEP * 0.5, vel: 0.55, hand, grace: true }));
    pendingGrace = [];
  };

  for (const raw of tokens) {
    let tok = raw;
    if (tok.startsWith('~')) {
      pendingGrace.push(noteToMidi(tok.slice(1)));
      continue;
    }
    let vel = 0.75;
    if (tok.startsWith('!')) {
      vel = 1;
      tok = tok.slice(1);
    } else if (tok.startsWith('_')) {
      vel = 0.5;
      tok = tok.slice(1);
    }
    const dur = durOf(tok);
    const body = tok.replace(/:[\d.]+$/, '');

    if (body === 'r') {
      if (pendingGrace.length) throw new Error('une note écrasée doit précéder une note');
      t += dur;
      continue;
    }
    flushGrace();

    if (body.startsWith('[') || body.startsWith('{')) {
      const notes = body.slice(1, -1).trim().split(/\s+/).map(noteToMidi);
      if (notes.length < 2) throw new Error(`accord à une note : ${raw}`);
      const rolled = body.startsWith('{');
      notes.forEach((n, i) => out.push({ midi: n, start: t + (rolled ? i * ROLL_STEP : 0), dur: dur - (rolled ? i * ROLL_STEP : 0), vel, hand, orn: rolled && i > 0 }));
    } else if (/^(tr|mo)\(/.test(body)) {
      const [a, b] = body.slice(3, -1).split(',').map((s) => noteToMidi(s));
      if (a === undefined || b === undefined) throw new Error(`ornement invalide : ${raw}`);
      if (body.startsWith('tr')) {
        const n = Math.max(2, Math.round(dur / ORN_STEP));
        for (let i = 0; i < n; i++) out.push({ midi: i % 2 ? b : a, start: t + i * ORN_STEP, dur: ORN_STEP, vel: i === 0 ? vel : vel * 0.8, hand, orn: i > 0 });
      } else {
        out.push({ midi: a, start: t, dur: ORN_STEP, vel, hand });
        out.push({ midi: b, start: t + ORN_STEP, dur: ORN_STEP, vel: vel * 0.8, hand, orn: true });
        out.push({ midi: a, start: t + 2 * ORN_STEP, dur: Math.max(ORN_STEP, dur - 2 * ORN_STEP), vel: vel * 0.9, hand, orn: true });
      }
    } else {
      out.push({ midi: noteToMidi(body), start: t, dur, vel, hand });
    }
    t += dur;
  }
  if (pendingGrace.length) throw new Error('note écrasée en fin de phrase');
  return out;
}

/** Durée totale (temps) d'une liste de notes. */
export const phraseBeats = (notes: PNote[]) => notes.reduce((m, n) => Math.max(m, n.start + n.dur), 0);

/** Notes exigées au scoring : main droite, sans les ornements ni les notes écrasées. */
export const scoringTargets = (notes: PNote[]) => notes.filter((n) => n.hand === 'r' && !n.grace && !n.orn).sort((a, b) => a.start - b.start);

// --------------------------------------------------------------- générateur de motifs

/** PRNG déterministe (mulberry32) : un même seed rejoue le même motif. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CELLS = [[1], [0.5, 0.5], [0.5, 0.5], [0.75, 0.25], [0.25, 0.25, 0.5], [1.5, 0.5]];

/**
 * Motif "question" du mode Dialogue : une petite phrase dans le mode, qui part
 * d'une note d'appui, avance surtout par degrés voisins et se pose sur un appui.
 * Pas d'aléatoire pur : de vraies règles de phrasé.
 */
export function generateMotif(mode: PianoMode, root: number, beats: number, seed: number): PNote[] {
  const rand = rng(seed);
  const scale = modeNotes(mode, root, root - 3, root + 16);
  const idxOf = (m: number) => scale.indexOf(m);
  const strongNotes = scale.filter((n) => mode.strong.includes(degreeOf(mode, root, n)));
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]!;

  const durs: number[] = [];
  let sum = 0;
  while (sum < beats - 1) {
    const cell = pick(CELLS);
    if (sum + cell.reduce((a, b) => a + b, 0) > beats - 1) break;
    durs.push(...cell);
    sum += cell.reduce((a, b) => a + b, 0);
  }
  durs.push(beats - sum); // note finale tenue

  let i = idxOf(pick(strongNotes.filter((n) => n >= root && n <= root + 7)) ?? root);
  if (i < 0) i = idxOf(root);
  let dir = rand() < 0.5 ? 1 : -1;
  const out: PNote[] = [];
  let t = 0;
  durs.forEach((d, k) => {
    const last = k === durs.length - 1;
    if (last) {
      // Se poser sur l'appui le plus proche.
      const cur = scale[i]!;
      const target = strongNotes.reduce((b, n) => (Math.abs(n - cur) < Math.abs(b - cur) ? n : b), strongNotes[0]!);
      if (rand() < 0.5 && Math.abs(target - cur) > 0) {
        const lead = scale[idxOf(target) + (target > cur ? -1 : 1)];
        if (lead !== undefined) out.push({ midi: lead, start: Math.max(0, t - 0.06), dur: 0.06, vel: 0.5, hand: 'r', grace: true });
      }
      out.push({ midi: target, start: t, dur: d, vel: 0.8, hand: 'r' });
    } else {
      out.push({ midi: scale[i]!, start: t, dur: d, vel: k === 0 ? 0.9 : 0.72, hand: 'r' });
      const r = rand();
      const step = r < 0.7 ? 1 : r < 0.9 ? 2 : 3;
      if (rand() < 0.25) dir = -dir;
      let ni = i + dir * step;
      if (ni < 1 || ni > scale.length - 2) {
        dir = -dir;
        ni = i + dir * step;
      }
      i = Math.min(scale.length - 1, Math.max(0, ni));
    }
    t += d;
  });
  return out;
}
