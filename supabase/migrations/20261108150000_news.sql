-- Module "Veille IA" : un digest quotidien d'actualités IA.
-- Écrit par le worker news, alimenté par un agent planifié Claude (abonnement,
-- aucun crédit API, CLAUDE.md §2). Le front lit le digest, marque lu / favori,
-- et édite le profil de veille (sujets, sources, consignes).

-- ---------------------------------------------------------------------------
-- news_profile : une ligne par utilisateur, éditée depuis le hub. Absente =
-- le worker sert le profil par défaut (packages/shared/src/news.ts).
-- ---------------------------------------------------------------------------
create table public.news_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  topics text[] not null default '{}' check (cardinality(topics) <= 15),
  -- [{ "name": "...", "url": "https://..." }] -- validé par Zod côté front et worker
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) <= 25),
  max_items smallint not null default 10 check (max_items between 3 and 25),
  notes text not null default '' check (char_length(notes) <= 1000),

  unique (user_id)
);

alter table public.news_profile enable row level security;

create policy "news_profile owner read" on public.news_profile
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "news_profile owner write" on public.news_profile
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.news_profile from anon, authenticated;
grant select, insert, update on public.news_profile to authenticated;

create trigger news_profile_updated_at before update on public.news_profile
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- news_digests : un digest par jour (rejeu du même jour = mise à jour)
-- ---------------------------------------------------------------------------
create table public.news_digests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  day date not null,
  summary text not null check (char_length(summary) between 1 and 2000),
  item_count smallint not null default 0 check (item_count >= 0),
  model text not null default 'agent:claude',

  unique (user_id, day)
);

alter table public.news_digests enable row level security;

create policy "news_digests owner read" on public.news_digests
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.news_digests from anon, authenticated;
grant select on public.news_digests to authenticated;

create trigger news_digests_updated_at before update on public.news_digests
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- news_items : un article retenu. Unique par URL : un article déjà présenté
-- n'est jamais réinséré (son état lu / favori est conservé).
-- Le front ne peut modifier que read_at et starred (droits par colonne).
-- ---------------------------------------------------------------------------
create table public.news_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  -- set null : la purge des vieux digests ne supprime pas les favoris
  digest_id uuid references public.news_digests (id) on delete set null,
  day date not null,
  title text not null check (char_length(title) between 1 and 300),
  url text not null check (url ~ '^https?://' and char_length(url) <= 2000),
  source text not null check (char_length(source) between 1 and 100),
  published_at timestamptz,
  summary text not null check (char_length(summary) between 1 and 800),
  why text not null default '' check (char_length(why) <= 400),
  tags text[] not null default '{}' check (cardinality(tags) <= 5),
  importance smallint not null default 2 check (importance between 1 and 3),

  read_at timestamptz,
  starred boolean not null default false,

  unique (user_id, url)
);

alter table public.news_items enable row level security;

create policy "news_items owner read" on public.news_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "news_items owner update" on public.news_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.news_items from anon, authenticated;
grant select on public.news_items to authenticated;
grant update (read_at, starred) on public.news_items to authenticated;

create index on public.news_items (user_id, day desc);
create index on public.news_items (digest_id);
create index on public.news_items (user_id) where starred;
