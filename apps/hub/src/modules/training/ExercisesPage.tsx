import { useMemo, useState } from 'react';
import { EXERCISES, availableEquipment, canDo, type Pattern } from '@perso/shared';
import { useProfile, useSessions } from './api';
import { ExerciseSheet } from './ExerciseSheet';
import { Figure } from './figure/Figure';
import { card } from './ui';

const GROUPS: { id: string; label: string; patterns: Pattern[] }[] = [
  { id: 'jambes', label: 'Jambes', patterns: ['squat', 'hinge', 'lunge', 'glutes', 'quads', 'hams', 'calves'] },
  { id: 'pousse', label: 'Poussée', patterns: ['push_h', 'chest', 'push_v', 'shoulders', 'triceps'] },
  { id: 'tire', label: 'Tirage', patterns: ['pull_h', 'pull_v', 'rear_delts', 'biceps'] },
  { id: 'gainage', label: 'Gainage', patterns: ['core'] },
  { id: 'cardio', label: 'Cardio', patterns: ['cardio'] },
  { id: 'mobilite', label: 'Mobilité', patterns: ['mobility', 'stretch'] },
];

/** Bibliothèque : tous les exercices illustrés, filtrables, avec fiche détaillée. */
export function ExercisesPage() {
  const [group, setGroup] = useState(GROUPS[0]!.id);
  const [mine, setMine] = useState(true);
  const [info, setInfo] = useState<string | null>(null);
  const profile = useProfile();
  const sessions = useSessions();
  const equip = profile.data ? availableEquipment(profile.data) : null;
  const g = GROUPS.find((x) => x.id === group)!;
  const list = useMemo(() => EXERCISES.filter((x) => g.patterns.includes(x.pattern) && (!mine || !equip || canDo(x, equip))), [g, mine, equip]);

  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {GROUPS.map((x) => (
          <button
            key={x.id}
            onClick={() => setGroup(x.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm transition ${group === x.id ? 'bg-neutral-900 font-semibold text-white dark:bg-white dark:text-neutral-900' : 'bg-white ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10'}`}
          >
            {x.label}
          </button>
        ))}
      </div>
      {equip && (
        <label className="flex items-center justify-end gap-2 text-xs text-neutral-500">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="accent-indigo-600" />
          Seulement avec mon matériel
        </label>
      )}
      <ul className="grid grid-cols-2 gap-3">
        {list.map((x) => (
          <li key={x.id}>
            <button onClick={() => setInfo(x.id)} className={`${card} flex w-full flex-col p-2 text-left active:scale-[0.98]`}>
              <span className="rounded-2xl bg-gradient-to-b from-indigo-50 to-transparent dark:from-indigo-950/30">
                <Figure id={x.id} className="h-28 w-full" />
              </span>
              <span className="mt-1 px-1 text-sm font-semibold leading-tight">{x.name}</span>
              <span className="px-1 pb-1 text-[11px] leading-tight text-neutral-500">{x.muscles}</span>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="py-8 text-center text-sm text-neutral-500">Rien dans cette catégorie avec ton matériel.</p>}
      <ExerciseSheet id={info} onClose={() => setInfo(null)} sessions={sessions.data} />
    </div>
  );
}
