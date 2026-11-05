import type { SupabaseClient } from '@supabase/supabase-js';
import { summarize } from '@perso/workers-shared';
import {
  dayEvents,
  dayTasks,
  hhmmToMinutes,
  minutesToHHMM,
  planOutput,
  zonedDayBounds,
  zonedHHMM,
  zonedToday,
  type PlanOutput,
} from '@perso/shared';
import type { Env } from './env';

const DEFAULT_MODEL = 'claude-haiku-5-5';

const SYSTEM = `Tu organises la journée d'une seule personne (consultant cloud, travaille en France).
Tu reçois ses tâches et ses rendez-vous du jour. Tu proposes un emploi du temps réaliste.

Règles :
- Les rendez-vous sont fixes : ne place rien qui les chevauche, et ne les recopie pas dans "blocks".
- Place les tâches dans la fenêtre [debut, fin] donnée, jamais avant "maintenant".
- Priorité 1 d'abord, puis 2, puis 3. Les tâches "en_retard" passent avant les autres de même priorité.
- Durée d'une tâche = estimation_min, ou 30 minutes si absente. Tu peux couper une tâche longue en 2 blocs.
- Garde ~10 minutes de marge entre deux blocs, et une pause déjeuner de 45 à 60 minutes vers 12h30 si la fenêtre la couvre (task_id null).
- Ce qui ne rentre pas va dans "unscheduled_task_ids". Ne surcharge pas la journée.
- "summary" : 2 à 3 phrases en français, directes, qui disent ce qui compte aujourd'hui.

Réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"summary": string, "blocks": [{"start": "HH:MM", "end": "HH:MM", "task_id": string|null, "label": string}], "unscheduled_task_ids": [string]}`;

/** Extrait l'objet JSON de la réponse (tolère un éventuel ```json autour). */
function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error(`Réponse Claude sans JSON : ${text.slice(0, 200)}`);
  return JSON.parse(text.slice(start, end + 1));
}

/** Garde-fous : ids connus, horaires dans la fenêtre, pas de bloc inversé, tri. */
export function sanitizePlan(plan: PlanOutput, taskIds: Set<string>, windowStart: string, windowEnd: string): PlanOutput {
  const lo = hhmmToMinutes(windowStart);
  const hi = hhmmToMinutes(windowEnd);
  const blocks = plan.blocks
    .map((b) => ({ ...b, task_id: b.task_id && taskIds.has(b.task_id) ? b.task_id : null }))
    .filter((b) => {
      const s = hhmmToMinutes(b.start);
      const e = hhmmToMinutes(b.end);
      return e > s && s >= lo && e <= hi;
    })
    .sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start));
  const placed = new Set(blocks.map((b) => b.task_id).filter(Boolean));
  const unscheduled = [...taskIds].filter((id) => !placed.has(id));
  return { summary: plan.summary, blocks, unscheduled_task_ids: unscheduled };
}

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

  const model = env.CLAUDE_MODEL || DEFAULT_MODEL;
  const taskIds = new Set(tasks.map((t) => t.id));

  let plan: PlanOutput;
  if (tasks.length === 0) {
    plan = { summary: 'Aucune tâche ouverte pour ce jour.', blocks: [], unscheduled_task_ids: [] };
  } else if (hhmmToMinutes(windowStart) >= hhmmToMinutes(windowEnd)) {
    plan = { summary: 'La fenêtre de travail est terminée pour aujourd’hui.', blocks: [], unscheduled_task_ids: [...taskIds] };
  } else {
    const input = {
      jour: day,
      maintenant: windowStart,
      fenetre: { debut: windowStart, fin: windowEnd },
      rendez_vous: events
        .filter((e) => !e.all_day)
        .map((e) => ({ titre: e.title, debut: zonedHHMM(new Date(e.starts_at), tz), fin: zonedHHMM(new Date(e.ends_at), tz) })),
      journee_entiere: events.filter((e) => e.all_day).map((e) => e.title),
      taches: tasks.map((t) => ({
        id: t.id,
        titre: t.title,
        priorite: t.priority,
        estimation_min: t.estimate_min,
        en_retard: t.due_date !== null && t.due_date < day,
        notes: t.notes?.slice(0, 200) ?? undefined,
      })),
    };
    const { text } = await summarize(env, { system: SYSTEM, input: JSON.stringify(input), maxTokens: 2000 });
    plan = sanitizePlan(planOutput.parse(extractJson(text)), taskIds, windowStart, windowEnd);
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
        model,
        created_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,day' },
    )
    .select()
    .single();
  if (error) throw new Error(`upsert day_plans: ${error.message}`);
  return data;
}
