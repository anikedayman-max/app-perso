import { z } from 'zod';
import { defineTable } from './base';

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'format HH:MM attendu');
const isoTs = z.iso.datetime({ offset: true });

export const dayTasks = defineTable({
  updated_at: isoTs,
  title: z.string().min(1).max(200),
  notes: z.string().max(2000).nullable(),
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  due_date: z.iso.date().nullable(),
  estimate_min: z.number().int().min(5).max(600).nullable(),
  scheduled_start: isoTs.nullable(),
  scheduled_end: isoTs.nullable(),
  done_at: isoTs.nullable(),
});
export type DayTask = z.infer<typeof dayTasks.row>;

export const dayEvents = defineTable({
  updated_at: isoTs,
  calendar_id: z.string(),
  google_event_id: z.string(),
  title: z.string(),
  location: z.string().nullable(),
  starts_at: isoTs,
  ends_at: isoTs,
  all_day: z.boolean(),
});
export type DayEvent = z.infer<typeof dayEvents.row>;

export const planBlock = z.object({
  start: hhmm,
  end: hhmm,
  task_id: z.uuid().nullable(),
  label: z.string().min(1).max(120),
});
export type PlanBlock = z.infer<typeof planBlock>;

export const dayPlans = defineTable({
  day: z.iso.date(),
  summary: z.string(),
  blocks: z.array(planBlock),
  unscheduled_task_ids: z.array(z.uuid()),
  model: z.string(),
});
export type DayPlan = z.infer<typeof dayPlans.row>;

/** Ce que Claude doit renvoyer (validé côté worker avant écriture). */
export const planOutput = z.object({
  summary: z.string().min(1).max(600),
  blocks: z.array(planBlock).max(40),
  unscheduled_task_ids: z.array(z.uuid()).default([]),
});
export type PlanOutput = z.infer<typeof planOutput>;

/** Corps de POST /plan sur le worker day. */
export const planRequest = z.object({ day: z.iso.date().optional() });
