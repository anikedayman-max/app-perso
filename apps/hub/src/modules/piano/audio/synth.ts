/**
 * Piano synthétisé, léger et sans échantillon : forme d'onde riche en
 * harmoniques (PeriodicWave), deux "cordes" légèrement désaccordées (le
 * battement d'un vrai piano), un filtre qui s'assombrit pendant la résonance
 * et une décroissance plus longue dans le grave. Assez fidèle pour entendre
 * une phrase et ses ornements, sans prétendre remplacer un piano échantillonné.
 */
import { midiToFreq, type PNote } from '@perso/shared';

const waves = new WeakMap<BaseAudioContext, PeriodicWave>();

function pianoWave(c: BaseAudioContext): PeriodicWave {
  let w = waves.get(c);
  if (!w) {
    // Harmoniques d'une corde frappée vers 1/8 de sa longueur : la 8e est quasi absente.
    const amps = [0, 1, 0.55, 0.38, 0.22, 0.17, 0.11, 0.06, 0.012, 0.05, 0.03, 0.02, 0.012];
    const real = new Float32Array(amps.length);
    const imag = Float32Array.from(amps);
    w = c.createPeriodicWave(real, imag, { disableNormalization: false });
    waves.set(c, w);
  }
  return w;
}

/** Joue une note. `at` et `dur` en secondes (temps du contexte). */
export function playNote(c: BaseAudioContext, out: AudioNode, midi: number, at: number, dur: number, vel = 0.75) {
  const f = midiToFreq(midi);
  // Résonance : ~2,6 s dans le grave, ~0,7 s dans l'aigu.
  const tau = Math.max(0.35, 2.6 - (midi - 36) * 0.045);
  const peak = 0.12 + 0.16 * vel;
  const release = 0.14;
  const end = at + Math.max(0.06, dur);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.004);
  // Chute rapide de l'attaque, puis longue décroissance.
  g.gain.setTargetAtTime(peak * 0.45, at + 0.004, 0.08);
  g.gain.setTargetAtTime(0.0001, at + 0.25, tau);
  g.gain.cancelScheduledValues(end);
  g.gain.setTargetAtTime(0.0001, end, release / 3);

  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  const bright = Math.min(14000, f * (6 + 10 * vel));
  lp.frequency.setValueAtTime(bright, at);
  lp.frequency.setTargetAtTime(Math.max(f * 2.5, 600), at + 0.01, 0.35);
  lp.Q.value = 0.4;
  lp.connect(g).connect(out);

  const wave = pianoWave(c);
  const stopAt = end + release * 2;
  for (const [det, lvl] of [[-1.8, 0.6], [1.8, 0.6]] as const) {
    const o = c.createOscillator();
    o.setPeriodicWave(wave);
    o.frequency.value = f;
    o.detune.value = det;
    const og = c.createGain();
    og.gain.value = lvl;
    o.connect(og).connect(lp);
    o.start(at);
    o.stop(stopAt);
  }

  // Petit choc du marteau : quelques millisecondes de bruit filtré.
  const len = Math.floor(c.sampleRate * 0.012);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const n = c.createBufferSource();
  n.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = Math.min(5000, f * 4);
  const ng = c.createGain();
  ng.gain.value = 0.05 * vel;
  n.connect(bp).connect(ng).connect(out);
  n.start(at);
}

export interface Scheduled {
  /** Instant (contexte) du temps 0. */
  t0: number;
  /** Secondes par temps. */
  spb: number;
  /** Instant de fin (dernière note relâchée). */
  end: number;
  stop: () => void;
}

/**
 * Programme une liste de notes. Les notes écrasées et ornements gardent une
 * durée en temps réel courte (sinon un tempo lent les étirerait).
 */
export function scheduleNotes(c: AudioContext, out: AudioNode, notes: PNote[], bpm: number, opts: { delay?: number; hands?: ('r' | 'l')[] } = {}): Scheduled {
  const spb = 60 / bpm;
  const t0 = c.currentTime + (opts.delay ?? 0.15);
  const bus = c.createGain();
  bus.connect(out);
  let end = t0;
  for (const n of notes) {
    if (opts.hands && !opts.hands.includes(n.hand)) continue;
    const ornament = n.grace || (n.orn && n.dur <= 0.13);
    const at = t0 + n.start * spb;
    const dur = ornament ? Math.min(0.09, n.dur * spb) : n.dur * spb * 0.98;
    // Notes écrasées : placées juste avant la note qu'elles ornent, quel que soit le tempo.
    const shifted = n.grace ? t0 + (n.start + n.dur) * spb - 0.055 : at;
    playNote(c, bus, n.midi, Math.max(c.currentTime, shifted), dur, n.hand === 'l' ? n.vel * 0.7 : n.vel);
    end = Math.max(end, at + dur);
  }
  return {
    t0,
    spb,
    end,
    stop: () => {
      bus.gain.setTargetAtTime(0, c.currentTime, 0.03);
      setTimeout(() => bus.disconnect(), 400);
    },
  };
}
