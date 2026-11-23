import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import {
  JAM_BY_ID,
  MODE_BY_ID,
  PHRASES,
  PHRASE_BY_ID,
  PIANO_KIND_LABELS,
  PIANO_RULES_MODEL,
  TECHNIQUE_BY_ID,
  WORKSHOP_BY_ID,
  addDays,
  type PianoLog,
  type PianoPlanItem,
} from '@perso/shared';
import { currentWeek, today, useGeneratePlan, useLog, useMastery, usePlan, useProfile } from './api';
import { BASE, ErrorBanner, card, fmtMin, softBtn } from './ui';

const DOW = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const KIND_ICON = { echo: '👂', jam: '🥁', atelier: '🛠️' } as const;

export const itemTitle = (it: Pick<PianoPlanItem, 'kind' | 'ref'>) =>
  it.kind === 'echo' ? (PHRASE_BY_ID[it.ref]?.title ?? it.ref) : it.kind === 'jam' ? (JAM_BY_ID[it.ref]?.title ?? it.ref) : (TECHNIQUE_BY_ID[it.ref]?.title ?? WORKSHOP_BY_ID[it.ref]?.title ?? it.ref);
const itemLink = (it: PianoPlanItem) => `${BASE}/${it.kind}/${it.ref}`;
const isDone = (log: PianoLog[], day: string, it: Pick<PianoPlanItem, 'kind' | 'ref'>) => log.some((l) => l.day === day && l.kind === it.kind && l.ref === it.ref);

export function CoachPage() {
  const week = currentWeek();
  const profile = useProfile().data;
  const plan = usePlan(week);
  const log = useLog();
  const mastery = useMastery().data;
  const generate = useGeneratePlan(week);
  const asked = useRef(false);

  // Pas encore de plan cette semaine : les règles locales en proposent un tout de suite.
  useEffect(() => {
    if (profile && log.data && plan.isSuccess && !plan.data && !asked.current) {
      asked.current = true;
      generate.mutate(undefined);
    }
  }, [profile, log.data, plan.isSuccess, plan.data, generate]);

  const entries = log.data ?? [];
  const t = today();
  const weekLog = entries.filter((l) => l.day >= week && l.day <= addDays(week, 6));
  const weekSecs = weekLog.reduce((s, l) => s + l.duration_s, 0);
  const practicedDays = new Set(weekLog.map((l) => l.day));
  let streak = 0;
  for (let d = practicedDays.has(t) ? t : addDays(t, -1); entries.some((l) => l.day === d); d = addDays(d, -1)) streak++;
  const acquired = mastery ? Object.values(mastery).filter((m) => m === 'acquis').length : 0;

  const p = plan.data;
  const theme = p ? MODE_BY_ID[p.theme] : undefined;
  const todayPlan = p?.days.find((d) => d.day === t);
  const todayDone = todayPlan ? todayPlan.items.filter((it) => isDone(entries, t, it)).length : 0;

  return (
    <div className="space-y-4">
      <ErrorBanner error={plan.error ?? log.error ?? generate.error} />

      <section className="rounded-3xl bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 p-5 text-white shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-white/75">Semaine du {new Date(`${week}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p>
            <h2 className="mt-1 text-2xl font-bold">{theme ? theme.name : '…'}</h2>
          </div>
          <Link to={`${BASE}/profil`} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur" aria-label="Réglages">
            ⚙︎ Réglages
          </Link>
        </div>
        {theme && <p className="mt-2 text-sm leading-relaxed text-white/90">{theme.shape}</p>}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Stat value={fmtMin(weekSecs)} label="cette semaine" />
          <Stat value={`${streak} j`} label="d’affilée" />
          <Stat value={`${acquired}/${PHRASES.length}`} label="phrases acquises" />
        </div>
      </section>

      {p?.coach_note && (
        <section className={`${card} p-4`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">Mot du coach</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{p.coach_note}</p>
        </section>
      )}

      {plan.isPending || (!p && generate.isPending) ? (
        <div className="h-48 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />
      ) : p ? (
        <>
          <section className={`${card} overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
              <div>
                <h3 className="font-semibold">Aujourd’hui{todayPlan && !todayPlan.rest ? ` · ${todayPlan.title}` : ''}</h3>
                {todayPlan && !todayPlan.rest && (
                  <p className="text-xs text-neutral-500">
                    {todayDone}/{todayPlan.items.length} fait · {todayPlan.items.reduce((s, i) => s + i.minutes, 0)} min
                  </p>
                )}
              </div>
            </div>
            {!todayPlan || todayPlan.rest ? (
              <div className="p-4 text-sm text-neutral-500">
                Repos prévu. Si l’envie te prend : <Link to={`${BASE}/jam`} className="font-semibold text-amber-600">un Jam libre</Link>, sans objectif.
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {todayPlan.items.map((it, i) => {
                  const done = isDone(entries, t, it);
                  return (
                    <li key={i}>
                      <Link to={itemLink(it)} className="flex items-center gap-3 px-4 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg ${done ? 'bg-emerald-100 dark:bg-emerald-950' : 'bg-amber-50 dark:bg-amber-950/50'}`}>{done ? '✓' : KIND_ICON[it.kind]}</span>
                        <div className="min-w-0 flex-1">
                          <p className={`truncate font-medium ${done ? 'text-neutral-400 line-through' : ''}`}>{itemTitle(it)}</p>
                          <p className="truncate text-xs text-neutral-500">
                            {PIANO_KIND_LABELS[it.kind]} · {it.minutes} min{it.note ? ` · ${it.note}` : ''}
                          </p>
                        </div>
                        <span className="text-neutral-300">›</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={`${card} p-4`}>
            <div className="grid grid-cols-7 gap-1 text-center">
              {p.days.map((d, i) => {
                const doneAny = practicedDays.has(d.day);
                const isToday = d.day === t;
                return (
                  <div key={d.day} className={`rounded-xl py-2 ${isToday ? 'bg-amber-50 ring-1 ring-amber-300 dark:bg-amber-950/40 dark:ring-amber-700' : ''}`}>
                    <p className="text-[11px] text-neutral-500">{DOW[i]}</p>
                    <p className="mt-1 text-lg leading-none">{doneAny ? '✅' : d.rest ? '·' : d.day < t ? '○' : '🎹'}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{p.summary}</p>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-neutral-400">{p.model === PIANO_RULES_MODEL ? 'Plan automatique' : 'Plan du coach'}</span>
              <button className={`${softBtn} px-3 py-2 text-xs`} disabled={generate.isPending} onClick={() => generate.mutate(undefined)}>
                {generate.isPending ? '…' : '↻ Refaire le plan'}
              </button>
            </div>
          </section>

          <WeekDetails days={p.days} log={entries} todayDay={t} />
        </>
      ) : null}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white/15 px-2 py-2 backdrop-blur">
      <p className="text-lg font-bold tabular-nums">{value}</p>
      <p className="text-[11px] text-white/80">{label}</p>
    </div>
  );
}

function WeekDetails({ days, log, todayDay }: { days: { day: string; rest: boolean; title: string; items: PianoPlanItem[] }[]; log: PianoLog[]; todayDay: string }) {
  const upcoming = days.filter((d) => !d.rest && d.day > todayDay);
  if (!upcoming.length) return null;
  return (
    <section className="space-y-2">
      <h3 className="px-1 text-sm font-semibold text-neutral-500">À venir</h3>
      {upcoming.map((d) => (
        <details key={d.day} className={`${card} group p-4`}>
          <summary className="flex cursor-pointer list-none items-center justify-between">
            <span className="font-medium">
              {new Date(`${d.day}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' })} · {d.title}
            </span>
            <span className="text-xs text-neutral-400">{d.items.reduce((s, i) => s + i.minutes, 0)} min</span>
          </summary>
          <ul className="mt-3 space-y-1.5 text-sm">
            {d.items.map((it, i) => (
              <li key={i} className="flex items-center gap-2">
                <span>{KIND_ICON[it.kind]}</span>
                <Link to={itemLink(it)} className="flex-1 truncate">
                  {itemTitle(it)}
                </Link>
                {isDone(log, d.day, it) && <span className="text-emerald-600">✓</span>}
                <span className="text-xs text-neutral-400">{it.minutes} min</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
