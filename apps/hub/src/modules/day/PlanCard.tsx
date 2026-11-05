import type { DayPlan, DayTask } from '@perso/shared';
import { PLAN_ENDPOINT, useApplyPlan, useRegeneratePlan } from './api';

export function PlanCard({ day, plan, tasks }: { day: string; plan: DayPlan | null | undefined; tasks: DayTask[] }) {
  const regenerate = useRegeneratePlan(day);
  const apply = useApplyPlan(day);
  const titleOf = new Map(tasks.map((t) => [t.id, t.title]));

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Plan de Claude</h2>
        {PLAN_ENDPOINT && (
          <button
            onClick={() => regenerate.mutate()}
            disabled={regenerate.isPending}
            className="rounded-lg px-2 py-1 text-xs text-neutral-500 active:bg-neutral-100 disabled:opacity-50 dark:active:bg-neutral-800"
          >
            {regenerate.isPending ? 'Génération…' : plan ? 'Régénérer' : 'Générer'}
          </button>
        )}
      </div>

      {regenerate.error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{regenerate.error.message}</p>}

      {!plan ? (
        <p className="mt-2 text-sm text-neutral-500">
          Pas encore de plan pour ce jour. Il est généré chaque matin à partir de tes tâches et de ton agenda.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed">{plan.summary}</p>
          {plan.blocks.length > 0 && (
            <ol className="mt-3 space-y-1">
              {plan.blocks.map((b, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="w-24 shrink-0 tabular-nums text-neutral-500">
                    {b.start}–{b.end}
                  </span>
                  <span className={b.task_id ? '' : 'text-neutral-500 italic'}>
                    {b.task_id ? (titleOf.get(b.task_id) ?? b.label) : b.label}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {plan.unscheduled_task_ids.length > 0 && (
            <p className="mt-3 text-xs text-neutral-500">
              Hors planning : {plan.unscheduled_task_ids.map((id) => titleOf.get(id)).filter(Boolean).join(', ')}
            </p>
          )}
          {plan.blocks.some((b) => b.task_id) && (
            <button
              onClick={() => apply.mutate(plan)}
              disabled={apply.isPending}
              className="mt-3 w-full rounded-xl bg-neutral-900 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
            >
              {apply.isPending ? 'Application…' : apply.isSuccess ? 'Plan appliqué ✓' : 'Appliquer ce plan'}
            </button>
          )}
        </>
      )}
    </section>
  );
}
