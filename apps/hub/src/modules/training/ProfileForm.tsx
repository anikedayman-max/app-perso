import { useState } from 'react';
import { EQUIPMENT, EQUIP_LABELS, GOALS, GOAL_LABELS, LEVELS, LEVEL_LABELS, SPLITS, SPLIT_LABELS, type Equip, type TrainingGoal, type TrainingSplit } from '@perso/shared';
import type { ProfileInput } from './api';
import { input } from './ui';

const GOAL_META: Record<TrainingGoal, { icon: string; hint: string }> = {
  force: { icon: '🏋️', hint: 'Charges lourdes, 3-5 reps, longs repos' },
  muscle: { icon: '💪', hint: 'Volume, 6-15 reps, progression des charges' },
  seche: { icon: '🔥', hint: 'Garder le muscle, repos courts, finisher cardio' },
  forme: { icon: '🫀', hint: 'Renfo complet + circuits cardio' },
};
const SPLIT_HINT: Record<TrainingSplit, string> = {
  auto: 'Choisi selon ton objectif et ton nombre de séances.',
  full: 'Tout le corps à chaque séance. Idéal de 2 à 3 séances.',
  upper_lower: 'Alterne haut et bas du corps. Idéal à 4 séances.',
  ppl: 'Push (pecs, épaules, triceps), Pull (dos, biceps), Legs. Idéal à 3 ou 6 séances.',
  split_muscle: 'Un muscle par séance : pecs, dos, jambes, épaules, bras. Demande 4 à 6 séances.',
};
const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const DURATIONS = [30, 45, 60, 75, 90];

export const DEFAULT_PROFILE: ProfileInput = {
  goal: 'muscle',
  level: 'intermediaire',
  days_per_week: 3,
  session_min: 60,
  location: 'salle',
  equipment: [],
  preferred_days: [],
  split: 'auto',
  notes: '',
};

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-2xl bg-neutral-100 p-1 text-sm dark:bg-neutral-800">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`flex-1 rounded-xl py-2 transition ${value === o.v ? 'bg-white font-semibold shadow-sm dark:bg-neutral-950' : 'text-neutral-500'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const chip = (on: boolean) =>
  `rounded-full px-3 py-1.5 text-sm transition ${on ? 'bg-indigo-600 font-medium text-white' : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'}`;

export function ProfileForm({ initial, submitLabel, busy, withNotes, onSubmit }: { initial: ProfileInput; submitLabel: string; busy?: boolean; withNotes?: boolean; onSubmit: (p: ProfileInput) => void }) {
  const [p, setP] = useState<ProfileInput>(initial);
  const set = <K extends keyof ProfileInput>(k: K, v: ProfileInput[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const prefMismatch = p.preferred_days.length > 0 && p.preferred_days.length !== p.days_per_week;

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ ...p, preferred_days: [...p.preferred_days].sort((a, b) => a - b), notes: p.notes.trim() });
      }}
    >
      <section>
        <h3 className="mb-2 text-sm font-semibold">Objectif</h3>
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => set('goal', g)}
              className={`rounded-2xl border-2 p-3 text-left transition ${p.goal === g ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-transparent bg-neutral-100 dark:bg-neutral-800'}`}
            >
              <span className="text-2xl">{GOAL_META[g].icon}</span>
              <span className="mt-1 block text-sm font-semibold">{GOAL_LABELS[g]}</span>
              <span className="block text-[11px] leading-tight text-neutral-500">{GOAL_META[g].hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Niveau</h3>
        <Seg value={p.level} onChange={(v) => set('level', v)} options={LEVELS.map((l) => ({ v: l, label: LEVEL_LABELS[l] }))} />
      </section>

      <section className="grid grid-cols-2 gap-4">
        <div>
          <h3 className="mb-2 text-sm font-semibold">Séances / semaine</h3>
          <div className="flex items-center gap-3">
            <button type="button" className="h-10 w-10 rounded-full bg-neutral-100 text-lg disabled:opacity-30 dark:bg-neutral-800" disabled={p.days_per_week <= 2} onClick={() => set('days_per_week', p.days_per_week - 1)}>−</button>
            <span className="text-2xl font-bold tabular-nums">{p.days_per_week}</span>
            <button type="button" className="h-10 w-10 rounded-full bg-neutral-100 text-lg disabled:opacity-30 dark:bg-neutral-800" disabled={p.days_per_week >= 6} onClick={() => set('days_per_week', p.days_per_week + 1)}>+</button>
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Lieu</h3>
          <Seg value={p.location} onChange={(v) => set('location', v)} options={[{ v: 'salle', label: 'Salle' }, { v: 'maison', label: 'Maison' }]} />
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Organisation de la semaine</h3>
        <div className="grid grid-cols-2 gap-2">
          {SPLITS.map((sp) => (
            <button key={sp} type="button" className={chip(p.split === sp)} onClick={() => set('split', sp)}>
              {SPLIT_LABELS[sp]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-neutral-500">{SPLIT_HINT[p.split]}</p>
        {p.split === 'split_muscle' && p.days_per_week < 4 && (
          <p className="mt-1 text-xs text-amber-600">{p.days_per_week === 3 ? 'Avec 3 séances, la semaine passe en Push / Pull / Legs.' : 'Avec 2 séances, la semaine passe en full body.'}</p>
        )}
        {p.split === 'split_muscle' && p.days_per_week >= 4 && (
          <p className="mt-1 text-xs text-neutral-500">Coach : chaque muscle travaillé 2 fois par semaine progresse en général mieux qu’une seule. Pour cela, préfère Push / Pull / Legs ou Haut / Bas.</p>
        )}
        {p.split === 'ppl' && p.days_per_week < 3 && <p className="mt-1 text-xs text-amber-600">Avec 2 séances, un PPL laisse des muscles de côté : la semaine passe en haut / bas.</p>}
        {p.split === 'ppl' && (p.days_per_week === 4 || p.days_per_week === 5) && (
          <p className="mt-1 text-xs text-neutral-500">À {p.days_per_week} séances : Push, Pull, Legs puis {p.days_per_week === 4 ? 'un haut du corps' : 'haut et bas du corps'}.</p>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Durée max d’une séance</h3>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((m) => (
            <button key={m} type="button" className={chip(p.session_min === m)} onClick={() => set('session_min', m)}>
              {m} min
            </button>
          ))}
        </div>
      </section>

      {p.location === 'maison' && (
        <section>
          <h3 className="mb-1 text-sm font-semibold">Ton matériel</h3>
          <p className="mb-2 text-xs text-neutral-500">Rien coché : programme 100 % poids du corps.</p>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT.map((e: Equip) => (
              <button key={e} type="button" className={chip(p.equipment.includes(e))} onClick={() => set('equipment', toggle(p.equipment, e))}>
                {EQUIP_LABELS[e]}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-1 text-sm font-semibold">
          Jours préférés <span className="font-normal text-neutral-400">(optionnel)</span>
        </h3>
        <div className="flex gap-1.5">
          {DAYS.map((l, i) => (
            <button key={i} type="button" className={`h-10 flex-1 rounded-xl text-sm ${p.preferred_days.includes(i) ? 'bg-indigo-600 font-semibold text-white' : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800'}`} onClick={() => set('preferred_days', toggle(p.preferred_days, i))}>
              {l}
            </button>
          ))}
        </div>
        {prefMismatch && <p className="mt-1 text-xs text-amber-600">Coche {p.days_per_week} jours, sinon la répartition reste automatique.</p>}
      </section>

      {withNotes && (
        <section>
          <h3 className="mb-1 text-sm font-semibold">Notes pour le coach</h3>
          <textarea value={p.notes} onChange={(e) => set('notes', e.target.value.slice(0, 1000))} rows={3} placeholder="ex. épaule droite sensible, envie de travailler les tractions, semaine chargée…" className={input} />
          <p className="mt-1 text-[11px] text-neutral-400">Lues par l’agent hebdomadaire quand il prépare la semaine.</p>
        </section>
      )}

      <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center rounded-2xl bg-indigo-600 py-4 text-base font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-indigo-500">
        {busy ? 'Enregistrement…' : submitLabel}
      </button>
    </form>
  );
}
