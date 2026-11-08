import type { SupabaseClient } from '@supabase/supabase-js';
import { summarize } from '@perso/workers-shared';
import { newsDigestInput, zonedToday } from '@perso/shared';
import type { Env } from './env';
import { agentContext, persistDigest } from './agent';

/**
 * Digest quotidien autonome (cron) : le worker lit le début des flux RSS/Atom
 * du profil et confie la sélection et la rédaction à Haiku (API Anthropic).
 *
 * Budget CPU (10 ms, CLAUDE.md §8) : aucun parsing XML ici. On ne lit que les
 * premiers Ko de chaque flux (les entrées récentes sont en tête), en flux, et
 * on transmet le texte brut au modèle. Les pages HTML (pas de flux) sont
 * ignorées : leur début n'est que du <head>. L'agent planifié, lui, sait les lire.
 *
 * Sans ANTHROPIC_API_KEY, le cron ne fait rien (l'agent planifié reste possible).
 */

const FEED_CHARS = 10_000;
const MAX_FEEDS = 10;

async function readFeedHead(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'user-agent': 'app-perso-news/1.0 (usage personnel)',
        accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8',
      },
      signal: AbortSignal.timeout(10_000),
    });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !res.body || !/xml|rss|atom/i.test(type)) {
      await res.body?.cancel();
      return null;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    while (text.length < FEED_CHARS) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    await reader.cancel().catch(() => {});
    return text.slice(0, FEED_CHARS);
  } catch {
    return null;
  }
}

const SYSTEM = `Tu es l'agent de veille IA d'un architecte cloud / DevSecOps (Azure).
Tu reçois des extraits bruts de flux RSS/Atom. Tu prépares le digest du jour.

Règles :
- Ne retiens que des entrées publiées après la date "since" et absentes de "already_presented" (même URL ou même sujet).
- N'invente rien : chaque URL vient telle quelle d'un flux, chaque fait vient du texte du flux. Si une entrée n'a pas assez de contenu pour être résumée, écarte-la.
- Si deux entrées couvrent la même annonce, garde la source primaire.
- Au plus max_items articles, les plus utiles au vu des topics, des notes et des favoris. Mieux vaut 5 solides que 10 moyens.
- Rédaction en français, avec tes propres mots, sans citation de plus de 15 mots.
- summary (digest) : 3 à 5 phrases. Rien de notable : une phrase et items vide.
- Par article : title (titre d'origine), url, source (nom court), published_at (ISO 8601 avec fuseau, ou null), summary (2-3 phrases factuelles), why (1 phrase : ce que ça change pour un architecte cloud / DevSecOps, ou ""), tags (1-3 mots-clés), importance (3 = à ne pas manquer, au plus deux fois ; 2 = à suivre ; 1 = en bref).

Réponds UNIQUEMENT par un objet JSON : {"summary": "...", "items": [...]}`;

export async function cronDigest(env: Env, db: SupabaseClient) {
  if (!env.ANTHROPIC_API_KEY) {
    console.log(JSON.stringify({ job: 'news:cron', event: 'skip', reason: 'ANTHROPIC_API_KEY absente' }));
    return;
  }
  const day = zonedToday(env.TIMEZONE);

  // Un digest existe déjà aujourd'hui (agent planifié ou rejeu) : on n'écrase pas.
  const { data: existing, error } = await db.from('news_digests').select('id').eq('user_id', env.OWNER_USER_ID).eq('day', day).maybeSingle();
  if (error) throw new Error(`lecture news_digests: ${error.message}`);
  if (existing) {
    console.log(JSON.stringify({ job: 'news:cron', event: 'skip', reason: 'digest déjà présent', day }));
    return;
  }

  const ctx = await agentContext(env, db);
  const sources = ctx.profile.sources.slice(0, MAX_FEEDS);
  const heads = await Promise.all(sources.map((s) => readFeedHead(s.url)));
  const feeds = sources.flatMap((s, i) => (heads[i] ? [`### Flux : ${s.name} (${s.url})\n${heads[i]}`] : []));
  console.log(JSON.stringify({ job: 'news:cron', event: 'feeds', read: feeds.length, skipped: sources.length - feeds.length }));
  if (feeds.length === 0) throw new Error('aucun flux RSS/Atom lisible dans le profil');

  const input = [
    `day: ${ctx.day}`,
    `since: ${ctx.since}`,
    `max_items: ${ctx.profile.max_items}`,
    `topics: ${JSON.stringify(ctx.profile.topics)}`,
    `notes: ${JSON.stringify(ctx.profile.notes)}`,
    `starred_examples: ${JSON.stringify(ctx.starred_examples.map((s) => s.title))}`,
    `already_presented: ${JSON.stringify(ctx.already_presented.slice(0, 80).map((a) => a.url))}`,
    '',
    ...feeds,
  ].join('\n');

  const { text, inputTokens, outputTokens } = await summarize(env, {
    system: SYSTEM,
    input,
    maxTokens: 4000,
    maxInputChars: 110_000,
  });
  console.log(JSON.stringify({ job: 'news:cron', event: 'llm', inputTokens, outputTokens }));

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('réponse du modèle sans JSON');
  const raw = JSON.parse(text.slice(start, end + 1)) as { summary?: unknown; items?: unknown };

  // Tolérance : un article mal formé est écarté, pas tout le digest.
  const itemSchema = newsDigestInput.shape.items.element;
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems.flatMap((it) => {
    const o = (it ?? {}) as Record<string, unknown>;
    const ts = typeof o.published_at === 'string' ? Date.parse(o.published_at) : NaN;
    const r = itemSchema.safeParse({ ...o, published_at: Number.isFinite(ts) ? new Date(ts).toISOString() : null });
    return r.success ? [r.data] : [];
  });
  const parsed = newsDigestInput.safeParse({ day, summary: raw.summary, items });
  if (!parsed.success) throw new Error(`digest invalide: ${parsed.error.issues.slice(0, 5).map((i) => i.path.join('.')).join(', ')}`);
  console.log(JSON.stringify({ job: 'news:cron', event: 'parsed', proposed: rawItems.length, kept: items.length }));

  const model = `api:${env.CLAUDE_MODEL || 'claude-haiku-5-5'}`;
  const result = await persistDigest(env, db, parsed.data, model);
  console.log(JSON.stringify({ job: 'news:cron', event: 'saved', ...result }));
}
