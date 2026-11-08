import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dayEvents, dayPlans, dayTasks, type DayPlan, type DayTask } from '@perso/shared';
import { supabase } from '../../lib/supabase';
import { addDays, at, dayBounds } from './dates';

const keys = {
  tasks: (day: string) => ['day', 'tasks', day] as const,
  events: (day: string) => ['day', 'events', day] as const,
  plan: (day: string) => ['day', 'plan', day] as const,
  week: (monday: string) => ['day', 'week', monday] as const,
};

// --------------------------------------------------------------- lectures

/** Tâches du jour (toutes) + tâches en retard non faites. */
export function useTasks(day: string) {
  return useQuery({
    queryKey: keys.tasks(day),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('day_tasks')
        .select('*')
        .or(`due_date.eq.${day},and(due_date.lt.${day},done_at.is.null)`)
        .order('priority')
        .order('created_at');
      if (error) throw error;
      return dayTasks.row.array().parse(data);
    },
  });
}

export function useEvents(day: string) {
  return useQuery({
    queryKey: keys.events(day),
    queryFn: async () => {
      const [start, end] = dayBounds(day);
      const { data, error } = await supabase
        .from('day_events')
        .select('*')
        .lt('starts_at', end.toISOString())
        .gt('ends_at', start.toISOString())
        .order('starts_at');
      if (error) throw error;
      return dayEvents.row.array().parse(data);
    },
  });
}

export function usePlan(day: string) {
  return useQuery({
    queryKey: keys.plan(day),
    queryFn: async () => {
      const { data, error } = await supabase.from('day_plans').select('*').eq('day', day).maybeSingle();
      if (error) throw error;
      return data ? dayPlans.row.parse(data) : null;
    },
  });
}

/** Semaine lundi-dimanche : rendez-vous, tâches de la semaine et tâches en retard non faites. */
export function useWeek(monday: string) {
  return useQuery({
    queryKey: keys.week(monday),
    queryFn: async () => {
      const sunday = addDays(monday, 6);
      const [start] = dayBounds(monday);
      const [, end] = dayBounds(sunday);
      const [ev, tk] = await Promise.all([
        supabase
          .from('day_events')
          .select('*')
          .lt('starts_at', end.toISOString())
          .gt('ends_at', start.toISOString())
          .order('starts_at'),
        supabase
          .from('day_tasks')
          .select('*')
          .or(`and(due_date.gte.${monday},due_date.lte.${sunday}),and(due_date.lt.${monday},done_at.is.null)`),
      ]);
      if (ev.error) throw ev.error;
      if (tk.error) throw tk.error;
      return { events: dayEvents.row.array().parse(ev.data), tasks: dayTasks.row.array().parse(tk.data) };
    },
  });
}

// --------------------------------------------------------------- écritures

type TaskPatch = Partial<Pick<DayTask, 'title' | 'priority' | 'due_date' | 'estimate_min' | 'scheduled_start' | 'scheduled_end' | 'done_at' | 'notes'>>;

/**
 * Mise à jour optimiste : la liste change immédiatement, puis on resynchronise
 * avec la base. Pas de file d'attente hors ligne (CLAUDE.md §7) : sans réseau,
 * TanStack Query met la mutation en pause et la rejoue au retour du réseau
 * tant que l'app reste ouverte.
 */
function useTaskMutation<V>(day: string, run: (v: V) => Promise<void>, optimistic?: (tasks: DayTask[], v: V) => DayTask[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: run,
    onMutate: async (v: V) => {
      if (!optimistic) return;
      await qc.cancelQueries({ queryKey: keys.tasks(day) });
      const prev = qc.getQueryData<DayTask[]>(keys.tasks(day));
      if (prev) qc.setQueryData(keys.tasks(day), optimistic(prev, v));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(keys.tasks(day), ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['day', 'tasks'] }),
  });
}

async function patchTask(id: string, patch: TaskPatch) {
  const { error } = await supabase.from('day_tasks').update(patch).eq('id', id);
  if (error) throw error;
}

export function useAddTask(day: string) {
  return useTaskMutation(day, async (v: { title: string; priority: 1 | 2 | 3; estimate_min: number | null }) => {
    const { error } = await supabase.from('day_tasks').insert({ ...v, due_date: day });
    if (error) throw error;
  });
}

export function useToggleDone(day: string) {
  return useTaskMutation(
    day,
    (t: DayTask) => patchTask(t.id, { done_at: t.done_at ? null : new Date().toISOString() }),
    (tasks, t) => tasks.map((x) => (x.id === t.id ? { ...x, done_at: t.done_at ? null : new Date().toISOString() } : x)),
  );
}

export function usePostpone(day: string) {
  return useTaskMutation(
    day,
    (t: DayTask) => patchTask(t.id, { due_date: addDays(day, 1), scheduled_start: null, scheduled_end: null }),
    (tasks, t) => tasks.filter((x) => x.id !== t.id),
  );
}

export function useDeleteTask(day: string) {
  return useTaskMutation(
    day,
    async (t: DayTask) => {
      const { error } = await supabase.from('day_tasks').delete().eq('id', t.id);
      if (error) throw error;
    },
    (tasks, t) => tasks.filter((x) => x.id !== t.id),
  );
}

export function useSchedule(day: string) {
  return useTaskMutation(
    day,
    (v: { task: DayTask; start: string | null }) => {
      if (!v.start) return patchTask(v.task.id, { scheduled_start: null, scheduled_end: null });
      const s = at(day, v.start);
      const e = new Date(s.getTime() + (v.task.estimate_min ?? 30) * 60_000);
      return patchTask(v.task.id, { scheduled_start: s.toISOString(), scheduled_end: e.toISOString(), due_date: day });
    },
  );
}

/** Reporte les créneaux du plan Claude sur les tâches (un bloc par tâche : le premier). */
export function useApplyPlan(day: string) {
  return useTaskMutation(day, async (plan: DayPlan) => {
    const seen = new Set<string>();
    const updates = plan.blocks
      .filter((b) => b.task_id && !seen.has(b.task_id) && seen.add(b.task_id))
      .map((b) => {
        // Si la tâche est coupée en plusieurs blocs, on prend du début du
        // premier à la fin du dernier.
        const last = [...plan.blocks].reverse().find((x) => x.task_id === b.task_id)!;
        return patchTask(b.task_id!, {
          scheduled_start: at(day, b.start).toISOString(),
          scheduled_end: at(day, last.end).toISOString(),
          due_date: day,
        });
      });
    await Promise.all(updates);
  });
}

// --------------------------------------------------------------- worker

export const PLAN_ENDPOINT = import.meta.env.VITE_DAY_WORKER_URL
  ? `${import.meta.env.VITE_DAY_WORKER_URL.replace(/\/$/, '')}/plan`
  : null;

const PLAN_ERRORS: Record<string, string> = {
  google_auth: 'Accès Google Agenda refusé : refaire le refresh token (GOOGLE_REFRESH_TOKEN).',
  unauthorized: 'Session expirée : déconnecte-toi puis reconnecte-toi.',
};

/** Demande au worker day de (re)générer le plan. Notre worker, pas une API tierce. */
export function useRegeneratePlan(day: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!PLAN_ENDPOINT) throw new Error('VITE_DAY_WORKER_URL non configurée');
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Session expirée');
      const res = await fetch(PLAN_ENDPOINT, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ day }),
      });
      if (!res.ok) {
        const { error } = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(PLAN_ERRORS[error ?? ''] ?? `Génération impossible (${res.status})`);
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.plan(day) });
      void qc.invalidateQueries({ queryKey: keys.events(day) });
    },
  });
}
