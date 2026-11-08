import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { labelText, type ContentMode, type Label, type Localized } from '@perso/certs-content';

// Même langage visuel que les autres modules (training/ui.tsx), en violet
// pour distinguer le module.
export const BASE = '/certifs'; // = path du registre shell/modules.ts
export const card = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-violet-500';
export const softBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-neutral-100 px-4 py-3 text-sm font-semibold active:scale-[0.98] disabled:opacity-40 dark:bg-neutral-800';
export const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium text-neutral-600 active:bg-neutral-100 dark:text-neutral-300 dark:active:bg-neutral-800';
export const input =
  'w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 outline-none focus:ring-2 focus:ring-violet-500 dark:bg-neutral-800';
export const link = 'font-medium text-violet-600 underline-offset-4 active:underline dark:text-violet-400';
export const muted = 'text-neutral-500 dark:text-neutral-400';

/** Texte { fr, en } selon le mode choisi ; "bilingual" empile les deux langues. */
export function Bilingual({ value, mode, className = '' }: { value: Localized; mode: ContentMode; className?: string }) {
  if (mode !== 'bilingual') {
    return (
      <span lang={mode} className={className}>
        {value[mode]}
      </span>
    );
  }
  return (
    <span className={`grid gap-1 ${className}`}>
      <span lang="fr">{value.fr}</span>
      <span lang="en" className={muted}>
        {value.en}
      </span>
    </span>
  );
}

/** Une étiquette peut être un nom officiel non traduit (chaîne simple). */
export function LabelText({ value, mode }: { value: Label; mode: ContentMode }) {
  return typeof value === 'string' ? <>{value}</> : <Bilingual value={value} mode={mode} />;
}

export { labelText };

export function Badge({ children, className = 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{children}</span>;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-xl px-3 py-1.5 transition ${value === o.value ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PageTitle({ eyebrow, title, children, back }: { eyebrow?: string; title: string; children?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <header className="space-y-1.5">
      {back && (
        <Link to={back.to} className={`inline-flex min-h-11 items-center gap-1 text-sm ${muted}`}>
          ‹ {back.label}
        </Link>
      )}
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">{eyebrow}</p>}
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      {children && <div className={`text-sm leading-relaxed ${muted}`}>{children}</div>}
    </header>
  );
}

export function Loading() {
  return <p className={`mt-12 text-center text-sm ${muted}`}>Chargement…</p>;
}

export function Notice({ tone = 'warn', children }: { tone?: 'warn' | 'info' | 'error'; children: ReactNode }) {
  const style = {
    warn: 'bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-100 dark:ring-amber-900',
    info: 'bg-violet-50 text-violet-900 ring-violet-200 dark:bg-violet-950/50 dark:text-violet-100 dark:ring-violet-900',
    error: 'bg-red-50 text-red-900 ring-red-200 dark:bg-red-950/60 dark:text-red-100 dark:ring-red-900',
  }[tone];
  return <div className={`rounded-2xl px-4 py-3 text-sm ring-1 ${style}`}>{children}</div>;
}

export function Bar({ value, className = 'bg-violet-500' }: { value: number; className?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800" aria-hidden>
      <div className={`h-full ${className}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) =>
  new Intl.DateTimeFormat('fr-FR', opts).format(new Date(iso));

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export const fmtClock = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};
