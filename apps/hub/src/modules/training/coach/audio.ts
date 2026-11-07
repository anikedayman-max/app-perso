/**
 * Moteur audio du coach : un seul AudioContext, trois bus.
 *   music -> rythme daf + chœur (baissé quand la voix parle)
 *   voice -> répliques du coach
 *   fx    -> bips (jamais baissés)
 * Uniquement Web Audio (natif) : aucune dépendance, tout hors ligne.
 *
 * iOS : le son n'est autorisé qu'après un geste (unlock() sur "C'est parti").
 * App en arrière-plan ou écran verrouillé = plus de son (CLAUDE.md §9) ;
 * le Wake Lock garde l'écran allumé pendant la séance.
 */

import { settings } from './settings';

let ctx: AudioContext | null = null;
let buses: { music: GainNode; voice: GainNode; fx: GainNode } | null = null;
let duckDepth = 0;

type AudioSessionType = 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
interface NavigatorWithSession extends Navigator {
  audioSession?: { type: AudioSessionType };
}

/**
 * Catégorie audio iOS (Safari 17+) :
 * - "Ma musique" : transient -> Spotify / Apple Music continue et baisse
 *   le temps que le coach parle ;
 * - rythme daf : playback -> notre son prime, comme une app de musique.
 */
export function applyAudioSession() {
  const nav = navigator as NavigatorWithSession;
  if (!nav.audioSession) return;
  try {
    nav.audioSession.type = settings.music === 'own' ? 'transient' : 'playback';
  } catch {
    /* non supporté */
  }
}

/** Limiteur de sortie : voix + rythme + bips superposés ne saturent jamais. */
export function createLimiter(c: BaseAudioContext): AudioNode {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 0;
  comp.ratio.value = 20;
  comp.attack.value = 0.002;
  comp.release.value = 0.15;
  const out = c.createGain();
  out.gain.value = 0.95;
  comp.connect(out).connect(c.destination);
  return comp;
}

export function getCtx(): AudioContext | null {
  return ctx;
}

export function bus() {
  return buses;
}

export function unlockAudio() {
  try {
    applyAudioSession();
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      const comp = createLimiter(ctx);
      const mk = (v: number) => {
        const g = ctx!.createGain();
        g.gain.value = v;
        g.connect(comp);
        return g;
      };
      buses = { music: mk(musicLevel()), voice: mk(1), fx: mk(0.5) };
    }
    if (ctx.state === 'suspended') void ctx.resume();
    // Buffer silencieux : débloque la sortie audio sur iOS.
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
    if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''));
  } catch {
    /* audio indisponible */
  }
}

const musicLevel = () => (settings.music === 'daf' ? settings.musicVol : 0);

/** Volume musique (réglage) ; tient compte de la voix en cours. */
export function refreshMusicLevel() {
  if (!ctx || !buses) return;
  const target = musicLevel() * (duckDepth > 0 ? 0.28 : 1);
  buses.music.gain.cancelScheduledValues(ctx.currentTime);
  buses.music.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
}

/** La voix parle : la musique baisse (ducking), puis remonte. */
export function duck(on: boolean) {
  duckDepth = Math.max(0, duckDepth + (on ? 1 : -1));
  refreshMusicLevel();
}

// ------------------------------------------------------------ bips

function tone(freq: number, dur: number, at = 0, vol = 0.5) {
  if (!ctx || !buses || !settings.beeps) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(buses.fx);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* non supporté (iOS) */
  }
};

export const beep = {
  tick: () => {
    tone(880, 0.12);
    vibrate(40);
  },
  go: () => {
    tone(1320, 0.18);
    tone(1760, 0.3, 0.16);
    vibrate([80, 60, 120]);
  },
  stop: () => {
    tone(660, 0.25);
    vibrate(150);
  },
  done: () => {
    tone(1047, 0.15);
    tone(1319, 0.15, 0.15);
    tone(1568, 0.35, 0.3);
    vibrate([100, 50, 100, 50, 200]);
  },
};
