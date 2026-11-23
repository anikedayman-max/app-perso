/**
 * Réglages propres à l'appareil (pas au compte) : source d'écoute,
 * sensibilité du micro, retour visuel. localStorage, lecture tolérante aux
 * erreurs (navigation privée, stockage effacé).
 */
import { useSyncExternalStore } from 'react';

export type InputSource = 'auto' | 'micro' | 'midi';

export interface PianoDeviceSettings {
  input: InputSource;
  /** 1 (peu sensible, pièce bruyante) à 10 (très sensible). */
  sensitivity: number;
  /** Notes qui tombent au-dessus du clavier pendant les démos. */
  roll: boolean;
  /** Écoute automatique juste après la démo (chacun son tour). */
  autoTurn: boolean;
}

const KEY = 'piano:device';
const DEFAULTS: PianoDeviceSettings = { input: 'auto', sensitivity: 6, roll: true, autoTurn: true };
const listeners = new Set<() => void>();

function read(): PianoDeviceSettings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<PianoDeviceSettings>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

let current = read();

export function getDeviceSettings() {
  return current;
}

export function setDeviceSettings(patch: Partial<PianoDeviceSettings>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* stockage indisponible : réglage gardé pour la session */
  }
  listeners.forEach((l) => l());
}

export function useDeviceSettings(): PianoDeviceSettings {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}

/** Sensibilité 1-10 -> seuil RMS (échelle logarithmique : ~0,04 à ~0,004). */
export const sensitivityToRms = (s: number) => 0.04 * 10 ** (-(Math.min(10, Math.max(1, s)) - 1) / 9);
