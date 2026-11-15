import { useState } from 'react';
import { FOCUS_LABELS, MUSCLES, MUSCLE_LABELS, type DayChoice, type MuscleGroup, type SessionFocus } from '@perso/shared';
import { Sheet, primaryBtn } from './ui';

const SPLITS: { focus: SessionFocus; hint: string }[] = [
  { focus: 'push', hint: 'Pecs, épaules, triceps' },
  { focus: 'pull', hint: 'Dos, arrière d’épaule, biceps' },
  { focus: 'legs', hint: 'Quadriceps, ischios, mollets' },
  { focus: 'upper', hint: 'Poussée + tirage' },
  { focus: 'lower', hint: 'Jambes et fessiers' },
  { focus: 'full', hint: 'Tout le corps' },
];
const OTHER: { focus: SessionFocus; icon: string }[] = [
  { focus: 'circuit', icon: '🔥' },
  { focus: 'mobility', icon: '🧘' },
  { focus: 'rest', icon: '😴' },
];

const chip = (on: boolean) =>
  `rounded-full px-3 py-1.5 text-sm transition ${on ? 'bg-indigo-600 font-medium text-white' : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'}`;

/**
 * Choix du type de séance d'un jour : split classique, muscles à la carte,
 * ou séance sans charge. La recomposition se fait dans le planificateur local.
 */
export function FocusSheet({ open, current, onPick, onClose }: { open: boolean; current: SessionFocus | null; onPick: (c: DayChoice) => void; onClose: () => void }) {
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const toggle = (mg: MuscleGroup) => setMuscles((xs) => (xs.includes(mg) ? xs.filter((x) => x !== mg) : [...xs, mg]));

  return (
    <Sheet open={open} onClose={onClose} title="Type de séance">
      <div className="space-y-5 py-2">
        <div className="grid grid-cols-2 gap-2">
          {SPLITS.map(({ focus, hint }) => (
            <button
              key={focus}
              onClick={() => onPick({ focus })}
              className={`rounded-2xl border-2 p-3 text-left transition active:scale-[0.98] ${current === focus ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-transparent bg-neutral-100 dark:bg-neutral-800'}`}
            >
              <span className="block text-sm font-semibold">{FOCUS_LABELS[focus]}</span>
              <span className="block text-[11px] leading-tight text-neutral-500">{hint}</span>
            </button>
          ))}
        </div>

        <section>
          <h3 className="mb-1 text-sm font-semibold">Muscles ciblés</h3>
          <p className="mb-2 text-xs text-neutral-500">Choisis un ou plusieurs groupes : plus il y en a, moins chacun reçoit d’exercices.</p>
          <div className="flex flex-wrap gap-2">
            {MUSCLES.map((mg) => (
              <button key={mg} type="button" className={chip(muscles.includes(mg))} onClick={() => toggle(mg)}>
                {MUSCLE_LABELS[mg]}
              </button>
            ))}
          </div>
          <button disabled={!muscles.length} onClick={() => onPick({ focus: 'custom', muscles })} className={`${primaryBtn} mt-3 w-full disabled:opacity-40`}>
            {muscles.length ? `Composer : ${muscles.map((mg) => MUSCLE_LABELS[mg]).join(', ')}` : 'Sélectionne des muscles'}
          </button>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">Sans charge</h3>
          <div className="flex gap-2">
            {OTHER.map(({ focus, icon }) => (
              <button key={focus} onClick={() => onPick({ focus })} className={`flex-1 rounded-2xl py-3 text-sm ${current === focus ? 'bg-indigo-600 font-semibold text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                {icon} {FOCUS_LABELS[focus]}
              </button>
            ))}
          </div>
        </section>
      </div>
    </Sheet>
  );
}
