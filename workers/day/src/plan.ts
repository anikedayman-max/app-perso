import type { SupabaseClient } from '@supabase/supabase-js';
import {
  dayEvents,
  dayTasks,
  hhmmToMinutes,
  minutesToHHMM,
  planDay,
  zonedDayBounds,
  zonedHHMM,
  zonedToday,
  type PlanOutput,
} from '@perso/shared';
import type { Env } from './env';

const PLANNER = 'rules-v1';

export async function generatePlan(env: Env, db: SupabaseClient, day: string) {
  const tz = env.TIMEZONE;
  const [dayStart, dayEnd] = zonedDayBounds(day, tz);

  const [tasksRes, eventsRes] = await Promise.all([
    db
      .from('day_tasks')
      .select('*')
      .eq('user_id', env.OWNER_USER_ID)
      .is('done_at', null)
      .lte('due_date', day)
      .order('priority')
      .limit(60),
    db
      .from('day_events')
      .select('*')
      .eq('user_id', env.OWNER_USER_ID)
      .lt('starts_at', dayEnd.toISOString())
      .gt('ends_at', dayStart.toISOString())
      .order('starts_at'),
  ]);
  if (tasksRes.error) throw new Error(`lecture day_tasks: ${tasksRes.error.message}`);
  if (eventsRes.error) throw new Error(`lecture day_events: ${eventsRes.error.message}`);
  const tasks = dayTasks.row.array().parse(tasksRes.data);
  const events = dayEvents.row.array().parse(eventsRes.data);

  // "maintenant" arrondi au quart d'heure suivant, si on planifie aujourd'hui.
  let windowStart = env.DAY_START || '08:00';
  const windowEnd = env.DAY_END || '19:00';
  if (day === zonedToday(tz)) {
    const nowMin = Math.ceil(hhmmToMinutes(zonedHHMM(new Date(), tz)) / 15) * 15;
    if (nowMin > hhmmToMinutes(windowStart)) windowStart = minutesToHHMM(Math.min(nowMin, 23 * 60 + 45));
  }

  const taskIds = new Set(tasks.map((t) => t.id));

  let plan: PlanOutput;
  if (tasks.length === 0) {
    plan = { summary: 'Aucune tâche ouverte pour ce jour.', blocks: [], unscheduled_task_ids: [] };
  } else if (hhmmToMinutes(windowStart) >= hhmmToMinutes(windowEnd)) {
    plan = { summary: 'La fenêtre de travail est terminée pour aujourd’hui.', blocks: [], unscheduled_task_ids: [...taskIds] };
  } else {
    plan = planDay({
      day,
      windowStart,
      windowEnd,
      tasks: tasks.map((t) => ({
        id: t.id,
        title: t.title,
        priority: t.priority,
        estimate_min: t.estimate_min,
        due_date: t.due_date,
      })),
      busy: events
        .filter((e) => !e.all_day)
        .map((e) => ({
          start: hhmmToMinutes(zonedHHMM(new Date(e.starts_at), tz)),
          end: hhmmToMinutes(zonedHHMM(new Date(e.ends_at), tz)),
        })),
    });
  }

  const { data, error } = await db
    .from('day_plans')
    .upsert(
      {
        user_id: env.OWNER_USER_ID,
        day,
        summary: plan.summary,
        blocks: plan.blocks,
        unscheduled_task_ids: plan.unscheduled_task_ids,
        model: PLANNER,
        created_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,day' },
    )
    .select()
    .single();
  if (error) throw new Error(`upsert day_plans: ${error.message}`);
  return data;
}
