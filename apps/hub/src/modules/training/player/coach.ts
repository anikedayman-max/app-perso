import { useEffect, useState } from 'react';

/**
 * Le "coach" sonore : bips (Web Audio), voix (speechSynthesis), vibration
 * (Android ; iOS n'expose pas l'API) et écran maintenu allumé (Wake Lock,
 * iOS 18.4+ en PWA). Uniquement des API natives : aucune dépendance.
 *
 * iOS n'autorise le son qu'après un geste : unlock() est appelé par le
 * bouton "C'est parti". Limite iOS assumée (CLAUDE.md §9) : app en
 * arrière-plan = plus de son ; le chrono, lui, reste juste (horodatages).
 */

let ctx: AudioContext | null = null;

export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    // Buffer silencieux : débloque la sortie audio sur iOS.
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
    // Idem pour la voix : un énoncé vide pendant le geste.
    if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''));
  } catch {
    /* audio indisponible */
  }
}

function tone(freq: number, dur: number, at = 0, vol = 0.25) {
  if (!ctx || !settings.sound) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* non supporté */
  }
};

export const beep = {
  /** 3, 2, 1 */
  tick: () => {
    tone(880, 0.12);
    vibrate(40);
  },
  /** Départ d'un effort */
  go: () => {
    tone(1320, 0.18);
    tone(1760, 0.3, 0.16);
    vibrate([80, 60, 120]);
  },
  /** Fin d'effort / début de repos */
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

let frVoice: SpeechSynthesisVoice | null | undefined;
export function say(text: string) {
  if (!settings.voice || !('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  frVoice ??= synth.getVoices().find((v) => v.lang.startsWith('fr')) ?? null;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  if (frVoice) u.voice = frVoice;
  u.rate = 1.05;
  synth.speak(u);
}

// --------------------------------------------------------------- réglages (par appareil)

const SKEY = 'training:coach';
const settings: { sound: boolean; voice: boolean } = (() => {
  try {
    return { sound: true, voice: true, ...JSON.parse(localStorage.getItem(SKEY) ?? '{}') };
  } catch {
    return { sound: true, voice: true };
  }
})();

export function useCoachSettings() {
  const [s, setS] = useState({ ...settings });
  const set = (patch: Partial<typeof settings>) => {
    Object.assign(settings, patch);
    try {
      localStorage.setItem(SKEY, JSON.stringify(settings));
    } catch {
      /* ignoré */
    }
    setS({ ...settings });
  };
  return [s, set] as const;
}

// --------------------------------------------------------------- écran allumé

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) void lock.release();
      } catch {
        /* refusé (batterie faible) : tant pis */
      }
    };
    // Le verrou saute quand l'app passe en arrière-plan : on le reprend au retour.
    const onVis = () => document.visibilityState === 'visible' && void acquire();
    void acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release();
    };
  }, [active]);
}

/** Horloge qui se rafraîchit pendant un chrono (et se recale au retour au premier plan). */
export function useNow(active: boolean, ms = 200) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active, ms]);
  return now;
}
