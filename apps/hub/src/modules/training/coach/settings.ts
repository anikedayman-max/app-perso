import { useSyncExternalStore } from 'react';
import type { Tone } from './lines';

/**
 * Réglages du coach, propres à l'appareil (localStorage) : le volume ou la
 * musique voulus sur l'iPhone en salle ne sont pas ceux du Mac.
 */
export interface CoachSettings {
  voice: boolean;
  /** daf : rythme généré par l'app ; own : ta musique (Spotify...) ; none : silence. */
  music: 'daf' | 'own' | 'none';
  musicVol: number;
  /** Bourdon vocal sous les percussions. */
  choir: boolean;
  tone: Tone;
  beeps: boolean;
}

const KEY = 'training:coach';
const DEFAULTS: CoachSettings = { voice: true, music: 'daf', musicVol: 0.55, choir: true, tone: 'mixte', beeps: true };

function load(): CoachSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<CoachSettings> & { sound?: boolean };
    // Ancien format { sound, voice } : "sound" pilotait les bips.
    const beeps = raw.beeps ?? raw.sound ?? true;
    return { ...DEFAULTS, ...raw, beeps };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Objet mutable lu par le moteur audio (hors React). */
export const settings: CoachSettings = load();
const listeners = new Set<() => void>();
let snapshot = { ...settings };

export function updateSettings(patch: Partial<CoachSettings>) {
  Object.assign(settings, patch);
  snapshot = { ...settings };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* stockage indisponible : réglage gardé en mémoire */
  }
  listeners.forEach((l) => l());
}

export function useCoachSettings(): [CoachSettings, (p: Partial<CoachSettings>) => void] {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => snapshot,
  );
  return [s, updateSettings];
}
