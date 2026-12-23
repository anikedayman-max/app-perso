-- Daily publication is transactional. A failed item insert rolls back its digest.
-- Only the service role may claim or publish; the hub reads status through RLS.
create table public.news_refresh_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  run_id uuid,
  last_error text
);
alter table public.news_refresh_state enable row level security;
create policy "news_refresh_state owner read" on public.news_refresh_state
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.news_refresh_state from anon, authenticated;
grant select on public.news_refresh_state to authenticated;
grant all on public.news_refresh_state to service_role;

create function public.news_claim_refresh(p_user_id uuid, p_run_id uuid)
returns boolean language plpgsql set search_path = '' as $$
declare claimed uuid;
begin
  insert into public.news_refresh_state(user_id, run_id, started_at)
  values (p_user_id, p_run_id, now())
  on conflict (user_id) do update
    set run_id = excluded.run_id, started_at = now(), completed_at = null, last_error = null
    where (news_refresh_state.run_id is null and news_refresh_state.started_at < now() - interval '2 minutes')
       or news_refresh_state.started_at < now() - interval '5 minutes'
  returning run_id into claimed;
  return claimed is not null;
end;
$$;
revoke all on function public.news_claim_refresh(uuid, uuid) from public, anon, authenticated;
grant execute on function public.news_claim_refresh(uuid, uuid) to service_role;

create function public.news_publish_digest(p_user_id uuid, p_day date, p_summary text, p_model text, p_items jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare v_digest_id uuid; inserted_count integer; actual_count integer;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 25 then
    raise exception 'invalid news items';
  end if;
  insert into public.news_digests(user_id, day, summary, model, item_count)
    values (p_user_id, p_day, p_summary, p_model, 0)
    on conflict (user_id, day) do nothing returning id into v_digest_id;
  if v_digest_id is null then
    select d.id, d.item_count into v_digest_id, actual_count
      from public.news_digests d where d.user_id = p_user_id and d.day = p_day;
    return jsonb_build_object('inserted', 0, 'item_count', actual_count, 'current', true);
  end if;
  insert into public.news_items(user_id, digest_id, day, title, url, source, published_at, summary, why, tags, importance)
    select p_user_id, v_digest_id, p_day, i.title, i.url, i.source, i.published_at, i.summary,
      coalesce(i.why, ''), coalesce(i.tags, '{}'::text[]), coalesce(i.importance, 2)
    from jsonb_to_recordset(p_items) as i(title text, url text, source text, published_at timestamptz, summary text, why text, tags text[], importance smallint)
    on conflict (user_id, url) do nothing;
  get diagnostics inserted_count = row_count;
  select count(*) into actual_count from public.news_items i where i.digest_id = v_digest_id;
  update public.news_digests d set item_count = actual_count where d.id = v_digest_id;
  return jsonb_build_object('inserted', inserted_count, 'item_count', actual_count, 'current', false);
end;
$$;
revoke all on function public.news_publish_digest(uuid, date, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.news_publish_digest(uuid, date, text, text, jsonb) to service_role;
