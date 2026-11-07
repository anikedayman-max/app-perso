import { useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import type { NutritionFood } from '@perso/shared';
import { useAddEntry, useFood, useToggleFavorite } from './api';
import { useAddContext } from './AddPage';
import { fmt, parseDecimal, portion } from './calc';
import { BASE, EmptyState, ErrorBanner, MACROS, MACRO_STYLE, MealPicker, SOURCE_LABEL, Skeleton, card, field, primaryBtn } from './ui';

/** Fiche d'un aliment : portion, aperçu des kcal et macros, ajout au journal. */
export function FoodPage() {
  const { id } = useParams();
  const food = useFood(id);
  if (food.isPending) return <Skeleton className="h-80" />;
  if (food.error) return <ErrorBanner error={food.error} />;
  if (!food.data) return <EmptyState icon="🤷" title="Aliment introuvable" />;
  return <FoodSheet key={food.data.id} food={food.data} />;
}

function FoodSheet({ food }: { food: NutritionFood }) {
  const { day, meal, setMeal } = useAddContext();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const add = useAddEntry(day);
  const fav = useToggleFavorite();

  // Quantité proposée : la dernière saisie (?g=), sinon la portion usuelle, sinon 100 g.
  const initial = parseDecimal(params.get('g') ?? '') ?? food.serving_g ?? 100;
  const [qty, setQty] = useState(fmt(initial).replace(/\s/g, ''));
  const grams = parseDecimal(qty);
  const valid = grams !== null && grams > 0 && grams <= 5000;
  const p = portion(food, valid ? grams : 0);

  const presets = [
    ...(food.serving_g ? [{ g: food.serving_g, label: `${food.serving_label ?? '1 portion'} · ${fmt(food.serving_g)} g` }] : []),
    ...[50, 100, 150, 200].filter((g) => g !== food.serving_g).map((g) => ({ g, label: `${g} g` })),
  ];

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    add.mutate({ id: crypto.randomUUID(), meal, food_id: food.id, name: food.name, quantity_g: grams, ...p });
    // La mutation continue après le changement d'écran (rejouée si le réseau coupe).
    navigate(`${BASE}?jour=${day}`);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <section className={`${card} p-5`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg leading-snug font-bold">{food.name}</h2>
            {(food.brand ?? food.category) && <p className="mt-0.5 text-sm text-neutral-500">{food.brand ?? food.category}</p>}
          </div>
          <button
            type="button"
            onClick={() => fav.mutate({ id: food.id, is_favorite: !food.is_favorite })}
            className={`shrink-0 text-2xl leading-none ${food.is_favorite ? 'text-orange-500' : 'text-neutral-300 dark:text-neutral-600'}`}
            aria-label={food.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            aria-pressed={food.is_favorite}
          >
            ★
          </button>
        </div>

        <div className="mt-5 flex items-end gap-3">
          <p className="text-4xl font-bold tabular-nums">{fmt(p.kcal)}</p>
          <p className="pb-1 text-sm text-neutral-500">kcal</p>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {MACROS.map((k) => (
            <div key={k} className="rounded-2xl bg-neutral-50 px-3 py-2 dark:bg-neutral-800/60">
              <p className={`text-xs font-medium ${MACRO_STYLE[k].text}`}>{MACRO_STYLE[k].label}</p>
              <p className="text-base font-semibold tabular-nums">
                {fmt(p[k])}
                <span className="ml-0.5 text-xs font-normal text-neutral-500">g</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className={`${card} space-y-3 p-4`}>
        <label className="relative block">
          <span className="mb-1 block text-xs font-medium text-neutral-500">Quantité</span>
          <input className={`${field} pr-8 text-base`} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
          <span className="pointer-events-none absolute right-4 bottom-3 text-sm text-neutral-400">g</span>
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {presets.map((x) => (
            <button
              key={x.label}
              type="button"
              onClick={() => setQty(String(x.g))}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${
                grams === x.g ? 'bg-orange-500 font-medium text-white dark:bg-orange-400 dark:text-orange-950' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
              }`}
            >
              {x.label}
            </button>
          ))}
        </div>
        <MealPicker value={meal} onChange={setMeal} />
      </section>

      <ErrorBanner error={add.error} />
      <button type="submit" className={`${primaryBtn} w-full`} disabled={!valid}>
        Ajouter au journal
      </button>

      <Per100 food={food} />
    </form>
  );
}

function Per100({ food }: { food: NutritionFood }) {
  const rows: [string, number | null, string][] = [
    ['Énergie', food.kcal, 'kcal'],
    ['Protéines', food.protein_g, 'g'],
    ['Glucides', food.carbs_g, 'g'],
    ['dont sucres', food.sugar_g, 'g'],
    ['Lipides', food.fat_g, 'g'],
    ['Fibres', food.fiber_g, 'g'],
    ['Sel', food.salt_g, 'g'],
  ];
  return (
    <section className="space-y-2 px-1">
      <h3 className="text-xs font-medium tracking-wide text-neutral-400 uppercase">Pour 100 g</h3>
      <dl className="divide-y divide-neutral-200/70 text-sm dark:divide-neutral-800">
        {rows.map(([label, v, unit]) => (
          <div key={label} className="flex justify-between py-1.5">
            <dt className={label === 'dont sucres' ? 'pl-3 text-neutral-500' : ''}>{label}</dt>
            <dd className="tabular-nums">{v === null ? <span className="text-neutral-400">non renseigné</span> : `${fmt(v)} ${unit}`}</dd>
          </div>
        ))}
      </dl>
      <p className="pt-1 text-xs text-neutral-400">{SOURCE_LABEL[food.source]}</p>
    </section>
  );
}
