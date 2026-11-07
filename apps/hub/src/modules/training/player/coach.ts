import { useEffect, useState } from 'react';

/**
 * Utilitaires du lecteur : écran maintenu allumé (Wake Lock, iOS 18.4+ en
 * PWA) et horloge de rafraîchissement. Le son est dans ../coach/.
 */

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
