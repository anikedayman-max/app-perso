import { describe, expect, it } from 'vitest';
import { parseFeed, selectCandidates, extractiveDigest, shortlist } from '../src/feeds';

const source = { name: 'Source', url: 'https://example.com/feed.xml' };
const now = Date.parse('2026-11-11T09:00:00Z');

describe('collecte de veille', () => {
  it('extrait RSS CDATA, HTML et entités sans conserver de balisage', () => {
    const result = parseFeed(`<rss><channel><item><title><![CDATA[Agents &amp; sécurité]]></title><link>https://example.com/one?utm_source=x</link><pubDate>Wed, 11 Nov 2026 08:00:00 GMT</pubDate><description><![CDATA[<p>Un <b>nouvel</b> agent &amp; son SDK.</p>]]></description></item></channel></rss>`, source);
    expect(result.valid).toBe(true);
    expect(result.items[0]).toMatchObject({ title: 'Agents & sécurité', url: 'https://example.com/one', summary: 'Un nouvel agent & son SDK.', published_at: '2026-11-11T08:00:00.000Z' });
  });
  it('choisit le lien alternate Atom et résout les URL relatives', () => {
    const result = parseFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>SDK</title><link rel="self" href="/api/entry"/><link rel="alternate" href="/blog/sdk?a=1&amp;b=2"/><updated>2026-11-11T08:00:00Z</updated><summary>Les nouveautés</summary></entry></feed>`, source);
    expect(result.items[0]).toMatchObject({ url: 'https://example.com/blog/sdk?a=1&b=2', summary: 'Les nouveautés' });
  });
  it('respecte xml:base hérité du flux et de l’entrée Atom', () => {
    const result = parseFeed('<feed xml:base="https://publisher.example/blog/"><entry xml:base="releases/"><title>SDK</title><link href="new-sdk"/><published>2026-11-11T08:00:00Z</published></entry></feed>', source);
    expect(result.items[0]?.url).toBe('https://publisher.example/blog/releases/new-sdk');
  });
  it('distingue un flux vide valide des pages HTML et des entrées tronquées', () => {
    expect(parseFeed('<rss><channel></channel></rss>', source).valid).toBe(true);
    expect(parseFeed('<html>oops</html>', source).valid).toBe(false);
    expect(parseFeed('<rss><channel><item><title>Tronqué</title>', source).valid).toBe(false);
  });
  it('rejette les liens dangereux et les dates inconnues, anciennes ou futures', () => {
    const parsed = parseFeed(`<rss><channel>${[
      ['javascript:alert(1)', '2026-11-11T08:00:00Z'],
      ['/unknown', ''], ['/old', '2026-01-01T08:00:00Z'], ['/future', '2027-01-01T08:00:00Z'], ['/ok', '2026-11-11T08:00:00Z'],
    ].map(([url, date]) => `<item><title>Annonce</title><link>${url}</link><pubDate>${date}</pubDate><description>Du contenu</description></item>`).join('')}</channel></rss>`, source);
    expect(selectCandidates(parsed.items, { since: '2026-11-08T09:00:00Z', alreadyPresented: [], maxItems: 10, now })).toHaveLength(1);
  });
  it('déduplique les URL normalisées et respecte le plafond et les articles déjà vus', () => {
    const items = parseFeed(`<rss><channel>${['/one?utm_source=x', '/one', '/two', '/three'].map((url) => `<item><title>${url}</title><link>${url}</link><pubDate>2026-11-11T08:00:00Z</pubDate><description>Extrait source</description></item>`).join('')}</channel></rss>`, source).items;
    const selected = selectCandidates(items, { since: '2026-11-08T00:00:00Z', alreadyPresented: ['https://example.com/two/'], maxItems: 2, now });
    expect(selected.map((i) => i.url)).toEqual(['https://example.com/one', 'https://example.com/three']);
    expect(extractiveDigest('2026-11-11', selected).summary).toContain('Extraits');
    expect(extractiveDigest('2026-11-11', selected).items[0]?.why).toBe('');
  });
});

it('garde le titre quand un flux ne donne que des liens et des votes', () => {
  const feed = parseFeed('<rss><item><title>SDK IA</title><link>/sdk</link><description>Article URL: https://example.com/sdk Comments URL: https://example.com/comments Points: 15</description></item></rss>', source);
  const { summary } = extractiveDigest('2026-11-11', feed.items);
  expect(summary).toContain('Source — SDK IA');
  expect(summary).not.toContain('URL');
  expect(summary.split('SDK IA')).toHaveLength(2);
});

it('classe les sujets suivis et varie les sources avant de compléter la sélection', () => {
  const [base] = parseFeed('<rss><item><title>Actu</title><link>/news</link></item></rss>', source).items;
  const candidates = [
    { ...base!, title: 'Actu générale' },
    { ...base!, title: 'Sécurité Azure et MCP' },
    { ...base!, title: 'Autre source', source: 'Source B' },
    { ...base!, title: 'MCP et Azure' },
  ];
  expect(shortlist(candidates, ['Azure', 'MCP', 'securite'], 3).map((c) => c.title)).toEqual([
    'Sécurité Azure et MCP', 'Autre source', 'MCP et Azure',
  ]);
});
