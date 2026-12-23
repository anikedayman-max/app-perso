import type { NewsDigest } from '@perso/shared';
import { useItems } from './api';
import { ArticleCollection } from './ArticleCollection';
import { ErrorBanner, Skeleton, fmtAgo, fmtDay } from './ui';

export function DigestView({ digest }: { digest: NewsDigest }) {
  const items = useItems(digest.id);
  const all = items.data ?? [];
  const sources = new Set(all.map((i) => i.source)).size;
  const unread = all.filter((i) => !i.read_at).length;
  const fallback = digest.model.startsWith('rss:') || digest.model === 'rss';
  return <div className="space-y-5">
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-violet-900 p-5 text-white shadow-sm sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-violet-400/15 blur-2xl" />
      <div className="relative">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-200"><span className="font-semibold uppercase tracking-widest">L’essentiel en bref</span><span>Actualisé {fmtAgo(digest.updated_at)}</span></div>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{fmtDay(digest.day)}</h2>
        <p className="mt-4 whitespace-pre-line text-sm leading-7 text-indigo-50 sm:text-base">{digest.summary}</p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-sm"><span><strong className="text-lg">{digest.item_count}</strong> <span className="text-indigo-200">article{digest.item_count > 1 ? 's' : ''}</span></span>{items.isSuccess && <><span><strong className="text-lg">{sources}</strong> <span className="text-indigo-200">source{sources > 1 ? 's' : ''}</span></span><span><strong className="text-lg">{unread}</strong> <span className="text-indigo-200">à lire</span></span></>}</div>
        {fallback && digest.item_count > 0 && <p className="mt-3 text-xs leading-relaxed text-indigo-200">Extraits des flux dans leur langue d’origine.</p>}
      </div>
    </section>
    <ErrorBanner error={items.error} />
    {items.isPending ? <Skeleton h="h-48" /> : items.data && <ArticleCollection items={all} />}
  </div>;
}
