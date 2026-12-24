-- Run only against an empty disposable database after the bootstrap/auth setup
-- and supabase/migrations/20261224070000_news_weekly.sql, never production.
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002') on conflict do nothing;

do $$
declare
  owner_id uuid := '00000000-0000-4000-8000-000000000001';
  first_run uuid := '00000000-0000-4000-8000-000000000010';
  next_run uuid := '00000000-0000-4000-8000-000000000011';
  changed integer;
begin
  if not public.news_claim_weekly(owner_id, '2026-12-14', first_run) then raise exception 'first claim failed'; end if;
  if public.news_claim_weekly(owner_id, '2026-12-14', next_run) then raise exception 'double claim'; end if;
  update public.news_weekly_digests set started_at = now() - interval '6 minutes' where user_id = owner_id;
  if not public.news_claim_weekly(owner_id, '2026-12-14', next_run) then raise exception 'expired lease not reclaimed'; end if;
  update public.news_weekly_digests set summary = 'stale writer' where user_id = owner_id and run_id = first_run;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'stale run overwrote lease'; end if;
  update public.news_weekly_digests set completed_at = now(), run_id = null, summary = 'Published', stories = '[]'
    where user_id = owner_id and run_id = next_run and completed_at is null;
  if public.news_claim_weekly(owner_id, '2026-12-14', first_run) then raise exception 'completed week reopened'; end if;
  if has_function_privilege('authenticated', 'public.news_claim_weekly(uuid,date,uuid)', 'execute') then raise exception 'authenticated can claim'; end if;
  if has_function_privilege('anon', 'public.news_claim_weekly(uuid,date,uuid)', 'execute') then raise exception 'anon can claim'; end if;
  begin
    perform public.news_claim_weekly(owner_id, '2026-12-15', first_run);
    raise exception 'Tuesday accepted';
  exception when raise_exception then
    if sqlerrm = 'Tuesday accepted' then raise; end if;
  end;
  -- First failed run is released; immediate retry is throttled, then allowed.
  perform public.news_claim_weekly(owner_id, '2026-12-21', first_run);
  update public.news_weekly_digests set run_id = null where user_id = owner_id and week_start = '2026-12-21';
  if public.news_claim_weekly(owner_id, '2026-12-21', next_run) then raise exception 'cooldown bypassed'; end if;
  update public.news_weekly_digests set started_at = now() - interval '3 minutes' where user_id = owner_id and week_start = '2026-12-21';
  if not public.news_claim_weekly(owner_id, '2026-12-21', next_run) then raise exception 'released run not retried'; end if;
  insert into public.news_source_status(user_id, url, source, status, checked_at)
    values(owner_id, 'https://example.org/feed', 'Source', 'ok', '2026-12-21T07:00:00Z');
  update public.news_source_status set status = 'error', checked_at = '2026-12-22T07:00:00Z' where user_id = owner_id;
  if (select last_success_at from public.news_source_status where user_id = owner_id) <> '2026-12-21T07:00:00Z'::timestamptz then raise exception 'last successful collection lost'; end if;
  insert into public.news_collected_articles(user_id, url, title, source, published_at, summary)
    values(owner_id, 'https://example.org/article', 'Title', 'Source', now(), 'Excerpt');
end;
$$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists(select 1 from public.news_source_status) then raise exception 'source status leaked'; end if;
  if exists(select 1 from public.news_weekly_digests) then raise exception 'other owner leaked'; end if;
  begin
    perform 1 from public.news_collected_articles;
    raise exception 'raw archive visible';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.news_weekly_digests set summary = 'tampered';
    raise exception 'reader can write';
  exception when insufficient_privilege then null;
  end;
end; $$;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $$ begin
  if (select count(*) from public.news_weekly_digests) <> 2 then raise exception 'owner cannot read own weeks'; end if;
end; $$;
reset role;
select 'weekly lease, expiry, retry, immutable publication, grants and RLS: OK' as checks;
