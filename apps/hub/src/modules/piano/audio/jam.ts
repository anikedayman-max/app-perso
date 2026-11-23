/**
 * Séquenceur du Jam : percussion du rythme, bourdon, main gauche
 * d'accompagnement et, en mode Dialogue, des "questions" jouées par la
 * machine auxquelles tu réponds. Planification à l'avance sur l'horloge
 * audio (fenêtre de 150 ms) : régulier même si le thread JS hoquette.
 */
import { MODE_BY_ID, RHYTHM_BY_ID, generateMotif, parsePhrase, rhythmBeats, type JamPreset, type PNote, type PianoRhythm } from '@perso/shared';
import { Drums, startDrone, type Hit } from './drums';
import { playNote } from './synth';

export interface JamOptions {
  bpm: number;
  drums: boolean;
  drone: boolean;
  /** Main gauche automatique (ostinato ou accords). */
  leftHand: boolean;
  dialogue: boolean;
}

export type JamPhase = 'question' | 'answer';

export interface JamEvents {
  /** Début de mesure : index de mesure et accord courant. */
  onBar?: (bar: number, chord: string | null) => void;
  /** Mode Dialogue : la machine pose une question (notes avec start en temps, t0 = instant du temps 0). */
  onPhase?: (phase: JamPhase, motif: PNote[] | null, t0: number, spb: number, beats: number) => void;
  /** Notes de main gauche jouées (pour allumer le clavier). */
  onLeft?: (midis: number[], at: number) => void;
}

const LOOKAHEAD = 0.15;
const TICK_MS = 25;

export class JamEngine {
  private c: AudioContext;
  private out: { keys: AudioNode; drums: AudioNode };
  private preset: JamPreset;
  private rhythm: PianoRhythm;
  private opts: JamOptions;
  private events: JamEvents;
  private drums: Drums;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopDrone: (() => void) | null = null;
  private nextTime = 0;
  private step = 0;
  private bar = 0;
  private queue: { at: number; fn: () => void }[] = [];
  private voicings: number[][];
  private seed = Math.floor(Math.random() * 1e6);
  /** Cycle Dialogue : nombre de mesures par question (et par réponse). */
  private dialogBars = 1;

  constructor(c: AudioContext, out: { keys: AudioNode; drums: AudioNode }, preset: JamPreset, opts: JamOptions, events: JamEvents = {}) {
    this.c = c;
    this.out = out;
    this.preset = preset;
    this.rhythm = RHYTHM_BY_ID[preset.rhythm]!;
    this.opts = opts;
    this.events = events;
    this.drums = new Drums(c, out.drums);
    this.voicings = preset.progression.map((ch) => parsePhrase(`[${ch.notes}]:1`, 'l').map((n) => n.midi));
  }

  get beatsPerBar() {
    return rhythmBeats(this.rhythm);
  }

  get barSeconds() {
    return this.beatsPerBar * (60 / this.opts.bpm);
  }

  private stepDur() {
    return 60 / this.opts.bpm / this.rhythm.stepsPerBeat;
  }

  private chordIndexAt(bar: number): number | null {
    const prog = this.preset.progression;
    if (!prog.length) return null;
    const total = prog.reduce((s, c) => s + c.bars, 0);
    let b = bar % total;
    for (let i = 0; i < prog.length; i++) {
      if (b < prog[i]!.bars) return i;
      b -= prog[i]!.bars;
    }
    return 0;
  }

  setOptions(o: Partial<JamOptions>) {
    const droneChanged = o.drone !== undefined && o.drone !== this.opts.drone;
    this.opts = { ...this.opts, ...o };
    if (droneChanged && this.timer) this.applyDrone();
    if (o.bpm) this.dialogBars = this.computeDialogBars();
  }

  private applyDrone() {
    this.stopDrone?.();
    this.stopDrone = null;
    if (this.opts.drone && this.preset.drone) this.stopDrone = startDrone(this.c, this.out.keys, this.preset.root - 24);
  }

  private computeDialogBars() {
    // Une question dure au moins ~3,5 s : assez pour une vraie phrase.
    return Math.min(4, Math.max(1, Math.ceil(3.5 / this.barSeconds)));
  }

  start() {
    if (this.timer) return;
    this.nextTime = this.c.currentTime + 0.12;
    this.step = 0;
    this.bar = 0;
    this.dialogBars = this.computeDialogBars();
    this.applyDrone();
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stopDrone?.();
    this.stopDrone = null;
    this.queue = [];
  }

  get running() {
    return this.timer !== null;
  }

  private at(at: number, fn: () => void) {
    this.queue.push({ at, fn });
  }

  private tick() {
    const now = this.c.currentTime;
    // Événements d'interface arrivés à échéance.
    const due = this.queue.filter((e) => e.at <= now + 0.01);
    if (due.length) {
      this.queue = this.queue.filter((e) => e.at > now + 0.01);
      due.forEach((e) => e.fn());
    }
    while (this.nextTime < now + LOOKAHEAD) {
      this.scheduleStep(this.nextTime);
      this.nextTime += this.stepDur();
      this.step++;
      if (this.step >= this.rhythm.pattern.length) {
        this.step = 0;
        this.bar++;
      }
    }
  }

  private scheduleStep(t: number) {
    const pat = this.rhythm.pattern;
    const hit = pat[this.step] as Hit | '.';
    const kit = this.rhythm.kit;

    if (this.step === 0) {
      const bar = this.bar;
      const ci = this.chordIndexAt(bar);
      this.at(t, () => this.events.onBar?.(bar, ci === null ? null : this.preset.progression[ci]!.label));
      if (this.opts.dialogue) this.scheduleDialogue(bar, t);
    }

    if (this.opts.drums && hit !== '.') this.drums.play(kit, hit, t);
    if (!this.opts.leftHand) return;

    const ci = this.chordIndexAt(this.bar);
    const root2 = this.preset.root - 24;
    let lh: number[] = [];
    let vel = 0.6;
    if (ci === null) {
      // Ostinato : basse sur les DOUM, quinte + octave sur les tak.
      if (hit === 'D') {
        lh = [root2, root2 + 12];
        vel = 0.75;
      } else if (hit === 'T') {
        lh = [root2 + 7, root2 + 12];
        vel = 0.45;
      }
    } else {
      const v = this.voicings[ci]!;
      if (kit === 'aucun') {
        // Arpège montant puis descendant, une note par pas.
        const cycle = [...v, ...v.slice(1, -1).reverse()];
        lh = [cycle[this.step % cycle.length]!];
        vel = this.step === 0 ? 0.7 : 0.5;
      } else if (hit === 'D') {
        lh = v;
        vel = 0.7;
      } else if (hit !== '.' && (this.rhythm.stepsPerBeat === 1 ? hit === 'T' : this.step % this.rhythm.stepsPerBeat === 0)) {
        // Accords sur les temps (sur les seuls accents en 12 temps) : sinon trop chargé.
        lh = v.slice(1);
        vel = 0.42;
      }
    }
    if (lh.length) {
      const dur = kit === 'aucun' ? this.stepDur() * 2.5 : this.stepDur() * 1.6;
      lh.forEach((m, i) => playNote(this.c, this.out.keys, m, t + i * (kit === 'palmas' ? 0.012 : 0), dur, vel));
      const notes = lh;
      this.at(t, () => this.events.onLeft?.(notes, t));
    }
  }

  private scheduleDialogue(bar: number, t: number) {
    const L = this.dialogBars;
    if (bar % L !== 0) return;
    const spb = 60 / this.opts.bpm;
    const beats = L * this.beatsPerBar;
    const isQuestion = (bar / L) % 2 === 0;
    if (!isQuestion) {
      this.at(t, () => this.events.onPhase?.('answer', null, t, spb, beats));
      return;
    }
    const mode = MODE_BY_ID[this.preset.mode]!;
    const motif = generateMotif(mode, this.preset.root, beats, this.seed++);
    for (const n of motif) {
      const at = n.grace ? t + (n.start + n.dur) * spb - 0.05 : t + n.start * spb;
      playNote(this.c, this.out.keys, n.midi, at, n.grace ? 0.07 : n.dur * spb * 0.95, n.vel);
    }
    this.at(t, () => this.events.onPhase?.('question', motif, t, spb, beats));
  }
}
