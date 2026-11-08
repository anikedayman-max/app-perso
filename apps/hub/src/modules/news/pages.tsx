import { Link, useParams } from 'react-router';
import { today, useDigest, useDigests, useLatestDigest, useStarred } from './api';
import { DigestView, ErrorBanner, ItemCard, Skeleton, card, fmtDay } from './ui';

export const BASE = '/veille'; // = path du registre shell/modules.ts

// --------------------------------------------------------------- aujourd'hui

export function TodayPage() {
  const latest = useLatestDigest();
  if (latest.isPending) return <Skeleton h="h-64" />;
  if (latest.error) return <ErrorBanner error={latest.error} />;

  if (!latest.data) {
    return (
      <div className={`${card} space-y-3 p-6 text-center`}>
        <div className="text-4xl">📰</div>
        <h2 className="text-lg font-bold">Pas encore de digest</h2>
        <p className="text-sm text-neutral-500">
          L’agent de veille prépare le digest chaque matin vers 7 h. Tu peux ajuster les sujets et les sources dans{' '}
          <Link to={`${BASE}/reglages`} className="font-medium text-indigo-600 dark:text-indigo-400">
            Réglages
          </Link>{' '}
          d’ici là.
        </p>
      </div>
    );
  }

  const stale = latest.data.day !== today();
  return (
    <div className="space-y-3">
      {stale && (
        <p className="rounded-2xl bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          Pas encore de digest aujourd’hui : voici le dernier.
        </p>
      )}
      <DigestView digest={latest.data} />
    </div>
  );
}

// --------------------------------------------------------------- archives

export function ArchivePage() {
  const digests = useDigests();
  if (digests.isPending) return <Skeleton h="h-64" />;
  if (digests.error) return <ErrorBanner error={digests.error} />;
  if (digests.data.length === 0) return <p className="py-10 text-center text-sm text-neutral-500">Aucun digest pour l’instant.</p>;

  return (
    <ul className="space-y-2">
      {digests.data.map((d) => (
        <li key={d.id}>
          <Link to={`${BASE}/jour/${d.day}`} className={`${card} block p-4 active:scale-[0.99]`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold">{fmtDay(d.day)}</span>
              <span className="text-xs text-neutral-500">{d.item_count} art.</span>
            </div>
            <p className="mt-1 line-clamp-2 text-sm text-neutral-500">{d.summary}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function DayPage() {
  const { day = '' } = useParams();
  const digest = useDigest(day);
  return (
    <div className="space-y-3">
      <Link to={`${BASE}/archives`} className="inline-block px-1 text-sm font-medium text-indigo-600 dark:text-indigo-400">
        ← Archives
      </Link>
      {digest.isPending ? (
        <Skeleton h="h-64" />
      ) : digest.error ? (
        <ErrorBanner error={digest.error} />
      ) : digest.data ? (
        <DigestView digest={digest.data} />
      ) : (
        <p className="py-10 text-center text-sm text-neutral-500">Aucun digest pour ce jour.</p>
      )}
    </div>
  );
}

// --------------------------------------------------------------- favoris

export function StarredPage() {
  const starred = useStarred();
  if (starred.isPending) return <Skeleton h="h-64" />;
  if (starred.error) return <ErrorBanner error={starred.error} />;
  if (starred.data.length === 0) {
    return <p className="py-10 text-center text-sm text-neutral-500">Touche ★ sur un article pour le garder ici. Les favoris ne sont jamais purgés.</p>;
  }
  return (
    <div className="space-y-3">
      {starred.data.map((it) => (
        <ItemCard key={it.id} item={it} />
      ))}
    </div>
  );
}
