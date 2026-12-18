-- Correspondances persistantes. Aucun fichier ni image n'est conservé.
create table public.wealth_import_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  account_id uuid not null references public.wealth_accounts on delete cascade,
  origin text not null check (origin in ('csv','capture')),
  label text not null check (length(label) between 1 and 160),
  entity text not null check (entity in ('perso','pro')),
  zone text not null check (zone in ('fr','ma','intl')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  unique(user_id, origin, label, entity, zone, currency)
);
alter table public.wealth_import_links enable row level security;
create policy wealth_import_links_owner on public.wealth_import_links for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.wealth_accounts a where a.id = account_id and a.user_id = (select auth.uid())
      and a.source = 'manual' and not a.archived and a.entity = wealth_import_links.entity and a.zone = wealth_import_links.zone
  ));
revoke all on public.wealth_import_links from public, anon, authenticated;
grant select,insert,update,delete on public.wealth_import_links to authenticated;
create index wealth_links_account on public.wealth_import_links(account_id);

-- Les comptes et soldes créés ensemble sont validés dans la même transaction.
-- SECURITY INVOKER conserve les restrictions RLS et les privilèges des tables.
create function public.wealth_apply_import(entries jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  item jsonb;
  dest public.wealth_accounts%rowtype;
  acc uuid;
  day date;
  seen uuid[] := '{}';
  amount numeric;
  src_rate numeric;
  dst_rate numeric;
  dest_amount numeric;
  eur_amount numeric;
begin
  if auth.uid() is null or jsonb_typeof(entries) is distinct from 'array' or jsonb_array_length(entries) not between 1 and 500 then
    raise exception 'Lot de soldes invalide';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  for item in select value from jsonb_array_elements(entries) loop
    acc := (item->>'account_id')::uuid;
    if acc is null or acc = any(seen) then raise exception 'Compte absent ou en double'; end if;
    seen := array_append(seen, acc);
    day := (item->>'as_of')::date;
    if day is null or day not between current_date - 1 and current_date + 1 then raise exception 'Date du lot à vérifier'; end if;
    if item->>'create_name' is not null then
      if exists (select 1 from public.wealth_accounts a where a.user_id = auth.uid() and a.id <> acc
        and not a.archived and a.entity = item->>'entity' and a.zone = item->>'zone'
        and a.currency = item->>'currency'
        and (item->>'institution' is null or lower(coalesce(a.institution,'')) = lower(item->>'institution'))
        and lower(trim(a.name)) = lower(trim(item->>'create_name'))) then
        raise exception 'Un compte porte déjà ce nom. Actualise les correspondances.';
      end if;
      insert into public.wealth_accounts(id, name, institution, category, entity, zone, currency, source)
        values (acc, trim(item->>'create_name'), item->>'institution', item->>'category', item->>'entity', item->>'zone', item->>'currency', 'manual')
        on conflict (id) do nothing;
    end if;
    select * into dest from public.wealth_accounts a where a.id=acc and a.user_id=auth.uid()
      and a.source='manual' and not a.archived for update;
    if not found or dest.currency is distinct from item->>'currency' or dest.entity is distinct from item->>'entity'
      or dest.zone is distinct from item->>'zone' then raise exception 'Compte modifié ou indisponible. Recharge la page.'; end if;
    if item->>'create_name' is not null and item->>'without_balance' = 'true' then continue; end if;
    amount := (item->>'amount')::numeric;
    src_rate := case when item->>'input_currency' = 'EUR' then 1 else (item->>'input_rate')::numeric end;
    dst_rate := case when dest.currency = 'EUR' then 1 else (item->>'account_rate')::numeric end;
    if amount is null or abs(amount) >= 1e12 or amount <> round(amount,2) or src_rate is null or dst_rate is null
      or src_rate not between 0.000001 and 1000000 or dst_rate not between 0.000001 and 1000000
      or coalesce(item->>'input_currency','') !~ '^[A-Z]{3}$'
      or (item->>'input_currency' = dest.currency and src_rate <> dst_rate) then raise exception 'Solde ou taux invalide'; end if;
    dest_amount := round(amount * dst_rate / src_rate, 2);
    eur_amount := round(amount / src_rate, 2);
    if abs(dest_amount - (item->>'value')::numeric) > 0.01 or abs(eur_amount - (item->>'value_eur')::numeric) > 0.01 then
      raise exception 'Conversion incohérente';
    end if;
    insert into public.wealth_snapshots(account_id,as_of,value,value_eur) values(acc,day,dest_amount,eur_amount)
      on conflict (account_id,as_of) do update set value=excluded.value,value_eur=excluded.value_eur;
    if item->>'label' is not null then
      insert into public.wealth_import_links(account_id, origin, label, entity, zone, currency)
        values(acc,item->>'origin',item->>'label',dest.entity,dest.zone,item->>'input_currency')
        on conflict (user_id,origin,label,entity,zone,currency) do update set account_id=excluded.account_id;
    end if;
  end loop;
end
$$;
revoke all on function public.wealth_apply_import(jsonb) from public, anon;
grant execute on function public.wealth_apply_import(jsonb) to authenticated;
