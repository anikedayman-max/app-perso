/**
 * Module Piano -- écoute au micro et notation d'une tentative Écho.
 * Fonctions pures (testées) ; le hub leur fournit les échantillons du micro.
 *
 * Limite assumée : détection MONOPHONIQUE (une note à la fois). Le micro de
 * l'iPhone et Web Audio suffisent pour une mélodie de main droite ; les
 * accords ne sont pas notés (Safari n'expose pas le MIDI, cf. module).
 */
import { freqToMidi, pc, type PNote } from './piano-theory';

// --------------------------------------------------------------- hauteur (YIN)

export interface PitchFrame {
  /** Instant (s) de la trame. */
  t: number;
  rms: number;
  /** Fréquence fondamentale estimée, ou null si le son n'est pas périodique. */
  freq: number | null;
  /** 0-1 : confiance de l'estimation (1 - apériodicité YIN). */
  clarity: number;
}

export function rms(buf: Float32Array): number {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i]! * buf[i]!;
  return Math.sqrt(s / buf.length);
}

/**
 * YIN (de Cheveigné & Kawahara, 2002), étapes 2 à 5. Coût O(W × τmax) :
 * ~1 ms pour 2048 échantillons sur un iPhone récent, appelé ~40 fois/s.
 * Plage utile : 50 Hz (Sol1) à 2,1 kHz (Do7).
 */
export function detectPitch(buf: Float32Array, sampleRate: number, threshold = 0.15): { freq: number; clarity: number } | null {
  const W = Math.floor(buf.length / 2);
  const tauMin = Math.max(2, Math.floor(sampleRate / 2100));
  const tauMax = Math.min(W - 1, Math.floor(sampleRate / 50));
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const x = buf[i]! - buf[i + tau]!;
      s += x * x;
    }
    d[tau] = s;
  }
  // Différence normalisée cumulée.
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    running += d[tau]!;
    cmnd[tau] = running > 0 ? (d[tau]! * tau) / running : 1;
  }
  // Premier minimum sous le seuil ; sinon le minimum absolu (moins sûr).
  let best = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmnd[tau]! < threshold) {
      while (tau + 1 <= tauMax && cmnd[tau + 1]! < cmnd[tau]!) tau++;
      best = tau;
      break;
    }
  }
  if (best < 0) {
    let min = Infinity;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (cmnd[tau]! < min) {
        min = cmnd[tau]!;
        best = tau;
      }
    }
    if (min > 0.35) return null;
  }
  // Interpolation parabolique autour du minimum.
  let tauEst = best;
  if (best > 1 && best < tauMax) {
    const a = cmnd[best - 1]!;
    const b = cmnd[best]!;
    const c = cmnd[best + 1]!;
    const den = a + c - 2 * b;
    if (den !== 0) tauEst = best + (a - c) / (2 * den);
  }
  return { freq: sampleRate / tauEst, clarity: Math.max(0, Math.min(1, 1 - cmnd[best]!)) };
}

// --------------------------------------------------------------- segmentation

export interface HeardNote {
  midi: number;
  /** Instant d'attaque (s). */
  t: number;
}

export interface SegmenterOptions {
  /** Niveau RMS minimal d'une note (réglage "sensibilité"). */
  minRms: number;
  /** Confiance YIN minimale. */
  minClarity: number;
  /** Trames consécutives de même hauteur avant de confirmer une note. */
  stableFrames: number;
  /** Rapport RMS au-dessus duquel une même note est considérée comme refrappée. */
  reattack: number;
}

export const DEFAULT_SEGMENTER: SegmenterOptions = { minRms: 0.012, minClarity: 0.8, stableFrames: 2, reattack: 1.7 };

/**
 * Transforme le flux de trames en notes jouées. Gère trois cas d'attaque :
 * silence -> note, changement de hauteur (legato), même note refrappée (saut
 * d'énergie). Ignore les sauts d'octave pendant la résonance d'une note
 * (le piano y est sujet) et les débuts de note instables.
 */
export class Segmenter {
  private opts: SegmenterOptions;
  private current: { midi: number; peak: number } | null = null;
  private candidate: { midi: number; t: number; n: number } | null = null;
  private lastRms = 0;
  private quiet = 0;
  readonly notes: HeardNote[] = [];

  constructor(opts: Partial<SegmenterOptions> = {}) {
    this.opts = { ...DEFAULT_SEGMENTER, ...opts };
  }

  /** Ajoute une trame ; renvoie la note confirmée par cette trame, s'il y en a une. */
  push(f: PitchFrame): HeardNote | null {
    const o = this.opts;
    const loud = f.rms >= o.minRms;
    const midi = f.freq && f.clarity >= o.minClarity ? Math.round(freqToMidi(f.freq)) : null;
    const jump = this.lastRms > 0 && f.rms > this.lastRms * o.reattack && f.rms > o.minRms * 2;
    this.lastRms = f.rms;

    if (!loud) {
      if (++this.quiet >= 2) this.current = null;
      this.candidate = null;
      return null;
    }
    this.quiet = 0;
    if (midi === null) return null;

    if (this.current) {
      const same = midi === this.current.midi;
      const octaveGhost = Math.abs(midi - this.current.midi) === 12 && !jump;
      if ((same || octaveGhost) && !jump) {
        this.current.peak = Math.max(this.current.peak, f.rms);
        this.candidate = null;
        return null;
      }
      if (same && jump) return this.confirm(midi, f.t, f.rms);
    }
    // Nouvelle hauteur : à confirmer sur plusieurs trames.
    if (this.candidate && this.candidate.midi === midi) this.candidate.n++;
    else this.candidate = { midi, t: f.t, n: 1 };
    if (this.candidate.n >= o.stableFrames) return this.confirm(midi, this.candidate.t, f.rms);
    return null;
  }

  private confirm(midi: number, t: number, level: number): HeardNote {
    const note = { midi, t };
    this.notes.push(note);
    this.current = { midi, peak: level };
    this.candidate = null;
    return note;
  }

  /** Temps écoulé depuis la dernière attaque (s), pour arrêter l'écoute après un silence. */
  sinceLast(now: number): number {
    const last = this.notes[this.notes.length - 1];
    return last ? now - last.t : Infinity;
  }
}

// --------------------------------------------------------------- notation

export type StepStatus = 'ok' | 'octave' | 'wrong' | 'missed';

export interface AttemptStep {
  target: number;
  played: number | null;
  status: StepStatus;
}

export interface AttemptScore {
  /** 0-100, arrondi. */
  score: number;
  /** 0-1 : justesse des notes. */
  pitch: number;
  /** 0-1 : régularité du rythme, ou null si trop peu de notes justes. */
  rhythm: number | null;
  steps: AttemptStep[];
  /** Notes jouées en trop. */
  extra: number;
}

/**
 * Aligne les notes jouées sur la phrase (distance d'édition pondérée), puis
 * note la justesse et le rythme. Une note en trop coûte peu : le micro
 * entend parfois une résonance ou un ornement non écrit.
 */
export function scoreAttempt(targets: PNote[], played: HeardNote[], opts: { octaveFree: boolean }): AttemptScore {
  const T = targets.map((n) => n.midi);
  const P = played.map((n) => n.midi);
  const n = T.length;
  const m = P.length;
  const INS = 0.4;
  const DEL = 1;
  const sub = (a: number, b: number) => (a === b ? 0 : pc(a) === pc(b) ? (opts.octaveFree ? 0 : 0.5) : 1);

  const D: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) D[i]![0] = i * DEL;
  for (let j = 1; j <= m; j++) D[0]![j] = j * INS;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      D[i]![j] = Math.min(D[i - 1]![j - 1]! + sub(T[i - 1]!, P[j - 1]!), D[i - 1]![j]! + DEL, D[i]![j - 1]! + INS);

  // Remontée du chemin.
  const steps: AttemptStep[] = [];
  const pairs: [ti: number, pj: number][] = [];
  let extra = 0;
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i]![j] === D[i - 1]![j - 1]! + sub(T[i - 1]!, P[j - 1]!)) {
      const a = T[i - 1]!;
      const b = P[j - 1]!;
      const status: StepStatus = a === b ? 'ok' : pc(a) === pc(b) ? (opts.octaveFree ? 'ok' : 'octave') : 'wrong';
      steps.push({ target: a, played: b, status });
      if (status !== 'wrong') pairs.push([i - 1, j - 1]);
      i--;
      j--;
    } else if (i > 0 && D[i]![j] === D[i - 1]![j]! + DEL) {
      steps.push({ target: T[i - 1]!, played: null, status: 'missed' });
      i--;
    } else {
      extra++;
      j--;
    }
  }
  steps.reverse();
  pairs.reverse();

  const credit = steps.reduce((s, x) => s + (x.status === 'ok' ? 1 : x.status === 'octave' ? 0.8 : 0), 0);
  const pitch = n ? Math.max(0, Math.min(1, credit / n - (0.08 * extra) / n)) : 0;

  // Rythme : rapports entre écarts joués et écarts écrits, à un facteur de tempo près.
  let rhythm: number | null = null;
  if (pairs.length >= 3) {
    const ratios: number[] = [];
    for (let k = 1; k < pairs.length; k++) {
      const [ta, pa] = pairs[k - 1]!;
      const [tb, pb] = pairs[k]!;
      const wrote = targets[tb]!.start - targets[ta]!.start;
      const heard = played[pb]!.t - played[pa]!.t;
      if (wrote > 0 && heard > 0) ratios.push(heard / wrote);
    }
    if (ratios.length >= 2) {
      const sorted = [...ratios].sort((a, b) => a - b);
      const scale = sorted[Math.floor(sorted.length / 2)]!;
      const err = ratios.reduce((s, r) => s + Math.abs(Math.log(r / scale)), 0) / ratios.length;
      // err 0 -> 1 ; ~0,1 (10 % d'écart moyen) -> 0,78 ; 0,4 -> 0,37
      rhythm = Math.exp(-2.5 * err);
    }
  }

  const total = rhythm === null ? pitch : 0.8 * pitch + 0.2 * rhythm;
  return { score: Math.round(total * 100), pitch, rhythm, steps, extra };
}

// --------------------------------------------------------------- maîtrise

export type Mastery = 'nouveau' | 'en_cours' | 'acquis';
export const MASTERY_LABELS: Record<Mastery, string> = { nouveau: 'Nouveau', en_cours: 'En cours', acquis: 'Acquis' };

/** Acquis : deux tentatives ≥ 85 à au moins 90 % du tempo. */
export function masteryOf(attempts: { score: number | null; tempo_pct: number | null }[]): Mastery {
  if (!attempts.length) return 'nouveau';
  const good = attempts.filter((a) => (a.score ?? 0) >= 85 && (a.tempo_pct ?? 100) >= 90).length;
  return good >= 2 ? 'acquis' : 'en_cours';
}
