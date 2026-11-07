import { useEffect, useState, type ReactNode } from 'react';
import { NUTRITION_MEAL_LABELS, type NutritionFoodSource, type NutritionMeal } from '@perso/shared';
import { MEAL_ORDER } from './api';
import { fmt } from './calc';

// Composants propres au module (CLAUDE.md §10.5 : on ne dépend pas des autres
// modules). Accent orange, pour distinguer Nutrition de Courses (vert).

export const BASE = '/nutrition'; // = path du registre shell/modules.ts

export const card = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-orange-400 dark:text-orange-950';
export const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium text-neutral-600 active:bg-neutral-100 dark:text-neutral-300 dark:active:bg-neutral-800';
export const field =
  'w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-800';

export const MEAL_ICON: Record<NutritionMeal, string> = { petit_dej: '☕', dejeuner: '🍽️', diner: '🌙', collation: '🍎' };

/** Couleurs fixes par macro, partout dans le module. */
export const MACRO_STYLE = {
  protein_g: { label: 'Protéines', short: 'P', dot: 'bg-sky-500', text: 'text-sky-700 dark:text-sky-300' },
  carbs_g: { label: 'Glucides', short: 'G', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' },
  fat_g: { label: 'Lipides', short: 'L', dot: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-300' },
} as const;
export type MacroKey = keyof typeof MACRO_STYLE;
export const MACROS: MacroKey[] = ['protein_g', 'carbs_g', 'fat_g'];

export const SOURCE_LABEL: Record<NutritionFoodSource, string> = {
  ciqual: 'Source : Anses, table de composition nutritionnelle Ciqual',
  off: 'Source : Open Food Facts (licence ODbL)',
  custom: 'Aliment perso',
  ai: 'Estimation à partir d’une photo',
};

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

/** Grammes de P / G / L sur une ligne, avec pastille de couleur. */
export function MacroLine({ v, className = '' }: { v: Record<MacroKey, number | null>; className?: string }) {
  return (
    <span className={`inline-flex gap-2.5 text-xs text-neutral-500 tabular-nums ${className}`}>
      {MACROS.map((k) => (
        <span key={k} className="inline-flex items-center gap-1">
          <span className={`h-1.5 w-1.5 rounded-full ${MACRO_STYLE[k].dot}`} />
          {MACRO_STYLE[k].short} {fmt(v[k])}
        </span>
      ))}
    </span>
  );
}

/** Choix du repas : 4 pastilles. */
export function MealPicker({ value, onChange }: { value: NutritionMeal; onChange: (m: NutritionMeal) => void }) {
  return (
    <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-xs dark:bg-neutral-800/60" role="radiogroup" aria-label="Repas">
      {MEAL_ORDER.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          onClick={() => onChange(m)}
          className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 transition ${
            value === m ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'
          }`}
        >
          <span className="text-base leading-none">{MEAL_ICON[m]}</span>
          {NUTRITION_MEAL_LABELS[m].replace('Petit-déjeuner', 'Petit-déj')}
        </button>
      ))}
    </div>
  );
}

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/** "Aujourd'hui", "Hier", "Demain" ou "samedi 7 novembre". */
export function dayLabel(day: string, todayDay: string): string {
  const diff = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${todayDay}T00:00:00Z`)) / 864e5);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === -1) return 'Hier';
  if (diff === 1) return 'Demain';
  const s = dayFmt.format(new Date(`${day}T12:00:00Z`));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const isIsoDay = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Valeur retardée (recherche au fil de la frappe sans une requête par touche). */
export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Anneau de progression des kcal ; passe en rouge au-delà de la cible. */
export function KcalRing({ value, max, size = 96 }: { value: number; max: number; size?: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const ratio = max > 0 ? value / max : 0;
  const over = ratio > 1;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="shrink-0 -rotate-90" role="img" aria-label={`${Math.round(ratio * 100)} % de la cible`}>
      <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className="stroke-neutral-200/70 dark:stroke-neutral-800" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.min(1, ratio))}
        className={`transition-[stroke-dashoffset] duration-500 ${over ? 'stroke-rose-500' : 'stroke-orange-500'}`}
      />
    </svg>
  );
}

/** Barre de progression d'une macro, dans sa couleur. */
export function MacroBar({ macro, value, max }: { macro: MacroKey; value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200/70 dark:bg-neutral-800">
      <div className={`h-full rounded-full transition-[width] duration-500 ${MACRO_STYLE[macro].dot}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Pastilles de choix (sexe, objectif, rythme…). */
export function Chips<T extends string | number>({ value, options, onChange }: { value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${
            value === o.value ? 'bg-orange-500 text-white dark:bg-orange-400 dark:text-orange-950' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
