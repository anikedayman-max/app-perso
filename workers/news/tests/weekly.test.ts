import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { lastCompleteNewsWeek, zonedTimeToUtc } from '@perso/shared';
import { groupArticles, synthesizeWeek, validateWeeklySynthesis, weeklyDigestJob } from '../src/weekly';
import worker from '../src/index';
import type { Env } from '../src/env';
const env: Env = { SUPABASE_URL: 'https://db.example.org', SUPABASE_SECRET_KEY: 'test', OWNER_USER_ID: '00000000-0000-4000-8000-000000000001', TIMEZONE: 'Europe/Paris', ANTHROPIC_API_KEY: '', ALLOWED_ORIGINS: 'https://hub.example.org' };
const db = () => createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const a = (url = 'https://source.example.org/1', title = 'Acme releases Atlas 2 model') => ({ title, url, summary: 'Acme releases Atlas 2 with support for image input.', source: 'Acme', published_at: '2026-12-17T10:00:00Z' });
const story = (ids = [0]) => ({ title: 'Un modèle multimodal', summary: 'Acme publie un modèle acceptant des images.', impact: '', category: 'Modèles', availability: 'Disponible', article_ids: ids });
let published: Record<string, unknown>[], releases: Record<string, unknown>[];
let complete: boolean, claim: boolean, missing: boolean, saveFailure: boolean, wrongOwner: boolean, lostLease: boolean;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-21T08:00:00Z'), toFake: ['Date'] });
  published = []; releases = []; complete = false; claim = true; missing = false; saveFailure = false; wrongOwner = false; lostLease = false;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init), url = new URL(req.url);
    expect(url.hostname).toBe('db.example.org');
    if (url.pathname.endsWith('/user')) return Response.json({ id: wrongOwner ? 'other' : env.OWNER_USER_ID });
    if (url.pathname.endsWith('/news_claim_weekly')) return Response.json(claim);
    expect(url.searchParams.get('user_id')).not.toBeNull();
    if (req.method === 'DELETE') return Response.json(null);
    if (url.pathname.endsWith('/news_weekly_digests')) {
      if (req.method === 'GET') return Response.json(complete ? { completed_at: '2026-12-21T07:00:00Z' } : null);
      const body = await req.json() as Record<string, unknown>;
      expect(url.searchParams.get('run_id')).toMatch(/^eq\./);
      if ('completed_at' in body) {
        expect(url.searchParams.get('completed_at')).toBe('is.null');
        if (saveFailure) return Response.json({ message: 'failed' }, { status: 500 });
        published.push(body); return Response.json(lostLease ? [] : [{ id: 'saved' }]);
      }
      releases.push(body); return Response.json(null);
    }
    if (url.pathname.endsWith('/news_items') || url.pathname.endsWith('/news_collected_articles')) {
      expect(url.searchParams.getAll('published_at')).toEqual(['gte.2026-12-13T23:00:00.000Z', 'lt.2026-12-20T23:00:00.000Z']);
      return Response.json(missing ? [] : [a()]);
    }
    throw new Error('unexpected ' + req.method + ' ' + url.pathname);
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('weekly calendar and grouping', () => {
  it('uses the last complete Paris week across years and Sunday midnight', () => {
    expect(lastCompleteNewsWeek(new Date('2027-01-03T23:01:00Z'))).toEqual({ start: '2026-12-28', end: '2027-01-03', until: '2027-01-04' });
    expect(lastCompleteNewsWeek(new Date('2027-01-03T22:59:00Z')).start).toBe('2026-12-21');
  });
  it('keeps publication windows correct through summer time changes', () => {
    const week = lastCompleteNewsWeek(new Date('2026-03-30T06:00:00Z'));
    expect((zonedTimeToUtc(week.until, '00:00', 'Europe/Paris').getTime() - zonedTimeToUtc(week.start, '00:00', 'Europe/Paris').getTime()) / 3600000).toBe(167);
  });
  it('groups matching announcements but keeps different versions and events apart', () => {
    expect(groupArticles([a(), a('https://other.org/2', 'Acme releases the Atlas 2 model'), a('https://other.org/3', 'Acme releases Atlas 3 model'), a('https://other.org/4', 'Acme changes Atlas 2 pricing')]).map((g) => g.length)).toEqual([2, 1, 1]);
  });
});
describe('sourced weekly synthesis', () => {
  it('attaches URLs, dates and publishers from stored evidence', () => {
    expect(validateWeeklySynthesis({ stories: [{ ...story(), sources: [{ url: 'https://invented.org' }] }] }, [a()])[0]?.sources).toEqual([{ title: a().title, url: a().url, source: a().source, published_at: a().published_at }]);
  });
  it('rejects invented indices, reused articles and titles without excerpts', () => {
    for (const stories of [[story([9])], [story(), story()], [story([0, 0])]]) expect(() => validateWeeklySynthesis({ stories }, [a()])).toThrow();
    expect(() => validateWeeklySynthesis({ stories: [story()] }, [{ ...a(), summary: a().title }])).toThrow();
  });
  it('supports multiple sources for one event and parsed model responses', async () => {
    const AI = { run: vi.fn().mockResolvedValue({ response: { stories: [story([0, 1])] } }) } as unknown as Ai;
    const result = await synthesizeWeek({ ...env, AI }, [a(), { ...a('https://analysis.org/2'), source: 'Analysis' }]);
    expect(result.stories[0]?.sources).toHaveLength(2); expect(result.model).toContain(':weekly');
  });
  it('falls back to labelled original excerpts when AI hallucinates references', async () => {
    const AI = { run: async () => ({ response: { stories: [story([999])] } }) } as unknown as Ai;
    const result = await synthesizeWeek({ ...env, AI }, [a()]);
    expect(result.model).toBe('rss:extractive:weekly'); expect(result.stories[0]?.summary).toBe(a().summary);
  });
});
describe('weekly job and publication', () => {
  it('combines and deduplicates daily and raw articles before atomic publication', async () => {
    expect(await weeklyDigestJob(env, db())).toMatchObject({ status: 'updated', day: '2026-12-14' });
    expect(published[0]).toMatchObject({ article_count: 1, source_count: 1, run_id: null }); expect(releases).toHaveLength(0);
  });
  it('does not regenerate a published week or race an existing lease', async () => {
    complete = true; expect((await weeklyDigestJob(env, db())).status).toBe('current');
    complete = false; claim = false; expect((await weeklyDigestJob(env, db())).status).toBe('cooldown'); expect(published).toHaveLength(0);
  });
  it('does not publish an empty week and releases its lease for retry', async () => {
    missing = true; await expect(weeklyDigestJob(env, db())).rejects.toThrow('no_weekly_articles');
    expect(published).toHaveLength(0); expect(releases[0]).toMatchObject({ run_id: null, last_error: expect.any(String) });
  });
  it('releases the lease after database failure or loss of ownership', async () => {
    saveFailure = true; await expect(weeklyDigestJob(env, db())).rejects.toThrow('weekly_publish_failed');
    saveFailure = false; lostLease = true; await expect(weeklyDigestJob(env, db())).rejects.toThrow('weekly_publish_failed'); expect(releases).toHaveLength(2);
  });
  it('protects weekly refresh with owner authentication and CORS', async () => {
    const request = (headers: Record<string, string>) => new Request('https://worker.org/refresh/weekly', { method: 'POST', headers });
    expect((await worker.fetch(request({}), env, {} as ExecutionContext)).status).toBe(401);
    expect((await worker.fetch(request({ origin: 'https://evil.org' }), env, {} as ExecutionContext)).status).toBe(403);
    wrongOwner = true; expect((await worker.fetch(request({ authorization: 'Bearer test' }), env, {} as ExecutionContext)).status).toBe(401);
    wrongOwner = false; const response = await worker.fetch(request({ authorization: 'Bearer test', origin: 'https://hub.example.org' }), env, {} as ExecutionContext);
    expect(response.status).toBe(200); expect(response.headers.get('access-control-allow-origin')).toBe('https://hub.example.org');
  });
});
