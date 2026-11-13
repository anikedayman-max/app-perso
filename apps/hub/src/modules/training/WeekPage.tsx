import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  EXERCISE_BY_ID,
  MUSCLES,
  MUSCLE_LABELS,
  RULES_MODEL,
  addDays,
  alternatives,
  availableEquipment,
  blockSeconds,
  SESSION_CHOICES,
  buildTargetedDay,
  buildTemplateDay,
  recommend,
  sessionVolume,
  weeklySetsByMuscle,
  withFinisher,
  type Muscle,
  type ProgramBlock,
  type ProgramDay,
  type TrainingGoal as TrainingProfileGoal,
  type TrainingProgram,
  type TrainingSession,
} from '@perso/shared';
import { currentWeek, today, useGenerateProgram, useProfile, useProgram, useReplaceDay, useSessions, useSwapExercise } from './api';
import { ExerciseSheet, SwapSheet } from './ExerciseSheet';
import { Figure } from './figure/Figure';
import { beforeTips } from './coach/tips';
import { startDraft, useDraft } from './player/draft';
import { EmptyState, ErrorBanner, KIND_STYLE, Sheet, card, fmtDuration, fmtKg, fmtRest, fmtVolume, ghostBtn, primaryBtn } from './ui';

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', o);
const dow = fmt({ weekday: 'short' });
const dnum = fmt({ day: 'numeric' });
const long = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const short = fmt({ day: 'numeric', month: 'short' });
const at = (d: string) => new Date(`${d}T12:00:00`);

/** Séances qui comptent dans l'objectif hebdo (la mobilité est un bonus). */
const isSession = (d: ProgramDay) => d.kind === 'strength' || d.kind === 'circuit';

export function WeekPage() {
  const [week, setWeek] = useState(currentWeek);
  const [selected, setSelected] = useState<string | null>(null);
  const program = useProgram(week);
  const sessions = useSessions();
  const generate = useGenerateProgram(week);
  const [draft] = useDraft();
  const navigate = useNavigate();
  const t = today();

  const days = program.data?.days ?? [];
  const day = days.find((d) => d.day === selected) ?? days.find((d) => d.day === t) ?? days[0];
  const done = (sessions.data ?? []).filter((s) => s.finished_at && s.week_start === week && s.kind !== 'mobility');
  const planned = days.filter(isSession).length;
  const doneDays = new Set(done.map((s) => s.day));

  const nav = 'flex h-10 w-10 items-center justify-center rounded-full text-xl text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800';
  const goWeek = (n: number) => {
    setWeek((w) => addDays(w, n));
    setSelected(null);
  };

  return (
    <div className="space-y-4">
      {draft && (
        <button onClick={() => navigate('/sport/seance')} className="flex w-full items-center gap-3 rounded-3xl bg-indigo-600 p-4 text-left text-white shadow-sm active:scale-[0.99]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-lg">{draft.finished_at ? '☁︎' : '▶'}</span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">{draft.finished_at ? 'Séance en attente d’envoi' : 'Séance en cours'}</span>
            <span className="block text-xs text-white/80">{draft.title} · {draft.finished_at ? 'envoi au retour du réseau' : 'touche pour reprendre'}</span>
          </span>
        </button>
      )}

      <div className="flex items-center justify-between">
        <button className={nav} onClick={() => goWeek(-7)} aria-label="Semaine précédente">‹</button>
        <button onClick={() => { setWeek(currentWeek()); setSelected(null); }} className="text-center">
          <span className="block text-base font-semibold">{week === currentWeek() ? 'Cette semaine' : `Semaine du ${short.format(at(week))}`}</span>
          <span className="block text-xs text-neutral-500">{short.format(at(week))} – {short.format(at(addDays(week, 6)))}</span>
        </button>
        <button className={nav} onClick={() => goWeek(7)} aria-label="Semaine suivante">›</button>
      </div>

      <ErrorBanner error={program.error ?? generate.error} />

      {program.isPending ? (
        <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />
      ) : !program.data ? (
        <EmptyState
          icon="🗓️"
          title="Pas encore de programme"
          action={
            <button onClick={() => generate.mutate(undefined)} disabled={generate.isPending} className={`${primaryBtn} w-full`}>
              ✨ Générer cette semaine
            </button>
          }
        >
          Ton programme se construit à partir de ton profil et de tes dernières séances. Le coach Claude peut aussi te préparer la semaine chaque dimanche.
        </EmptyState>
      ) : (
        <>
          <Hero program={program.data} done={done.length} planned={planned} />

          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const active = d.day === day?.day;
              const ok = doneDays.has(d.day);
              return (
                <button
                  key={d.day}
                  onClick={() => setSelected(d.day)}
                  className={`relative flex flex-col items-center rounded-2xl py-2 transition ${active ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'bg-white ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10'}`}
                >
                  <span className={`text-[11px] uppercase ${active ? 'opacity-70' : 'text-neutral-400'}`}>{dow.format(at(d.day)).replace('.', '')}</span>
                  <span className="text-base font-semibold tabular-nums">{dnum.format(at(d.day))}</span>
                  {ok ? <span className="text-[10px] leading-none text-emerald-500">✓</span> : <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${KIND_STYLE[d.kind].dot}`} />}
                  {d.day === t && !active && <span className="absolute -top-1 right-1 h-2 w-2 rounded-full bg-rose-500" />}
                </button>
              );
            })}
          </div>

          {day && (
            <DayDetail
              key={day.day}
              program={program.data}
              week={week}
              day={day}
              dayIdx={days.indexOf(day)}
              isToday={day.day === t}
              sessions={sessions.data ?? []}
              hasDraft={!!draft && !draft.finished_at}
              onStart={(plan) => {
                startDraft({ day: t, week_start: currentWeek(), plan, deload: program.data!.deload });
                navigate('/sport/seance');
              }}
              onResume={() => navigate('/sport/seance')}
            />
          )}

          <div className="pt-2 text-center">
            <button onClick={() => generate.mutate(undefined)} disabled={generate.isPending} className={ghostBtn}>
              ↻ Recalculer la semaine
            </button>
            <p className="text-[11px] text-neutral-400">
              {program.data.model === RULES_MODEL ? 'À partir de ton profil et de tes dernières séances.' : 'Remplace le programme préparé par le coach Claude.'}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function Hero({ program, done, planned }: { program: TrainingProgram; done: number; planned: number }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-sm">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
          {program.model === RULES_MODEL ? '📐 Programme automatique' : '🤖 Préparé par le coach Claude'}
        </span>
        {program.deload && <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">🪶 Semaine allégée</span>}
      </div>
      <p className="text-sm leading-relaxed text-white/90">{program.summary}</p>
      {program.coach_note && (
        <button onClick={() => setOpen((o) => !o)} className="mt-3 block w-full rounded-2xl bg-white/15 p-3 text-left text-sm">
          <span className="font-semibold">💬 Le mot du coach</span>
          <span className={`mt-1 block text-white/85 ${open ? '' : 'line-clamp-2'}`}>{program.coach_note}</span>
        </button>
      )}
      <MuscleVolume program={program} />
      <div className="mt-4 flex items-center gap-3">
        <div className="flex gap-1">
          {Array.from({ length: planned }, (_, i) => (
            <span key={i} className={`h-2.5 w-6 rounded-full ${i < done ? 'bg-white' : 'bg-white/25'}`} />
          ))}
        </div>
        <span className="text-xs text-white/85">
          {done}/{planned} séance{planned > 1 ? 's' : ''}
        </span>
      </div>
    </section>
  );
}

/** Séries de travail par muscle sur la semaine, avec le repère 10-20 des coachs. */
function MuscleVolume({ program }: { program: TrainingProgram }) {
  const v = weeklySetsByMuscle(program.days);
  const rows = MUSCLES.filter((mu) => v[mu] > 0);
  if (!rows.length) return null;
  return (
    <div className="mt-3">
      <p className="text-[11px] text-white/75">Séries par muscle cette semaine (repère 10-20)</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {rows.map((mu) => (
          <span key={mu} className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${v[mu] >= 10 && v[mu] <= 20 ? 'bg-white/30 font-medium' : 'bg-white/15'}`}>
            {MUSCLE_LABELS[mu]} {v[mu]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Choix des muscles pour remplacer la séance d'un jour. */
function TargetSheet({ open, onClose, onPick, busy }: { open: boolean; onClose: () => void; onPick: (m: Muscle[]) => void; busy: boolean }) {
  const [sel, setSel] = useState<Muscle[]>([]);
  const toggle = (mu: Muscle) => setSel((s) => (s.includes(mu) ? s.filter((x) => x !== mu) : [...s, mu]));
  return (
    <Sheet open={open} onClose={onClose} title="Cibler des muscles">
      <p className="text-sm text-neutral-500">Choisis un ou plusieurs muscles : la séance de ce jour est remplacée, avec la même progression des charges.</p>
      <div className="flex flex-wrap gap-2 py-4">
        {MUSCLES.map((mu) => (
          <button
            key={mu}
            type="button"
            aria-pressed={sel.includes(mu)}
            onClick={() => toggle(mu)}
            className={`rounded-full px-3 py-2 text-sm transition ${sel.includes(mu) ? 'bg-indigo-600 font-medium text-white' : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'}`}
          >
            {MUSCLE_LABELS[mu]}
          </button>
        ))}
      </div>
      <p className="pb-3 text-xs text-neutral-400">
        {sel.length <= 1 ? '1 muscle : 4 exercices.' : sel.length === 2 ? '2 muscles : 3 exercices chacun.' : 'Plus de 2 muscles : 2 exercices chacun.'} Ajustée à la durée de ton profil.
      </p>
      <button type="button" disabled={!sel.length || busy} onClick={() => onPick(sel)} className={`${primaryBtn} w-full py-4`}>
        {busy ? 'Préparation…' : 'Remplacer la séance'}
      </button>
    </Sheet>
  );
}

/** Choix d'une séance type (Full body, Poussée, Tirage, Haut, Bas…) pour un jour. */
function TemplateSheet({ open, onClose, onPick, busy, current }: { open: boolean; onClose: () => void; onPick: (key: string) => void; busy: boolean; current: string }) {
  const groups = [...new Set(SESSION_CHOICES.map((c) => c.group))];
  return (
    <Sheet open={open} onClose={onClose} title="Choisir la séance">
      <p className="text-sm text-neutral-500">Remplace la séance de ce jour par un type de séance : les charges et le cycle de progression sont repris.</p>
      <div className="space-y-4 py-4">
        {groups.map((g) => (
          <div key={g}>
            <p className="pb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">{g}</p>
            <div className="grid grid-cols-1 gap-2">
              {SESSION_CHOICES.filter((c) => c.group === g).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  disabled={busy}
                  onClick={() => onPick(c.key)}
                  className={`rounded-xl px-3 py-2.5 text-left transition disabled:opacity-50 ${c.label === current ? 'bg-indigo-600 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
                >
                  <span className="block text-sm font-medium">{c.label}</span>
                  <span className={`block text-xs ${c.label === current ? 'text-white/80' : 'text-neutral-500'}`}>{c.focus}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {busy && <p className="pb-2 text-center text-xs text-neutral-400">Préparation…</p>}
    </Sheet>
  );
}

function DayDetail({
  program, week, day, dayIdx, isToday, sessions, hasDraft, onStart, onResume,
}: {
  program: TrainingProgram; week: string; day: ProgramDay; dayIdx: number; isToday: boolean; sessions: TrainingSession[]; hasDraft: boolean; onStart: (plan: ProgramDay) => void; onResume: () => void;
}) {
  const [info, setInfo] = useState<string | null>(null);
  const [targeting, setTargeting] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [cardio, setCardio] = useState(false);
  const replace = useReplaceDay(week);
  const [swap, setSwap] = useState<{ bi: number; ii: number; ex: string } | null>(null);
  const swapMut = useSwapExercise(week);
  const profile = useProfile();
  const equip = profile.data ? availableEquipment(profile.data) : [];
  const doneHere = sessions.filter((s) => s.finished_at && s.day === day.day);
  const ks = KIND_STYLE[day.kind];
  const target = (muscles: Muscle[]) => {
    if (!profile.data) return;
    replace.mutate({ program, dayIdx, day: buildTargetedDay(muscles, profile.data, day.day) }, { onSuccess: () => setTargeting(false) });
  };
  const choose = (key: string) => {
    if (!profile.data) return;
    const title = SESSION_CHOICES.find((c) => c.key === key)?.label;
    const shift = program.days.filter((d, i) => i !== dayIdx && d.title === title).length;
    const built = buildTemplateDay(key, profile.data, day.day, { weekStart: week, history: sessions, shift });
    replace.mutate({ program, dayIdx, day: built }, { onSuccess: () => setChoosing(false) });
  };
  const targetUi = (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setChoosing(true)} className={ghostBtn}>
          📋 Choisir la séance
        </button>
        <button onClick={() => setTargeting(true)} className={ghostBtn}>
          🎯 Cibler des muscles
        </button>
      </div>
      <ErrorBanner error={replace.error} />
      <TemplateSheet open={choosing} onClose={() => setChoosing(false)} onPick={choose} busy={replace.isPending} current={day.title} />
      <TargetSheet open={targeting} onClose={() => setTargeting(false)} onPick={target} busy={replace.isPending} />
    </>
  );

  if (day.kind === 'rest') {
    return (
      <section className="space-y-3">
        <EmptyState icon="😴" title={isToday ? 'Repos aujourd’hui' : `Repos, ${long.format(at(day.day))}`}>
          Le muscle se construit pendant la récupération. {day.focus}.
        </EmptyState>
        {targetUi}
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-3 px-1">
        <div>
          <p className="text-xs font-medium capitalize text-neutral-400">{isToday ? 'Aujourd’hui' : long.format(at(day.day))}</p>
          <h2 className="text-xl font-bold">
            {ks.icon} {day.title}
          </h2>
          <p className="text-sm text-neutral-500">
            ~{day.est_min} min · {day.focus}
          </p>
        </div>
      </div>

      {doneHere.map((s) => (
        <div key={s.id} className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
          <span className="text-xl">✅</span>
          <span>
            Faite · {fmtDuration(s.duration_s)}
            {sessionVolume(s) ? ` · ${fmtVolume(sessionVolume(s))} soulevés` : ''}
          </span>
        </div>
      ))}

      {day.kind === 'strength' && !hasDraft && (
        <label className="flex items-center gap-3 rounded-2xl bg-neutral-100 px-4 py-3 text-sm dark:bg-neutral-800/60">
          <input type="checkbox" checked={cardio} onChange={(e) => setCardio(e.target.checked)} className="h-5 w-5 accent-indigo-600" />
          <span>
            <span className="block font-medium">＋ Finisher cardio 10 min</span>
            <span className="block text-xs text-neutral-500">Optionnel, à la fin de la séance (mountain climbers, burpees…)</span>
          </span>
        </label>
      )}

      <button
        onClick={hasDraft ? onResume : () => onStart(cardio && day.kind === 'strength' ? withFinisher(day, profile.data?.level ?? 'intermediaire') : day)}
        className={`${primaryBtn} w-full py-4 text-base`}
      >
        {hasDraft ? '▶ Reprendre la séance en cours' : doneHere.length ? '↻ Refaire cette séance' : isToday ? '▶ Démarrer la séance' : '▶ Faire cette séance maintenant'}
      </button>

      {!doneHere.length && !hasDraft && targetUi}
      {!doneHere.length && <PrepCard goal={profile.data?.goal ?? 'muscle'} />}

      {day.blocks.map((b, bi) => (
        <Block key={bi} block={b} bi={bi} sessions={sessions} deload={program.deload} onInfo={setInfo} onSwap={b.type === 'main' ? (ii, ex) => setSwap({ bi, ii, ex }) : undefined} />
      ))}

      <ExerciseSheet id={info} onClose={() => setInfo(null)} sessions={sessions} />
      <SwapSheet
        options={swap ? alternatives(swap.ex, equip).map((x) => x.id) : null}
        onClose={() => setSwap(null)}
        onPick={(ex) => {
          swapMut.mutate({ program, dayIdx, bi: swap!.bi, ii: swap!.ii, ex });
          setSwap(null);
        }}
      />
    </section>
  );
}

/** Conseils d'avant-séance : repas, collation, café, eau. */
function PrepCard({ goal }: { goal: TrainingProfileGoal }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`${card} overflow-hidden`}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span>
          <span className="block text-sm font-semibold">🍌 Préparer ta séance</span>
          <span className="block text-xs text-neutral-500">Repas, collation, café, hydratation</span>
        </span>
        <span className={`text-neutral-400 transition ${open ? 'rotate-90' : ''}`}>›</span>
      </button>
      {open && (
        <ul className="space-y-3 border-t border-neutral-100 px-4 py-3 dark:border-neutral-800">
          {beforeTips(goal).map((t) => (
            <li key={t.title} className="flex gap-3">
              <span className="text-lg">{t.icon}</span>
              <span>
                <span className="block text-sm font-medium">{t.title}</span>
                <span className="block text-xs leading-relaxed text-neutral-500">{t.text}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Block({ block, bi, sessions, deload, onInfo, onSwap }: { block: ProgramBlock; bi: number; sessions: TrainingSession[]; deload: boolean; onInfo: (id: string) => void; onSwap?: (ii: number, ex: string) => void }) {
  const compact = block.type === 'warmup' || block.type === 'cooldown';
  const [open, setOpen] = useState(!compact);
  const min = Math.max(1, Math.round(blockSeconds(block) / 60));
  return (
    <div className={`${card} overflow-hidden`}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span>
          <span className="block text-sm font-semibold">
            {block.type === 'circuit' ? '🔥 ' : block.type === 'warmup' ? '🤸 ' : block.type === 'cooldown' ? '🧘 ' : '🏋️ '}
            {block.title}
          </span>
          <span className="block text-xs text-neutral-500">
            {block.items.length} exercice{block.items.length > 1 ? 's' : ''}
            {block.rounds ? ` × ${block.rounds} tours` : ''} · {min} min
          </span>
        </span>
        <span className={`text-neutral-400 transition ${open ? 'rotate-90' : ''}`}>›</span>
      </button>
      {open && (
        <ul className="divide-y divide-neutral-100 border-t border-neutral-100 dark:divide-neutral-800 dark:border-neutral-800">
          {block.items.map((it, ii) => {
            const x = EXERCISE_BY_ID[it.ex];
            const r = block.type === 'main' ? recommend(it, sessions, deload) : null;
            return (
              <li key={`${bi}-${ii}-${it.ex}`} className="flex items-center gap-3 px-3 py-2">
                <button onClick={() => onInfo(it.ex)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="shrink-0 rounded-xl bg-neutral-50 dark:bg-neutral-800/60">
                    <Figure id={it.ex} className="h-14 w-16" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{x?.name ?? it.ex}</span>
                    <span className="block text-xs text-neutral-500">
                      {it.reps ? `${it.sets} × ${it.reps[0]}-${it.reps[1]}${x?.perSide ? ' /côté' : ''}` : `${it.sets > 1 ? `${it.sets} × ` : ''}${it.time_s} s`}
                      {it.rest_s && block.type === 'main' ? ` · repos ${fmtRest(it.rest_s)}` : ''}
                    </span>
                    {it.note && <span className="block text-[11px] leading-tight text-indigo-600 dark:text-indigo-400">{it.note}</span>}
                    {r && (r.kg || r.kind === 'up') && (
                      <span className={`mt-0.5 inline-block rounded-full px-1.5 text-[11px] font-medium ${r.kind === 'up' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : r.kind === 'down' || r.kind === 'deload' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'}`}>
                        {r.kind === 'up' ? '⬆︎ ' : ''}
                        {r.kg ? fmtKg(r.kg) : 'progresse'}
                      </span>
                    )}
                  </span>
                </button>
                {onSwap && (
                  <button onClick={() => onSwap(ii, it.ex)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-sm text-neutral-500 active:scale-90 dark:bg-neutral-800" aria-label="Remplacer">
                    ⇄
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
