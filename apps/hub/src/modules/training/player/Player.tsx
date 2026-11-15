import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import {
  EXERCISE_BY_ID,
  alternatives,
  availableEquipment,
  recommend,
  sessionRecords,
  sessionVolume,
  type Recommendation,
  type TrainingGoal,
  type TrainingSession,
} from '@perso/shared';
import { useDeleteSession, useProfile, useSessions } from '../api';
import { beep, getCtx, unlockAudio } from '../coach/audio';
import { CoachSheet } from '../coach/CoachSheet';
import { durLine, endLine, motivation, restLine, roundLine, setLine, startLine, LINES } from '../coach/lines';
import { musicIntensity, musicStart, musicStop } from '../coach/music';
import { useCoachSettings } from '../coach/settings';
import { HYDRATE_EVERY_MS, afterTips, beforeTips, restAdvice, type Tip } from '../coach/tips';
import { preload, say, stopVoice } from '../coach/voice';
import { ExerciseSheet, SwapSheet } from '../ExerciseSheet';
import { Figure } from '../figure/Figure';
import { Ring, Sheet, Stepper, fmtClock, fmtDuration, fmtKg, fmtRest, fmtVolume, primaryBtn, softBtn } from '../ui';
import { useNow, useWakeLock } from './coach';
import { addSet, clearDraft, removeLastSet, toRow, useDraft, type Draft } from './draft';
import { flatten, nextExerciseIdx, slotKey, type Step } from './steps';

const PREP_MS = 5000;
const exName = (id: string) => EXERCISE_BY_ID[id]?.name ?? id;
const isLastSet = (s: Step) => s.set === s.sets;

const RPE = [
  { v: 6, label: 'Facile', icon: '😌' },
  { v: 8, label: 'Correct', icon: '💪' },
  { v: 9, label: 'Dur', icon: '😤' },
  { v: 10, label: 'Échec', icon: '🥵' },
] as const;

const REC_BADGE: Record<Recommendation['kind'], { icon: string; cls: string }> = {
  new: { icon: '✨', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' },
  up: { icon: '⬆︎', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' },
  reps: { icon: '➕', cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' },
  hold: { icon: '＝', cls: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200' },
  down: { icon: '⬇︎', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' },
  deload: { icon: '🪶', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200' },
};

/** Répliques à préchauffer pour la séance (décodées en mémoire au départ). */
function sessionClips(steps: Step[]): string[] {
  const ids = new Set(Object.keys(LINES).filter((id) => !/^(ex|set|round|rest|dur)_/.test(id)));
  for (const s of steps) {
    ids.add(`ex_${s.ex}`);
    if (s.mode === 'set') ids.add(setLine(s.set, s.sets) ?? '');
    if (s.round && s.rounds) ids.add(roundLine(s.round, s.rounds) ?? '');
    if (s.work_s) ids.add(durLine(s.work_s));
    if (s.rest_s >= 45) ids.add(restLine(s.rest_s));
  }
  ids.delete('');
  return [...ids];
}

export function Player() {
  const [d, update] = useDraft();
  const sessions = useSessions();
  const profile = useProfile();
  const navigate = useNavigate();
  const del = useDeleteSession();
  const [coach] = useCoachSettings();
  const [info, setInfo] = useState<string | null>(null);
  const [swapFor, setSwapFor] = useState<Step | null>(null);
  const [quit, setQuit] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [audioOn, setAudioOn] = useState(() => !!getCtx());

  const steps = useMemo(() => (d ? flatten(d.plan, d.swaps) : []), [d?.plan, d?.swaps]);
  const step = d ? steps[d.idx] : undefined;
  const next = d ? steps[d.idx + 1] : undefined;
  const ticking = !!d && d.endsAt != null && d.pausedLeft == null;
  const now = useNow(!!d && d.phase !== 'intro' && d.phase !== 'done', ticking ? 200 : 1000);
  useWakeLock(!!d && d.phase !== 'done');
  const goal: TrainingGoal = profile.data?.goal ?? 'muscle';

  const history = sessions.data ?? [];
  const recOf = (s: Step | undefined) => (s && s.logged ? recommend(s.item, history, d?.deload) : null);
  const rec = useMemo(() => recOf(step), [step, history, d?.deload]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quitter l'écran coupe la musique et la voix (la séance, elle, reste en brouillon).
  useEffect(
    () => () => {
      musicStop();
      stopVoice();
    },
    [],
  );

  // ------------------------------------------------------------ annonces

  /** Ce que dit le coach en arrivant sur une étape. */
  function announce(i: number): (string | null)[] {
    const s = steps[i]!;
    const prev = steps[i - 1];
    const ids: (string | null)[] = [];
    if (prev?.block === 'warmup' && s.block !== 'warmup') ids.push('warmup_done');
    const newExercise = !prev || prev.ex !== s.ex || prev.bi !== s.bi || s.block === 'circuit';
    if (s.mode === 'timed') {
      if (s.round && s.rounds && s.ii === 0) ids.push(roundLine(s.round, s.rounds));
      ids.push(`ex_${s.ex}`);
      if (s.side) ids.push(`side_${s.side}`);
      ids.push(durLine(s.work_s ?? 30));
    } else {
      if (newExercise) ids.push(`ex_${s.ex}`);
      ids.push(isLastSet(s) && s.sets > 1 ? 'last_set' : setLine(s.set, s.sets));
    }
    return ids;
  }

  function enter(cur: Draft, i: number, prep: boolean, prefix: (string | null)[] = []): Draft {
    if (i >= steps.length) {
      beep.done();
      musicStop(true);
      const row = toRow(cur);
      const prs = sessionRecords({ ...row, user_id: '', created_at: row.started_at, updated_at: row.started_at }, history);
      say([...prefix, endLine(coach.tone), prs.length ? 'record' : null]);
      return { ...cur, idx: steps.length - 1, phase: 'done', endsAt: null, prepUntil: null, pausedLeft: null };
    }
    const s = steps[i]!;
    const t = Date.now();
    say([...prefix, ...(prep && s.mode === 'timed' ? ['prep'] : []), ...announce(i)]);
    if (s.mode === 'timed') {
      const start = prep ? t + PREP_MS : t;
      if (!prep) beep.go();
      return { ...cur, idx: i, phase: 'work', prepUntil: prep ? start : null, endsAt: start + (s.work_s ?? 30) * 1000, pausedLeft: null };
    }
    return { ...cur, idx: i, phase: 'work', prepUntil: null, endsAt: null, pausedLeft: null };
  }

  const lastHydrateSaid = useRef(0);
  const hydrateDue = (cur: Draft, s: Step) => s.rest_s >= 40 && Date.now() - (cur.hydratedAt ?? Date.parse(cur.started_at)) >= HYDRATE_EVERY_MS;

  function afterStep(cur: Draft, prefix: (string | null)[] = []): Draft {
    const s = steps[cur.idx]!;
    if (s.rest_s > 0 && cur.idx < steps.length - 1) {
      beep.stop();
      const endOfRound = s.block === 'circuit' && s.round && s.rounds && s.ii === steps.filter((x) => x.bi === s.bi && x.round === 1).length - 1;
      const ids: (string | null)[] = [...prefix];
      if (endOfRound) ids.push('round_rest');
      else if (s.rest_s >= 45) ids.push(restLine(s.rest_s));
      if (hydrateDue(cur, s) && Date.now() - lastHydrateSaid.current > 4 * 60_000) {
        ids.push('hydrate');
        lastHydrateSaid.current = Date.now();
      }
      say(ids);
      return { ...cur, phase: 'rest', endsAt: Date.now() + s.rest_s * 1000, prepUntil: null, pausedLeft: null };
    }
    return enter(cur, cur.idx + 1, false, prefix);
  }

  const begin = () => {
    unlockAudio();
    setAudioOn(true);
    preload(sessionClips(steps));
    musicStart();
    update((cur) => enter(cur, 0, true, [startLine(coach.tone)]));
  };

  /** Après un rechargement de l'app : iOS exige un nouveau geste pour le son. */
  const resumeAudio = () => {
    unlockAudio();
    setAudioOn(true);
    preload(sessionClips(steps));
    musicStart();
  };

  const finishTimed = () =>
    update((cur) => {
      const s = steps[cur.idx]!;
      let c = cur;
      if (s.logged) {
        const start = (cur.endsAt ?? Date.now()) - (s.work_s ?? 0) * 1000;
        const done = Math.min(s.work_s ?? 0, Math.round((Date.now() - start) / 1000));
        c = addSet(cur, s.ex, { reps: null, time_s: s.work_s, kg: null }, { reps: null, kg: null, time_s: done, rpe: null, at: new Date().toISOString() });
      }
      return afterStep(c);
    });

  const logSet = (reps: number, kg: number | null, rpe: number) =>
    update((cur) => {
      const s = steps[cur.idx]!;
      const c = addSet(cur, s.ex, { reps: s.item.reps, time_s: null, kg: rec?.kg ?? null }, { reps, kg, time_s: null, rpe, at: new Date().toISOString() });
      const target = rec?.targetReps ?? s.item.reps?.[1] ?? 0;
      const fb = rpe === 10 ? 'rpe_fail' : rpe <= 6 && reps >= target && s.block === 'main' ? 'rpe_easy' : null;
      return afterStep(c, [fb]);
    });

  const skip = () =>
    update((cur) => (cur.phase === 'rest' ? enter(cur, cur.idx + 1, false) : enter(cur, nextExerciseIdx(steps, cur.idx), true)));

  const adjustRest = (delta: number) => update((cur) => (cur.endsAt ? { ...cur, endsAt: Math.max(Date.now() + 1000, cur.endsAt + delta * 1000) } : cur));

  const togglePause = () =>
    update((cur) => {
      if (cur.pausedLeft != null) return { ...cur, endsAt: Date.now() + cur.pausedLeft, pausedLeft: null };
      if (!cur.endsAt) return cur;
      const s = steps[cur.idx];
      // En pause pendant le "prépare-toi" : on repartira sur l'effort complet.
      const left = cur.prepUntil && Date.now() < cur.prepUntil ? (s?.work_s ?? 30) * 1000 : cur.endsAt - Date.now();
      return { ...cur, pausedLeft: left, prepUntil: null };
    });

  // ------------------------------------------------------------ chronos, bips, coaching en direct

  const inPrep = !!d?.prepUntil && now < d.prepUntil && d.pausedLeft == null;
  const left = d?.pausedLeft != null ? d.pausedLeft / 1000 : d?.endsAt ? (d.endsAt - now) / 1000 : null;
  const shown = inPrep && d?.prepUntil ? (d.prepUntil - now) / 1000 : left;
  const sec = shown != null ? Math.ceil(shown) : null;

  const handled = useRef<number | null>(null);
  const lastSec = useRef<number | null>(null);
  useEffect(() => {
    if (!d || !step || d.pausedLeft != null || sec == null) return;
    if (sec !== lastSec.current) {
      lastSec.current = sec;
      if (sec >= 1 && sec <= 3) beep.tick();
      if (d.phase === 'rest') {
        const elapsedRest = step.rest_s - sec;
        if (sec === 10 && step.rest_s >= 30) say(['ten_sec']);
        else if (step.rest_s >= 90 && elapsedRest === 25) say([step.rest_s >= 150 ? 'stay_active' : 'breathe'], 'motivation');
      }
      if (d.phase === 'work' && step.mode === 'timed' && !inPrep) {
        const total = step.work_s ?? 30;
        if (step.logged && total >= 30 && sec === Math.round(total / 2)) say(['half'], 'motivation');
        else if (step.logged && total >= 40 && sec === Math.round((total * 3) / 4)) say([motivation(coach.tone)], 'motivation');
        if (total >= 25 && sec === 10 && step.logged) say(['ten_left']);
      }
    }
    if (left != null && left <= 0 && d.endsAt && handled.current !== d.endsAt) {
      handled.current = d.endsAt;
      if (d.phase === 'work') finishTimed();
      else if (d.phase === 'rest') update((cur) => enter(cur, cur.idx + 1, false));
    }
  });

  // Bip de départ à la fin du "prépare-toi".
  const prepDone = useRef<number | null>(null);
  useEffect(() => {
    if (d?.prepUntil && !inPrep && prepDone.current !== d.prepUntil && d.pausedLeft == null) {
      prepDone.current = d.prepUntil;
      beep.go();
    }
  }, [inPrep, d?.prepUntil, d?.pausedLeft]);

  // Motivation pendant une série à répétitions (une fois, ~15 s après le début).
  const phaseKey = d ? `${d.phase}:${d.idx}` : '';
  useEffect(() => {
    if (!d || !step || d.phase !== 'work' || step.mode !== 'set' || step.block !== 'main' || isLastSet(step)) return;
    if (Math.random() > 0.7) return;
    const t = setTimeout(() => say([motivation(coach.tone)], 'motivation'), 15_000);
    return () => clearTimeout(t);
  }, [phaseKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Intensité de la musique selon le moment de la séance.
  const lastPush = !!step && step.logged && ((step.mode === 'set' && isLastSet(step) && step.sets > 1) || (step.mode === 'timed' && (left ?? 99) <= 10) || (step.round != null && step.round === step.rounds));
  const intensity = !d || d.phase === 'rest' || d.phase === 'log' || inPrep ? 0 : lastPush && d.phase === 'work' ? 2 : 1;
  useEffect(() => {
    if (d?.phase === 'work' || d?.phase === 'rest' || d?.phase === 'log') musicIntensity(intensity);
  }, [intensity, d?.phase]);

  if (!d) return <Navigate to="/sport" replace />;

  const elapsed = (now - Date.parse(d.started_at)) / 1000;
  const progress = d.phase === 'done' ? 1 : steps.length ? d.idx / steps.length : 0;
  const equip = profile.data ? availableEquipment(profile.data) : [];
  const lastKgThisSession = (ex: string) => {
    const en = d.entries.find((e) => e.ex === ex);
    return en?.sets.at(-1)?.kg ?? null;
  };
  const doneSets = step ? (d.entries.find((e) => e.ex === step.ex)?.sets ?? []) : [];
  const live = d.phase === 'work' || d.phase === 'rest' || d.phase === 'log';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-neutral-50 dark:bg-neutral-950">
      {/* En-tête */}
      <header className="pt-[env(safe-area-inset-top)]">
        <div className="flex h-12 items-center gap-2 px-3">
          <button onClick={() => (d.phase === 'intro' ? navigate('/sport') : setQuit(true))} className="flex h-10 w-10 items-center justify-center rounded-full text-lg text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800" aria-label="Quitter">
            ✕
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-sm font-semibold">{d.title}</p>
            {d.phase !== 'intro' && (
              <p className="text-xs tabular-nums text-neutral-500">
                {fmtClock(elapsed)}
                {d.dirty > d.synced ? ' · ☁︎ en attente' : ''}
              </p>
            )}
          </div>
          <button onClick={() => setCoachOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-full text-lg active:bg-neutral-200 dark:active:bg-neutral-800" aria-label="Réglages du coach">
            🎧
          </button>
        </div>
        <div className="mx-4 h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
          <div className="h-full rounded-full bg-indigo-500 transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
        </div>
        {live && !audioOn && (
          <button onClick={resumeAudio} className="mx-4 mt-2 w-[calc(100%-2rem)] rounded-xl bg-amber-100 py-2 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            🔈 Touche ici pour réactiver la voix et la musique
          </button>
        )}
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex min-h-full max-w-md flex-col">
          {d.phase === 'intro' && <Intro d={d} steps={steps} history={history} goal={goal} onStart={begin} onInfo={setInfo} onCoach={() => setCoachOpen(true)} />}

          {d.phase === 'work' && step && step.mode === 'set' && (
            <WorkSet
              step={step}
              rec={rec}
              doneSets={doneSets.length}
              onDone={() => update((c) => ({ ...c, phase: 'log' }))}
              onInfo={() => setInfo(step.ex)}
              onSwap={() => setSwapFor(step)}
              onSkip={skip}
              onUndo={doneSets.length ? () => update((c) => removeLastSet(c, step.ex)) : undefined}
            />
          )}

          {d.phase === 'work' && step && step.mode === 'timed' && (
            <WorkTimed step={step} next={next} left={left ?? 0} prep={inPrep ? (shown ?? 0) : null} paused={d.pausedLeft != null} onPause={togglePause} onDone={finishTimed} onSkip={skip} onInfo={() => setInfo(step.ex)} />
          )}

          {d.phase === 'log' && step && (
            <LogSet key={step.key} step={step} rec={rec} lastKg={lastKgThisSession(step.ex)} onValidate={logSet} onBack={() => update((c) => ({ ...c, phase: 'work' }))} />
          )}

          {d.phase === 'rest' && step && (
            <Rest
              step={step}
              next={next}
              left={left ?? 0}
              paused={d.pausedLeft != null}
              rec={recOf(next)}
              lastKg={next ? lastKgThisSession(next.ex) : null}
              advice={step.block === 'main' && step.rest_s >= 90 ? restAdvice(goal) : null}
              hydrate={hydrateDue(d, step)}
              onHydrated={() => update((c) => ({ ...c, hydratedAt: Date.now() }))}
              onAdjust={adjustRest}
              onSkip={skip}
              onPause={togglePause}
            />
          )}

          {d.phase === 'done' && (
            <Done
              d={d}
              history={history}
              goal={goal}
              onUpdate={update}
              // Le module retire le brouillon une fois la séance confirmée en base
              // (index.tsx) ; hors ligne, il reste et part au retour du réseau.
              onClose={() => navigate('/sport/progres')}
            />
          )}
        </div>
      </main>

      <CoachSheet open={coachOpen} onClose={() => setCoachOpen(false)} />
      <ExerciseSheet id={info} onClose={() => setInfo(null)} sessions={history} />
      <SwapSheet
        options={swapFor ? alternatives(swapFor.ex, equip).map((x) => x.id) : null}
        onClose={() => setSwapFor(null)}
        onPick={(id) => {
          const s = swapFor!;
          update((c) => ({ ...c, swaps: { ...c.swaps, [slotKey(s.bi, s.ii)]: id } }));
          preload([`ex_${id}`]);
          setSwapFor(null);
        }}
      />
      <Sheet open={quit} onClose={() => setQuit(false)} title="Quitter la séance ?">
        <div className="space-y-2 py-3">
          <button
            className={`${primaryBtn} w-full`}
            onClick={() => {
              setQuit(false);
              update((c) => enter(c, steps.length, false));
            }}
          >
            ✓ Terminer et enregistrer
          </button>
          <button className={`${softBtn} w-full`} onClick={() => navigate('/sport')}>
            ⏸ Reprendre plus tard
          </button>
          <button
            className="w-full rounded-2xl px-4 py-3 text-sm font-semibold text-rose-600 active:bg-rose-50 dark:active:bg-rose-950"
            onClick={() => {
              if (d.synced > 0) del.mutate(d.id);
              clearDraft();
              navigate('/sport');
            }}
          >
            Abandonner sans enregistrer
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function TipList({ tips }: { tips: Tip[] }) {
  return (
    <ul className="space-y-2">
      {tips.map((t) => (
        <li key={t.title} className="flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          <span className="text-xl">{t.icon}</span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{t.title}</span>
            <span className="block text-xs leading-relaxed text-neutral-500">{t.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------ écrans

function Intro({ d, steps, history, goal, onStart, onInfo, onCoach }: { d: Draft; steps: Step[]; history: TrainingSession[]; goal: TrainingGoal; onStart: () => void; onInfo: (id: string) => void; onCoach: () => void }) {
  const [coach] = useCoachSettings();
  const [showTips, setShowTips] = useState(false);
  const MUSIC_LABEL = { daf: '🥁 Rythme daf', own: '🎵 Ta musique', none: '🔇 Sans musique' } as const;
  const blocks = d.plan.blocks.map((b, bi) => ({ b, items: b.items.map((it, ii) => ({ ...it, ex: d.swaps[slotKey(bi, ii)] ?? it.ex })) }));
  return (
    <div className="flex flex-1 flex-col">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-white/70">{d.plan.focus}</p>
        <h2 className="mt-1 text-2xl font-bold">{d.plan.title}</h2>
        <p className="mt-2 text-sm text-white/85">
          ~{d.plan.est_min} min · {steps.filter((s) => s.logged).length} séries ou efforts{d.deload ? ' · semaine allégée' : ''}
        </p>
      </div>
      <button onClick={onCoach} className="mt-3 flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3 text-left text-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
        <span>
          <span className="block font-semibold">🎧 Ton coach</span>
          <span className="block text-xs text-neutral-500">
            {coach.voice ? 'Voix' : 'Voix coupée'} · {MUSIC_LABEL[coach.music]}
            {coach.music === 'daf' && coach.choir ? ' + chœur' : ''}
          </span>
        </span>
        <span className="text-neutral-400">Régler ›</span>
      </button>
      {coach.music === 'own' && (
        <p className="mt-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
          Lance tes nasheeds dans ton app de musique avant « C’est parti » : le coach baissera le son le temps de parler.
        </p>
      )}
      <div className="mt-3">
        <button onClick={() => setShowTips((o) => !o)} className="flex w-full items-center justify-between px-1 py-1 text-left">
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Avant de commencer : repas, café, eau</span>
          <span className={`text-neutral-400 transition ${showTips ? 'rotate-90' : ''}`}>›</span>
        </button>
        {showTips && (
          <div className="mt-2">
            <TipList tips={beforeTips(goal)} />
          </div>
        )}
      </div>
      <div className="mt-4 flex-1 space-y-4">
        {blocks.map(({ b, items }, bi) => (
          <section key={bi}>
            <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-neutral-400">
              {b.title}
              {b.rounds ? ` · ${b.rounds} tours` : ''}
            </h3>
            <ul className="space-y-2">
              {items.map((it, ii) => {
                const r = b.type === 'main' ? recommend(it, history, d.deload) : null;
                return (
                  <li key={ii}>
                    <button onClick={() => onInfo(it.ex)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 text-left ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
                      <Figure id={it.ex} className="h-12 w-14 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{exName(it.ex)}</span>
                        <span className="block text-xs text-neutral-500">
                          {it.reps ? `${it.sets} × ${it.reps[0]}-${it.reps[1]}` : `${it.sets > 1 ? `${it.sets} × ` : ''}${it.time_s} s`}
                          {r?.kg ? ` · ${fmtKg(r.kg)}` : ''}
                        </span>
                      </span>
                      <span className="pr-1 text-neutral-300">ⓘ</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="sticky bottom-0 -mx-4 mt-4 bg-gradient-to-t from-neutral-50 via-neutral-50 px-4 pt-4 dark:from-neutral-950 dark:via-neutral-950">
        <button onClick={onStart} className={`${primaryBtn} w-full py-4 text-base`}>
          ▶ C’est parti
        </button>
        <p className="mt-2 text-center text-[11px] text-neutral-400">Monte le volume · l’écran reste allumé pendant la séance</p>
      </div>
    </div>
  );
}

function SetDots({ step, done }: { step: Step; done: number }) {
  return (
    <div className="flex items-center justify-center gap-1.5">
      {Array.from({ length: step.sets }, (_, i) => (
        <span key={i} className={`h-2 rounded-full transition-all ${i < done ? 'w-2 bg-indigo-500' : i === step.set - 1 ? 'w-6 bg-indigo-500' : 'w-2 bg-neutral-300 dark:bg-neutral-700'}`} />
      ))}
    </div>
  );
}

function RecCard({ rec }: { rec: Recommendation }) {
  const b = REC_BADGE[rec.kind];
  return (
    <div className={`flex gap-2 rounded-2xl px-3 py-2 text-xs leading-snug ${b.cls}`}>
      <span className="text-sm">{b.icon}</span>
      <span>
        {rec.text}
        {rec.last && <span className="mt-0.5 block opacity-75">Dernière fois : {rec.last}</span>}
      </span>
    </div>
  );
}

function ExerciseHeader({ step, onInfo }: { step: Step; onInfo: () => void }) {
  return (
    <div className="text-center">
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
        {step.blockTitle}
        {step.round ? ` · Tour ${step.round}/${step.rounds}` : ''}
        {step.side ? ` · côté ${step.side}` : ''}
      </p>
      <button onClick={onInfo} className="mt-1 text-2xl font-bold leading-tight">
        {exName(step.ex)} <span className="align-middle text-base text-neutral-300">ⓘ</span>
      </button>
    </div>
  );
}

function WorkSet({ step, rec, doneSets, onDone, onInfo, onSwap, onSkip, onUndo }: { step: Step; rec: Recommendation | null; doneSets: number; onDone: () => void; onInfo: () => void; onSwap: () => void; onSkip: () => void; onUndo?: () => void }) {
  const x = EXERCISE_BY_ID[step.ex];
  const target = rec?.targetReps ?? step.item.reps?.[1] ?? 10;
  return (
    <div className="flex flex-1 flex-col">
      <ExerciseHeader step={step} onInfo={onInfo} />
      <div className="my-2 rounded-3xl bg-white p-2 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
        <Figure id={step.ex} animate className="mx-auto h-[30dvh] max-h-64 w-full" />
      </div>
      <SetDots step={step} done={doneSets} />
      <p className="mt-1 text-center text-sm text-neutral-500">
        Série {step.set} / {step.sets}
      </p>
      {step.set === 1 && step.item.note && <p className="mt-1 rounded-2xl bg-indigo-50 px-3 py-2 text-center text-xs text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200">{step.item.note}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-white py-3 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          <p className="text-3xl font-bold tabular-nums">{target}</p>
          <p className="text-xs text-neutral-500">reps{x?.perSide ? ' / côté' : ''} {step.item.reps ? `(${step.item.reps[0]}-${step.item.reps[1]})` : ''}</p>
        </div>
        <div className="rounded-2xl bg-white py-3 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          <p className="text-3xl font-bold tabular-nums">{rec?.kg ? fmtKg(rec.kg).replace(' kg', '') : x?.load === 'bodyweight' ? 'PDC' : '?'}</p>
          <p className="text-xs text-neutral-500">{rec?.kg ? 'kg' : x?.load === 'bodyweight' ? 'poids du corps' : 'à toi de choisir'}</p>
        </div>
      </div>
      {rec && <div className="mt-2"><RecCard rec={rec} /></div>}
      <div className="mt-auto space-y-2 pt-4">
        <button onClick={onDone} className={`${primaryBtn} w-full py-5 text-lg`}>
          ✓ Série terminée
        </button>
        <div className="flex justify-center gap-1 text-xs">
          <button onClick={onSwap} className="rounded-xl px-3 py-2 text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800">⇄ Remplacer</button>
          <button onClick={onSkip} className="rounded-xl px-3 py-2 text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800">⏭ Passer l’exercice</button>
          {onUndo && <button onClick={onUndo} className="rounded-xl px-3 py-2 text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800">↶ Annuler série</button>}
        </div>
      </div>
    </div>
  );
}

function WorkTimed({ step, next, left, prep, paused, onPause, onDone, onSkip, onInfo }: { step: Step; next?: Step; left: number; prep: number | null; paused: boolean; onPause: () => void; onDone: () => void; onSkip: () => void; onInfo: () => void }) {
  const total = step.work_s ?? 30;
  return (
    <div className="flex flex-1 flex-col items-center">
      <ExerciseHeader step={step} onInfo={onInfo} />
      <Figure id={step.ex} animate={prep == null && !paused} className="my-1 h-[22dvh] max-h-48 w-full" />
      {prep != null ? (
        <Ring value={prep} max={PREP_MS / 1000} className="text-amber-500">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">Prépare-toi</p>
          <p className="text-6xl font-bold tabular-nums">{Math.ceil(prep)}</p>
        </Ring>
      ) : (
        <Ring value={left} max={total} className={step.block === 'circuit' ? 'text-orange-500' : 'text-indigo-500'}>
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{paused ? 'En pause' : 'Effort'}</p>
          <p className="text-6xl font-bold tabular-nums">{fmtClock(Math.ceil(left))}</p>
        </Ring>
      )}
      {next && (
        <p className="mt-3 text-center text-xs text-neutral-500">
          Ensuite : <span className="font-medium text-neutral-700 dark:text-neutral-300">{exName(next.ex)}</span>
        </p>
      )}
      <div className="mt-auto grid w-full grid-cols-3 gap-2 pt-4">
        <button onClick={onSkip} className={softBtn}>⏭</button>
        <button onClick={onPause} className={`${primaryBtn} text-lg`}>{paused ? '▶' : '❚❚'}</button>
        <button onClick={onDone} className={softBtn}>✓ Fini</button>
      </div>
    </div>
  );
}

function LogSet({ step, rec, lastKg, onValidate, onBack }: { step: Step; rec: Recommendation | null; lastKg: number | null; onValidate: (reps: number, kg: number | null, rpe: number) => void; onBack: () => void }) {
  const x = EXERCISE_BY_ID[step.ex];
  const loaded = !!x && (x.load !== 'bodyweight' || x.inc > 0) && x.load !== 'band';
  const [reps, setReps] = useState(rec?.targetReps ?? step.item.reps?.[1] ?? 10);
  const [kg, setKg] = useState<number>(lastKg ?? rec?.kg ?? 0);
  const [rpe, setRpe] = useState<number>(8);
  return (
    <div className="flex flex-1 flex-col">
      <div className="text-center">
        <p className="text-sm text-neutral-500">
          {exName(step.ex)} · série {step.set}/{step.sets}
        </p>
        <h2 className="mt-1 text-2xl font-bold">Combien ?</h2>
      </div>
      <div className="mt-6 space-y-6">
        <Stepper label={x?.perSide ? 'Répétitions / côté' : 'Répétitions'} value={reps} onChange={setReps} min={0} max={100} />
        {loaded && <Stepper label={x?.load === 'bodyweight' ? 'Lest (kg)' : 'Charge (kg)'} value={kg} onChange={setKg} step={x?.inc || 1} min={0} max={400} format={(v) => String(v).replace('.', ',')} />}
        <div>
          <p className="mb-2 text-center text-xs font-medium uppercase tracking-wide text-neutral-400">Ressenti</p>
          <div className="grid grid-cols-4 gap-2">
            {RPE.map((r) => (
              <button
                key={r.v}
                onClick={() => setRpe(r.v)}
                className={`flex flex-col items-center rounded-2xl py-2 text-xs transition ${rpe === r.v ? 'bg-indigo-600 font-semibold text-white' : 'bg-white ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10'}`}
              >
                <span className="text-xl">{r.icon}</span>
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-auto space-y-2 pt-6">
        <button onClick={() => onValidate(reps, loaded ? kg : null, rpe)} className={`${primaryBtn} w-full py-5 text-lg`}>
          Valider{step.rest_s ? ` · repos ${fmtRest(step.rest_s)}` : ''}
        </button>
        <button onClick={onBack} className="w-full py-2 text-sm text-neutral-500">← Retour</button>
      </div>
    </div>
  );
}

function Rest({ step, next, left, paused, rec, lastKg, advice, hydrate, onHydrated, onAdjust, onSkip, onPause }: { step: Step; next?: Step; left: number; paused: boolean; rec: Recommendation | null; lastKg: number | null; advice: string | null; hydrate: boolean; onHydrated: () => void; onAdjust: (d: number) => void; onSkip: () => void; onPause: () => void }) {
  const total = step.rest_s;
  const nx = next ? EXERCISE_BY_ID[next.ex] : undefined;
  const nextKg = lastKg ?? rec?.kg ?? null;
  const tip = nx?.cues[(next?.set ?? 1) % 3];
  return (
    <div className="flex flex-1 flex-col items-center">
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Repos</p>
      <div className="mt-3">
        <Ring value={left} max={total} size={220} className="text-emerald-500">
          <p className="text-7xl font-bold tabular-nums">{fmtClock(Math.ceil(left))}</p>
          {paused && <p className="text-xs text-neutral-500">en pause</p>}
        </Ring>
      </div>
      <Breath paused={paused} />
      {advice && <p className="mt-1 max-w-xs text-center text-[11px] leading-snug text-neutral-400">{advice}</p>}
      <div className="mt-3 flex gap-2">
        <button onClick={() => onAdjust(-15)} className={`${softBtn} px-5`}>−15 s</button>
        <button onClick={onPause} className={`${softBtn} px-5`}>{paused ? '▶' : '❚❚'}</button>
        <button onClick={() => onAdjust(15)} className={`${softBtn} px-5`}>+15 s</button>
      </div>
      {hydrate && (
        <button onClick={onHydrated} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-sky-50 p-3 text-left text-sm text-sky-900 ring-1 ring-sky-200 active:scale-[0.99] dark:bg-sky-950/50 dark:text-sky-100 dark:ring-sky-900">
          <span className="text-2xl">💧</span>
          <span className="flex-1">
            <span className="block font-semibold">Bois quelques gorgées</span>
            <span className="block text-xs opacity-80">Pas un litre d’un coup : 2-3 gorgées toutes les 15 min.</span>
          </span>
          <span className="rounded-full bg-sky-600 px-3 py-1 text-xs font-semibold text-white">C’est fait</span>
        </button>
      )}
      {next && (
        <div className="mt-4 w-full rounded-3xl bg-white p-3 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">À suivre</p>
          <div className="mt-1 flex items-center gap-3">
            <Figure id={next.ex} animate className="h-20 w-24 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold leading-tight">{exName(next.ex)}</p>
              <p className="text-sm text-neutral-500">
                {next.mode === 'timed'
                  ? `${next.work_s} s${next.round ? ` · tour ${next.round}/${next.rounds}` : ''}`
                  : `Série ${next.set}/${next.sets} · ${rec?.targetReps ?? next.item.reps?.[1]} reps${nextKg ? ` · ${fmtKg(nextKg)}` : ''}`}
              </p>
            </div>
          </div>
          {tip && <p className="mt-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">💡 {tip}</p>}
        </div>
      )}
      <div className="mt-auto w-full pt-4">
        <button onClick={onSkip} className={`${primaryBtn} w-full py-4`}>
          Passer le repos ⏭
        </button>
      </div>
    </div>
  );
}

/** Respiration guidée pendant le repos : 4 s d'inspiration, 6 s d'expiration. */
function Breath({ paused }: { paused: boolean }) {
  const t = (Date.now() / 1000) % 10;
  const inhale = t < 4;
  const scale = paused ? 0.6 : inhale ? 0.55 + (t / 4) * 0.45 : 1 - ((t - 4) / 6) * 0.45;
  return (
    <div className="mt-2 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
      <span className="flex h-5 w-5 items-center justify-center">
        <span className="block h-5 w-5 rounded-full bg-emerald-400/60 transition-transform duration-200 ease-linear" style={{ transform: `scale(${scale})` }} />
      </span>
      {paused ? 'En pause' : inhale ? 'Inspire par le nez…' : 'Expire lentement…'}
    </div>
  );
}

const FEELINGS = ['😫', '😕', '🙂', '😀', '🔥'];

function Done({ d, history, goal, onUpdate, onClose }: { d: Draft; history: TrainingSession[]; goal: TrainingGoal; onUpdate: (fn: (d: Draft) => Draft) => void; onClose: () => void }) {
  const row = toRow(d);
  const asSession: TrainingSession = { ...row, user_id: '', created_at: row.started_at, updated_at: row.started_at };
  const sets = d.entries.reduce((a, e) => a + e.sets.length, 0);
  const volume = sessionVolume(asSession);
  const prs = sessionRecords(asSession, history);
  const saved = !!d.finished_at;
  const pending = d.dirty > d.synced;

  return (
    <div className="flex flex-1 flex-col">
      <div className="text-center">
        <p className="text-5xl">🏆</p>
        <h2 className="mt-2 text-2xl font-bold">Séance terminée</h2>
        <p className="text-sm text-neutral-500">{d.title}</p>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        {[
          { v: fmtDuration(row.duration_s), l: 'durée' },
          { v: String(sets), l: 'séries' },
          { v: volume ? fmtVolume(volume) : '–', l: 'volume' },
        ].map((s) => (
          <div key={s.l} className="rounded-2xl bg-white py-3 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
            <p className="text-xl font-bold tabular-nums">{s.v}</p>
            <p className="text-xs text-neutral-500">{s.l}</p>
          </div>
        ))}
      </div>
      {prs.length > 0 && (
        <div className="mt-3 rounded-2xl bg-amber-50 p-3 dark:bg-amber-950/40">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">🥇 {prs.length > 1 ? `${prs.length} records battus` : 'Record battu'}</p>
          <ul className="mt-1 text-sm text-amber-900/80 dark:text-amber-200/80">
            {prs.map((p) => (
              <li key={p.ex}>
                {exName(p.ex)} : {p.reps} × {fmtKg(p.kg)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-5">
        <p className="mb-2 text-center text-sm font-medium">Comment tu te sens ?</p>
        <div className="flex justify-center gap-2">
          {FEELINGS.map((f, i) => (
            <button
              key={f}
              disabled={saved}
              onClick={() => onUpdate((c) => ({ ...c, feeling: i + 1 }))}
              className={`h-12 w-12 rounded-2xl text-2xl transition ${d.feeling === i + 1 ? 'scale-110 bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-950' : 'bg-white ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5">
        <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-neutral-400">Récupération</p>
        <TipList tips={afterTips(goal, d.feeling)} />
      </div>
      <textarea
        value={d.notes}
        disabled={saved}
        onChange={(e) => onUpdate((c) => ({ ...c, notes: e.target.value.slice(0, 1000) }))}
        placeholder="Une note ? (douleur, sensation, matériel…)"
        rows={2}
        className="mt-4 w-full rounded-2xl border-0 bg-white px-4 py-3 text-sm outline-none ring-1 ring-black/5 focus:ring-2 focus:ring-indigo-500 dark:bg-neutral-900 dark:ring-white/10"
      />
      <div className="mt-auto space-y-2 pt-6">
        {!saved ? (
          <button onClick={() => onUpdate((c) => ({ ...c, finished_at: new Date().toISOString(), dirty: c.dirty + 1 }))} className={`${primaryBtn} w-full py-4 text-base`}>
            Enregistrer la séance
          </button>
        ) : (
          <>
            <p className="text-center text-sm text-neutral-500">
              {pending ? '☁︎ Enregistrée sur l’iPhone, envoi dès que le réseau revient.' : '✓ Enregistrée'}
            </p>
            <button onClick={onClose} className={`${primaryBtn} w-full py-4 text-base`}>
              Voir ma progression
            </button>
          </>
        )}
      </div>
    </div>
  );
}
