import { useState } from 'react';
import { useEvents, usePlan, useTasks } from './api';
import { addDays, dayLabel, today } from './dates';
import { PlanCard } from './PlanCard';
import { Timeline } from './Timeline';
import { TaskList } from './TaskList';

export default function DayModule() {
  const [day, setDay] = useState(today);
  const tasks = useTasks(day);
  const events = useEvents(day);
  const plan = usePlan(day);
  const error = tasks.error ?? events.error ?? plan.error;

  const nav = 'h-9 w-9 rounded-full text-lg text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800';

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <button className={nav} onClick={() => setDay((d) => addDays(d, -1))} aria-label="Jour précédent">
          ‹
        </button>
        <button onClick={() => setDay(today())} className="text-base font-semibold">
          {dayLabel(day)}
        </button>
        <button className={nav} onClick={() => setDay((d) => addDays(d, 1))} aria-label="Jour suivant">
          ›
        </button>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error.message}</p>}

      {tasks.isPending ? (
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
