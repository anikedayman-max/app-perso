/**
 * "L'oreille" de l'app : ce que tu joues, en notes.
 *  - micro (iPhone, Mac) : YIN + segmentation, une note à la fois ;
 *  - clavier USB en MIDI : exact, accords compris, mais seulement là où le
 *    navigateur expose Web MIDI (Chrome/Edge/Firefox sur Mac ; jamais Safari).
 */
import { DEFAULT_SEGMENTER, Segmenter, detectPitch, rms, type HeardNote } from '@perso/shared';
import { getDeviceSettings, sensitivityToRms } from '../settings';
import { setAudioSession } from './engine';

export interface EarCallbacks {
  onNote: (n: HeardNote) => void;
  /** Niveau du micro (RMS) et hauteur instantanée, pour le vumètre et le test. */
  onLevel?: (rms: number, midi: number | null) => void;
}

export interface Ear {
  kind: 'micro' | 'midi';
  stop: () => void;
}

export const midiSupported = () => typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;

/** Entrées MIDI disponibles (vide si non supporté ou refusé). */
export async function midiInputs(): Promise<MIDIInput[]> {
  if (!midiSupported()) return [];
  try {
    const access = await navigator.requestMIDIAccess();
    return [...access.inputs.values()];
  } catch {
    return [];
  }
}

async function openMidi(c: AudioContext, cb: EarCallbacks, inputs: MIDIInput[]): Promise<Ear> {
  const handler = (e: MIDIMessageEvent) => {
    const d = e.data;
    if (!d || d.length < 3) return;
    const cmd = d[0]! & 0xf0;
    if (cmd === 0x90 && d[2]! > 0) {
      cb.onNote({ midi: d[1]!, t: c.currentTime });
      cb.onLevel?.(d[2]! / 127, d[1]!);
    }
  };
  inputs.forEach((i) => i.addEventListener('midimessage', handler));
  return { kind: 'midi', stop: () => inputs.forEach((i) => i.removeEventListener('midimessage', handler)) };
}

async function openMicro(c: AudioContext, cb: EarCallbacks): Promise<Ear> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Micro indisponible dans ce navigateur.');
  setAudioSession('play-and-record');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    setAudioSession('playback');
    const name = (e as Error).name;
    throw new Error(name === 'NotAllowedError' ? 'Accès au micro refusé. Autorise-le dans Réglages > Safari > Micro (ou dans les réglages du site).' : 'Impossible d’ouvrir le micro.');
  }
  if (c.state !== 'running') await c.resume().catch(() => undefined);

  const src = c.createMediaStreamSource(stream);
  const an = c.createAnalyser();
  an.fftSize = 2048;
  src.connect(an);
  const buf = new Float32Array(an.fftSize);
  const minRms = sensitivityToRms(getDeviceSettings().sensitivity);
  const seg = new Segmenter({ ...DEFAULT_SEGMENTER, minRms });
  const half = an.fftSize / 2 / c.sampleRate;

  const timer = setInterval(() => {
    an.getFloatTimeDomainData(buf);
    const level = rms(buf);
    // YIN seulement s'il y a du son : économise la batterie.
    const p = level >= minRms * 0.6 ? detectPitch(buf, c.sampleRate) : null;
    const t = c.currentTime - half;
    const note = seg.push({ t, rms: level, freq: p?.freq ?? null, clarity: p?.clarity ?? 0 });
    if (note) cb.onNote(note);
    cb.onLevel?.(level, p && p.clarity >= 0.8 ? Math.round(69 + 12 * Math.log2(p.freq / 440)) : null);
  }, 23);

  return {
    kind: 'micro',
    stop: () => {
      clearInterval(timer);
      src.disconnect();
      stream.getTracks().forEach((tr) => tr.stop());
      setAudioSession('playback');
    },
  };
}

/** Ouvre la meilleure source selon le réglage : MIDI si choisi (ou "auto" et un clavier branché), sinon micro. */
export async function openEar(c: AudioContext, cb: EarCallbacks): Promise<Ear> {
  const pref = getDeviceSettings().input;
  if (pref !== 'micro') {
    const inputs = await midiInputs();
    if (inputs.length) return openMidi(c, cb, inputs);
    if (pref === 'midi') throw new Error('Aucun clavier MIDI détecté. Sur iPhone, Safari ne le permet pas : passe en mode micro.');
  }
  return openMicro(c, cb);
}

/** Enregistre le micro (Jam) : l'audio reste sur l'appareil, jamais envoyé. */
export async function startRecording(): Promise<{ stop: () => Promise<Blob | null> }> {
  setAudioSession('play-and-record');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start(1000);
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          setAudioSession('playback');
          resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType }) : null);
        };
        try {
          rec.stop();
        } catch {
          resolve(null);
        }
      }),
  };
}
