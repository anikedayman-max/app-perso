import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { NUTRITION_MEAL_LABELS, type NutritionEntry, type NutritionMeal } from '@perso/shared';
import { MEAL_ORDER, addDays, today, useDeleteEntry, useEntries, useTargets, useUpdateEntry } from './api';
import { fmt, parseDecimal, roundG, roundKcal, totals, type Totals } from './calc';
import { BASE, ErrorBanner, KcalRing, MACROS, MACRO_STYLE, MEAL_ICON, MacroLine, MacroBar, Skeleton, card, dayLabel, field, ghostBtn, isIsoDay, primaryBtn } from './ui';

/** Journal d'un jour : total, macros, puis les 4 repas. Jour dans l'URL (?jour=) pour le geste retour iOS. */
export function TodayPage() {
  const [params, setParams] = useSearchParams();
  const now = today();
  const day = isIsoDay(params.get('jour')) ? params.get('jour')! : now;
  const entries = useEntries(day);
  const goTo = (d: string) => setParams(d === now ? {} : { jour: d }, { replace: true });

  const all = entries.data ?? [];
  const t = totals(all);

  return (
    <div className="space-y-4">
      <nav className="flex items-center justify-between" aria-label="Jour">
        <button className={ghostBtn} onClick={() => goTo(addDays(day, -1))} aria-label="Jour précédent">
          ‹
        </button>
        <button className="text-base font-semibold" onClick={() => goTo(now)} disabled={day === now}>
          {dayLabel(day, now)}
        </button>
        <button className={ghostBtn} onClick={() => goTo(addDays(day, 1))} disabled={day >= now} aria-label="Jour suivant">
          ›
        </button>
      </nav>

      <ErrorBanner error={entries.error} />

      {entries.isPending ? <Skeleton className="h-40" /> : <DaySummary eaten={t} />}

      {MEAL_ORDER.map((m) => (
        <MealSection key={m} day={day} meal={m} entries={all.filter((e) => e.meal === m)} loading={entries.isPending} />
      ))}
    </div>
  );
}

function MealSection({ day, meal, entries, loading }: { day: string; meal: NutritionMeal; entries: NutritionEntry[]; loading: boolean }) {
  const kcal = totals(entries).kcal;
  return (
    <section className={`${card} overflow-hidden`}>
      <header className="flex items-center justify-between px-4 pt-3 pb-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <span>{MEAL_ICON[meal]}</span>
          {NUTRITION_MEAL_LABELS[meal]}
          {entries.length > 0 && <span className="text-sm font-normal text-neutral-400 tabular-nums">{fmt(kcal)} kcal</span>}
        </h2>
        <Link
          to={`${BASE}/ajouter?jour=${day}&repas=${meal}`}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100 text-xl font-medium text-orange-700 active:scale-95 dark:bg-orange-950 dark:text-orange-300"
          aria-label={`Ajouter au ${NUTRITION_MEAL_LABELS[meal].toLowerCase()}`}
        >
          +
        </Link>
      </header>
      {loading ? null : entries.length === 0 ? (
        <p className="px-4 pb-3 text-sm text-neutral-400">Rien pour l’instant</p>
      ) : (
        <ul className="divide-y divide-neutral-100 px-4 pb-1 dark:divide-neutral-800">
          {entries.map((e) => (
            <EntryRow key={e.id} day={day} entry={e} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Une ligne du journal ; un tap l'ouvre pour corriger la quantité, changer de repas ou supprimer. */
function EntryRow({ day, entry }: { day: string; entry: NutritionEntry }) {
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState(String(entry.quantity_g));
  const update = useUpdateEntry(day);
  const del = useDeleteEntry(day);
  const grams = parseDecimal(qty);
  const valid = grams !== null && grams > 0 && grams <= 5000;

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    // Valeurs figées mises à l'échelle : marche même si l'aliment a été supprimé du catalogue.
    const f = grams / entry.quantity_g;
    const scale = (n: number | null) => (n === null ? null : roundG(n * f));
    update.mutate({
      id: entry.id,
      meal: entry.meal,
      quantity_g: grams,
      kcal: roundKcal(entry.kcal * f),
      protein_g: scale(entry.protein_g),
      carbs_g: scale(entry.carbs_g),
      fat_g: scale(entry.fat_g),
    });
    setOpen(false);
  }

  return (
    <li className="py-2.5">
      <button className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{entry.name}</span>
          <span className="flex flex-wrap items-center gap-x-2 text-xs text-neutral-500">
            <span className="tabular-nums">{fmt(entry.quantity_g)} g</span>
            <MacroLine v={entry} />
          </span>
        </span>
        <span className="shrink-0 text-sm font-semibold tabular-nums">{fmt(entry.kcal)}</span>
      </button>
      {open && (
        <form onSubmit={save} className="mt-2 flex items-center gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Quantité en grammes</span>
            <input
              className={`${field} pr-8`}
              inputMode="decimal"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              autoFocus
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-neutral-400">g</span>
          </label>
          <button type="submit" className={primaryBtn} disabled={!valid || grams === entry.quantity_g}>
            OK
          </button>
          <button type="button" className={`${ghostBtn} text-red-600 dark:text-red-400`} onClick={() => del.mutate(entry.id)}>
            Supprimer
          </button>
        </form>
      )}
    </li>
  );
}

/** Total du jour. Avec un profil complet : kcal restantes et progression de chaque macro vers sa cible. */
function DaySummary({ eaten }: { eaten: Totals }) {
  const goal = useTargets();
  const t = goal.targets;

  if (!t) {
    return (
      <section className={`${card} p-5`}>
        <p className="text-4xl font-bold tabular-nums">
          {fmt(eaten.kcal)}
          <span className="ml-1.5 text-base font-normal text-neutral-500">kcal</span>
        </p>
        <MacroLine v={eaten} className="mt-2 text-sm" />
        {!goal.isPending && (
          <Link to={`${BASE}/profil`} className="mt-4 flex items-center justify-between rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-900 dark:bg-orange-950/50 dark:text-orange-200">
            <span>
              <span className="font-semibold">Définis tes objectifs</span>
              <span className="block text-xs opacity-80">Il manque : {goal.missing.join(', ')}</span>
            </span>
            <span aria-hidden>›</span>
          </Link>
        )}
      </section>
    );
  }

  const left = t.kcal - eaten.kcal;
  return (
    <section className={`${card} p-5`}>
      <div className="flex items-center gap-5">
        <KcalRing value={eaten.kcal} max={t.kcal} />
        <div className="min-w-0">
          <p className="text-3xl font-bold tabular-nums">{fmt(Math.abs(left))}</p>
          <p className={`text-sm ${left < 0 ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-neutral-500'}`}>
            {left < 0 ? 'kcal au-dessus de ta cible' : 'kcal restantes'}
          </p>
          <p className="mt-1 text-xs text-neutral-400 tabular-nums">
            {fmt(eaten.kcal)} / {fmt(t.kcal)} kcal
          </p>
        </div>
      </div>
      <div className="mt-5 space-y-3">
        {MACROS.map((k) => (
          <div key={k}>
            <div className="mb-1 flex justify-between text-xs">
              <span className={`font-medium ${MACRO_STYLE[k].text}`}>{MACRO_STYLE[k].label}</span>
              <span className="text-neutral-500 tabular-nums">
                {fmt(eaten[k])} / {fmt(t[k])} g
              </span>
            </div>
            <MacroBar macro={k} value={eaten[k]} max={t[k]} />
          </div>
        ))}
      </div>
    </section>
  );
}
