import { LINES } from './lines';
import { bus, duck, getCtx } from './audio';
import { settings } from './settings';

/**
 * Voix du coach : enchaîne des répliques pré-enregistrées (public/coach/*.mp3,
 * décodées en mémoire). Réplique absente ou pas encore chargée : synthèse
 * vocale de l'appareil en secours.
 *
 * Priorités : une annonce (exercice, série, repos) coupe ce qui est en cours ;
 * une phrase de motivation ne coupe jamais une annonce, elle est abandonnée.
 */

const buffers = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<void>>();

export function preload(ids: string[]) {
  const ctx = getCtx();
  if (!ctx) return;
  for (const id of ids) {
    if (buffers.has(id) || loading.has(id) || !LINES[id]) continue;
    loading.set(
      id,
      fetch(`/coach/${id}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => ctx.decodeAudioData(b))
        .then((buf) => void buffers.set(id, buf))
        .catch(() => {
          /* fichier absent : secours synthèse vocale */
        })
        .finally(() => loading.delete(id)),
    );
  }
}

type Priority = 'announce' | 'motivation';
let current: { stop: () => void; priority: Priority } | null = null;
let seq = 0;

function speakFallback(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    const fr = synth.getVoices().find((v) => v.lang.startsWith('fr'));
    if (fr) u.voice = fr;
    u.rate = 1.05;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

/** Dit une suite de répliques (ids de lines.ts ; null ignoré). */
export function say(ids: (string | null | undefined)[], priority: Priority = 'announce') {
  const list = ids.filter((x): x is string => !!x && !!LINES[x]);
  if (!settings.voice || !list.length) return;
  if (current && priority === 'motivation') return; // ne coupe jamais une annonce
  current?.stop();

  const ctx = getCtx();
  const b = bus();
  const my = ++seq;
  let src: AudioBufferSourceNode | null = null;
  let stopped = false;
  duck(true);
  const finish = () => {
    if (stopped) return;
    stopped = true;
    duck(false);
    if (seq === my) current = null;
  };
  current = {
    priority,
    stop: () => {
      try {
        src?.stop();
      } catch {
        /* déjà terminé */
      }
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      finish();
    },
  };

  void (async () => {
    for (const id of list) {
      if (stopped) return;
      await loading.get(id);
      const buf = buffers.get(id);
      if (buf && ctx && b) {
        await new Promise<void>((resolve) => {
          src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(b.voice);
          src.onended = () => resolve();
          src.start();
        });
      } else {
        const l = LINES[id]!;
        await speakFallback(l.text);
      }
    }
    finish();
  })();
}

export function stopVoice() {
  current?.stop();
}
