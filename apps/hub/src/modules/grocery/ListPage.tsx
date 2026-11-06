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
import { useAddItem, useClearChecked, useDeleteItem, useItems, useToggleItem } from './api';

const card = 'rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900';
const input = 'rounded-lg border border-neutral-200 bg-transparent px-2 py-1.5 text-sm dark:border-neutral-700';

export function ListPage() {
  const items = useItems();
  const [store, setStore] = useState<GroceryStore | 'all'>('all');
  const clear = useClearChecked();

  const visible = (items.data ?? []).filter((i) => store === 'all' || i.store === store);
  const checkedCount = (items.data ?? []).filter((i) => i.checked_at).length;

  // Compte d'articles restants par magasin, pour les filtres.
  const remaining = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items.data ?? []) if (!i.checked_at) m.set(i.store, (m.get(i.store) ?? 0) + 1);
    return m;
  }, [items.data]);

  return (
    <div className="space-y-4">
      {items.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{items.error.message}</p>}

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip active={store === 'all'} onClick={() => setStore('all')} label="Tout" />
        {STORES.filter((s) => remaining.get(s) || store === s).map((s) => (
          <Chip key={s} active={store === s} onClick={() => setStore(s)} label={`${STORE_LABELS[s]} · ${remaining.get(s) ?? 0}`} />
        ))}
      </div>

      <AddForm defaultStore={store === 'all' ? 'any' : store} />

      {items.isPending ? (
        <p className="mt-8 text-center text-sm text-neutral-400">Chargement…</p>
      ) : visible.length === 0 ? (
        <p className="mt-8 text-center text-sm text-neutral-500">Liste vide. Ajoute un article ou génère les repas de la semaine.</p>
      ) : (
        <GroupedList items={visible} groupByStore={store === 'all'} />
      )}

      {checkedCount > 0 && (
        <button onClick={() => clear.mutate(undefined)} className="w-full rounded-xl py-2 text-sm text-neutral-500 active:bg-neutral-100 dark:active:bg-neutral-800">
          Vider le caddie ({checkedCount})
        </button>
      )}
    </div>
  );
}

function Chip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1 text-sm ${active ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900' : 'bg-neutral-200/70 dark:bg-neutral-800'}`}
    >
      {label}
    </button>
  );
}

/** Magasin > rayon > articles (non cochés d'abord). Vue "un magasin" : rayon > articles. */
function GroupedList({ items, groupByStore }: { items: GroceryItem[]; groupByStore: boolean }) {
  const stores = groupByStore ? STORES.filter((s) => items.some((i) => i.store === s)) : [null];
  return (
    <div className="space-y-4">
      {stores.map((s) => {
        const inStore = s ? items.filter((i) => i.store === s) : items;
        return (
          <section key={s ?? 'one'} className={card}>
            {s && <h2 className="mb-2 text-sm font-semibold">{STORE_LABELS[s]}</h2>}
            {CATEGORIES.filter((c) => inStore.some((i) => i.category === c)).map((c) => (
              <div key={c} className="mt-2 first:mt-0">
                <h3 className="text-xs uppercase tracking-wide text-neutral-400">{CATEGORY_LABELS[c]}</h3>
                <ul>
                  {inStore
                    .filter((i) => i.category === c)
                    .sort((a, b) => Number(!!a.checked_at) - Number(!!b.checked_at))
                    .map((i) => (
                      <Row key={i.id} item={i} />
                    ))}
                </ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

function Row({ item }: { item: GroceryItem }) {
  const toggle = useToggleItem();
  const del = useDeleteItem();
  const done = !!item.checked_at;
  return (
    <li className="flex items-center gap-3 py-1.5">
      <button
        onClick={() => toggle.mutate({ id: item.id, checked_at: done ? null : new Date().toISOString() })}
        className="flex min-h-9 flex-1 items-center gap-3 text-left"
        aria-pressed={done}
      >
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${done ? 'border-green-600 bg-green-600 text-white' : 'border-neutral-300 dark:border-neutral-600'}`}>
          {done && '✓'}
        </span>
        <span className={`text-sm ${done ? 'text-neutral-400 line-through' : ''}`}>
          {item.name}
          {item.quantity && <span className="text-neutral-400"> · {item.quantity}</span>}
        </span>
      </button>
      <button onClick={() => del.mutate(item.id)} className="h-9 w-9 text-neutral-300 active:text-red-500" aria-label={`Supprimer ${item.name}`}>
        ×
      </button>
    </li>
  );
}

function AddForm({ defaultStore }: { defaultStore: GroceryStore }) {
  const add = useAddItem();
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [store, setStore] = useState<GroceryStore>(defaultStore);
  const [category, setCategory] = useState<GroceryCategory>('autre');

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    add.mutate({ id: crypto.randomUUID(), name: n, quantity: quantity.trim() || null, store, category });
    setName('');
    setQuantity('');
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-2`}>
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ajouter un article" maxLength={120} className={`${input} flex-1`} />
        <input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Qté" maxLength={40} className={`${input} w-20`} />
      </div>
      <div className="flex gap-2">
        <select value={store} onChange={(e) => setStore(e.target.value as GroceryStore)} className={`${input} flex-1`}>
          {STORES.map((s) => (
            <option key={s} value={s}>{STORE_LABELS[s]}</option>
          ))}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value as GroceryCategory)} className={`${input} flex-1`}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
        <button type="submit" disabled={!name.trim()} className="rounded-lg bg-neutral-900 px-3 text-sm font-medium text-white disabled:opacity-40 dark:bg-neutral-100 dark:text-neutral-900">
          +
        </button>
      </div>
    </form>
  );
}
