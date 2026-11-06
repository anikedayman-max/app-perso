import { useMemo, useState, type FormEvent } from 'react';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  STORES,
  STORE_LABELS,
  type GroceryCategory,
  type GroceryItem,
  type GroceryStore,
} from '@perso/shared';
import { PLAN_ENDPOINT, currentWeek, useAddItem, useClearChecked, useDeleteItem, useGeneratePlan, useItems, useToggleItem } from './api';
import { defaultStore, guessCategory } from './guess';
import { CATEGORY_ICON, EmptyState, ErrorBanner, ProgressBar, STORE_STYLE, card, ghostBtn, primaryBtn } from './ui';

export function ListPage() {
  const items = useItems();
  const generate = useGeneratePlan(currentWeek());
  const [store, setStore] = useState<GroceryStore | 'all'>('all');

  const all = items.data ?? [];
  const todo = all.filter((i) => !i.checked_at);
  const done = all.filter((i) => i.checked_at);

  const remainingByStore = useMemo(() => {
    const m = new Map<GroceryStore, number>();
    for (const i of todo) m.set(i.store, (m.get(i.store) ?? 0) + 1);
    return m;
  }, [todo]);

  if (items.isPending) return <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />;

  if (all.length === 0) {
    return (
      <div className="space-y-4">
        <ErrorBanner error={items.error} />
        <EmptyState
          icon="🧺"
          title="Ta liste est vide"
          action={
            PLAN_ENDPOINT && (
              <button onClick={() => generate.mutate()} className={`${primaryBtn} w-full`}>
                ✨ Générer la semaine
              </button>
            )
          }
        >
          Génère les menus de la semaine : la liste se remplit toute seule, rangée par magasin et par rayon. Ou ajoute un article ci-dessous.
        </EmptyState>
        <QuickAdd />
      </div>
    );
  }

  const visibleTodo = todo.filter((i) => store === 'all' || i.store === store);
  const stores = STORES.filter((s) => visibleTodo.some((i) => i.store === s));

  return (
    <div className="space-y-4">
      <ErrorBanner error={items.error} />

      {/* Progression + filtres magasin */}
      <section className={`${card} space-y-3 p-4`}>
        <div className="flex items-end justify-between">
          <div>
            <p className="text-2xl font-bold tabular-nums">
              {todo.length}
              <span className="ml-1 text-sm font-normal text-neutral-500">article{todo.length > 1 ? 's' : ''} à prendre</span>
            </p>
          </div>
          <p className="text-xs text-neutral-500 tabular-nums">
            {done.length}/{all.length} dans le caddie
          </p>
        </div>
        <ProgressBar value={done.length} max={all.length} />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-1 [scrollbar-width:none]">
          <StoreChip active={store === 'all'} onClick={() => setStore('all')} label="Tous" count={todo.length} />
          {STORES.filter((s) => remainingByStore.get(s)).map((s) => (
            <StoreChip key={s} store={s} active={store === s} onClick={() => setStore(s)} label={STORE_LABELS[s]} count={remainingByStore.get(s) ?? 0} />
          ))}
        </div>
      </section>

      <QuickAdd defaultStoreOverride={store === 'all' ? undefined : store} />

      {visibleTodo.length === 0 ? (
        <EmptyState icon="🎉" title={store === 'all' ? 'Tout est dans le caddie' : `Rien d'autre chez ${STORE_LABELS[store]}`} />
      ) : (
        stores.map((s) => <StoreSection key={s} store={s} items={visibleTodo.filter((i) => i.store === s)} />)
      )}

      {done.length > 0 && <Cart items={done} />}
    </div>
  );
}

function StoreChip({ store, active, onClick, label, count }: { store?: GroceryStore; active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      onClick={onClick}
      className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition ${
        active ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
      }`}
    >
      {store && <span className={`h-2.5 w-2.5 rounded-full ${STORE_STYLE[store].dot}`} />}
      {label}
      <span className={`tabular-nums ${active ? 'opacity-70' : 'text-neutral-400'}`}>{count}</span>
    </button>
  );
}

function StoreSection({ store, items }: { store: GroceryStore; items: GroceryItem[] }) {
  const [open, setOpen] = useState(true);
  const cats = CATEGORIES.filter((c) => items.some((i) => i.category === c));
  return (
    <section className={`${card} overflow-hidden border-l-4 ${STORE_STYLE[store].ring}`}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3">
        <span className="flex items-center gap-2">
          <span className={`h-3 w-3 rounded-full ${STORE_STYLE[store].dot}`} />
          <span className="text-base font-semibold">{STORE_LABELS[store]}</span>
          <span className="text-sm text-neutral-400 tabular-nums">{items.length}</span>
        </span>
        <span className={`text-neutral-400 transition ${open ? 'rotate-90' : ''}`}>›</span>
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-3">
          {cats.map((c) => (
            <div key={c}>
              <h3 className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-neutral-400">
                <span>{CATEGORY_ICON[c]}</span>
                {CATEGORY_LABELS[c]}
              </h3>
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {items
                  .filter((i) => i.category === c)
                  .map((i) => (
                    <Row key={i.id} item={i} />
                  ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Row({ item }: { item: GroceryItem }) {
  const toggle = useToggleItem();
  const del = useDeleteItem();
  const done = !!item.checked_at;
  return (
    <li className="flex items-center gap-2">
      <button
        onClick={() => toggle.mutate({ id: item.id, checked_at: done ? null : new Date().toISOString() })}
        className="flex min-h-12 flex-1 items-center gap-3 text-left active:opacity-60"
        aria-pressed={done}
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
            done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-neutral-300 dark:border-neutral-600'
          }`}
        >
          {done && '✓'}
        </span>
        <span className={`flex-1 text-[15px] ${done ? 'text-neutral-400 line-through' : ''}`}>{item.name}</span>
        {item.quantity && (
          <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-400">
            {item.quantity}
          </span>
        )}
      </button>
      <button onClick={() => del.mutate(item.id)} className="h-10 w-8 text-lg text-neutral-300 active:text-red-500 dark:text-neutral-600" aria-label={`Supprimer ${item.name}`}>
        ×
      </button>
    </li>
  );
}

function Cart({ items }: { items: GroceryItem[] }) {
  const [open, setOpen] = useState(false);
  const clear = useClearChecked();
  return (
    <section className={`${card} p-4`}>
      <div className="flex items-center justify-between">
        <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 text-sm font-semibold">
          🛒 Dans le caddie <span className="font-normal text-neutral-400">{items.length}</span>
          <span className={`text-neutral-400 transition ${open ? 'rotate-90' : ''}`}>›</span>
        </button>
        <button onClick={() => clear.mutate(undefined)} className={`${ghostBtn} py-1 text-xs`}>
          Vider
        </button>
      </div>
      {open && (
        <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
          {items.map((i) => (
            <Row key={i.id} item={i} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Ajout en une frappe : rayon et magasin devinés, modifiables d'un tap. */
function QuickAdd({ defaultStoreOverride }: { defaultStoreOverride?: GroceryStore }) {
  const add = useAddItem();
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [category, setCategory] = useState<GroceryCategory | null>(null);
  const [store, setStore] = useState<GroceryStore | null>(null);

  const guessedCat = guessCategory(name);
  const cat = category ?? guessedCat;
  const st = store ?? defaultStoreOverride ?? defaultStore(cat);

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    add.mutate({ id: crypto.randomUUID(), name: n, quantity: quantity.trim() || null, store: st, category: cat });
    setName('');
    setQuantity('');
    setCategory(null);
    setStore(null);
  }

  const field = 'rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-neutral-800';
  return (
    <form onSubmit={submit} className={`${card} space-y-3 p-3`}>
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ajouter… (ex. skyr, brocolis)" maxLength={120} className={`${field} min-w-0 flex-1`} enterKeyHint="done" />
        <input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Qté" maxLength={40} className={`${field} w-20`} />
        <button type="submit" disabled={!name.trim()} className="h-12 w-12 shrink-0 rounded-2xl bg-emerald-600 text-xl font-semibold text-white disabled:opacity-30 dark:bg-emerald-500">
          +
        </button>
      </div>
      {name.trim() && (
        <div className="space-y-2">
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none]">
            {STORES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStore(s)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${st === s ? STORE_STYLE[s].soft + ' ring-1 ring-current' : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800'}`}
              >
                <span className={`h-2 w-2 rounded-full ${STORE_STYLE[s].dot}`} />
                {STORE_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none]">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${cat === c ? 'bg-neutral-900 font-medium text-white dark:bg-white dark:text-neutral-900' : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800'}`}
              >
                {CATEGORY_ICON[c]} {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
