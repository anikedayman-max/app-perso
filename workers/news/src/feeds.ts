import type { NewsDigestInput, NewsSource } from '@perso/shared';
import { normalizeNewsUrl } from './agent';

export type Candidate = NewsDigestInput['items'][number];
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity: string) => {
    if (!entity.startsWith('#')) return ENTITIES[entity.toLowerCase()] ?? whole;
    const n = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

function plain(text: string): string {
  return decode(decode(text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function field(xml: string, names: string[]): string {
  for (const name of names) {
    const value = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}\\s*>`, 'i').exec(xml)?.[1];
    if (value) return value;
  }
  return '';
}

function attr(tag: string, name: string): string {
  return decode(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'i').exec(tag)?.[2] ?? '');
}

/** Bounded RSS/Atom subset: only complete entries, never execute embedded HTML. */
export function parseFeed(xml: string, source: NewsSource): { valid: boolean; items: Candidate[]; unsupported?: boolean } {
  const atom = /<feed(?:\s|>)/i.test(xml);
  if (!atom && !/<rss(?:\s|>)/i.test(xml) && !/<rdf:RDF(?:\s|>)/i.test(xml)) return { valid: false, items: [], unsupported: /<html(?:\s|>)/i.test(xml) && !/\.(rss|atom|xml)(?:[?#]|$)|\/feed(?:[/?#]|$)/i.test(source.url) };
  const tag = atom ? 'entry' : 'item';
  const entries = [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}\\s*>`, 'gi'))].slice(0, 30);
  const closed = atom ? /<\/feed\s*>/i.test(xml) : /<\/(rss|rdf:RDF)\s*>/i.test(xml);
  const items = entries.flatMap((entry): Candidate[] => {
    const body = entry[1] ?? '';
    const links = body.match(/<link\b[^>]*>/gi) ?? [];
    const alternate = links.find((l) => !attr(l, 'rel') || attr(l, 'rel') === 'alternate');
    const rawUrl = atom ? attr(alternate ?? '', 'href') : plain(field(body, ['link']));
    const title = plain(field(body, ['title'])).slice(0, 300);
    if (!rawUrl || !title) return [];
    let url: URL;
    try {
      const root = xml.match(/<(?:feed|rss|rdf:RDF)\b[^>]*>/i)?.[0] ?? '';
      const base = new URL(attr(root, 'xml:base') || source.url, source.url);
      const entryBase = new URL(attr(entry[0].slice(0, entry[0].indexOf('>') + 1), 'xml:base') || base.href, base);
      const linkBase = new URL(attr(alternate ?? '', 'xml:base') || entryBase.href, entryBase);
      url = new URL(rawUrl, linkBase);
    } catch { return []; }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.href.length > 2000) return [];
    const description = plain(field(body, ['description', 'summary', 'content:encoded', 'content']));
    // HN RSS descriptions contain tracking links and vote counts, not article text.
    const excerpt = /^Article URL:\s*https?:/i.test(description) ? '' : description;
    const timestamp = Date.parse(plain(field(body, ['pubDate', 'published', 'updated', 'dc:date'])));
    return [{
      title, url: normalizeNewsUrl(url.href), source: source.name,
      published_at: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null,
      summary: (excerpt || title).slice(0, 800),
      why: '', tags: [], importance: 2,
    }];
  });
  return { valid: closed || items.length > 0, items };
}

export function selectCandidates(items: Candidate[], { since, alreadyPresented, maxItems, now = Date.now() }: {
  since: string; alreadyPresented: string[]; maxItems: number; now?: number;
}): Candidate[] {
  const seen = new Set(alreadyPresented.map(normalizeNewsUrl));
  const floor = Date.parse(since);
  return items.filter((it) => {
    const date = Date.parse(it.published_at ?? '');
    return Number.isFinite(date) && date >= floor && date <= now;
  }).sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '')).filter((it) => {
    if (seen.has(it.url)) return false;
    seen.add(it.url);
    return true;
  }).slice(0, maxItems);
}

/** Rank locally, then surface one story per source before filling the rest. */
export function shortlist(items: Candidate[], topics: string[], limit: number): Candidate[] {
  const words = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').match(/[a-z0-9]{3,}/g) ?? [];
  const interests = new Set(words(topics.join(' ')).filter((w) => !['les', 'des', 'dans', 'pour', 'the', 'and'].includes(w)));
  const ranked = items.map((item) => {
    const tokens = new Set(words(item.title + ' ' + item.summary));
    const score = [...tokens].filter((w) => interests.has(w)).length;
    return { item, score };
  }).sort((a, b) => b.score - a.score);
  const sources = new Set<string>();
  const first: Candidate[] = [];
  const rest: Candidate[] = [];
  for (const { item } of ranked) {
    if (sources.has(item.source)) rest.push(item);
    else { first.push(item); sources.add(item.source); }
  }
  return [...first, ...rest].slice(0, limit);
}

export function extractiveDigest(day: string, items: Candidate[]): NewsDigestInput {
  const sources = new Set(items.map((i) => i.source)).size;
  const headlines = items.slice(0, 3).map(({ title, summary, source }) => {
    const excerpt = summary === title ? title : summary;
    const short = excerpt.length > 170 ? excerpt.slice(0, 167).replace(/\s+\S*$/, '') + '…' : excerpt;
    return `• ${source} — ${short}`;
  });
  return {
    day, items,
    summary: items.length
      ? [`Extraits de ${sources} source${sources > 1 ? 's' : ''}`, ...headlines].join('\n')
      : 'Aucune nouvelle publication datée dans les flux consultés. Les articles déjà présentés sont exclus.',
  };
}

/** Hard byte cap even if a server ignores Content-Length or sends one huge chunk. */
export async function readFeed(source: NewsSource): Promise<ReturnType<typeof parseFeed>> {
  const res = await fetch(source.url, {
    headers: { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml', 'user-agent': 'app-perso-news/2.0' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok || !res.body) { await res.body?.cancel(); throw new Error('feed_unavailable'); }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const cap = 64_000;
  let bytes = 0;
  let xml = '';
  try {
    while (bytes < cap) {
      const { done, value } = await reader.read();
      if (done) break;
      const part = value.subarray(0, cap - bytes);
      bytes += part.byteLength;
      xml += decoder.decode(part, { stream: true });
    }
    xml += decoder.decode();
  } finally { await reader.cancel().catch(() => {}); }
  return parseFeed(xml, { ...source, url: res.url || source.url });
}
