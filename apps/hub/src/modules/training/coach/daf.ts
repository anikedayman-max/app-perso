/**
 * Rythme de séance généré en temps réel : percussions de daf (tambour sur
 * cadre) et un bourdon vocal facultatif, dans l'esprit des anasheed. Aucune
 * mélodie instrumentale, aucun enregistrement : tout est synthétisé, donc
 * original, libre de droits et hors ligne.
 *
 * Trois intensités, pilotées par la séance :
 *   0 repos   -> battement de cœur lent, bourdon plus présent
 *   1 effort  -> maqsoum (dum-tak-.-tak-dum-.-tak-.)
 *   2 à fond  -> saïdi plus rapide, roulements et cliquetis (dernière série, 10 dernières s)
 */

export type Intensity = 0 | 1 | 2;
type Hit = 'D' | 'd' | 'T' | 'k' | '.';

/** Une mesure en doubles-croches (16 pas). */
const PATTERNS: Record<Intensity, { bpm: number; bars: string[] }> = {
  0: { bpm: 66, bars: ['D..d............', 'D..d............'] },
  1: { bpm: 118, bars: ['D.T...T.D...T...', 'D.T.k.T.D.k.T.k.', 'D.T...T.D...T...', 'D.T.k.T.D.kkT.kk'] },
  2: { bpm: 128, bars: ['D.T.k.D.D.k.T.k.', 'D.TkkTD.D.kkT.kk', 'D.T.k.D.D.k.T.k.', 'DkTkTkDkDkTkTkTk'] },
};

export class Daf {
  private ctx: BaseAudioContext;
  private out: AudioNode;
  private noise: AudioBuffer;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;
  private intensity: Intensity = 1;
  private choir: { gain: GainNode; stop: () => void } | null = null;
  private wantChoir: boolean;

  constructor(ctx: BaseAudioContext, out: AudioNode, choir = true) {
    this.ctx = ctx;
    this.out = out;
    this.wantChoir = choir;
    const len = Math.floor(ctx.sampleRate * 0.5);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  // ---------------------------------------------------------- sons

  private env(at: number, peak: number, decay: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    g.connect(this.out);
    return g;
  }

  private noiseSrc(at: number, dur: number) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.start(at, Math.random() * 0.3, dur);
    return s;
  }

  /** Dum : centre de la peau, grave, avec une harmonique de cadre. */
  private dum(at: number, vel: number) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(105, at);
    o.frequency.exponentialRampToValueAtTime(52, at + 0.28);
    o.connect(this.env(at, 0.9 * vel, 0.55));
    o.start(at);
    o.stop(at + 0.6);
    const o2 = this.ctx.createOscillator();
    o2.frequency.setValueAtTime(175, at);
    o2.frequency.exponentialRampToValueAtTime(150, at + 0.2);
    o2.connect(this.env(at, 0.18 * vel, 0.3));
    o2.start(at);
    o2.stop(at + 0.35);
    // attaque de la main
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    this.noiseSrc(at, 0.05).connect(lp).connect(this.env(at, 0.3 * vel, 0.04));
  }

  /** Tak / ka : bord de la peau, sec, avec le cliquetis des anneaux du daf. */
  private tak(at: number, vel: number, ghost: boolean) {
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = ghost ? 2100 : 2900;
    bp.Q.value = 1.2;
    this.noiseSrc(at, 0.1).connect(bp).connect(this.env(at, (ghost ? 0.22 : 0.55) * vel, ghost ? 0.05 : 0.09));
    const click = this.ctx.createOscillator();
    click.frequency.value = ghost ? 330 : 420;
    click.connect(this.env(at, (ghost ? 0.08 : 0.2) * vel, 0.03));
    click.start(at);
    click.stop(at + 0.05);
    // anneaux
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    this.noiseSrc(at, 0.25).connect(hp).connect(this.env(at + 0.005, (ghost ? 0.05 : 0.12) * vel, 0.22));
  }

  private play(hit: Hit, at: number) {
    const human = 0.85 + Math.random() * 0.3;
    const t = at + (Math.random() - 0.5) * 0.008;
    if (hit === 'D') this.dum(t, human);
    else if (hit === 'd') this.dum(t, 0.55 * human);
    else if (hit === 'T') this.tak(t, human, false);
    else if (hit === 'k') this.tak(t, human, true);
  }

  // ---------------------------------------------------------- bourdon vocal

  /** "Aaah" grave : dents de scie filtrées par les formants d'une voix d'homme. */
  private startChoir() {
    if (this.choir || !this.wantChoir) return;
    const c = this.ctx;
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.connect(this.out);
    const formants = [
      { f: 650, q: 6, g: 1 },
      { f: 1080, q: 8, g: 0.5 },
      { f: 2650, q: 10, g: 0.2 },
    ];
    const mix = c.createGain();
    mix.gain.value = 0.05;
    for (const fm of formants) {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fm.f;
      bp.Q.value = fm.q;
      const g = c.createGain();
      g.gain.value = fm.g;
      mix.connect(bp).connect(g).connect(gain);
    }
    // Ré grave + quinte, trois voix légèrement désaccordées (effet chœur)
    const oscs: OscillatorNode[] = [];
    for (const [f, det] of [[73.42, -6], [73.42, 5], [110, 3], [146.83, -4]] as const) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      const vib = c.createOscillator();
      vib.frequency.value = 4.6 + Math.random();
      const vibG = c.createGain();
      vibG.gain.value = 5;
      vib.connect(vibG).connect(o.detune);
      o.connect(mix);
      o.start();
      vib.start();
      oscs.push(o, vib);
    }
    this.choir = { gain, stop: () => oscs.forEach((o) => o.stop()) };
    this.applyChoirLevel();
  }

  private applyChoirLevel() {
    if (!this.choir) return;
    const lvl = this.intensity === 0 ? 0.7 : this.intensity === 1 ? 0.35 : 0.45;
    this.choir.gain.gain.setTargetAtTime(lvl, this.ctx.currentTime, 1.2);
  }

  setChoir(on: boolean) {
    this.wantChoir = on;
    if (on && this.timer) this.startChoir();
    if (!on && this.choir) {
      const ch = this.choir;
      ch.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
      setTimeout(() => ch.stop(), 2000);
      this.choir = null;
    }
  }

  // ---------------------------------------------------------- séquenceur

  setIntensity(i: Intensity) {
    if (i === this.intensity) return;
    this.intensity = i;
    this.step = 0; // repart sur un temps fort
    this.applyChoirLevel();
  }

  /** Planifie les coups jusqu'à `until` (s, temps du contexte). */
  scheduleUntil(until: number) {
    while (this.nextTime < until) {
      const p = PATTERNS[this.intensity];
      const bar = p.bars[Math.floor(this.step / 16) % p.bars.length]!;
      const hit = bar[this.step % 16] as Hit;
      if (hit !== '.') this.play(hit, this.nextTime);
      this.nextTime += 60 / p.bpm / 4;
      this.step = (this.step + 1) % (16 * p.bars.length);
    }
  }

  start() {
    if (this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.startChoir();
    // Petit pas d'horloge + 150 ms d'avance : régulier même si le thread JS hoquette.
    this.timer = setInterval(() => this.scheduleUntil(this.ctx.currentTime + 0.15), 30);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.setChoir(false);
    this.wantChoir = true;
  }

  /** Coup final, pour clore la séance. */
  finale() {
    const t = this.ctx.currentTime + 0.05;
    this.dum(t, 1);
    this.tak(t + 0.12, 0.8, false);
    this.dum(t + 0.25, 1.1);
  }
}
