import { useState } from 'react';
import { useEvents, usePlan, useTasks } from './api';
import { addDays, dayLabel, mondayOf, shortDayLabel, today } from './dates';
import { PlanCard } from './PlanCard';
import { Timeline } from './Timeline';
import { TaskList } from './TaskList';
import { WeekView } from './WeekView';

export default function DayModule() {
  const [day, setDay] = useState(today);
  const [view, setView] = useState<'jour' | 'semaine'>('jour');
  const monday = mondayOf(day);
  const step = view === 'semaine' ? 7 : 1;
  const tasks = useTasks(day);
  const events = useEvents(day);
  const plan = usePlan(day);
  const error = tasks.error ?? events.error ?? plan.error;

  const nav = 'h-9 w-9 rounded-full text-lg text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800';

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <button className={nav} onClick={() => setDay((d) => addDays(d, -step))} aria-label="Précédent">
          ‹
        </button>
        <button onClick={() => setDay(today())} className="text-base font-semibold">
          {view === 'semaine' ? `Semaine du ${shortDayLabel(monday)}` : dayLabel(day)}
        </button>
        <button className={nav} onClick={() => setDay((d) => addDays(d, step))} aria-label="Suivant">
          ›
        </button>
      </div>

      <div className="flex justify-center gap-2 text-sm">
        {(['jour', 'semaine'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`rounded-full px-4 py-1 capitalize ${view === v ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'text-neutral-500'}`}
          >
            {v}
          </button>
        ))}
      </div>

      {view === 'semaine' && <WeekView monday={monday} />}

      {view === 'jour' && error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error.message}</p>}

      {view === 'semaine' ? null : tasks.isPending ? (
        <p className="mt-8 text-center text-sm text-neutral-400">Chargement…</p>
      ) : (
        <>
          <PlanCard day={day} plan={plan.data} tasks={tasks.data ?? []} />
          <Timeline day={day} events={events.data ?? []} tasks={tasks.data ?? []} />
          <TaskList day={day} tasks={tasks.data ?? []} />
        </>
      )}
    </div>
  );
}
