/**
 * Percussions synthétisées du Jam : darbouka (dum, tak, ka) et palmas
 * flamencas (palma forte, palma sourde, basse de cajón). Tout est généré :
 * aucun échantillon, aucun droit, hors ligne.
 */
import type { Kit } from '@perso/shared';

export type Hit = 'D' | 'T' | 'k';

export class Drums {
  private c: BaseAudioContext;
  private out: AudioNode;
  private noise: AudioBuffer;

  constructor(c: BaseAudioContext, out: AudioNode) {
    this.c = c;
    this.out = out;
    const len = Math.floor(c.sampleRate * 0.5);
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  private env(at: number, peak: number, decay: number) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    g.connect(this.out);
    return g;
  }

  private noiseSrc(at: number, dur: number, filter: BiquadFilterType, freq: number, q = 1) {
    const s = this.c.createBufferSource();
    s.buffer = this.noise;
    const f = this.c.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    s.connect(f);
    s.start(at, Math.random() * 0.3, dur);
    return f;
  }

  private tone(at: number, f0: number, f1: number, glide: number, peak: number, decay: number, type: OscillatorType = 'sine') {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + glide);
    o.connect(this.env(at, peak, decay));
    o.start(at);
    o.stop(at + decay + 0.05);
  }

  // ---------------------------------------------------------- darbouka

  private dum(at: number, v: number) {
    this.tone(at, 110, 55, 0.25, 0.9 * v, 0.5);
    this.tone(at, 180, 150, 0.2, 0.15 * v, 0.25);
    this.noiseSrc(at, 0.04, 'lowpass', 500).connect(this.env(at, 0.25 * v, 0.04));
  }

  private tak(at: number, v: number, ghost: boolean) {
    this.noiseSrc(at, 0.08, 'bandpass', ghost ? 2300 : 3200, 1.3).connect(this.env(at, (ghost ? 0.25 : 0.6) * v, ghost ? 0.04 : 0.07));
    this.tone(at, ghost ? 380 : 470, ghost ? 360 : 430, 0.03, (ghost ? 0.08 : 0.22) * v, 0.04);
  }

  // ---------------------------------------------------------- palmas

  /** Palma forte : plusieurs mains qui ne tombent pas exactement ensemble. */
  private clap(at: number, v: number) {
    for (let i = 0; i < 3; i++) {
      const t = at + i * 0.008 + Math.random() * 0.004;
      this.noiseSrc(t, 0.03, 'bandpass', 1500 + Math.random() * 400, 1.6).connect(this.env(t, (i === 2 ? 0.7 : 0.4) * v, i === 2 ? 0.12 : 0.02));
    }
  }

  private sorda(at: number, v: number) {
    this.noiseSrc(at, 0.05, 'bandpass', 900, 1).connect(this.env(at, 0.28 * v, 0.05));
  }

  private cajon(at: number, v: number) {
    this.tone(at, 95, 60, 0.12, 0.85 * v, 0.28);
    this.noiseSrc(at, 0.05, 'lowpass', 1800).connect(this.env(at, 0.2 * v, 0.05));
  }

  play(kit: Kit, hit: Hit, at: number) {
    if (kit === 'aucun') return;
    const v = 0.85 + Math.random() * 0.25;
    const t = at + (Math.random() - 0.5) * 0.006;
    if (kit === 'darbouka') {
      if (hit === 'D') this.dum(t, v);
      else this.tak(t, v, hit === 'k');
    } else {
      if (hit === 'D') {
        this.cajon(t, v);
        this.clap(t, v * 0.8);
      } else if (hit === 'T') this.clap(t, v);
      else this.sorda(t, v);
    }
  }

  /** Clic du décompte (aigu sur le premier temps). */
  click(at: number, accent: boolean) {
    this.tone(at, accent ? 1600 : 1100, accent ? 1600 : 1100, 0.01, accent ? 0.35 : 0.22, 0.05, 'square');
  }
}

/** Bourdon tenu (tonique + quinte), timbre d'orgue doux. Renvoie la fonction d'arrêt. */
export function startDrone(c: AudioContext, out: AudioNode, root: number, level = 0.12): () => void {
  const g = c.createGain();
  g.gain.value = 0;
  g.gain.setTargetAtTime(level, c.currentTime, 0.8);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.connect(g).connect(out);
  const oscs: OscillatorNode[] = [];
  for (const [semi, det, amp] of [[0, -4, 0.5], [0, 4, 0.5], [7, 2, 0.35], [12, -3, 0.25]] as const) {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 440 * 2 ** ((root + semi - 69) / 12);
    o.detune.value = det;
    const og = c.createGain();
    og.gain.value = amp * 0.4;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.15 + Math.random() * 0.2;
    const lg = c.createGain();
    lg.gain.value = 0.1 * amp;
    lfo.connect(lg).connect(og.gain);
    o.connect(og).connect(lp);
    o.start();
    lfo.start();
    oscs.push(o, lfo);
  }
  return () => {
    g.gain.setTargetAtTime(0, c.currentTime, 0.3);
    setTimeout(() => {
      oscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* déjà arrêté */
        }
      });
      g.disconnect();
    }, 1500);
  };
}
