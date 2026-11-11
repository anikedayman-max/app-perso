import type { ReactNode } from 'react';
import type { WealthCategory } from '@perso/shared';

// Composants propres au module (CLAUDE.md §10.5 : on ne dépend pas des autres
// modules). Accent indigo, pour distinguer Patrimoine des autres modules.

export const BASE = '/patrimoine'; // = path du registre shell/modules.ts

export const card = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-indigo-400 dark:text-indigo-950';
export const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium text-neutral-600 active:bg-neutral-100 dark:text-neutral-300 dark:active:bg-neutral-800';
export const dangerBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium text-red-600 active:bg-red-50 dark:text-red-400 dark:active:bg-red-950';
export const field =
  'w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-neutral-800';

/** Couleur fixe par catégorie, partout dans le module (barre + pastille). */
export const CATEGORY_STYLE: Record<WealthCategory, { icon: string; bar: string }> = {
  cash: { icon: '💶', bar: 'bg-sky-500' },
  livret: { icon: '🏦', bar: 'bg-teal-500' },
  pea: { icon: '📈', bar: 'bg-indigo-500' },
  cto: { icon: '📊', bar: 'bg-violet-500' },
  assurance_vie: { icon: '🛡️', bar: 'bg-amber-500' },
  crypto: { icon: '🪙', bar: 'bg-orange-500' },
  immobilier: { icon: '🏠', bar: 'bg-rose-500' },
  autre: { icon: '📦', bar: 'bg-neutral-400' },
};

const eur0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtEur = (n: number, cents = false) => (cents ? eur2 : eur0).format(n);
export const fmtMoney = (n: number, currency: string) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
export const fmtNum = (n: number, max = 4) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: max }).format(n);
export const fmtPct = (n: number, sign = false) =>
  new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: sign ? 'exceptZero' : 'auto' }).format(n);

const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const fmtDay = (d: string) => dayFmt.format(new Date(`${d}T12:00:00Z`));

/** "12 345,67" ou "12345.67" -> nombre ; vide ou invalide -> null. */
export function parseAmount(s: string): number | null {
  const t = s.replace(/[\s  €]/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d{0,2})?$/.test(t)) return null;
  return Number(t);
}

export function Skeleton({ className = 'h-24' }: { className?: string }) {
  return <div className={`animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60 ${className}`} />;
}

export function ErrorBanner({ error }: { error: Error | null | undefined }) {
  if (!error) return null;
  return <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error.message}</p>;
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

/** Variation colorée : vert en hausse, rouge en baisse. */
export function Delta({ value, base }: { value: number; base: number }) {
  const pct = base !== 0 ? value / Math.abs(base) : null;
  const tone = value > 0 ? 'text-emerald-600 dark:text-emerald-400' : value < 0 ? 'text-red-600 dark:text-red-400' : 'text-neutral-500';
  return (
    <span className={`tabular-nums ${tone}`}>
      {value > 0 ? '+' : ''}
      {fmtEur(value)}
      {pct !== null && ` (${fmtPct(pct, true)})`}
    </span>
  );
}
