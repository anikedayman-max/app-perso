import { Link, useLocation, useParams } from 'react-router';
import { today, useDigest, useDigests, useEnsureTodayNews, useLatestDigest, useStarred } from './api';
import { ActivityChart } from './ActivityChart';
import { ArticleCollection } from './ArticleCollection';
import { DigestView } from './DigestView';
import { ErrorBanner, Skeleton, card, fmtDay } from './ui';

export const BASE = '/veille';

export function TodayPage() {
  const latest = useLatestDigest();
  useEnsureTodayNews(latest.data, !latest.isPending && !latest.error);
  return <div className="space-y-5">
    <ErrorBanner error={latest.error} />
    {latest.isPending ? <Skeleton h="h-64" /> : latest.data ? <>
      {latest.data.day !== today() && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">L’édition d’aujourd’hui n’est pas encore disponible. Voici la dernière édition ; tu peux lancer une actualisation.</p>}
      <DigestView digest={latest.data} />
    </> : !latest.error && <div className={`${card} space-y-3 p-8 text-center`}>
      <span aria-hidden="true" className="text-4xl">📰</span>
      <h2 className="text-lg font-bold">Ta première édition arrive ici</h2>
      <p className="mx-auto max-w-md text-sm leading-relaxed text-neutral-500">La collecte démarre automatiquement à partir de 7 h, heure de Paris. Utilise « Actualiser » pour préparer l’édition maintenant.</p>
      <Link to={`${BASE}/reglages`} className="inline-block min-h-11 rounded-lg px-3 py-3 text-sm font-semibold text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300">Choisir mes sujets et mes sources →</Link>
    </div>}
    <ActivityChart />
  </div>;
}

export function ArchivePage() {
  const digests = useDigests();
  const { search } = useLocation();
  return <div className="space-y-5">
    <ActivityChart />
    <div className="flex items-baseline justify-between px-1"><h2 className="font-semibold">Les éditions précédentes</h2><span className="text-xs text-neutral-500">{digests.data?.length ?? 0} éditions</span></div>
    {digests.isPending ? <Skeleton h="h-64" /> : digests.error ? <ErrorBanner error={digests.error} /> : digests.data.length === 0 ? <p className={`${card} p-8 text-center text-sm text-neutral-500`}>Les éditions seront conservées ici après la première collecte.</p> : <ul className="grid gap-3 md:grid-cols-2">
      {digests.data.map((digest) => <li key={digest.id}>
        <Link to={{ pathname: `${BASE}/jour/${digest.day}`, search }} className={`${card} block h-full p-5 transition hover:ring-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:hover:ring-indigo-700`}>
          <div className="flex items-baseline justify-between gap-2"><span className="text-sm font-semibold">{fmtDay(digest.day)}</span><span className="shrink-0 rounded-full bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">{digest.item_count} art.</span></div>
          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-neutral-500">{digest.summary}</p><span className="mt-4 inline-block text-xs font-semibold text-indigo-600 dark:text-indigo-300">Lire l’édition →</span>
        </Link>
      </li>)}
    </ul>}
  </div>;
}

export function DayPage() {
  const { day = '' } = useParams();
  const { search } = useLocation();
  const digest = useDigest(day);
  const digests = useDigests();
  const ordered = [...(digests.data ?? [])].sort((a, b) => a.day.localeCompare(b.day));
  const previous = ordered.filter((d) => d.day < day).at(-1);
  const next = ordered.find((d) => d.day > day);
  const dateLink = 'inline-flex min-h-11 items-center rounded-xl px-3 py-2 text-xs font-semibold text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300';
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><Link to={{ pathname: `${BASE}/archives`, search }} className={dateLink}>← Archives</Link><nav className="flex items-center gap-2" aria-label="Parcourir les éditions">
      {previous ? <Link to={{ pathname: `${BASE}/jour/${previous.day}`, search }} className={dateLink} aria-label={`Édition précédente : ${fmtDay(previous.day)}`}>← Précédente</Link> : <span className="px-3 text-xs text-neutral-400">← Précédente</span>}
      {next ? <Link to={{ pathname: `${BASE}/jour/${next.day}`, search }} className={dateLink} aria-label={`Édition suivante : ${fmtDay(next.day)}`}>Suivante →</Link> : <Link to={{ pathname: BASE, search }} className={dateLink}>Aujourd’hui →</Link>}
    </nav></div>
    {digest.isPending ? <Skeleton h="h-64" /> : digest.error ? <ErrorBanner error={digest.error} /> : digest.data ? <DigestView digest={digest.data} /> : <p className={`${card} p-8 text-center text-sm text-neutral-500`}>Aucune édition pour ce jour. Choisis une autre date dans les archives.</p>}
    <ActivityChart selectedDay={day} />
  </div>;
}

export function StarredPage() {
  const starred = useStarred();
  return <div className="space-y-4"><div className="px-1"><h2 className="font-semibold">À garder sous la main</h2><p className="mt-1 text-sm text-neutral-500">Tes favoris restent disponibles, même après l’archivage des éditions.</p></div>
    {starred.isPending ? <Skeleton h="h-64" /> : starred.error ? <ErrorBanner error={starred.error} /> : starred.data.length === 0 ? <p className={`${card} p-8 text-center text-sm text-neutral-500`}>Touche ★ sur un article pour le retrouver ici.</p> : <ArticleCollection items={starred.data} />}
  </div>;
}
