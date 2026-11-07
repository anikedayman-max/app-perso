import { useMemo, useState } from 'react';
import { EXERCISE_BY_ID, addDays, e1rm, historyOf, sessionRecords, sessionVolume, summarizeEntry, type TrainingSession } from '@perso/shared';
import { currentWeek, useDeleteSession, useProfile, useSessions } from './api';
import { ExerciseSheet } from './ExerciseSheet';
import { Figure } from './figure/Figure';
import { EmptyState, ErrorBanner, KIND_STYLE, card, fmtDuration, fmtKg, fmtVolume } from './ui';

const short = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const full = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const at = (d: string) => new Date(`${d}T12:00:00`);
const MAIN_PATTERNS = new Set(['squat', 'hinge', 'push_h', 'push_v', 'pull_h', 'pull_v', 'glutes', 'lunge']);
const WEEKS = 8;

export function ProgressPage() {
  const sessions = useSessions();
  const profile = useProfile();
  const [info, setInfo] = useState<string | null>(null);
  const all = useMemo(() => (sessions.data ?? []).filter((s) => s.finished_at), [sessions.data]);
  const target = profile.data?.days_per_week ?? 3;

  const weeks = useMemo(() => {
    const cw = currentWeek();
    return Array.from({ length: WEEKS }, (_, i) => {
      const w = addDays(cw, -7 * (WEEKS - 1 - i));
      const ss = all.filter((s) => s.week_start === w);
      return { w, count: ss.length, volume: ss.reduce((a, s) => a + sessionVolume(s), 0), sec: ss.reduce((a, s) => a + s.duration_s, 0) };
    });
  }, [all]);

  if (sessions.isPending) return <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />;
  if (!all.length)
    return (
      <>
        <ErrorBanner error={sessions.error} />
        <EmptyState icon="📈" title="Ta progression s’affichera ici">
          Séances, régularité, volume soulevé et records : tout se remplit dès ta première séance enregistrée.
        </EmptyState>
      </>
    );

  const thisW = weeks.at(-1)!;
  const lastW = weeks.at(-2)!;
  let streak = 0;
  for (let i = weeks.length - 2; i >= 0 && weeks[i]!.count >= target; i--) streak++;
  if (thisW.count >= target) streak++;
  const volDelta = lastW.volume ? Math.round(((thisW.volume - lastW.volume) / lastW.volume) * 100) : null;
  const month = all.filter((s) => s.day >= addDays(currentWeek(), -28));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Tile label="Cette semaine" value={`${thisW.count}/${target}`} sub="séances" accent />
        <Tile label="Régularité" value={streak ? `${streak} sem.` : '–'} sub="objectif tenu d’affilée" />
        <Tile label="Volume semaine" value={thisW.volume ? fmtVolume(thisW.volume) : '–'} sub={volDelta != null ? `${volDelta >= 0 ? '+' : ''}${volDelta} % vs sem. dernière` : 'kg × reps'} />
        <Tile label="4 dernières semaines" value={fmtDuration(month.reduce((a, s) => a + s.duration_s, 0))} sub={`${month.length} séance${month.length > 1 ? 's' : ''}`} />
      </div>

      <section className={`${card} p-4`}>
        <h3 className="text-sm font-semibold">Séances par semaine</h3>
        <Bars data={weeks.map((w) => ({ label: short.format(at(w.w)), v: w.count, txt: w.count ? String(w.count) : '' }))} goal={target} />
      </section>

      {weeks.some((w) => w.volume > 0) && (
        <section className={`${card} p-4`}>
          <h3 className="text-sm font-semibold">Volume soulevé</h3>
          <Bars data={weeks.map((w) => ({ label: short.format(at(w.w)), v: w.volume, txt: w.volume ? fmtVolume(w.volume) : '' }))} />
        </section>
      )}

      <Lifts sessions={all} onInfo={setInfo} />
      <History sessions={all} />
      <ExerciseSheet id={info} onClose={() => setInfo(null)} sessions={all} />
    </div>
  );
}

function Tile({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className={accent ? 'rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-white shadow-sm' : `${card} p-4`}>
      <p className={`text-xs ${accent ? 'text-white/75' : 'text-neutral-500'}`}>{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      <p className={`text-[11px] ${accent ? 'text-white/75' : 'text-neutral-400'}`}>{sub}</p>
    </div>
  );
}

/** Histogramme minimal : une barre par semaine, valeur au-dessus, ligne d'objectif optionnelle. */
function Bars({ data, goal }: { data: { label: string; v: number; txt: string }[]; goal?: number }) {
  const max = Math.max(1, goal ?? 0, ...data.map((d) => d.v));
  const H = 96;
  return (
    <div className="relative mt-3">
      {goal != null && (
        <div className="absolute inset-x-0 border-t border-dashed border-indigo-400/70" style={{ top: 16 + H - (goal / max) * H }}>
          <span className="absolute -top-4 right-0 text-[10px] text-indigo-500">objectif {goal}</span>
        </div>
      )}
      <div className="flex items-end gap-1.5" style={{ height: H + 16 }}>
        {data.map((d, i) => (
          <div key={i} className="flex flex-1 flex-col items-center justify-end">
            <span className="mb-0.5 text-[10px] tabular-nums text-neutral-500">{d.txt}</span>
            <div
              className={`w-full rounded-t-md ${i === data.length - 1 ? 'bg-indigo-500' : 'bg-indigo-200 dark:bg-indigo-900'}`}
              style={{ height: Math.max(d.v ? 4 : 0, (d.v / max) * H) }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center text-[10px] text-neutral-400">
            {i % 2 === data.length % 2 ? d.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-[11px] text-neutral-400">1 séance</span>;
  const W = 80;
  const H = 28;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${H - 2 - ((v - lo) / Math.max(1, hi - lo)) * (H - 4)}`).join(' ');
  const up = values.at(-1)! >= values[0]!;
  return (
    <svg width={W} height={H} className={up ? 'text-emerald-500' : 'text-amber-500'} aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Mouvements principaux : meilleure série (1RM estimé, Epley) et tendance. */
function Lifts({ sessions, onInfo }: { sessions: TrainingSession[]; onInfo: (id: string) => void }) {
  const lifts = useMemo(() => {
    const ids = new Set(sessions.flatMap((s) => s.entries.filter((e) => e.sets.some((x) => (x.kg ?? 0) > 0)).map((e) => e.ex)));
    return [...ids]
      .filter((id) => MAIN_PATTERNS.has(EXERCISE_BY_ID[id]?.pattern ?? ''))
      .map((id) => {
        const h = historyOf(id, sessions).reverse();
        const series = h.map((x) => Math.max(...x.entry.sets.map((s) => e1rm(s.kg ?? 0, s.reps ?? 0))));
        const best = Math.max(...series);
        return { id, series: series.slice(-12), best, last: h.at(-1)! };
      })
      .sort((a, b) => b.best - a.best);
  }, [sessions]);
  if (!lifts.length) return null;
  return (
    <section className={`${card} p-4`}>
      <h3 className="text-sm font-semibold">Mouvements principaux</h3>
      <p className="text-[11px] text-neutral-400">Max estimé sur 1 répétition, calculé depuis tes séries</p>
      <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
        {lifts.map((l) => (
          <li key={l.id}>
            <button onClick={() => onInfo(l.id)} className="flex w-full items-center gap-3 py-2 text-left">
              <Figure id={l.id} className="h-10 w-12 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{EXERCISE_BY_ID[l.id]?.name}</span>
                <span className="block text-xs text-neutral-500">Dernière : {summarizeEntry(l.last.entry)}</span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold tabular-nums">{fmtKg(Math.round(l.best))}</span>
                <Spark values={l.series} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const FEEL = ['', '😫', '😕', '🙂', '😀', '🔥'];

function History({ sessions }: { sessions: TrainingSession[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const del = useDeleteSession();
  return (
    <section>
      <h3 className="mb-2 px-1 text-sm font-semibold">Historique</h3>
      <ul className="space-y-2">
        {sessions.slice(0, 40).map((s) => {
          const prs = sessionRecords(s, sessions);
          const vol = sessionVolume(s);
          const isOpen = open === s.id;
          return (
            <li key={s.id} className={`${card} overflow-hidden`}>
              <button onClick={() => setOpen(isOpen ? null : s.id)} className="flex w-full items-center gap-3 p-3 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-xl dark:bg-neutral-800">{KIND_STYLE[s.kind].icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {s.title} {s.feeling ? FEEL[s.feeling] : ''}
                  </span>
                  <span className="block text-xs capitalize text-neutral-500">
                    {full.format(at(s.day))} · {fmtDuration(s.duration_s)}
                    {vol ? ` · ${fmtVolume(vol)}` : ''}
                  </span>
                </span>
                {prs.length > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">🥇 {prs.length}</span>}
              </button>
              {isOpen && (
                <div className="border-t border-neutral-100 px-3 pb-3 pt-2 text-sm dark:border-neutral-800">
                  <ul className="space-y-1">
                    {s.entries.map((e) => (
                      <li key={e.ex} className="flex justify-between gap-3">
                        <span className="truncate text-neutral-600 dark:text-neutral-300">{EXERCISE_BY_ID[e.ex]?.name ?? e.ex}</span>
                        <span className="shrink-0 font-medium tabular-nums">{summarizeEntry(e)}</span>
                      </li>
                    ))}
                  </ul>
                  {s.notes && <p className="mt-2 rounded-xl bg-neutral-50 p-2 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">📝 {s.notes}</p>}
                  <button
                    onClick={() => {
                      if (confirm('Supprimer cette séance de l’historique ?')) del.mutate(s.id);
                    }}
                    className="mt-3 text-xs font-medium text-rose-600"
                  >
                    Supprimer
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
