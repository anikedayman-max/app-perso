import { useCallback, useEffect, useRef, useState } from 'react';
import type { PNote } from '@perso/shared';
import { getBuses, getCtx, unlockAudio } from './audio/engine';
import { playNote, scheduleNotes, type Scheduled } from './audio/synth';

export const audioClock = () => getCtx()?.currentTime ?? 0;

/** Notes sonnant à l'instant `now` d'une lecture programmée. */
export function activeAt(notes: PNote[], t0: number, spb: number, now: number): Set<number> {
  const s = new Set<number>();
  for (const n of notes) {
    const start = t0 + (n.grace ? (n.start + n.dur) * spb - 0.055 : n.start * spb);
    const dur = n.grace || n.orn ? 0.09 : n.dur * spb;
    if (now >= start && now < start + dur) s.add(n.midi);
  }
  return s;
}

/**
 * Lecture d'une phrase avec suivi visuel : notes actives (clavier) et
 * horloge (notes qui tombent). Rafraîchi à ~30 images/s pendant la lecture.
 */
export function usePlayer() {
  const [state, setState] = useState<{ notes: PNote[]; t0: number; spb: number; end: number } | null>(null);
  const [active, setActive] = useState<Set<number>>(new Set());
  const sched = useRef<Scheduled | null>(null);
  const onEnd = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    sched.current?.stop();
    sched.current = null;
    onEnd.current = null;
    setState(null);
    setActive(new Set());
  }, []);

  const play = useCallback(
    (notes: PNote[], bpm: number, opts: { hands?: ('r' | 'l')[]; onEnd?: () => void; delay?: number } = {}) => {
      const c = unlockAudio();
      const b = getBuses();
      if (!c || !b) return;
      sched.current?.stop();
      const shown = opts.hands ? notes.filter((n) => opts.hands!.includes(n.hand)) : notes;
      const s = scheduleNotes(c, b.keys, shown, bpm, { delay: opts.delay ?? 0.35 });
      sched.current = s;
      onEnd.current = opts.onEnd ?? null;
      setState({ notes: shown, t0: s.t0, spb: s.spb, end: s.end });
    },
    [],
  );

  useEffect(() => {
    if (!state) return;
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      const now = audioClock();
      if (now > state.end + 0.15) {
        const cb = onEnd.current;
        sched.current = null;
        onEnd.current = null;
        setState(null);
        setActive(new Set());
        cb?.();
        return;
      }
      if (ts - last > 33) {
        last = ts;
        setActive(activeAt(state.notes, state.t0, state.spb, now));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  useEffect(() => () => sched.current?.stop(), []);

  return { play, stop, playing: state !== null, notes: state?.notes ?? [], t0: state?.t0 ?? null, spb: state?.spb ?? 0.5, active };
}

/** Joue une touche tapée à l'écran. */
export function tapNote(midi: number) {
  const c = unlockAudio();
  const b = getBuses();
  if (c && b) playNote(c, b.keys, midi, c.currentTime + 0.01, 0.6, 0.7);
}
