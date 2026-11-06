import { useState } from 'react';
import { LOCAL_MODEL, addDays, zonedToday, type GroceryMealPlan, type Meal, type MealDay } from '@perso/shared';
import { currentWeek, useGeneratePlan, useMealPlan, useProfile, useSwapMeal } from './api';
import { EmptyState, ErrorBanner, ProgressBar, card, ghostBtn, primaryBtn } from './ui';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', opts);
const dow = fmt({ weekday: 'short' });
const dnum = fmt({ day: 'numeric' });
const long = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const short = fmt({ day: 'numeric', month: 'short' });
const at = (d: string) => new Date(`${d}T12:00:00`);

const SLOT_ICON: [RegExp, string][] = [
  [/petit|matin|breakfast/i, '🥣'],
  [/collation|snack|go[uû]ter/i, '🍎'],
  [/d[ée]jeuner/i, '🥗'],
  [/d[iî]ner|soir/i, '🍲'],
];
const slotIcon = (slot: string) => SLOT_ICON.find(([re]) => re.test(slot))?.[1] ?? '🍽️';

const sum = (meals: Meal[], k: 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g') => meals.reduce((a, m) => a + (m[k] ?? 0), 0);

export function MealsPage() {
  const [week, setWeek] = useState(currentWeek);
  const today = zonedToday(TZ);
  const [selected, setSelected] = useState<string | null>(null);
  const plan = useMealPlan(week);
  const profile = useProfile();
  const generate = useGeneratePlan(week);

  const days = plan.data?.days ?? [];
  const day = days.find((d) => d.day === selected) ?? days.find((d) => d.day === today) ?? days[0];

  const avg = days.length
    ? { kcal: Math.round(days.reduce((a, d) => a + sum(d.meals, 'kcal'), 0) / days.length), p: Math.round(days.reduce((a, d) => a + sum(d.meals, 'protein_g'), 0) / days.length) }
    : null;
  const targets = { kcal: profile.data?.kcal_target ?? null, p: profile.data?.protein_g_target ?? null };

  const nav = 'flex h-10 w-10 items-center justify-center rounded-full text-xl text-neutral-500 active:bg-neutral-200 dark:active:bg-neutral-800';
  const goWeek = (n: number) => {
    setWeek((w) => addDays(w, n));
    setSelected(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button className={nav} onClick={() => goWeek(-7)} aria-label="Semaine précédente">‹</button>
        <button
          onClick={() => {
            setWeek(currentWeek());
            setSelected(null);
          }}
          className="text-center"
        >
          <span className="block text-base font-semibold">{week === currentWeek() ? 'Cette semaine' : `Semaine du ${short.format(at(week))}`}</span>
          <span className="block text-xs text-neutral-500">
            {short.format(at(week))} – {short.format(at(addDays(week, 6)))}
          </span>
        </button>
        <button className={nav} onClick={() => goWeek(7)} aria-label="Semaine suivante">›</button>
      </div>

      <ErrorBanner error={plan.error ?? generate.error} />

      {plan.isPending ? (
        <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />
      ) : !plan.data ? (
        <EmptyState
          icon="🍽️"
          title="Pas encore de menu"
          action={
            <button onClick={() => generate.mutate(undefined)} disabled={generate.isPending} className={`${primaryBtn} w-full`}>
              ✨ Générer cette semaine
            </button>
          }
        >
          7 jours de repas selon ton objectif et tes séances, et la liste de courses remplie dans la foulée. Le menu sur mesure de Claude arrive chaque dimanche soir.
        </EmptyState>
      ) : (
        <>
          {/* Synthèse de la semaine */}
          <section className="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 p-5 text-white shadow-sm">
            <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium">
              {plan.data.model === LOCAL_MODEL ? '📚 Base de recettes' : '✨ Menu composé par Claude'}
            </p>
            <p className="text-sm leading-relaxed text-white/90">{plan.data.summary}</p>
            {avg && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Macro label="kcal / jour" value={avg.kcal} target={targets.kcal} />
                <Macro label="protéines / jour" value={avg.p} target={targets.p} unit="g" />
              </div>
            )}
          </section>

          {/* Sélecteur de jour */}
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const active = d.day === day?.day;
              return (
                <button
                  key={d.day}
                  onClick={() => setSelected(d.day)}
                  className={`relative flex flex-col items-center rounded-2xl py-2 transition ${
                    active ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'bg-white ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10'
                  }`}
                >
                  <span className={`text-[11px] uppercase ${active ? 'opacity-70' : 'text-neutral-400'}`}>{dow.format(at(d.day)).replace('.', '')}</span>
                  <span className="text-base font-semibold tabular-nums">{dnum.format(at(d.day))}</span>
                  <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${d.training ? 'bg-emerald-500' : 'bg-transparent'}`} />
                  {d.day === today && !active && <span className="absolute -top-1 right-1 h-2 w-2 rounded-full bg-rose-500" />}
                </button>
              );
            })}
          </div>
          <p className="-mt-2 text-center text-[11px] text-neutral-400">
            <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 align-middle" />jour d’entraînement
          </p>

          {day && <DayDetail plan={plan.data} week={week} dayIdx={days.indexOf(day)} day={day} isToday={day.day === today} />}

          <div className="pt-2 text-center">
            <button onClick={() => generate.mutate(undefined)} disabled={generate.isPending} className={ghostBtn}>
              ↻ Régénérer depuis la base de recettes
            </button>
            <p className="text-[11px] text-neutral-400">Remplace les menus et les articles générés non cochés. Tes ajouts manuels restent.</p>
          </div>
        </>
      )}
    </div>
  );
}

function Macro({ label, value, target, unit = '' }: { label: string; value: number; target: number | null; unit?: string }) {
  return (
    <div className="rounded-2xl bg-white/15 p-3">
      <p className="text-xl font-bold tabular-nums">
        {value}
        {unit}
        {target && <span className="ml-1 text-xs font-normal text-white/70">/ {target}{unit}</span>}
      </p>
      <p className="text-xs text-white/80">{label}</p>
      {target && (
        <div className="mt-2">
          <ProgressBar value={value} max={target} className="bg-white" />
        </div>
      )}
    </div>
  );
}

function DayDetail({ plan, week, dayIdx, day, isToday }: { plan: GroceryMealPlan; week: string; dayIdx: number; day: MealDay; isToday: boolean }) {
  const swap = useSwapMeal(week);
  const kcal = sum(day.meals, 'kcal');
  const p = sum(day.meals, 'protein_g');
  const c = sum(day.meals, 'carbs_g');
  const f = sum(day.meals, 'fat_g');
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-lg font-semibold capitalize">
          {isToday ? 'Aujourd’hui' : long.format(at(day.day))}
          {day.training && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 align-middle text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">🏋️ séance</span>}
        </h2>
      </div>
      <div className="grid grid-cols-4 gap-2 text-center">
        <Pill label="kcal" value={kcal} />
        <Pill label="prot." value={p} unit="g" accent />
        <Pill label="gluc." value={c} unit="g" />
        <Pill label="lip." value={f} unit="g" />
      </div>
      <ErrorBanner error={swap.error} />
      {day.meals.map((m, i) => (
        <MealCard
          key={`${i}-${m.recipe_id ?? m.title}`}
          meal={m}
          onSwap={m.recipe_id ? () => swap.mutate({ plan, day: dayIdx, meal: i }) : undefined}
          swapping={swap.isPending && swap.variables?.meal === i}
        />
      ))}
    </section>
  );
}

function Pill({ label, value, unit = '', accent }: { label: string; value: number; unit?: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl py-2 ${accent ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-white ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10'}`}>
      <p className="text-base font-bold tabular-nums">{value ? `${value}${unit}` : '–'}</p>
      <p className="text-[11px] text-neutral-500">{label}</p>
    </div>
  );
}

function MealCard({ meal, onSwap, swapping }: { meal: Meal; onSwap?: () => void; swapping?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div role="button" tabIndex={0} onClick={() => setOpen((o) => !o)} className={`${card} block w-full cursor-pointer p-4 text-left active:scale-[0.99] ${swapping ? 'animate-pulse' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-2xl dark:bg-neutral-800">{slotIcon(meal.slot)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">{meal.slot}</p>
          <p className="mt-0.5 font-semibold leading-snug">{meal.title}</p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 tabular-nums dark:bg-neutral-800">{meal.kcal} kcal</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 tabular-nums dark:bg-emerald-950 dark:text-emerald-300">{meal.protein_g} g prot.</span>
            {meal.prep_min != null && <span className="rounded-full bg-neutral-100 px-2 py-0.5 tabular-nums dark:bg-neutral-800">⏱ {meal.prep_min} min</span>}
          </div>
        </div>
        {onSwap && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSwap();
            }}
            disabled={swapping}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-base active:scale-90 disabled:opacity-40 dark:bg-neutral-800"
            aria-label="Remplacer ce repas"
          >
            ↻
          </button>
        )}
      </div>
      {open && meal.recipe && <p className="mt-3 border-t border-neutral-100 pt-3 text-sm leading-relaxed text-neutral-600 dark:border-neutral-800 dark:text-neutral-300">{meal.recipe}</p>}
    </div>
  );
}
