-- Run ONLY against an empty disposable database; the production migrations
-- are loaded between this bootstrap and assertions by the test command.
create schema auth;
create schema extensions;
create role anon;
create role authenticated;
create role service_role bypassrls;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
create extension moddatetime schema extensions;
grant usage on schema public, auth to authenticated, service_role;
alter default privileges in schema public grant all on tables to service_role;
\ir ../../../supabase/migrations/20261108150000_news.sql
\ir ../sql/20261111190000_news_reliability.sql

insert into auth.users values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');

do $$
declare owner_id uuid := '00000000-0000-4000-8000-000000000001'; result jsonb;
  payload jsonb := '[{"title":"SDK","url":"https://example.com/sdk","source":"Source","published_at":"2026-11-11T08:00:00Z","summary":"Un vrai extrait.","tags":["Agents"],"importance":2}]';
begin
  result := public.news_publish_digest(owner_id, '2026-11-11', 'Premier bulletin', 'rss:extractive', payload);
  if result->>'item_count' <> '1' then raise exception 'wrong count %', result; end if;
  update public.news_items set starred = true, read_at = now() where user_id = owner_id;
  result := public.news_publish_digest(owner_id, '2026-11-11', 'Ne doit pas remplacer', 'rss:extractive', '[]');
  if result->>'current' <> 'true' then raise exception 'replay not idempotent'; end if;
  if (select summary from public.news_digests where user_id = owner_id and day = '2026-11-11') <> 'Premier bulletin' then raise exception 'replay overwrote summary'; end if;
  if not (select starred and read_at is not null from public.news_items where user_id = owner_id) then raise exception 'read/starred lost'; end if;
  -- Fail after the digest insert, prove its transaction is rolled back.
  begin
    perform public.news_publish_digest(owner_id, '2026-11-12', 'Rollback', 'rss:extractive', '[{"title":"Bad","url":"https://example.com/bad","source":"Source","summary":"","importance":2}]');
    raise exception 'constraint failure expected';
  exception when check_violation then null;
  end;
  if exists (select 1 from public.news_digests where user_id = owner_id and day = '2026-11-12') then raise exception 'partial digest survived'; end if;
  result := public.news_publish_digest(owner_id, '2026-11-12', 'Retry', 'rss:extractive', payload);
  if result->>'item_count' <> '0' then raise exception 'URL duplicated across days'; end if;
  if not public.news_claim_refresh(owner_id, '00000000-0000-4000-8000-000000000010') then raise exception 'claim failed'; end if;
  if public.news_claim_refresh(owner_id, '00000000-0000-4000-8000-000000000011') then raise exception 'double claim'; end if;
  update public.news_refresh_state set started_at = now() - interval '6 minutes' where user_id = owner_id;
  if not public.news_claim_refresh(owner_id, '00000000-0000-4000-8000-000000000012') then raise exception 'expired lease not reclaimed'; end if;
  if has_function_privilege('authenticated', 'public.news_publish_digest(uuid,date,text,text,jsonb)', 'execute') then raise exception 'public write RPC'; end if;
  if has_function_privilege('anon', 'public.news_claim_refresh(uuid,uuid)', 'execute') then raise exception 'public claim RPC'; end if;
end;
$$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists (select 1 from public.news_digests) or exists (select 1 from public.news_refresh_state) then raise exception 'RLS leaked another owner data'; end if;
end; $$;
reset role;
select 'atomic publication, rollback, replay, deduplication, lease and RLS: OK' as checks;
