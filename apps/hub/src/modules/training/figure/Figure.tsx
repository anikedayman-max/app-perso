import { useEffect, useMemo, useRef, useState } from 'react';
import { GROUND, VIEWBOX, draw, frameAt, type Illustration, type Shape, type Tone } from './geometry';
import { ILLUSTRATIONS } from './poses';

const TONE: Record<Tone, string> = {
  near: 'text-neutral-800 dark:text-neutral-100',
  far: 'text-neutral-400 dark:text-neutral-500',
  hi: 'text-indigo-500 dark:text-indigo-400',
  hiFar: 'text-indigo-300 dark:text-indigo-700',
  prop: 'text-neutral-500 dark:text-neutral-400',
  propSoft: 'text-neutral-300 dark:text-neutral-600',
};

function ShapeEl({ s }: { s: Shape }) {
  const cls = TONE[s.tone];
  switch (s.k) {
    case 'line':
      return <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} strokeWidth={s.w} stroke="currentColor" strokeLinecap="round" className={cls} />;
    case 'curve':
      return <path d={`M${s.x1} ${s.y1} Q${s.cx} ${s.cy} ${s.x2} ${s.y2}`} strokeWidth={s.w} stroke="currentColor" fill="none" strokeLinecap="round" className={cls} />;
    case 'circle':
      return s.fill ? (
        <circle cx={s.cx} cy={s.cy} r={s.r} fill="currentColor" className={cls} />
      ) : (
        <circle cx={s.cx} cy={s.cy} r={s.r} fill="none" stroke="currentColor" strokeWidth={s.w ?? 3} className={cls} />
      );
    case 'rect':
      return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx ?? 0} fill="currentColor" className={cls} />;
  }
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Illustration d'un exercice. `animate` : boucle entre les positions clés
 * (~30 i/s, uniquement quand elle est visible à l'écran). Sinon, position
 * finale figée -- celle qui montre le muscle au travail.
 */
export function Figure({ id, animate = false, className = '' }: { id: string; animate?: boolean; className?: string }) {
  const ill: Illustration | undefined = ILLUSTRATIONS[id];
  const ref = useRef<SVGSVGElement>(null);
  const [t, setT] = useState(0);
  const [visible, setVisible] = useState(true);
  const play = animate && visible && !reducedMotion() && !!ill && ill.poses.length > 1;

  useEffect(() => {
    if (!animate || !ref.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting));
    io.observe(ref.current);
    return () => io.disconnect();
  }, [animate]);

  useEffect(() => {
    if (!play) return;
    let raf = 0;
    let last = 0;
    const start = performance.now();
    const loop = (now: number) => {
      if (now - last > 33) {
        last = now;
        setT((now - start) / 1000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [play]);

  const shapes = useMemo(() => {
    if (!ill) return [];
    return play ? frameAt(ill, t) : draw(ill, ill.poses[ill.poses.length - 1]!);
  }, [ill, play, t]);

  return (
    <svg ref={ref} viewBox={VIEWBOX} className={className} role="img" aria-hidden={!ill}>
      <line x1={10} y1={GROUND + 3} x2={190} y2={GROUND + 3} stroke="currentColor" strokeWidth={2} className="text-neutral-200 dark:text-neutral-800" strokeLinecap="round" />
      {ill ? shapes.map((s, i) => <ShapeEl key={i} s={s} />) : <text x={100} y={80} textAnchor="middle" className="fill-neutral-400 text-[40px]">🏋️</text>}
    </svg>
  );
}
