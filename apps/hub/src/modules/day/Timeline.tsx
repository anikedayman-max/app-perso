import { useEffect, useRef, useState } from 'react';
import type { DayEvent, DayTask } from '@perso/shared';
import { dayBounds, hhmm, minutesOfDay, today } from './dates';

const START_H = 7;
const END_H = 22;
const PX_PER_MIN = 0.9; // ~54 px par heure : lisible sur iPhone sans trop défiler

interface Block {
  key: string;
  top: number;
  height: number;
  title: string;
  sub: string;
  kind: 'event' | 'task' | 'done';
}

function place(day: string, startIso: string, endIso: string): { top: number; height: number } | null {
  const [d0, d1] = dayBounds(day);
  const s = new Date(Math.max(new Date(startIso).getTime(), d0.getTime()));
  const e = new Date(Math.min(new Date(endIso).getTime(), d1.getTime() - 60_000));
  const sMin = Math.max(minutesOfDay(s), START_H * 60);
  const eMin = Math.min(minutesOfDay(e), END_H * 60);
  if (eMin <= sMin) return null;
  return { top: (sMin - START_H * 60) * PX_PER_MIN, height: Math.max((eMin - sMin) * PX_PER_MIN, 18) };
}

/** "Maintenant" : rafraîchi chaque minute pour la ligne rouge. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function Timeline({ day, events, tasks }: { day: string; events: DayEvent[]; tasks: DayTask[] }) {
  const now = useNow();
  const scroller = useRef<HTMLDivElement>(null);
  const isToday = day === today();
  const height = (END_H - START_H) * 60 * PX_PER_MIN;

  const allDay = events.filter((e) => e.all_day);
  const eventBlocks: Block[] = events
    .filter((e) => !e.all_day)
    .flatMap((e) => {
      const p = place(day, e.starts_at, e.ends_at);
      return p ? [{ key: e.id, ...p, title: e.title, sub: `${hhmm(e.starts_at)}–${hhmm(e.ends_at)}`, kind: 'event' as const }] : [];
    });
  const taskBlocks: Block[] = tasks
    .filter((t) => t.scheduled_start && t.scheduled_end)
    .flatMap((t) => {
      const p = place(day, t.scheduled_start!, t.scheduled_end!);
      return p
        ? [{ key: t.id, ...p, title: t.title, sub: `${hhmm(t.scheduled_start!)}–${hhmm(t.scheduled_end!)}`, kind: t.done_at ? ('done' as const) : ('task' as const) }]
        : [];
    });

  // À l'ouverture, on fait défiler jusqu'à l'heure courante (ou 8h).
  useEffect(() => {
    const min = isToday ? minutesOfDay(new Date()) - 60 : 8 * 60;
    scroller.current?.scrollTo({ top: Math.max(0, (min - START_H * 60) * PX_PER_MIN) });
  }, [day, isToday]);

  const nowTop = (minutesOfDay(now) - START_H * 60) * PX_PER_MIN;

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      {allDay.length > 0 && (
        <div className="flex flex-wrap gap-1 border-b border-neutral-200 p-2 dark:border-neutral-800">
          {allDay.map((e) => (
            <span key={e.id} className="rounded-md bg-sky-100 px-2 py-0.5 text-xs text-sky-900 dark:bg-sky-950 dark:text-sky-200">
              {e.title}
            </span>
          ))}
        </div>
      )}
      <div className="grid grid-cols-[3rem_1fr_1fr] gap-x-1 border-b border-neutral-200 px-2 py-1 text-[11px] text-neutral-400 dark:border-neutral-800">
        <span />
        <span>Agenda</span>
        <span>Tâches</span>
      </div>

      {/* Hauteur bornée + défilement interne : la timeline ne pousse pas la liste des tâches hors écran */}
      <div ref={scroller} className="relative max-h-[22rem] overflow-y-auto overscroll-contain">
        <div className="relative grid grid-cols-[3rem_1fr_1fr] gap-x-1 px-2" style={{ height }}>
          {Array.from({ length: END_H - START_H + 1 }, (_, i) => (
            <div
              key={i}
              className="pointer-events-none absolute inset-x-2 border-t border-neutral-100 dark:border-neutral-800"
              style={{ top: i * 60 * PX_PER_MIN }}
            >
              <span className="absolute -top-2 left-0 bg-white pr-1 text-[10px] tabular-nums text-neutral-400 dark:bg-neutral-900">
                {String(START_H + i).padStart(2, '0')}:00
              </span>
            </div>
          ))}

          <div />
          <Column blocks={eventBlocks} />
          <Column blocks={taskBlocks} />

          {isToday && nowTop >= 0 && nowTop <= height && (
            <div className="pointer-events-none absolute inset-x-2 z-10 h-px bg-red-500" style={{ top: nowTop }}>
              <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Column({ blocks }: { blocks: Block[] }) {
  const style = {
    event: 'bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-100',
    task: 'bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100',
    done: 'bg-neutral-100 text-neutral-400 line-through dark:bg-neutral-800',
  };
  return (
    <div className="relative">
      {blocks.map((b) => (
        <div
          key={b.key}
          className={`absolute inset-x-0 overflow-hidden rounded-md px-1.5 py-0.5 text-[11px] leading-tight ${style[b.kind]}`}
          style={{ top: b.top, height: b.height }}
        >
          <div className="truncate font-medium">{b.title}</div>
          {b.height > 30 && <div className="truncate opacity-70">{b.sub}</div>}
        </div>
      ))}
    </div>
  );
}
