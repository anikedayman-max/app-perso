import { EQUIP_LABELS, EXERCISE_BY_ID, PATTERN_LABELS, e1rm, historyOf, summarizeEntry, type TrainingSession } from '@perso/shared';
import { Figure } from './figure/Figure';
import { Sheet, fmtKg } from './ui';

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

/** Fiche d'un exercice : animation, consignes, erreur à éviter, historique. */
export function ExerciseInfo({ id, sessions }: { id: string; sessions?: TrainingSession[] }) {
  const x = EXERCISE_BY_ID[id];
  if (!x) return null;
  const hist = sessions ? historyOf(id, sessions).slice(0, 6) : [];
  const best = hist.reduce<{ kg: number; reps: number; v: number } | null>((acc, h) => {
    for (const s of h.entry.sets) {
      const v = e1rm(s.kg ?? 0, s.reps ?? 0);
      if ((s.kg ?? 0) > 0 && (!acc || v > acc.v)) acc = { kg: s.kg ?? 0, reps: s.reps ?? 0, v };
    }
    return acc;
  }, null);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-b from-indigo-50 to-white p-2 dark:from-indigo-950/40 dark:to-neutral-900">
        <Figure id={id} animate className="mx-auto h-56 w-full max-w-sm" />
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">{PATTERN_LABELS[x.pattern]}</p>
        <h3 className="text-xl font-bold">{x.name}</h3>
        <p className="mt-1 text-sm text-neutral-500">{x.muscles}</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {x.needs.length === 0 ? (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">Sans matériel</span>
          ) : (
            x.needs.map((n) => (
              <span key={n} className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">
                {EQUIP_LABELS[n]}
              </span>
            ))
          )}
          {x.perSide && <span className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">Par côté</span>}
        </div>
      </div>
      <ol className="space-y-2">
        {x.cues.map((c, i) => (
          <li key={i} className="flex gap-3 text-sm leading-snug">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">{i + 1}</span>
            {c}
          </li>
        ))}
      </ol>
      <p className="flex gap-2 rounded-2xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
        <span>⚠️</span>
        {x.avoid}
      </p>
      {hist.length > 0 && (
        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <h4 className="text-sm font-semibold">Tes dernières séances</h4>
            {best && (
              <span className="text-xs text-neutral-500">
                Record : {best.reps} × {fmtKg(best.kg)} (≈ {fmtKg(Math.round(best.v))} max)
              </span>
            )}
          </div>
          <ul className="divide-y divide-neutral-100 rounded-2xl bg-neutral-50 text-sm dark:divide-neutral-800 dark:bg-neutral-800/50">
            {hist.map((h, i) => (
              <li key={i} className="flex justify-between px-3 py-2">
                <span className="text-neutral-500">{dateFmt.format(new Date(`${h.day}T12:00:00`))}</span>
                <span className="font-medium tabular-nums">{summarizeEntry(h.entry)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ExerciseSheet({ id, onClose, sessions }: { id: string | null; onClose: () => void; sessions?: TrainingSession[] }) {
  return (
    <Sheet open={!!id} onClose={onClose}>
      {id && <ExerciseInfo id={id} sessions={sessions} />}
    </Sheet>
  );
}

/** Choix d'un remplaçant (même schéma moteur, matériel disponible). */
export function SwapSheet({ options, onPick, onClose }: { options: string[] | null; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Sheet open={!!options} onClose={onClose} title="Remplacer par…">
      {options && options.length === 0 && <p className="py-6 text-center text-sm text-neutral-500">Aucune alternative avec ton matériel.</p>}
      <ul className="space-y-2 py-2">
        {options?.map((id) => {
          const x = EXERCISE_BY_ID[id]!;
          return (
            <li key={id}>
              <button onClick={() => onPick(id)} className="flex w-full items-center gap-3 rounded-2xl bg-neutral-50 p-2 text-left active:scale-[0.99] dark:bg-neutral-800/60">
                <Figure id={id} className="h-16 w-20 shrink-0" />
                <span>
                  <span className="block font-semibold">{x.name}</span>
                  <span className="block text-xs text-neutral-500">{x.muscles}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
