import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { summarizeFeeds } from '../src/brief';
import { buildDigest, cronDigest, validatedSynthesis } from '../src/cron';
import worker from '../src/index';
import type { Env } from '../src/env';

const owner = '00000000-0000-4000-8000-000000000001';
const env: Env = { SUPABASE_URL: 'https://db.example.com', SUPABASE_SECRET_KEY: 'test-key', OWNER_USER_ID: owner, TIMEZONE: 'Europe/Paris', ANTHROPIC_API_KEY: '', ALLOWED_ORIGINS: 'https://hub.example.com' };
const db = () => createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const feed = '<rss><channel><item><title>Un agent de développement</title><link>https://source.example.com/agent</link><pubDate>2026-11-11T08:00:00Z</pubDate><description>Un SDK permet de configurer les outils de cet agent.</description></item></channel></rss>';
let unavailable = false;
let current = false;
let hasExcerpts = false;
let updates: Record<string, unknown>[] = [];
let claimed = true;
let publishFailure = false;
let authOwner = owner;
let partialFailure = false;
let published: Record<string, unknown>[] = [];
let states: Record<string, unknown>[] = [];

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-11-11T09:00:00Z'), toFake: ['Date'] });
  hasExcerpts = false; updates = [];
  unavailable = false; partialFailure = false; current = false; claimed = true; publishFailure = false; authOwner = owner; published = []; states = [];
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname === 'api.anthropic.com') return Response.json({ error: 'credit unavailable' }, { status: 402 });
    if (url.hostname !== 'db.example.com') {
      if (partialFailure) {
        if (url.hostname === 'openai.com') return new Response('<rss><channel></channel></rss>');
        throw new Error('source temporarily offline');
      }
      return new Response(unavailable ? '<html>unavailable</html>' : feed);
    }
    if (url.pathname === '/auth/v1/user') return Response.json({ id: authOwner, aud: 'authenticated', role: 'authenticated' });
    if (url.pathname.endsWith('/news_claim_refresh')) return Response.json(claimed);
    if (url.pathname.endsWith('/news_publish_digest')) {
      if (publishFailure) return Response.json({ message: 'transaction aborted', code: '23514' }, { status: 400 });
      published.push(await req.json());
      return Response.json({ inserted: 1, item_count: 1, current: false });
    }
    if (url.pathname.endsWith('/news_refresh_state')) {
      if (req.method === 'GET') return Response.json({ run_id: null, started_at: '2026-11-11T09:00:00Z' });
      states.push(await req.json()); return Response.json(null);
    }
    if (req.method === 'DELETE') return Response.json([]);
    if (url.pathname.endsWith('/news_source_status')) return Response.json(null);
    if (url.pathname.endsWith('/news_collected_articles')) return Response.json(null);
    if (url.pathname.endsWith('/news_weekly_digests')) return Response.json({ completed_at: '2026-11-09T06:00:00Z' });
    if (url.pathname.endsWith('/news_profile')) return Response.json(null);
    if (url.pathname.endsWith('/news_digests')) {
      if (req.method === 'PATCH') {
        expect(url.searchParams.get('model')).toBe('eq.rss:extractive');
        expect(url.searchParams.get('id')).toBe('eq.existing');
        updates.push(await req.json());
        return Response.json(null);
      }
      return Response.json(current && url.searchParams.get('select')?.startsWith('id,') ?
        { id: 'existing', item_count: 1, model: hasExcerpts ? 'rss:extractive' : 'agent:claude' } : null);
    }
    if (url.pathname.endsWith('/news_items')) {
      if (hasExcerpts) {
        expect(req.method).toBe('GET');
        expect(url.searchParams.get('digest_id')).toBe('eq.existing');
        return Response.json([{ title: 'Actualité', url: 'https://example.com/article', source: 'Source', summary: 'Publication' }]);
      }
      return Response.json([]);
    }
    throw new Error(`unexpected database operation: ${req.method} ${url.pathname}`);
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('bulletin quotidien résilient', () => {
  it('publie sans clé payante, avec les extraits réels des sources', async () => {
    const result = await cronDigest(env, db());
    expect(result.status).toBe('updated');
    expect(published).toHaveLength(1);
    expect(published[0]).toMatchObject({ p_model: 'rss:extractive', p_day: '2026-11-11', p_items: [expect.objectContaining({ summary: 'Un SDK permet de configurer les outils de cet agent.' })] });
    expect(states.at(-1)).toMatchObject({ run_id: null, last_error: null });
  });
  it('conserve un bulletin utile lorsque le LLM échoue', async () => {
    const result = await buildDigest({ ...env, ANTHROPIC_API_KEY: 'fake-api-key' }, db());
    expect(result.model).toBe('rss:extractive');
    expect(result.digest.items).toHaveLength(1);
  });
  it('ne publie pas un faux bulletin vide quand toutes les sources échouent', async () => {
    unavailable = true;
    await expect(cronDigest(env, db())).rejects.toThrow('no_readable_feeds');
    expect(published).toEqual([]);
    expect(states.at(-1)?.last_error).toContain('échoué');
  });
  it('retente une collecte partiellement en panne plutôt que publier un bulletin vide définitif', async () => {
    partialFailure = true;
    await expect(cronDigest(env, db())).rejects.toThrow('incomplete_collection');
    expect(published).toEqual([]);
  });
  it('ne relance pas la génération pour un bulletin déjà publié ou une réservation active', async () => {
    current = true;
    expect((await cronDigest(env, db())).status).toBe('current');
    current = false; claimed = false;
    expect((await cronDigest(env, db())).status).toBe('cooldown');
    expect(published).toEqual([]);
  });
  it('libère sa réservation et expose une erreur utile si la transaction échoue', async () => {
    publishFailure = true;
    await expect(cronDigest(env, db())).rejects.toThrow('publication news');
    expect(states.at(-1)).toMatchObject({ run_id: null, last_error: expect.stringContaining('échoué') });
  });
  it('rejette une synthèse qui ajoute un lien absent des sources', async () => {
    const { digest } = await buildDigest(env, db());
    expect(() => validatedSynthesis(JSON.stringify({ summary: 'Une annonce inventée', items: [{ ...digest.items[0], url: 'https://invented.example.com/' }] }), '2026-11-11', digest.items, 10)).toThrow('ungrounded');
  });
});

describe('actualisation authentifiée', () => {
  const request = (headers: Record<string, string> = {}, method = 'POST') => new Request('https://news.example.com/refresh', { method, headers });
  it('refuse une origine inconnue, un jeton absent et un compte autre que le propriétaire', async () => {
    expect((await worker.fetch(request({ origin: 'https://evil.example.com' }), env, {} as ExecutionContext)).status).toBe(403);
    expect((await worker.fetch(request(), env, {} as ExecutionContext)).status).toBe(401);
    authOwner = '00000000-0000-4000-8000-000000000002';
    expect((await worker.fetch(request({ authorization: 'Bearer test' }), env, {} as ExecutionContext)).status).toBe(401);
    expect(published).toEqual([]);
  });
  it('autorise le propriétaire et renvoie le CORS seulement pour le hub autorisé', async () => {
    const response = await worker.fetch(request({ origin: 'https://hub.example.com', authorization: 'Bearer test' }), env, {} as ExecutionContext);
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('https://hub.example.com');
    expect(await response.json()).toMatchObject({ status: 'updated' });
  });
});

describe('relance et résumé du matin', () => {
  it('le déclencheur attend 7 h puis publie une seule fois par jour', async () => {
    const scheduled = () => worker.scheduled({ cron: '0 * * * *' } as ScheduledController, env, {} as ExecutionContext);
    vi.setSystemTime(new Date('2026-11-11T05:00:00Z'));
    await scheduled();
    expect(published).toHaveLength(0);
    vi.setSystemTime(new Date('2026-11-11T06:00:00Z'));
    unavailable = true;
    await expect(scheduled()).rejects.toThrow('no_readable_feeds');
    unavailable = false;
    vi.setSystemTime(new Date('2026-11-11T09:00:00Z'));
    await scheduled();
    current = true;
    vi.setSystemTime(new Date('2026-11-11T10:00:00Z'));
    await scheduled();
    expect(published).toHaveLength(1);
  });

  it('utilise Workers AI sans clé Claude et rattache chaque phrase à son article réel', async () => {
    const response = JSON.stringify({ summary: 'Un SDK facilite la configuration.', items: [{ id: 0, summary: 'Les outils sont configurables.', url: 'https://invented.example.com' }] });
    const run = vi.fn().mockResolvedValue({ response });
    const { digest, model } = await buildDigest({ ...env, AI: { run } as unknown as Ai }, db());
    expect(model).toContain('@cf/');
    expect(digest.items[0]).toMatchObject({ summary: 'Les outils sont configurables.', url: 'https://source.example.com/agent', importance: 3 });
    expect(JSON.stringify(run.mock.calls)).not.toContain('source.example.com');
  });

  it('accepte une réponse Workers AI déjà décodée et complète uniquement le résumé des extraits', async () => {
    current = true;
    hasExcerpts = true;
    const response = { summary: 'Le SDK apporte de nouveaux outils.', items: [{ id: 0, summary: 'Ajout d’outils.' }] };
    const AI = { run: async () => ({ response }) } as unknown as Ai;
    expect((await cronDigest({ ...env, AI }, db())).status).toBe('updated');
    expect(updates).toEqual([{ summary: '• Source — Ajout d’outils.', model: expect.stringContaining('@cf/') }]);
    expect(published).toEqual([]);
    expect(states.at(-1)).toMatchObject({ run_id: null, last_error: null });
  });

  it('écarte les titres sans extrait et conserve les références après filtrage', async () => {
    const run = vi.fn().mockResolvedValue({ response: { summary: 'Un SDK est disponible.', items: [{ id: 0, summary: 'Sortie du SDK.' }] } });
    const AI = { run } as unknown as Ai;
    const base = { title: 'Titre seul', url: 'https://example.org/1', summary: 'Titre seul', source: 'Source', why: '', tags: [], importance: 2 };
    const complete = { ...base, title: 'SDK', summary: 'Release of the SDK', url: 'https://example.org/2' };
    const digest = await summarizeFeeds(AI, '2026-11-11', [base, complete], 5);
    expect(digest.items[0]?.url).toBe(complete.url);
    expect(JSON.stringify(run.mock.calls)).not.toContain('Titre seul');
  });

  it('résume trois faits distincts avec des sources vérifiées et sans répéter une annonce', async () => {
    const articles = ['A', 'A', 'B', 'C', 'D', 'E'].map((source, i) => ({
      title: 'Annonce ' + i, summary: 'Extrait ' + i, source, url: 'https://example.org/' + i, tags: [], why: '', importance: 2,
    }));
    const items = ['SDK publié.', 'Autre texte.', 'SDK publié !', 'Service ouvert.', 'Mise à jour.'].map((summary, id) => ({ id, summary }));
    const AI = { run: async () => ({ response: { items } }) } as unknown as Ai;
    const digest = await summarizeFeeds(AI, '2026-11-11', articles, 5);
    expect(digest.summary.split('\n')).toEqual(['• A — SDK publié.', '• C — Service ouvert.', '• D — Mise à jour.']);
  });

  it('revient aux extraits si une référence ne correspond à aucun article', async () => {
    const response = JSON.stringify({ summary: 'Inventé', items: [{ id: 1, summary: 'Info' }] });
    const { digest, model } = await buildDigest({ ...env, AI: { run: async () => ({ response }) } as unknown as Ai }, db());
    expect(model).toBe('rss:extractive');
    expect(digest.summary).not.toContain('Inventé');
  });
});
