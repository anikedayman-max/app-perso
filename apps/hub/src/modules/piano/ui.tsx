import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LEVEL_PIANO_LABELS, MASTERY_LABELS, STYLE_LABELS, TAG_LABELS, type Mastery, type PianoLevel, type PianoStyle, type TechniqueTag } from '@perso/shared';

export const BASE = '/piano'; // = path du registre shell/modules.ts

export const card = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-amber-500 dark:text-neutral-950';
export const softBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-neutral-100 px-4 py-3 text-sm font-semibold active:scale-[0.98] disabled:opacity-40 dark:bg-neutral-800';
export const chip = (on: boolean) =>
  `rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95 ${on ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-neutral-950' : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'}`;

export const STYLE_ICON: Record<PianoStyle, string> = { oriental: '🌙', flamenco: '💃', neoclassique: '🎹' };

export function ErrorBanner({ error }: { error: Error | string | null | undefined }) {
  if (!error) return null;
  return <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{typeof error === 'string' ? error : error.message}</p>;
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium text-neutral-500">
      ‹ {label}
    </Link>
  );
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'amber' | 'green' | 'indigo' }) {
  const c = {
    neutral: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${c}`}>{children}</span>;
}

export const styleLabel = (s: PianoStyle) => `${STYLE_ICON[s]} ${STYLE_LABELS[s]}`;
export const levelLabel = (l: PianoLevel) => `${'●'.repeat(l)}${'○'.repeat(3 - l)} ${LEVEL_PIANO_LABELS[l]}`;
export const tagLabel = (t: TechniqueTag) => TAG_LABELS[t];

export function MasteryTag({ m }: { m: Mastery }) {
  return <Tag tone={m === 'acquis' ? 'green' : m === 'en_cours' ? 'amber' : 'neutral'}>{MASTERY_LABELS[m]}</Tag>;
}

export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 py-2 text-left">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-amber-600 dark:bg-amber-500' : 'bg-neutral-300 dark:bg-neutral-700'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[1.375rem]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

/** Choix d'une valeur parmi quelques-unes (segments). */
export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-2xl bg-neutral-100 p-1 text-sm dark:bg-neutral-800">
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          onClick={() => onChange(o.v)}
          className={`flex-1 whitespace-nowrap rounded-xl px-1.5 py-2 transition ${o.v === value ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Meter({ level, max = 0.15 }: { level: number; max?: number }) {
  const pct = Math.min(100, Math.round((Math.sqrt(level / max) || 0) * 100));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
      <div className={`h-full rounded-full transition-[width] duration-75 ${pct > 85 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ScoreRing({ score, size = 132 }: { score: number; size?: number }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 85 ? 'text-emerald-500' : score >= 60 ? 'text-amber-500' : 'text-red-500';
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="currentColor" className="text-neutral-200 dark:text-neutral-800" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke="currentColor" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} className={`${color} transition-[stroke-dashoffset] duration-700`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold tabular-nums">{score}</span>
        <span className="text-xs text-neutral-500">/ 100</span>
      </div>
    </div>
  );
}

export const fmtMin = (s: number) => {
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
};
