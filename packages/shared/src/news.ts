import { z } from 'zod';
import { defineTable } from './base';

const isoTs = z.iso.datetime({ offset: true });
const httpUrl = z
  .string()
  .max(2000)
  .refine((u) => /^https?:\/\//i.test(u), { message: 'URL http(s) attendue' });

export const newsSource = z.object({
  name: z.string().trim().min(1).max(60),
  url: httpUrl,
});
export type NewsSource = z.infer<typeof newsSource>;

// --------------------------------------------------------------- tables

export const newsProfile = defineTable({
  updated_at: isoTs,
  topics: z.array(z.string().trim().min(1).max(120)).max(15),
  sources: z.array(newsSource).max(25),
  max_items: z.number().int().min(3).max(25),
  /** Consignes libres lues par l'agent (ton, sujets à écarter…). */
  notes: z.string().max(1000),
});
export type NewsProfile = z.infer<typeof newsProfile.row>;
export type NewsProfileInput = Pick<NewsProfile, 'topics' | 'sources' | 'max_items' | 'notes'>;

export const newsDigests = defineTable({
  updated_at: isoTs,
  day: z.iso.date(),
  summary: z.string().min(1).max(2000),
  item_count: z.number().int().min(0),
  model: z.string(),
});
export type NewsDigest = z.infer<typeof newsDigests.row>;

export const newsItems = defineTable({
  digest_id: z.uuid().nullable(),
  day: z.iso.date(),
  title: z.string(),
  url: z.string(),
  source: z.string(),
  published_at: isoTs.nullable(),
  summary: z.string(),
  why: z.string(),
  tags: z.array(z.string()),
  importance: z.number().int().min(1).max(3),
  read_at: isoTs.nullable(),
  starred: z.boolean(),
});
export type NewsItem = z.infer<typeof newsItems.row>;

export const newsRefreshState = z.object({
  started_at: isoTs,
  completed_at: isoTs.nullable(),
  run_id: z.uuid().nullable(),
  last_error: z.string().nullable(),
});

// --------------------------------------------------------------- agent

/** Charge utile déposée par l'agent planifié (PUT /agent/digest). */
export const newsDigestInput = z.object({
  day: z.iso.date().optional(),
  summary: z.string().trim().min(1).max(2000),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(300),
        url: httpUrl,
        source: z.string().trim().min(1).max(100),
        published_at: z.iso.datetime({ offset: true }).nullable().optional(),
        summary: z.string().trim().min(1).max(800),
        why: z.string().trim().max(400).default(''),
        tags: z.array(z.string().trim().min(1).max(30)).max(5).default([]),
        importance: z.number().int().min(1).max(3).default(2),
      }),
    )
    .max(25),
});
export type NewsDigestInput = z.infer<typeof newsDigestInput>;

// --------------------------------------------------------------- défauts

/**
 * Profil servi tant qu'aucune ligne news_profile n'existe. Modifiable depuis
 * l'onglet Réglages du module. Préférer des flux RSS/Atom : le cron du worker
 * ne lit que ceux-là (Anthropic n'en publie pas : seul l'agent planifié le lit).
 */
export const DEFAULT_NEWS_PROFILE: NewsProfileInput = {
  topics: [
    'Nouveaux modèles et sorties (Anthropic, OpenAI, Google, Mistral, Meta)',
    'Agents, outils et pratiques pour développeurs (Claude Code, MCP, RAG)',
    'Sécurité de l’IA : prompt injection, fuite de données, red teaming',
    'IA générative image, audio et vidéo',
    'Recherche, modèles ouverts et applications concrètes',
    'Réglementation et souveraineté (AI Act, CNIL, cloud de confiance)',
  ],
  sources: [
    { name: 'Anthropic', url: 'https://www.anthropic.com/news' },
    { name: 'OpenAI', url: 'https://openai.com/news/rss.xml' },
    { name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml' },
    { name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml' },
    { name: 'Simon Willison', url: 'https://simonwillison.net/atom/everything/' },
    { name: 'Import AI', url: 'https://importai.substack.com/feed' },
    { name: 'Hacker News (IA)', url: 'https://hnrss.org/newest?q=LLM+OR+Claude+OR+OpenAI&points=150' },
  ],
  max_items: 10,
  notes: '',
};
