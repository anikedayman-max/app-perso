import { useState } from 'react';
import { addDays } from '@perso/shared';
import { PLAN_ENDPOINT, currentWeek, useGeneratePlan, useMealPlan } from './api';

const card = 'rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900';
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
const label = (day: string) => dayFmt.format(new Date(`${day}T12:00:00`));

export function MealsPage() {
  const [week, setWeek] = useState(currentWeek);
  const plan = useMealPlan(week);
  const generate = useGeneratePlan(week);
  const nav = 'h-9 w-9 rounded-full text-lg text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800';

  const avg = plan.data
    ? (() => {
        const totals = plan.data.days.map((d) => d.meals.reduce((a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.protein_g }), { kcal: 0, p: 0 }));
        return {
          kcal: Math.round(totals.reduce((a, t) => a + t.kcal, 0) / totals.length),
          p: Math.round(totals.reduce((a, t) => a + t.p, 0) / totals.length),
        };
      })()
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button className={nav} onClick={() => setWeek((w) => addDays(w, -7))} aria-label="Semaine précédente">‹</button>
        <button onClick={() => setWeek(currentWeek())} className="text-base font-semibold">
          Semaine du {label(week).replace(/^\S+\s/, '')}
        </button>
        <button className={nav} onClick={() => setWeek((w) => addDays(w, 7))} aria-label="Semaine suivante">›</button>
      </div>

      {PLAN_ENDPOINT && (
        <button
          onClick={() => generate.mutate()}
          disabled={generate.isPending}
          className="w-full rounded-xl bg-neutral-900 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
        >
          {generate.isPending ? 'Génération… (~30 s)' : plan.data ? 'Régénérer menus + liste' : 'Générer menus + liste'}
        </button>
      )}
      {generate.error && <p className="text-sm text-red-600 dark:text-red-400">{generate.error.message}</p>}
      {plan.error && <p className="text-sm text-red-600 dark:text-red-400">{plan.error.message}</p>}

      {plan.isPending ? (
        <p className="mt-8 text-center text-sm text-neutral-400">Chargement…</p>
      ) : !plan.data ? (
        <p className="mt-8 text-center text-sm text-neutral-500">Pas de menu pour cette semaine.</p>
      ) : (
        <>
          <section className={card}>
            <p className="text-sm leading-relaxed">{plan.data.summary}</p>
            {avg && (
              <p className="mt-2 text-xs text-neutral-500">
                Moyenne estimée : {avg.kcal} kcal · {avg.p} g de protéines / jour
              </p>
            )}
          </section>

          {plan.data.days.map((d) => {
            const kcal = d.meals.reduce((a, m) => a + m.kcal, 0);
            const p = d.meals.reduce((a, m) => a + m.protein_g, 0);
            return (
              <section key={d.day} className={card}>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold capitalize">
                    {label(d.day)}
                    {d.training && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-normal text-green-800 dark:bg-green-950 dark:text-green-300">entraînement</span>}
                  </h2>
                  <span className="text-xs tabular-nums text-neutral-500">{kcal} kcal · {p} g P</span>
                </div>
                <ul className="mt-2 space-y-1">
                  {d.meals.map((m, i) => (
                    <li key={i} className="flex gap-3 text-sm">
                      <span className="w-24 shrink-0 text-neutral-500">{m.slot}</span>
                      <span className="flex-1">{m.title}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <p className="text-center text-xs text-neutral-400">Valeurs nutritionnelles estimées par {plan.data.model}, indicatives.</p>
        </>
      )}
    </div>
  );
}
