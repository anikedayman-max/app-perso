import type { NewsItem } from '@perso/shared';
import { useUpdateItem } from './api';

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
  return <div role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">Erreur : {msg}</div>;
}

export function Skeleton({ h = 'h-32' }: { h?: string }) {
  return <div className={`${h} animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60`} />;
}

export const IMPORTANCE = {
  3: { label: 'À ne pas manquer', dot: 'bg-rose-500' },
  2: { label: 'À suivre', dot: 'bg-indigo-500' },
  1: { label: 'En bref', dot: 'bg-neutral-400' },
} as const;

export function ItemCard({ item, compact = false }: { item: NewsItem; compact?: boolean }) {
  const update = useUpdateItem();
  const read = !!item.read_at;
  const markRead = () => !read && update.mutate({ id: item.id, patch: { read_at: new Date().toISOString() } });

  return (
    <article className={`${card} min-w-0 p-4 transition sm:p-5 ${read ? 'opacity-65' : ''}`}>
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
        <span className="font-semibold text-indigo-700 dark:text-indigo-300">{item.source}</span>
        {item.published_at && <span>· {fmtAgo(item.published_at)}</span>}
        {read && <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 dark:bg-neutral-800">Lu</span>}
        <span className="ml-auto max-w-36 truncate">{host(item.url)}</span>
      </div>
      <a href={item.url} target="_blank" rel="noopener noreferrer" onClick={markRead} className="block rounded-lg text-base font-semibold leading-snug hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500 dark:hover:text-indigo-300">
        {item.title} <span aria-hidden="true" className="text-xs text-neutral-400">↗</span><span className="sr-only"> (nouvel onglet)</span>
      </a>
      <p className={`mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300 ${compact ? 'line-clamp-2' : ''}`}>{item.summary}</p>
      {!compact && item.why && (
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
            aria-label={`${read ? 'Marquer comme non lu' : 'Marquer comme lu'} : ${item.title}`}
            disabled={update.isPending}
            onClick={() => update.mutate({ id: item.id, patch: { read_at: read ? null : new Date().toISOString() } })}
            className="min-h-11 rounded-xl px-3 text-xs font-medium text-neutral-500 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-40 dark:hover:bg-neutral-800"
          >
            {read ? 'Non lu' : 'Lu ✓'}
          </button>
          <button
            type="button"
            aria-label={item.starred ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            aria-pressed={item.starred}
            disabled={update.isPending}
            onClick={() => update.mutate({ id: item.id, patch: { starred: !item.starred } })}
            className={`min-h-11 min-w-11 rounded-xl text-xl active:scale-95 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-40 ${item.starred ? 'text-amber-500' : 'text-neutral-400 dark:text-neutral-500'}`}
          >
            ★
          </button>
        </div>
      </div>
      <ErrorBanner error={update.error} />
    </article>
  );
}
