import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { NUTRITION_MEALS, type NutritionFood, type NutritionMeal } from '@perso/shared';
import { mealForNow, today, useCustomFoods, useFavoriteFoods, useRecentFoods, useSearchFoods } from './api';
import { fmt } from './calc';
import { BASE, EmptyState, ErrorBanner, MealPicker, Skeleton, card, dayLabel, field, isIsoDay, useDebounced } from './ui';

type Tab = 'recents' | 'favoris' | 'perso';
const TABS: { id: Tab; label: string }[] = [
  { id: 'recents', label: 'Récents' },
  { id: 'favoris', label: 'Favoris' },
  { id: 'perso', label: 'Mes aliments' },
];

/** Contexte d'ajout (?jour=&repas=) partagé par Ajouter, Fiche aliment et Nouvel aliment. */
export function useAddContext() {
  const [params, setParams] = useSearchParams();
  const now = today();
  const day = isIsoDay(params.get('jour')) ? params.get('jour')! : now;
  const raw = params.get('repas');
  const meal: NutritionMeal = (NUTRITION_MEALS as readonly string[]).includes(raw ?? '') ? (raw as NutritionMeal) : mealForNow();
  const setMeal = (m: NutritionMeal) =>
    setParams(
      (p) => {
        p.set('repas', m);
        return p;
      },
      { replace: true },
    );
  /** Suffixe d'URL qui transporte le contexte vers l'écran suivant. */
  const qs = (extra: Record<string, string> = {}) => `?${new URLSearchParams({ jour: day, repas: meal, ...extra })}`;
  return { day, meal, setMeal, now, qs };
}

export function AddPage() {
  const { day, meal, setMeal, now, qs } = useAddContext();
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim());
  const searching = query.length >= 2;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <MealPicker value={meal} onChange={setMeal} />
        {day !== now && <p className="text-center text-xs text-neutral-500">{dayLabel(day, now)}</p>}
      </div>

      <div className="flex gap-2">
      <input
        type="search"
        className={field}
        placeholder="Rechercher un aliment (ex. yaourt nature)"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus
        enterKeyHint="search"
        autoComplete="off"
      />
        <Link to={`${BASE}/photo${qs()}`} className="flex shrink-0 items-center justify-center rounded-2xl bg-neutral-100 px-3.5 text-lg active:scale-95 dark:bg-neutral-800" aria-label="Photographier le repas">
          📷
        </Link>
        <Link to={`${BASE}/scanner${qs()}`} className="flex shrink-0 items-center justify-center rounded-2xl bg-neutral-900 px-4 text-white active:scale-95 dark:bg-white dark:text-neutral-900" aria-label="Scanner un code-barres">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" />
          </svg>
        </Link>
      </div>

      {searching ? <SearchResults query={query} qs={qs} /> : <Shortcuts qs={qs} />}

      <Link to={`${BASE}/nouvel-aliment${qs(q.trim() ? { nom: q.trim() } : {})}`} className={`${card} flex items-center justify-center gap-2 py-3 text-sm font-medium text-orange-700 dark:text-orange-300`}>
        + Créer un aliment
      </Link>
    </div>
  );
}

function SearchResults({ query, qs }: { query: string; qs: (x?: Record<string, string>) => string }) {
  const results = useSearchFoods(query);
  if (results.isPending) return <Skeleton className="h-48" />;
  if (results.error) return <ErrorBanner error={results.error} />;
  if (results.data.length === 0) {
    return (
      <EmptyState icon="🔎" title="Aucun résultat">
        Essaie un mot plus court (« poulet » plutôt que « blanc de poulet rôti »), ou crée l’aliment ci-dessous.
      </EmptyState>
    );
  }
  return <FoodList foods={results.data.map((food) => ({ food }))} qs={qs} faded={results.isPlaceholderData} />;
}

function Shortcuts({ qs }: { qs: (x?: Record<string, string>) => string }) {
  const [tab, setTab] = useState<Tab>('recents');
  const recent = useRecentFoods();
  const favorites = useFavoriteFoods();
  const custom = useCustomFoods();

  const current = tab === 'recents' ? recent : tab === 'favoris' ? favorites : custom;
  const items =
    tab === 'recents'
      ? (recent.data ?? []).map((r) => ({ food: r.food, quantity: r.lastQuantity }))
      : ((tab === 'favoris' ? favorites.data : custom.data) ?? []).map((food) => ({ food }));

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              tab === t.id ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <ErrorBanner error={current.error} />
      {current.isPending ? (
        <Skeleton className="h-48" />
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-neutral-400">
          {tab === 'recents'
            ? 'Les aliments que tu ajoutes apparaîtront ici.'
            : tab === 'favoris'
              ? 'Touche l’étoile sur la fiche d’un aliment pour le retrouver ici.'
              : 'Aucun aliment perso pour l’instant.'}
        </p>
      ) : (
        <FoodList foods={items} qs={qs} />
      )}
    </div>
  );
}

function FoodList({ foods, qs, faded }: { foods: { food: NutritionFood; quantity?: number }[]; qs: (x?: Record<string, string>) => string; faded?: boolean }) {
  return (
    <ul className={`${card} divide-y divide-neutral-100 overflow-hidden transition-opacity dark:divide-neutral-800 ${faded ? 'opacity-60' : ''}`}>
      {foods.map(({ food, quantity }) => (
        <li key={food.id}>
          <Link to={`${BASE}/aliment/${food.id}${qs(quantity ? { g: String(quantity) } : {})}`} className="flex items-center justify-between gap-3 px-4 py-3 active:bg-neutral-50 dark:active:bg-neutral-800">
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">
                {food.is_favorite && <span className="mr-1 text-orange-500">★</span>}
                {food.name}
              </span>
              <span className="block truncate text-xs text-neutral-500">
                {quantity ? `${fmt(quantity)} g la dernière fois` : (food.brand ?? food.category ?? (food.source === 'custom' ? 'Aliment perso' : ''))}
              </span>
            </span>
            <span className="shrink-0 text-right text-sm font-semibold tabular-nums">
              {fmt(food.kcal)}
              <span className="block text-[10px] font-normal text-neutral-400">kcal/100 g</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
