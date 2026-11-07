import { applyAudioSession, bus, getCtx, refreshMusicLevel } from './audio';
import { Daf, type Intensity } from './daf';
import { settings, updateSettings, type CoachSettings } from './settings';

/** Pilotage de la musique de séance (rythme daf) depuis le lecteur. */

let daf: Daf | null = null;
let running = false;
let intensity: Intensity = 1;

export function musicStart() {
  running = true;
  if (settings.music !== 'daf') return;
  const ctx = getCtx();
  const b = bus();
  if (!ctx || !b) return;
  daf ??= new Daf(ctx, b.music, settings.choir);
  daf.setChoir(settings.choir);
  daf.setIntensity(intensity);
  daf.start();
  refreshMusicLevel();
}

export function musicIntensity(i: Intensity) {
  intensity = i;
  daf?.setIntensity(i);
}

export function musicStop(finale = false) {
  running = false;
  if (finale && settings.music === 'daf') daf?.finale();
  daf?.stop();
}

/** Applique un changement de réglage pendant la séance. */
export function changeCoach(patch: Partial<CoachSettings>) {
  updateSettings(patch);
  if ('music' in patch) {
    applyAudioSession();
    if (settings.music === 'daf' && running) musicStart();
    else daf?.stop();
  }
  if ('choir' in patch) daf?.setChoir(settings.choir);
  refreshMusicLevel();
}
