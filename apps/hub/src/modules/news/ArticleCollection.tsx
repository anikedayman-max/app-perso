import { useSearchParams } from 'react-router';
import type { NewsItem } from '@perso/shared';
import { filterNewsItems } from './view';
import { IMPORTANCE, ItemCard, card, input } from './ui';

const chip = 'min-h-11 rounded-xl px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500';

/** URL-backed controls survive layout changes, day navigation and browser back. */
export function ArticleCollection({ items }: { items: NewsItem[] }) {
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'cartes' ? 'cartes' : 'liste';
  const filters = { search: params.get('q') ?? '', unread: params.get('unread') === '1', source: params.get('source') ?? '', tag: params.get('tag') ?? '' };
  const set = (key: string, value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });
  const reset = () => setParams((prev) => {
    const next = new URLSearchParams(prev);
    ['q', 'unread', 'source', 'tag'].forEach((key) => next.delete(key));
    return next;
  }, { replace: true });
  const sources = [...new Set(items.map((i) => i.source))].sort();
  const tags = [...new Set(items.flatMap((i) => i.tags))].sort();
  const shown = filterNewsItems(items, filters);
  const unread = items.filter((i) => !i.read_at).length;
  const hasFilters = filters.search || filters.source || filters.tag || filters.unread;

  return (
    <div className="space-y-5">
      <section aria-label="Affichage et filtres des articles" className={`${card} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 rounded-2xl bg-neutral-100 p-1 dark:bg-neutral-800" role="group" aria-label="État de lecture">
            {[false, true].map((value) => <button key={String(value)} type="button" aria-pressed={filters.unread === value} onClick={() => set('unread', value ? '1' : '')} className={`${chip} ${filters.unread === value ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-700 dark:text-white' : 'text-neutral-500'}`}>{value ? `Non lus · ${unread}` : `Tous · ${items.length}`}</button>)}
          </div>
          <div className="flex gap-1" role="group" aria-label="Disposition des articles">
            {(['cartes', 'liste'] as const).map((mode) => <button key={mode} type="button" aria-pressed={view === mode} onClick={() => set('view', mode)} className={`${chip} ${view === mode ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'}`}><span aria-hidden="true">{mode === 'cartes' ? '▦' : '☰'}</span> {mode === 'cartes' ? 'Cartes' : 'Liste'}</button>)}
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <label className="block"><span className="sr-only">Rechercher un article</span><input type="search" value={filters.search} onChange={(e) => set('q', e.target.value)} placeholder="Rechercher un sujet, un outil…" className={input} /></label>
          <label className="block"><span className="sr-only">Filtrer par source</span><select value={filters.source} onChange={(e) => set('source', e.target.value)} className={`${input} sm:max-w-48`}><option value="">Toutes les sources</option>{filters.source && !sources.includes(filters.source) && <option value={filters.source}>{filters.source}</option>}{sources.map((source) => <option key={source}>{source}</option>)}</select></label>
          <label className="block"><span className="sr-only">Filtrer par sujet</span><select value={filters.tag} onChange={(e) => set('tag', e.target.value)} className={`${input} sm:max-w-44`}><option value="">Tous les sujets</option>{filters.tag && !tags.includes(filters.tag) && <option value={filters.tag}>{filters.tag}</option>}{tags.map((tag) => <option key={tag}>{tag}</option>)}</select></label>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
          <p aria-live="polite">{shown.length} article{shown.length > 1 ? 's' : ''} affiché{shown.length > 1 ? 's' : ''}</p>
          {hasFilters && <button type="button" onClick={reset} className="rounded-lg px-2 py-2 font-medium text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300">Effacer les filtres</button>}
        </div>
      </section>

      {([3, 2, 1] as const).map((level) => {
        const group = shown.filter((item) => item.importance === level);
        if (!group.length) return null;
        return <section key={level} className="space-y-3">
          <h3 className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-neutral-500"><span className={`h-2 w-2 rounded-full ${IMPORTANCE[level].dot}`} />{IMPORTANCE[level].label}<span className="font-normal">· {group.length}</span></h3>
          <div className={view === 'cartes' ? 'grid items-start gap-3 md:grid-cols-2' : 'space-y-2'}>{group.map((item) => <ItemCard key={item.id} item={item} compact={view === 'liste'} />)}</div>
        </section>;
      })}
      {shown.length === 0 && <div className={`${card} p-8 text-center`}><p className="font-semibold">{items.length === 0 ? 'Aucun article dans cette édition.' : filters.unread && unread === 0 ? 'Tu es à jour.' : 'Aucun article ne correspond.'}</p><p className="mt-2 text-sm text-neutral-500">{hasFilters ? 'Modifie les filtres pour retrouver les autres articles.' : 'Les prochaines actualités apparaîtront dans une nouvelle édition.'}</p>{hasFilters && <button type="button" onClick={reset} className={`${chip} mt-3 text-indigo-600 dark:text-indigo-300`}>Afficher tous les articles</button>}</div>}
    </div>
  );
}
