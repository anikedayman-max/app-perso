-- Collected excerpts are independent of the daily editorial selection.
create table public.news_collected_articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  url text not null,
  title text not null,
  source text not null,
  published_at timestamptz not null,
  summary text not null,
  unique(user_id, url)
);
create index on public.news_collected_articles(user_id, published_at desc);
alter table public.news_collected_articles enable row level security;
-- Raw collection is worker-only; readers receive the sourced bulletin.
revoke all on public.news_collected_articles from anon, authenticated;
grant all on public.news_collected_articles to service_role;

create table public.news_weekly_digests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  week_start date not null,
  week_end date not null check (week_end = week_start + 6),
  summary text not null default '',
  stories jsonb not null default '[]' check (jsonb_typeof(stories) = 'array' and jsonb_array_length(stories) <= 8),
  model text not null default '',
  article_count integer not null default 0 check (article_count >= 0),
  source_count integer not null default 0 check (source_count >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  run_id uuid,
  last_error text,
  unique(user_id, week_start)
);
create index on public.news_weekly_digests(user_id, week_start desc);
alter table public.news_weekly_digests enable row level security;
create policy "news_weekly_digests owner read" on public.news_weekly_digests
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.news_weekly_digests from anon, authenticated;
grant select on public.news_weekly_digests to authenticated;
grant all on public.news_weekly_digests to service_role;

-- A crashed run can be retried; a published week is immutable.
create function public.news_claim_weekly(p_user_id uuid, p_week_start date, p_run_id uuid)
returns boolean language plpgsql set search_path = '' as $$
declare claimed uuid;
begin
  if extract(isodow from p_week_start) <> 1 then raise exception 'week must start on Monday'; end if;
  insert into public.news_weekly_digests(user_id, week_start, week_end, run_id)
    values(p_user_id, p_week_start, p_week_start + 6, p_run_id)
  on conflict(user_id, week_start) do update
    set run_id = excluded.run_id, started_at = now(), last_error = null
    where news_weekly_digests.completed_at is null and
      ((news_weekly_digests.run_id is null and news_weekly_digests.started_at < now() - interval '2 minutes')
       or news_weekly_digests.started_at < now() - interval '5 minutes')
  returning run_id into claimed;
  return claimed is not null;
end;
$$;
revoke all on function public.news_claim_weekly(uuid, date, uuid) from public, anon, authenticated;
grant execute on function public.news_claim_weekly(uuid, date, uuid) to service_role;

create table public.news_source_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  url text not null,
  source text not null,
  status text not null check (status in ('ok', 'unsupported', 'error')),
  checked_at timestamptz not null default now(),
  last_success_at timestamptz,
  item_count integer not null default 0 check (item_count >= 0),
  unique(user_id, url)
);
alter table public.news_source_status enable row level security;
create policy "news_source_status owner read" on public.news_source_status
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.news_source_status from anon, authenticated;
grant select on public.news_source_status to authenticated;
grant all on public.news_source_status to service_role;
create function public.news_source_success() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'ok' then new.last_success_at := new.checked_at;
  elsif tg_op = 'UPDATE' then new.last_success_at := old.last_success_at;
  else new.last_success_at := null;
  end if;
  return new;
end;
$$;
revoke all on function public.news_source_success() from public, anon, authenticated;
create trigger news_source_success before insert or update on public.news_source_status
  for each row execute function public.news_source_success();
