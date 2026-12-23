import type { NewsDigest, NewsItem } from '@perso/shared';

export function activitySeries(digests: Pick<NewsDigest, 'day' | 'item_count'>[], end: string, days: number) {
  const byDay = new Map(digests.map((d) => [d.day, d.item_count]));
  const last = new Date(`${end}T12:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(last);
    date.setUTCDate(last.getUTCDate() - days + i + 1);
    const day = date.toISOString().slice(0, 10);
    return { day, count: byDay.get(day) ?? 0, available: byDay.has(day) };
  });
}

type FilterItem = Pick<NewsItem, 'title' | 'summary' | 'why' | 'source' | 'tags' | 'read_at'>;
export type NewsFilters = { search: string; unread: boolean; source: string; tag: string };
const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr');

export function filterNewsItems<T extends FilterItem>(items: T[], filters: NewsFilters): T[] {
  const words = normalize(filters.search.trim()).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filters.unread && item.read_at) return false;
    if (filters.source && item.source !== filters.source) return false;
    if (filters.tag && !item.tags.includes(filters.tag)) return false;
    const haystack = normalize([item.title, item.summary, item.why, item.source, ...item.tags].join(' '));
    return words.every((word) => haystack.includes(word));
  });
}
