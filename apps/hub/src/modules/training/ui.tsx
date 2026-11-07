import { useEffect, type ReactNode } from 'react';
import type { DayKind } from '@perso/shared';

export const card = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-indigo-500';
export const softBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-neutral-100 px-4 py-3 text-sm font-semibold active:scale-[0.98] disabled:opacity-40 dark:bg-neutral-800';
export const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium text-neutral-600 active:bg-neutral-100 dark:text-neutral-300 dark:active:bg-neutral-800';
export const input =
  'w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-neutral-800';

export const KIND_STYLE: Record<DayKind, { icon: string; dot: string; label: string }> = {
  strength: { icon: '🏋️', dot: 'bg-indigo-500', label: 'Muscu' },
  circuit: { icon: '🔥', dot: 'bg-orange-500', label: 'Circuit' },
  mobility: { icon: '🧘', dot: 'bg-teal-500', label: 'Mobilité' },
  rest: { icon: '😴', dot: 'bg-transparent', label: 'Repos' },
};

export const fmtKg = (kg: number) => `${String(Math.round(kg * 100) / 100).replace('.', ',')} kg`;
export const fmtClock = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};
export const fmtRest = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ''}` : `${s} s`);
export const fmtDuration = (s: number) => {
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
};
export const fmtVolume = (kg: number) => (kg >= 1000 ? `${(kg / 1000).toFixed(1).replace('.', ',')} t` : `${kg} kg`);

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, label, format }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; label?: string; format?: (v: number) => string }) {
  const btn = 'h-14 w-14 shrink-0 rounded-2xl bg-neutral-100 text-2xl font-medium active:scale-95 disabled:opacity-30 dark:bg-neutral-800';
  const round = (v: number) => Math.round(v * 100) / 100;
  return (
    <div className="flex flex-col items-center">
      {label && <span className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-400">{label}</span>}
      <div className="flex items-center gap-2">
        <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(round(Math.max(min, value - step)))} aria-label="Moins">−</button>
        <span className="min-w-20 text-center text-3xl font-bold tabular-nums">{format ? format(value) : value}</span>
        <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(round(Math.min(max, value + step)))} aria-label="Plus">+</button>
      </div>
    </div>
  );
}

export function Ring({ value, max, size = 220, stroke = 14, className = 'text-indigo-500', children }: { value: number; max: number; size?: number; stroke?: number; className?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="currentColor" className="text-neutral-200 dark:text-neutral-800" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke="currentColor"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className={`${className} transition-[stroke-dashoffset] duration-200 ease-linear`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={`${card} flex flex-col items-center px-6 py-10 text-center`}>
      <span className="text-5xl">{icon}</span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      {children && <div className="mt-2 max-w-sm text-sm leading-relaxed text-neutral-500">{children}</div>}
      {action && <div className="mt-6 w-full max-w-xs">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ error }: { error: Error | null | undefined }) {
  if (!error) return null;
  return <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error.message}</p>;
}

/** Panneau du bas (fiche exercice, choix d'un remplaçant). Fermeture : fond, bouton, Échap. */
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-xl dark:bg-neutral-900"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-white/90 px-5 pb-2 pt-3 backdrop-blur dark:bg-neutral-900/90">
          <span className="mx-auto h-1.5 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
        </div>
        <div className="flex items-center justify-between px-5">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          <button onClick={onClose} className="ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-neutral-800" aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="px-5 pt-2">{children}</div>
      </div>
    </div>
  );
}
