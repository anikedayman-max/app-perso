/**
 * Moteur audio du module Piano : un seul AudioContext, deux bus.
 *   keys  -> piano synthétisé (démos, accompagnement, touches tapées)
 *   drums -> darbouka / palmas du Jam
 * Uniquement Web Audio : aucune dépendance, aucun échantillon à télécharger,
 * tout marche hors ligne.
 *
 * iOS : le son n'est autorisé qu'après un geste de l'utilisateur, d'où
 * unlockAudio() sur chaque bouton qui lance du son. Le micro bascule la
 * session audio en "play-and-record" (volume de sortie réduit) : on ne
 * l'ouvre que pendant l'écoute, puis on revient en "playback".
 */

let ctx: AudioContext | null = null;
let buses: { keys: GainNode; drums: GainNode } | null = null;

type AudioSessionType = 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
interface NavigatorWithSession extends Navigator {
  audioSession?: { type: AudioSessionType };
}

export function setAudioSession(type: AudioSessionType) {
  const nav = navigator as NavigatorWithSession;
  try {
    if (nav.audioSession) nav.audioSession.type = type;
  } catch {
    /* non supporté */
  }
}

function limiter(c: AudioContext): AudioNode {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  comp.connect(c.destination);
  return comp;
}

/** À appeler dans un gestionnaire de clic/tap. Idempotent. */
export function unlockAudio(): AudioContext | null {
  try {
    setAudioSession('playback');
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      const out = limiter(ctx);
      const mk = (v: number) => {
        const g = ctx!.createGain();
        g.gain.value = v;
        g.connect(out);
        return g;
      };
      buses = { keys: mk(0.9), drums: mk(0.7) };
    }
    if (ctx.state !== 'running') void ctx.resume();
    // Buffer silencieux : débloque la sortie audio sur iOS.
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
    return ctx;
  } catch {
    return null;
  }
}

export const getCtx = () => ctx;
export const getBuses = () => buses;

export function setDrumsLevel(v: number) {
  if (ctx && buses) buses.drums.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
}

/** Garde l'écran allumé pendant un exercice (iOS 16.4+). */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let released = false;
  const acquire = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
    } catch {
      /* refusé ou non supporté */
    }
  };
  const onVis = () => {
    if (!released && document.visibilityState === 'visible') void acquire();
  };
  void acquire();
  document.addEventListener('visibilitychange', onVis);
  return () => {
    released = true;
    document.removeEventListener('visibilitychange', onVis);
    void lock?.release().catch(() => undefined);
  };
}
