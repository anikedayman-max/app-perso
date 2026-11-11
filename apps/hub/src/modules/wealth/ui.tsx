import { createContext, useContext, useState, type ReactNode } from 'react';
import { WEALTH_ENTITY_LABELS, WEALTH_VIEWS, parseScope, type WealthCategory, type WealthEntity, type WealthScope, type WealthView, type WealthZone } from '@perso/shared';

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
  or: { icon: '🥇', bar: 'bg-yellow-500' },
  materiel: { icon: '🚗', bar: 'bg-stone-500' },
  autre: { icon: '📦', bar: 'bg-neutral-400' },
};

export const ENTITY_STYLE: Record<WealthEntity, { icon: string; bar: string; pill: string }> = {
  perso: { icon: '👤', bar: 'bg-indigo-500', pill: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' },
  pro: { icon: '🏢', bar: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
};
export const ZONE_STYLE: Record<WealthZone, { icon: string; bar: string }> = {
  fr: { icon: '🇫🇷', bar: 'bg-blue-500' },
  ma: { icon: '🇲🇦', bar: 'bg-red-500' },
  intl: { icon: '🌍', bar: 'bg-cyan-500' },
};

/** Devises proposées pour un compte saisi à la main. */
export const MANUAL_CURRENCIES = ['EUR', 'MAD', 'USD', 'GBP', 'CHF'] as const;

// ------------------------------------------------------- périmètre perso/pro

export type Scope = WealthScope;
const SCOPE_KEY = 'wealth:scope';
const ScopeCtx = createContext<{ scope: Scope; setScope: (s: Scope) => void }>({ scope: 'all', setScope: () => {} });

function readScope(): Scope {
  try {
    return parseScope(localStorage.getItem(SCOPE_KEY));
  } catch {
    return 'all';
  }
}

/** Filtre Tout / France Perso / France Pro / Maroc Perso / Maroc Pro partagé par les écrans du module (mémorisé sur l'appareil). */
export function ScopeProvider({ children }: { children: ReactNode }) {
  const [scope, set] = useState<Scope>(readScope);
  const setScope = (s: Scope) => {
    set(s);
    try {
      localStorage.setItem(SCOPE_KEY, s);
    } catch {
      /* stockage indisponible : le filtre vaut pour la session */
    }
  };
  return <ScopeCtx.Provider value={{ scope, setScope }}>{children}</ScopeCtx.Provider>;
}
export const useScope = () => useContext(ScopeCtx);

export const VIEW_STYLE: Record<WealthView, { flag: string; short: string; bar: string }> = {
  'fr-perso': { flag: '🇫🇷', short: 'Perso', bar: 'bg-indigo-500' },
  'fr-pro': { flag: '🇫🇷', short: 'Pro', bar: 'bg-emerald-500' },
  'ma-perso': { flag: '🇲🇦', short: 'Perso', bar: 'bg-rose-500' },
  'ma-pro': { flag: '🇲🇦', short: 'Pro', bar: 'bg-amber-500' },
};

export function ScopeSwitch() {
  const { scope, setScope } = useScope();
  const opts: { v: Scope; label: string }[] = [
    { v: 'all', label: 'Tout' },
    ...WEALTH_VIEWS.map((v) => ({ v: v as Scope, label: `${VIEW_STYLE[v].flag} ${VIEW_STYLE[v].short}` })),
  ];
  return (
    <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60" role="radiogroup" aria-label="Périmètre">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={scope === o.v}
          onClick={() => setScope(o.v)}
          className={`flex-1 whitespace-nowrap rounded-xl px-1 py-1.5 transition ${scope === o.v ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EntityPill({ entity }: { entity: WealthEntity }) {
  return <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${ENTITY_STYLE[entity].pill}`}>{WEALTH_ENTITY_LABELS[entity]}</span>;
}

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

/** Taux de change : "10,9" -> 10.9 (6 décimales max, strictement positif). */
export function parseRate(s: string): number | null {
  const t = s.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,6})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}
export const round2 = (n: number) => Math.round(n * 100) / 100;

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
