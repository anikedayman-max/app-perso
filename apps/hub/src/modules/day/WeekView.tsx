import type { DayEvent, DayTask } from '@perso/shared';
import { useWeek } from './api';
import { addDays, dayBounds, shortDayLabel, today } from './dates';

interface DayStat {
  day: string;
  meetings: number;
  meetingMin: number;
  due: number;
  done: number;
}

function formatMin(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} h${m > 0 ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`;
}

/** Chiffres de la semaine, calculés dans le navigateur : pas de table, pas de LLM. */
function stats(monday: string, events: DayEvent[], tasks: DayTask[]) {
  const days: DayStat[] = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const [d0, d1] = dayBounds(day);
    const own = events.filter((e) => !e.all_day && new Date(e.starts_at) >= d0 && new Date(e.starts_at) < d1);
    const meetingMin = own.reduce((acc, e) => acc + (new Date(e.ends_at).getTime() - new Date(e.starts_at).getTime()) / 60_000, 0);
    const due = tasks.filter((t) => t.due_date === day);
    return { day, meetings: own.length, meetingMin: Math.round(meetingMin), due: due.length, done: due.filter((t) => t.done_at).length };
  });
  const overdue = tasks.filter((t) => t.due_date !== null && t.due_date < monday && !t.done_at).length;
  const totalDue = days.reduce((a, d) => a + d.due, 0);
  const totalDone = days.reduce((a, d) => a + d.done, 0);
  const totalMeetings = days.reduce((a, d) => a + d.meetings, 0);
  const totalMeetingMin = days.reduce((a, d) => a + d.meetingMin, 0);
  const busiest = [...days].sort((a, b) => b.meetingMin - a.meetingMin)[0];
  return { days, overdue, totalDue, totalDone, totalMeetings, totalMeetingMin, busiest };
}

export function WeekView({ monday }: { monday: string }) {
  const week = useWeek(monday);
  if (week.isPending) return <p className="mt-8 text-center text-sm text-neutral-400">Chargement…</p>;
  if (week.error) return <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{week.error.message}</p>;

  const s = stats(monday, week.data.events, week.data.tasks);
  const t = today();
  const card = 'rounded-2xl bg-white p-4 shadow-sm dark:bg-neutral-900';

  return (
    <div className="space-y-4">
      <section className={card}>
        <p className="text-sm leading-relaxed">
          {s.totalMeetings} rendez-vous ({formatMin(s.totalMeetingMin)}), {s.totalDone} tâche{s.totalDone > 1 ? 's' : ''} faite
          {s.totalDone > 1 ? 's' : ''} sur {s.totalDue} prévue{s.totalDue > 1 ? 's' : ''}
          {s.overdue > 0 ? `, ${s.overdue} en retard des semaines précédentes` : ''}.
          {s.busiest && s.busiest.meetingMin > 0 ? ` Jour le plus chargé : ${shortDayLabel(s.busiest.day)} (${formatMin(s.busiest.meetingMin)} de rendez-vous).` : ''}
        </p>
      </section>

      <section className={`${card} divide-y divide-neutral-100 dark:divide-neutral-800`}>
        {s.days.map((d) => (
          <div key={d.day} className={`flex items-center justify-between py-2 text-sm ${d.day === t ? 'font-semibold' : ''}`}>
            <span className="w-20 capitalize">{shortDayLabel(d.day)}</span>
            <span className="flex-1 text-neutral-500">
              {d.meetings > 0 ? `${d.meetings} rdv, ${formatMin(d.meetingMin)}` : 'aucun rdv'}
            </span>
            <span className={d.due > 0 && d.done === d.due ? 'text-green-600' : 'text-neutral-500'}>
              {d.due > 0 ? `${d.done}/${d.due} tâches` : '–'}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
