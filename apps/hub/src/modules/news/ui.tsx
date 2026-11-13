import { useState } from 'react';
import type { NewsDigest, NewsItem } from '@perso/shared';
import { useItems, useUpdateItem } from './api';

export const card = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] disabled:opacity-50 dark:bg-indigo-500';
export const softBtn =
  'inline-flex items-center justify-center gap-2 rounded-2xl bg-neutral-100 px-4 py-3 text-sm font-semibold active:scale-[0.98] disabled:opacity-40 dark:bg-neutral-800';
export const input =
  'w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-neutral-800';

// --------------------------------------------------------------- formats

/** "YYYY-MM-DD" -> "dimanche 8 novembre" (midi UTC : pas de décalage de jour). */
export const fmtDay = (day: string, withYear = false) => {
  const s = new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC', ...(withYear ? { year: 'numeric' } : {}) });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export function fmtAgo(iso: string | null): string {
  if (!iso) return '';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 60) return `il y a ${Math.max(1, min)} min`;
  const h = Math.round(min / 60);
  if (h < 36) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
}

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

// --------------------------------------------------------------- briques

export function ErrorBanner({ error }: { error: unknown }) {
  if (!error) return null;
  const msg =
    error instanceof Error && error.name === 'ZodError'
      ? 'format de données inattendu (schéma de base et app désynchronisés ?)'
      : error instanceof Error
        ? error.message
        : String((error as { message?: string })?.message ?? error);
  return <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">Erreur : {msg}</div>;
}

export function Skeleton({ h = 'h-32' }: { h?: string }) {
  return <div className={`${h} animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60`} />;
}

const IMPORTANCE = {
  3: { label: 'À ne pas manquer', dot: 'bg-rose-500' },
  2: { label: 'À suivre', dot: 'bg-indigo-500' },
  1: { label: 'En bref', dot: 'bg-neutral-400' },
} as const;

export function ItemCard({ item }: { item: NewsItem }) {
  const update = useUpdateItem();
  const read = !!item.read_at;
  const markRead = () => !read && update.mutate({ id: item.id, patch: { read_at: new Date().toISOString() } });

  return (
    <article className={`${card} p-4 transition ${read ? 'opacity-60' : ''}`}>
      <div className="mb-1 flex items-center gap-2 text-xs text-neutral-500">
        <span className="font-medium text-neutral-700 dark:text-neutral-300">{item.source}</span>
        {item.published_at && <span>· {fmtAgo(item.published_at)}</span>}
        <span className="ml-auto truncate">{host(item.url)}</span>
      </div>
      <a href={item.url} target="_blank" rel="noopener noreferrer" onClick={markRead} className="block text-[15px] font-semibold leading-snug active:opacity-70">
        {item.title}
      </a>
      <p className="mt-2 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">{item.summary}</p>
      {item.why && (
        <p className="mt-2 rounded-2xl bg-indigo-50 px-3 py-2 text-sm text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
          <span className="font-semibold">Pour toi · </span>
          {item.why}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {item.tags.map((t) => (
          <span key={t} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
            {t}
          </span>
        ))}
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={() => update.mutate({ id: item.id, patch: { read_at: read ? null : new Date().toISOString() } })}
            className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-500 active:bg-neutral-100 dark:active:bg-neutral-800"
          >
            {read ? 'Non lu' : 'Lu ✓'}
          </button>
          <button
            type="button"
            aria-label={item.starred ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            aria-pressed={item.starred}
            onClick={() => update.mutate({ id: item.id, patch: { starred: !item.starred } })}
            className={`rounded-xl px-2.5 py-1.5 text-base active:scale-95 ${item.starred ? 'text-amber-500' : 'text-neutral-300 dark:text-neutral-600'}`}
          >
            ★
          </button>
        </div>
      </div>
    </article>
  );
}

/** Résumé du jour + articles groupés par importance. */
export function DigestView({ digest }: { digest: NewsDigest }) {
  const items = useItems(digest.id);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const all = items.data ?? [];
  const unread = all.filter((i) => !i.read_at).length;
  const shown = unreadOnly ? all.filter((i) => !i.read_at) : all;

  return (
    <div className="space-y-4">
      <section className={`${card} p-5`}>
        <h2 className="text-lg font-bold">{fmtDay(digest.day)}</h2>
        <p className="mb-3 text-xs text-neutral-500">
            {digest.item_count} article{digest.item_count > 1 ? 's' : ''}
            {unread > 0 && ` · ${unread} non lu${unread > 1 ? 's' : ''}`}
        </p>
        <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">{digest.summary}</p>
      </section>

      <ErrorBanner error={items.error} />

      {all.length > 0 && (
        <div className="flex gap-2 text-sm">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => setUnreadOnly(v)}
              className={`rounded-full px-3 py-1.5 ${unreadOnly === v ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'bg-neutral-200/70 dark:bg-neutral-800'}`}
            >
              {v ? `Non lus (${unread})` : `Tout (${all.length})`}
            </button>
          ))}
        </div>
      )}

      {items.isPending ? (
        <Skeleton h="h-48" />
      ) : (
        ([3, 2, 1] as const).map((lvl) => {
          const group = shown.filter((i) => i.importance === lvl);
          if (group.length === 0) return null;
          return (
            <section key={lvl} className="space-y-3">
              <h3 className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                <span className={`h-2 w-2 rounded-full ${IMPORTANCE[lvl].dot}`} />
                {IMPORTANCE[lvl].label}
              </h3>
              {group.map((it) => (
                <ItemCard key={it.id} item={it} />
              ))}
            </section>
          );
        })
      )}

      {!items.isPending && unreadOnly && shown.length === 0 && all.length > 0 && (
        <p className="py-6 text-center text-sm text-neutral-500">Tout est lu pour ce jour. 👌</p>
      )}
    </div>
  );
}
