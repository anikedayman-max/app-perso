import { hhmmToMinutes, minutesToHHMM } from './time';
import type { PlanBlock, PlanOutput } from './day';

/**
 * Planificateur de journée à règles, sans LLM (CLAUDE.md §3 : "pas de LLM
 * quand des règles suffisent"). Pur et déterministe : mêmes entrées, même plan.
 *
 * Règles : priorité 1 > 2 > 3, à priorité égale les tâches en retard d'abord,
 * puis échéance la plus proche. Durée = estimate_min, sinon 30 min. Chaque
 * tâche va dans le premier créneau libre assez long ; 10 min de marge entre
 * deux blocs ; pause déjeuner 12:30-13:15 si elle ne chevauche rien.
 * Pas de découpage de tâche : ce qui ne rentre pas dans un créneau reste
 * non planifié.
 */

export interface PlannerTask {
  id: string;
  title: string;
  priority: 1 | 2 | 3;
  estimate_min: number | null;
  due_date: string | null;
}

/** Minutes depuis minuit, heure locale. */
export interface BusySlot {
  start: number;
  end: number;
}

export interface PlannerInput {
  day: string;
  /** 'HH:MM' locales. */
  windowStart: string;
  windowEnd: string;
  tasks: PlannerTask[];
  /** Rendez-vous (hors journée entière), déjà convertis en minutes locales. */
  busy: BusySlot[];
}

const DEFAULT_ESTIMATE = 30;
const MARGIN = 10;
const LUNCH: BusySlot = { start: 12 * 60 + 30, end: 13 * 60 + 15 };

function mergeBusy(slots: BusySlot[], lo: number, hi: number): BusySlot[] {
  const clipped = slots
    .map((s) => ({ start: Math.max(s.start, lo), end: Math.min(s.end, hi) }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);
  const out: BusySlot[] = [];
  for (const s of clipped) {
    const last = out[out.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else out.push({ ...s });
  }
  return out;
}

function freeGaps(busy: BusySlot[], lo: number, hi: number): BusySlot[] {
  const gaps: BusySlot[] = [];
  let cursor = lo;
  for (const b of busy) {
    if (b.start > cursor) gaps.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (cursor < hi) gaps.push({ start: cursor, end: hi });
  return gaps;
}

function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} h${m > 0 ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`;
}

export function planDay(input: PlannerInput): PlanOutput {
  const lo = hhmmToMinutes(input.windowStart);
  const hi = hhmmToMinutes(input.windowEnd);
  const meetings = mergeBusy(input.busy, lo, hi);

  const blocks: PlanBlock[] = [];

  // Pause déjeuner : seulement si la fenêtre la couvre et qu'aucun rendez-vous ne la touche.
  const lunchFits = LUNCH.start >= lo && LUNCH.end <= hi && !meetings.some((m) => m.start < LUNCH.end && m.end > LUNCH.start);
  const busy = lunchFits ? mergeBusy([...meetings, LUNCH], lo, hi) : meetings;
  if (lunchFits) {
    blocks.push({ start: minutesToHHMM(LUNCH.start), end: minutesToHHMM(LUNCH.end), task_id: null, label: 'Pause déjeuner' });
  }

  const gaps = freeGaps(busy, lo, hi);
  const ordered = [...input.tasks].sort((a, b) => {
    const lateA = a.due_date !== null && a.due_date < input.day ? 0 : 1;
    const lateB = b.due_date !== null && b.due_date < input.day ? 0 : 1;
    return (
      a.priority - b.priority ||
      lateA - lateB ||
      (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') ||
      a.title.localeCompare(b.title)
    );
  });

  const unscheduled: string[] = [];
  let placedMin = 0;
  let placedCount = 0;
  for (const task of ordered) {
    const duration = task.estimate_min ?? DEFAULT_ESTIMATE;
    const gap = gaps.find((g) => g.end - g.start >= duration);
    if (!gap) {
      unscheduled.push(task.id);
      continue;
    }
    blocks.push({
      start: minutesToHHMM(gap.start),
      end: minutesToHHMM(gap.start + duration),
      task_id: task.id,
      label: task.title.slice(0, 120),
    });
    gap.start += duration + MARGIN;
    placedMin += duration;
    placedCount += 1;
  }

  blocks.sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start));

  const late = input.tasks.filter((t) => t.due_date !== null && t.due_date < input.day).length;
  const parts = [
    `${placedCount} tâche${placedCount > 1 ? 's' : ''} placée${placedCount > 1 ? 's' : ''} sur ${input.tasks.length} (${formatDuration(placedMin)}), ${meetings.length} rendez-vous.`,
  ];
  if (late > 0) parts.push(`${late} en retard.`);
  if (unscheduled.length > 0) parts.push(unscheduled.length > 1 ? `${unscheduled.length} ne rentrent pas dans la journée.` : '1 ne rentre pas dans la journée.');

  return { summary: parts.join(' '), blocks, unscheduled_task_ids: unscheduled };
}
