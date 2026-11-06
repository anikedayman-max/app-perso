import type { ReactNode } from 'react';
import type { GroceryStore } from '@perso/shared';

/** Couleur d'identification par enseigne (pastilles, bordures). */
export const STORE_STYLE: Record<GroceryStore, { dot: string; ring: string; soft: string }> = {
  jardin_du_val: { dot: 'bg-emerald-500', ring: 'border-l-emerald-500', soft: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' },
  lidl: { dot: 'bg-blue-500', ring: 'border-l-blue-500', soft: 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200' },
  aldi: { dot: 'bg-orange-500', ring: 'border-l-orange-500', soft: 'bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200' },
  g20: { dot: 'bg-rose-500', ring: 'border-l-rose-500', soft: 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200' },
  any: { dot: 'bg-neutral-400', ring: 'border-l-neutral-400', soft: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300' },
};

export const CATEGORY_ICON: Record<string, string> = {
  fruits_legumes: '🥦',
  proteines: '🍗',
  laitiers: '🥛',
  feculents: '🍚',
  epicerie: '🫙',
  surgeles: '🧊',
  boissons: '💧',
  autre: '🛍️',
};

export const card = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950';
export const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium text-neutral-600 active:bg-neutral-100 dark:text-neutral-300 dark:active:bg-neutral-800';

export function ProgressBar({ value, max, className = 'bg-emerald-500' }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200/70 dark:bg-neutral-800">
      <div className={`h-full rounded-full transition-[width] duration-500 ${className}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Stepper({ value, min, max, onChange, suffix }: { value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string }) {
  const btn = 'h-10 w-10 rounded-full bg-neutral-100 text-lg font-medium active:scale-95 disabled:opacity-30 dark:bg-neutral-800';
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="Moins">−</button>
      <span className="min-w-12 text-center text-lg font-semibold tabular-nums">
        {value}
        {suffix && <span className="ml-1 text-xs font-normal text-neutral-500">{suffix}</span>}
      </span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Plus">+</button>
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

const WAIT_STEPS = ['Analyse de ton objectif…', 'Composition des menus…', 'Équilibrage des protéines…', 'Répartition par magasin…', 'Presque prêt…'];

/** Écran d'attente de la génération (~30 s) : squelette + étapes qui défilent. */
export function GeneratingCard({ elapsed }: { elapsed: number }) {
  const step = WAIT_STEPS[Math.min(WAIT_STEPS.length - 1, Math.floor(elapsed / 7))];
  return (
    <div className={`${card} p-6`}>
      <div className="flex items-center gap-3">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        <p className="text-sm font-medium">{step}</p>
      </div>
      <div className="mt-5 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-neutral-100 dark:bg-neutral-800" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
      <p className="mt-4 text-xs text-neutral-400">Environ 30 secondes. Tu peux rester sur cette page.</p>
    </div>
  );
}
