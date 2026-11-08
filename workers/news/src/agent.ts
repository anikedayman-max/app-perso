import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_NEWS_PROFILE,
  addDays,
  newsDigestInput,
  newsProfile,
  zonedToday,
  type NewsDigestInput,
  type NewsProfileInput,
} from '@perso/shared';
import type { Env } from './env';

/**
 * Endpoints de l'agent quotidien « veille IA » (tâche planifiée Claude, sur
 * l'abonnement). Périmètre du jeton : lire le profil de veille et les URL
 * déjà présentées, déposer le digest du jour. Rien d'autre.
 */

const RECENT_DAYS = 30;

/** Normalise une URL pour la déduplication (suivi utm_*, fragment, slash final). */
export function normalizeNewsUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) {
      if (/^(utm_|ref$|ref_src$|fbclid$|gclid$)/i.test(k)) u.searchParams.delete(k);
    }
    u.hostname = u.hostname.toLowerCase();
    let s = u.toString();
    if (u.pathname !== '/' && s.endsWith('/') && !u.search) s = s.slice(0, -1);
    return s;
  } catch {
    return raw.trim();
  }
}

export async function loadProfile(env: Env, db: SupabaseClient): Promise<NewsProfileInput> {
  const { data, error } = await db.from('news_profile').select('*').eq('user_id', env.OWNER_USER_ID).maybeSingle();
  if (error) throw new Error(`lecture news_profile: ${error.message}`);
  if (!data) return DEFAULT_NEWS_PROFILE;
  const p = newsProfile.row.parse(data);
  return { topics: p.topics, sources: p.sources, max_items: p.max_items, notes: p.notes };
}

export async function agentContext(env: Env, db: SupabaseClient) {
  const day = zonedToday(env.TIMEZONE);
  const profile = await loadProfile(env, db);

  // Fenêtre : depuis le dernier digest (au plus 3 jours), sinon 48 h.
  const { data: last, error: e1 } = await db
    .from('news_digests')
    .select('day, created_at')
    .eq('user_id', env.OWNER_USER_ID)
    .lt('day', day)
    .order('day', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (e1) throw new Error(`lecture news_digests: ${e1.message}`);
  const floor = Date.now() - 3 * 86_400_000;
  const since = new Date(Math.max(last ? Date.parse(last.created_at as string) : Date.now() - 2 * 86_400_000, floor)).toISOString();

  const { data: recent, error: e2 } = await db
    .from('news_items')
    .select('url, title')
    .eq('user_id', env.OWNER_USER_ID)
    .gte('day', addDays(day, -RECENT_DAYS))
    .order('day', { ascending: false })
    .limit(400);
  if (e2) throw new Error(`lecture news_items: ${e2.message}`);

  // Ce que le lecteur a mis en favori : signal de ce qui l'intéresse.
  const { data: starred, error: e3 } = await db
    .from('news_items')
    .select('title, tags')
    .eq('user_id', env.OWNER_USER_ID)
    .eq('starred', true)
    .order('day', { ascending: false })
    .limit(20);
  if (e3) throw new Error(`lecture favoris: ${e3.message}`);

  return {
    day,
    since,
    profile,
    already_presented: (recent ?? []).map((r) => ({ url: r.url as string, title: r.title as string })),
    starred_examples: (starred ?? []).map((s) => ({ title: s.title as string, tags: s.tags as string[] })),
  };
}

export async function agentPutDigest(env: Env, db: SupabaseClient, body: unknown) {
  const parsed = newsDigestInput.safeParse(body);
  if (!parsed.success) throw new Error(`invalid: ${JSON.stringify(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })))}`);
  return persistDigest(env, db, parsed.data, 'agent:claude');
}

/** Écrit un digest validé (agent planifié ou cron). Rejouable sans effet de bord. */
export async function persistDigest(env: Env, db: SupabaseClient, input: NewsDigestInput, model: string) {
  const day = input.day ?? zonedToday(env.TIMEZONE);
  const profile = await loadProfile(env, db);

  // Doublons dans la charge utile, puis plafond du profil (ordre de l'agent).
  const seen = new Set<string>();
  const items = input.items
    .map((it) => ({ ...it, url: normalizeNewsUrl(it.url) }))
    .filter((it) => (seen.has(it.url) ? false : (seen.add(it.url), true)))
    .slice(0, profile.max_items);

  const { data: digest, error: e1 } = await db
    .from('news_digests')
    .upsert(
      { user_id: env.OWNER_USER_ID, day, summary: input.summary, item_count: items.length, model },
      { onConflict: 'user_id,day' },
    )
    .select('id')
    .single();
  if (e1) throw new Error(`écriture news_digests: ${e1.message}`);

  let inserted = 0;
  if (items.length > 0) {
    // ignoreDuplicates : un article déjà présenté garde son jour, son état lu
    // et son favori. Le rejeu du même digest est donc sans effet de bord.
    const { data: rows, error: e2 } = await db
      .from('news_items')
      .upsert(
        items.map((it) => ({
          user_id: env.OWNER_USER_ID,
          digest_id: digest.id,
          day,
          title: it.title,
          url: it.url,
          source: it.source,
          published_at: it.published_at ?? null,
          summary: it.summary,
          why: it.why,
          tags: it.tags,
          importance: it.importance,
        })),
        { onConflict: 'user_id,url', ignoreDuplicates: true },
      )
      .select('id');
    if (e2) throw new Error(`écriture news_items: ${e2.message}`);
    inserted = rows?.length ?? 0;
  }

  // item_count = articles réellement rattachés à ce digest (doublons exclus).
  const { count, error: e3 } = await db
    .from('news_items')
    .select('id', { count: 'exact', head: true })
    .eq('digest_id', digest.id);
  if (e3) throw new Error(`comptage news_items: ${e3.message}`);
  await db.from('news_digests').update({ item_count: count ?? 0 }).eq('id', digest.id);

  const purged = await purge(env, db, day);
  return { day, received: input.items.length, inserted, skipped_duplicates: items.length - inserted, item_count: count ?? 0, purged };
}

/** Rétention (CLAUDE.md §8, 500 Mo) : les favoris restent, digest_id passe à null. */
async function purge(env: Env, db: SupabaseClient, day: string) {
  const days = Number(env.RETENTION_DAYS ?? 90);
  if (!Number.isFinite(days) || days < 7) return 0;
  const before = addDays(day, -days);
  const { data, error } = await db
    .from('news_items')
    .delete()
    .eq('user_id', env.OWNER_USER_ID)
    .eq('starred', false)
    .lt('day', before)
    .select('id');
  if (error) throw new Error(`purge news_items: ${error.message}`);
  const { error: e2 } = await db.from('news_digests').delete().eq('user_id', env.OWNER_USER_ID).lt('day', before);
  if (e2) throw new Error(`purge news_digests: ${e2.message}`);
  return data?.length ?? 0;
}
