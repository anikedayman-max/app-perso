import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PATH, PHRASES, addDays, nextSession, objectiveTask, objectiveTitle, type LevelProgress, type Objective, type ObjectiveStatus, type PianoLog } from '@perso/shared';
import { today, useMastery, useProfile, useProgress, useRecentLog } from './api';
import { BASE, ErrorBanner, Tag, card, fmtMin } from './ui';

const KIND_ICON: Record<Objective['kind'], string> = { echo: '👂', jam: '🥁', atelier: '🛠️', morceau: '🎼' };
const KIND_PATH: Record<Objective['kind'], string> = { echo: 'echo', jam: 'jam', atelier: 'atelier', morceau: 'morceaux' };
export const objectiveLink = (o: Objective) => `${BASE}/${KIND_PATH[o.kind]}/${o.ref}`;

const SEEN_KEY = 'piano:seen-level';
function readSeen(): number | null {
  try {
    const v = localStorage.getItem(SEEN_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}
function writeSeen(n: number) {
  try {
    localStorage.setItem(SEEN_KEY, String(n));
  } catch {
    /* stockage indisponible : la fête reviendra, tant pis */
  }
}

const practicedToday = (log: PianoLog[], o: Objective, day: string) => log.some((l) => l.day === day && l.ref === o.ref && (l.kind === o.kind || (o.kind === 'echo' && l.kind === 'valide')));

function Bar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800 ${className}`}>
      <div className="h-full rounded-full bg-amber-500 transition-[width] duration-500" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

function ObjectiveRow({ st, today: t, log }: { st: ObjectiveStatus; today: string; log: PianoLog[] }) {
  const o = st.objective;
  const touched = practicedToday(log, o, t);
  return (
    <li>
      <Link to={objectiveLink(o)} className={`flex items-center gap-3 px-4 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50 ${st.required ? '' : 'opacity-45'}`}>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base ${st.done ? 'bg-emerald-100 dark:bg-emerald-950' : 'bg-amber-50 dark:bg-amber-950/50'}`}>{st.done ? '✓' : KIND_ICON[o.kind]}</span>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-medium ${st.done ? 'text-neutral-400' : ''}`}>{objectiveTitle(o)}</p>
          <p className="truncate text-xs text-neutral-500">
            {st.required ? objectiveTask(o) : 'Hors de tes styles'}
            {st.detail ? ` · ${st.detail}` : ''}
            {touched && !st.done ? ' · travaillé aujourd’hui' : ''}
          </p>
          {st.required && !st.done && st.progress > 0 && <Bar value={st.progress} className="mt-1.5" />}
        </div>
        <span className="text-neutral-300">›</span>
      </Link>
    </li>
  );
}

function LevelCard({ lp, state }: { lp: LevelProgress; state: 'done' | 'current' | 'todo' }) {
  const req = lp.items.filter((i) => i.required);
  return (
    <details className={`${card} group px-4 py-3 ${state === 'todo' ? 'opacity-70' : ''}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${state === 'done' ? 'bg-emerald-500 text-white' : state === 'current' ? 'bg-amber-500 text-white' : 'bg-neutral-200 text-neutral-500 dark:bg-neutral-800'}`}
        >
          {state === 'done' ? '✓' : lp.level.n}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{lp.level.title}</p>
          <p className="truncate text-xs text-neutral-500">{lp.skipped ? 'Passé (hors de tes styles)' : `${req.filter((i) => i.done).length}/${req.length} objectifs`}</p>
        </div>
        <span className="text-neutral-300 transition group-open:rotate-90">›</span>
      </summary>
      <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300">{lp.level.goal}</p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {lp.items.map((i, k) => (
          <li key={k} className={`flex items-center gap-2 ${i.required ? '' : 'opacity-45'}`}>
            <span>{i.done ? '✅' : KIND_ICON[i.objective.kind]}</span>
            <Link to={objectiveLink(i.objective)} className="flex-1 truncate">
              {objectiveTitle(i.objective)}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ParcoursPage() {
  const profile = useProfile().data;
  const { data: stats, progress, error } = useProgress();
  const recent = useRecentLog();
  const mastery = useMastery().data;
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const t = today();

  // Niveau validé depuis la dernière visite : on le fête une fois.
  useEffect(() => {
    if (!progress) return;
    const seen = readSeen();
    if (seen === null || progress.levelNumber < seen) writeSeen(progress.levelNumber);
    else if (progress.levelNumber > seen) setLevelUp(progress.levelNumber - 1);
  }, [progress]);

  if (!progress || !profile || !stats) return <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />;

  const log = recent.data ?? [];
  const weekSecs = log.filter((l) => l.day >= addDays(t, -6)).reduce((s, l) => s + l.duration_s, 0);
  const days = new Set(log.map((l) => l.day));
  let streak = 0;
  for (let d = days.has(t) ? t : addDays(t, -1); days.has(d); d = addDays(d, -1)) streak++;
  const acquired = mastery ? Object.values(mastery).filter((m) => m === 'acquis').length : 0;

  const finished = progress.current >= PATH.length;
  const lvl = progress.levels[progress.current];
  const session = nextSession(progress, stats, profile.minutes_per_session, t);
  const sessionMin = session.reduce((s, i) => s + i.minutes, 0);

  return (
    <div className="space-y-4">
      <ErrorBanner error={error ?? recent.error} />

      <section className="rounded-3xl bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 p-5 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-white/75">{finished ? 'Parcours terminé' : `Niveau ${progress.levelNumber} sur ${PATH.length}`}</p>
            <h2 className="mt-1 text-2xl font-bold leading-tight">{finished ? 'Maître du clavier oriental' : lvl!.level.title}</h2>
          </div>
          <Link to={`${BASE}/profil`} className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur" aria-label="Réglages">
            ⚙︎ Réglages
          </Link>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-white/90">{finished ? 'Tous les niveaux sont validés. Révisions, Jam libre et morceaux : c’est toi qui choisis.' : lvl!.level.goal}</p>
        {!finished && (
          <div className="mt-3">
            <div className="h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${Math.round(lvl!.fraction * 100)}%` }} />
            </div>
            <p className="mt-1 text-right text-xs text-white/80">{Math.round(lvl!.fraction * 100)} % du niveau</p>
          </div>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Stat value={fmtMin(weekSecs)} label="sur 7 jours" />
          <Stat value={`${streak} j`} label="d’affilée" />
          <Stat value={`${acquired}/${PHRASES.length}`} label="phrases acquises" />
        </div>
      </section>

      {levelUp !== null && (
        <section className="rounded-3xl bg-emerald-600 p-4 text-white">
          <p className="text-lg font-bold">🎉 Niveau {levelUp} validé</p>
          <p className="mt-1 text-sm text-white/90">
            {PATH[levelUp - 1]?.title} : c’est dans tes doigts. Place à « {finished ? 'la suite libre' : lvl!.level.title} ».
          </p>
          <button
            className="mt-3 rounded-xl bg-white/20 px-3 py-2 text-sm font-semibold"
            onClick={() => {
              writeSeen(progress.levelNumber);
              setLevelUp(null);
            }}
          >
            Continuer
          </button>
        </section>
      )}

      <section className={`${card} overflow-hidden`}>
        <div className="border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
          <h3 className="font-semibold">Ta séance</h3>
          <p className="text-xs text-neutral-500">
            Quand tu veux, le temps que tu veux · ≈ {sessionMin} min. La suite se met à jour à chaque réussite.
          </p>
        </div>
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {session.map((it, k) => {
            const done = practicedToday(log, it.objective, t);
            return (
              <li key={k}>
                <Link to={objectiveLink(it.objective)} className="flex items-center gap-3 px-4 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-base dark:bg-amber-950/50">{KIND_ICON[it.objective.kind]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{objectiveTitle(it.objective)}</p>
                    <p className="flex items-center gap-1.5 truncate text-xs text-neutral-500">
                      {it.reason === 'revision' && <Tag tone="indigo">Révision</Tag>}
                      {it.reason === 'libre' && <Tag tone="green">Libre</Tag>}
                      {done && <Tag tone="green">fait aujourd’hui</Tag>}
                      <span className="truncate">
                        {it.reason === 'revision' ? 'Pour ne pas l’oublier' : objectiveTask(it.objective)} · {it.minutes} min
                      </span>
                    </p>
                  </div>
                  <span className="text-neutral-300">›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {lvl && (
        <section className={`${card} overflow-hidden`}>
          <div className="border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
            <h3 className="font-semibold">Objectifs du niveau {lvl.level.n}</h3>
            <p className="text-xs text-neutral-500">Tous les objectifs cochés = niveau validé, quel que soit le jour.</p>
          </div>
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {lvl.items.map((st, k) => (
              <ObjectiveRow key={k} st={st} today={t} log={log} />
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="px-1 text-sm font-semibold text-neutral-500">Le parcours</h3>
        {progress.levels.map((lp, i) => (
          <LevelCard key={lp.level.n} lp={lp} state={lp.done ? 'done' : i === progress.current ? 'current' : 'todo'} />
        ))}
      </section>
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
