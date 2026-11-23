import { useEffect, useRef, useState } from 'react';
import { isBlackKey, noteLabel, type NoteNames, type PNote, type Spelling } from '@perso/shared';

/** Géométrie partagée par le clavier et les notes qui tombent. */
export interface KeyGeom {
  midi: number;
  x: number;
  w: number;
  black: boolean;
}

/** Bornes affichées : on élargit à des touches blanches et à 15 blanches minimum (2 octaves). */
export function keyRange(midis: number[], minWhites = 15): [number, number] {
  const lo0 = midis.length ? Math.min(...midis) : 60;
  const hi0 = midis.length ? Math.max(...midis) : 72;
  let lo = lo0 - 2;
  let hi = hi0 + 2;
  while (isBlackKey(lo)) lo--;
  while (isBlackKey(hi)) hi++;
  const whites = () => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((m) => !isBlackKey(m)).length;
  let toggle = true;
  while (whites() < minWhites) {
    if (toggle) {
      hi++;
      while (isBlackKey(hi)) hi++;
    } else {
      lo--;
      while (isBlackKey(lo)) lo--;
    }
    toggle = !toggle;
  }
  return [lo, hi];
}

export function keyLayout(lo: number, hi: number, width: number): KeyGeom[] {
  const whites = [];
  for (let m = lo; m <= hi; m++) if (!isBlackKey(m)) whites.push(m);
  const ww = width / whites.length;
  const out: KeyGeom[] = [];
  let wi = 0;
  for (let m = lo; m <= hi; m++) {
    if (!isBlackKey(m)) {
      out.push({ midi: m, x: wi * ww, w: ww, black: false });
      wi++;
    } else {
      const bw = ww * 0.62;
      out.push({ midi: m, x: wi * ww - bw / 2, w: bw, black: true });
    }
  }
  return out;
}

export type KeyMark = 'root' | 'strong' | 'mode' | 'target' | 'active' | 'ok' | 'off' | 'left';

const FILL: Record<KeyMark, { white: string; black: string }> = {
  root: { white: '#fbbf24', black: '#b45309' },
  strong: { white: '#fde68a', black: '#d97706' },
  mode: { white: '#fef3c7', black: '#78716c' },
  target: { white: '#c7d2fe', black: '#4f46e5' },
  active: { white: '#818cf8', black: '#4338ca' },
  ok: { white: '#6ee7b7', black: '#059669' },
  off: { white: '#fca5a5', black: '#dc2626' },
  left: { white: '#fdba74', black: '#c2410c' },
};

/**
 * Clavier SVG. Les marques se superposent par ordre de priorité (le jeu en
 * cours prime sur la carte du mode). Toucher une touche la joue (onKey).
 */
export function Keyboard({
  lo,
  hi,
  marks,
  names = 'solfege',
  spelling,
  labelAll = false,
  onKey,
  height = 120,
}: {
  lo: number;
  hi: number;
  marks?: Map<number, KeyMark>;
  names?: NoteNames;
  spelling?: Spelling;
  /** Nom sur toutes les touches marquées (sinon seulement les Do, pour se repérer). */
  labelAll?: boolean;
  onKey?: (midi: number) => void;
  height?: number;
}) {
  // Dessin à la largeur réelle : un viewBox étiré écraserait le texte des touches.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(360);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const keys = keyLayout(lo, hi, W);
  const ww = keys.find((k) => !k.black)!.w;
  const bh = height * 0.62;
  const order = [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)];

  return (
    <div ref={box} className="w-full">
    <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} className="block touch-manipulation select-none" role="img" aria-label="Clavier">
      {order.map((k) => {
        const mark = marks?.get(k.midi);
        const fill = mark ? (k.black ? FILL[mark].black : FILL[mark].white) : k.black ? '#1c1917' : '#ffffff';
        const label = names !== 'aucun' && !k.black && (labelAll ? !!mark : k.midi % 12 === 0) ? noteLabel(k.midi, names, { spelling, octave: !labelAll }) : '';
        const blackLabel = names !== 'aucun' && k.black && labelAll && mark ? noteLabel(k.midi, names, { spelling }) : '';
        return (
          <g key={k.midi} onPointerDown={onKey ? (e) => (e.preventDefault(), onKey(k.midi)) : undefined} className={onKey ? 'cursor-pointer' : undefined}>
            <rect
              x={k.x + (k.black ? 0 : 0.5)}
              y={0}
              width={k.w - (k.black ? 0 : 1)}
              height={k.black ? bh : height - 1}
              rx={k.black ? 3 : 4}
              fill={fill}
              stroke={k.black ? '#0c0a09' : '#d6d3d1'}
              strokeWidth={1}
            />
            {label && (
              <text x={k.x + k.w / 2} y={height - 8} textAnchor="middle" fontSize={Math.min(13, ww * 0.42)} fill="#57534e" fontWeight={600}>
                {label}
              </text>
            )}
            {blackLabel && (
              <text x={k.x + k.w / 2} y={bh - 6} textAnchor="middle" fontSize={Math.min(10, ww * 0.3)} fill="#fff" fontWeight={600}>
                {blackLabel}
              </text>
            )}
          </g>
        );
      })}
    </svg>
    </div>
  );
}

/**
 * Notes qui tombent vers le clavier (comme les vidéos YouTube), synchronisées
 * sur l'horloge audio. Une note touche le clavier à l'instant où elle sonne.
 */
export function Roll({
  lo,
  hi,
  notes,
  t0,
  spb,
  clock,
  height = 180,
  window: lookahead = 2.4,
}: {
  lo: number;
  hi: number;
  notes: PNote[];
  /** Instant (horloge audio) du temps 0, ou null à l'arrêt. */
  t0: number | null;
  spb: number;
  clock: () => number;
  height?: number;
  window?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const draw = () => {
      const w = cv.clientWidth;
      if (cv.width !== Math.round(w * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(height * dpr);
      }
      const g = cv.getContext('2d');
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, height);
      const keys = new Map(keyLayout(lo, hi, w).map((k) => [k.midi, k]));
      // Repères d'octave.
      g.fillStyle = 'rgba(120,113,108,0.12)';
      for (const k of keys.values()) if (k.midi % 12 === 0) g.fillRect(k.x, 0, 1, height);
      if (t0 === null) {
        g.fillStyle = 'rgba(120,113,108,0.55)';
        g.font = '12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('Les notes tomberont ici', w / 2, height / 2);
        return;
      }
      const now = clock();
      const speed = height / lookahead;
      for (const n of notes) {
        const k = keys.get(n.midi);
        if (!k) continue;
        const start = t0 + (n.grace ? (n.start + n.dur) * spb - 0.055 : n.start * spb);
        const dur = n.grace || n.orn ? Math.min(0.09, n.dur * spb) : n.dur * spb;
        const yBottom = height - (start - now) * speed;
        const yTop = yBottom - Math.max(4, dur * speed);
        if (yTop > height || yBottom < 0) continue;
        const playing = now >= start && now <= start + dur;
        g.fillStyle = n.hand === 'l' ? (playing ? '#ea580c' : '#fb923c') : playing ? '#4338ca' : '#818cf8';
        if (n.grace || n.orn) g.globalAlpha = 0.6;
        const pad = k.black ? 0.5 : 2;
        g.beginPath();
        g.roundRect(k.x + pad, yTop, k.w - pad * 2, Math.min(height, yBottom) - yTop, 4);
        g.fill();
        g.globalAlpha = 1;
      }
    };
    let raf = 0;
    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    if (t0 !== null) loop();
    else draw();
    return () => cancelAnimationFrame(raf);
  }, [lo, hi, notes, t0, spb, clock, height, lookahead]);

  return <canvas ref={ref} className="block w-full rounded-t-xl bg-stone-100 dark:bg-stone-900" style={{ height }} />;
}
