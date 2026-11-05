import { useState, type FormEvent } from 'react';
import type { DayTask } from '@perso/shared';
import { useAddTask, useDeleteTask, usePostpone, useSchedule, useToggleDone } from './api';
import { hhmm } from './dates';

const PRIORITY = {
  1: { label: 'Haute', dot: 'bg-red-500' },
  2: { label: 'Normale', dot: 'bg-amber-400' },
  3: { label: 'Basse', dot: 'bg-neutral-300 dark:bg-neutral-600' },
} as const;

const ESTIMATES = [15, 30, 45, 60, 90, 120];

function sortTasks(tasks: DayTask[]) {
  return [...tasks].sort(
    (a, b) =>
      Number(!!a.done_at) - Number(!!b.done_at) ||
      a.priority - b.priority ||
      (a.scheduled_start ?? '~').localeCompare(b.scheduled_start ?? '~') ||
      a.created_at.localeCompare(b.created_at),
  );
}

export function TaskList({ day, tasks }: { day: string; tasks: DayTask[] }) {
  const open = tasks.filter((t) => !t.done_at).length;
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">Tâches</h2>
        <span className="text-xs text-neutral-500">
          {open} à faire · {tasks.length - open} faite{tasks.length - open > 1 ? 's' : ''}
        </span>
      </div>
      <AddTask day={day} />
      <ul className="divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
        {tasks.length === 0 && <li className="p-4 text-sm text-neutral-500">Rien de prévu. Ajoute une tâche ci-dessus.</li>}
        {sortTasks(tasks).map((t) => (
          <TaskRow key={t.id} day={day} task={t} />
        ))}
      </ul>
    </section>
  );
}

function AddTask({ day }: { day: string }) {
  const add = useAddTask(day);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<1 | 2 | 3>(2);
  const [estimate, setEstimate] = useState<number | null>(30);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    add.mutate({ title: t, priority, estimate_min: estimate }, { onSuccess: () => setTitle('') });
  }

  const select = 'rounded-lg border border-neutral-300 bg-transparent px-2 py-2 text-sm dark:border-neutral-700';
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <div className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-neutral-300"
          placeholder="Nouvelle tâche"
          enterKeyHint="done"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button
          disabled={add.isPending || !title.trim()}
          className="rounded-xl bg-neutral-900 px-4 text-sm font-medium text-white disabled:opacity-40 dark:bg-neutral-100 dark:text-neutral-900"
        >
          Ajouter
        </button>
      </div>
      <div className="flex gap-2">
        <select className={select} value={priority} onChange={(e) => setPriority(Number(e.target.value) as 1 | 2 | 3)} aria-label="Priorité">
          {([1, 2, 3] as const).map((p) => (
            <option key={p} value={p}>
              Priorité {PRIORITY[p].label.toLowerCase()}
            </option>
          ))}
        </select>
        <select
          className={select}
          value={estimate ?? ''}
          onChange={(e) => setEstimate(e.target.value ? Number(e.target.value) : null)}
          aria-label="Durée estimée"
        >
          <option value="">Durée ?</option>
          {ESTIMATES.map((m) => (
            <option key={m} value={m}>
              {m < 60 ? `${m} min` : `${m / 60} h`}
            </option>
          ))}
        </select>
      </div>
      {add.error && <p className="text-xs text-red-600 dark:text-red-400">{add.error.message}</p>}
    </form>
  );
}

function TaskRow({ day, task }: { day: string; task: DayTask }) {
  const toggle = useToggleDone(day);
  const postpone = usePostpone(day);
  const remove = useDeleteTask(day);
  const schedule = useSchedule(day);
  const [editingTime, setEditingTime] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const overdue = !task.done_at && task.due_date !== null && task.due_date < day;
  const done = !!task.done_at;

  return (
    <li className="flex items-start gap-3 p-3">
      <button
        onClick={() => toggle.mutate(task)}
        aria-label={done ? 'Marquer à faire' : 'Marquer faite'}
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
          done ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900' : 'border-neutral-300 dark:border-neutral-600'
        }`}
      >
        {done && <span className="text-xs">✓</span>}
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-sm ${done ? 'text-neutral-400 line-through' : ''}`}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
          <span className="flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${PRIORITY[task.priority].dot}`} />
            {PRIORITY[task.priority].label}
          </span>
          {task.estimate_min && <span>{task.estimate_min} min</span>}
          {overdue && <span className="text-red-600 dark:text-red-400">En retard</span>}
          {editingTime ? (
            <input
              type="time"
              autoFocus
              step={900}
              defaultValue={task.scheduled_start ? hhmm(task.scheduled_start) : ''}
              className="rounded border border-neutral-300 bg-transparent px-1 dark:border-neutral-700"
              onBlur={(e) => {
                setEditingTime(false);
                const v = e.target.value || null;
                if (v !== (task.scheduled_start ? hhmm(task.scheduled_start) : null)) schedule.mutate({ task, start: v });
              }}
            />
          ) : (
            !done && (
              <button onClick={() => setEditingTime(true)} className="underline decoration-dotted underline-offset-2">
                {task.scheduled_start ? `${hhmm(task.scheduled_start)}–${hhmm(task.scheduled_end!)}` : 'Planifier'}
              </button>
            )
          )}
        </div>
      </div>

      {!done && (
        <button onClick={() => postpone.mutate(task)} className="shrink-0 rounded-lg px-2 py-1 text-xs text-neutral-500 active:bg-neutral-100 dark:active:bg-neutral-800">
          Demain →
        </button>
      )}
      {/* Double appui pour supprimer : pas de confirm() natif, bloquant et laid en PWA */}
      <button
        onClick={() => (confirmDelete ? remove.mutate(task) : setConfirmDelete(true))}
        onBlur={() => setConfirmDelete(false)}
        aria-label="Supprimer"
        className={`shrink-0 rounded-lg px-2 py-1 text-xs ${confirmDelete ? 'bg-red-600 text-white' : 'text-neutral-400 active:bg-neutral-100 dark:active:bg-neutral-800'}`}
      >
        {confirmDelete ? 'Supprimer ?' : '✕'}
      </button>
    </li>
  );
}
