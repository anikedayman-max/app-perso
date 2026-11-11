-- Module "Patrimoine" : comptes, valeurs datées (snapshots) et lignes
-- détenues. Comptes manuels et leurs valeurs : écrits par le front (RLS).
-- Comptes IBKR / Qonto, leurs valeurs et toutes les lignes (wealth_holdings) :
-- écrits par le worker wealth (/agent/snapshot), alimenté par une tâche
-- planifiée Claude en lecture seule sur les connecteurs (CLAUDE.md §2).
-- Montants en numeric : jamais de float pour de l'argent.

create extension if not exists moddatetime schema extensions;

-- ---------------------------------------------------------------------------
-- wealth_accounts : un compte (livret, PEA, compte IBKR, compte Qonto…).
-- external_ref : identifiant côté source (ex. U1234567 pour IBKR), null pour
-- un compte manuel. Unique par source : l'agent upserte dessus.
-- ---------------------------------------------------------------------------
create table public.wealth_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  name text not null check (char_length(name) between 1 and 80),
  institution text check (char_length(institution) <= 80),
  category text not null check (category in ('cash', 'livret', 'pea', 'cto', 'assurance_vie', 'crypto', 'immobilier', 'autre')),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  source text not null default 'manual' check (source in ('manual', 'ibkr', 'qonto')),
  external_ref text check (char_length(external_ref) <= 120),
  archived boolean not null default false,

  check ((source = 'manual') = (external_ref is null)),
  unique (user_id, source, external_ref)
);

alter table public.wealth_accounts enable row level security;

create policy "wealth_accounts owner read" on public.wealth_accounts
  for select to authenticated using ((select auth.uid()) = user_id);
-- Création / suppression : comptes manuels seulement (un compte synchronisé
-- supprimé serait recréé par le worker au passage suivant).
create policy "wealth_accounts owner insert manual" on public.wealth_accounts
  for insert to authenticated
  with check ((select auth.uid()) = user_id and source = 'manual');
create policy "wealth_accounts owner delete manual" on public.wealth_accounts
  for delete to authenticated
  using ((select auth.uid()) = user_id and source = 'manual');
-- Modification : tout compte, mais seulement les colonnes accordées plus bas
-- (archiver un compte IBKR clôturé, corriger sa catégorie). source et
-- external_ref restent intouchables depuis le front.
create policy "wealth_accounts owner update" on public.wealth_accounts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.wealth_accounts from anon, authenticated;
grant select, insert, delete on public.wealth_accounts to authenticated;
grant update (name, institution, category, archived) on public.wealth_accounts to authenticated;

create trigger wealth_accounts_updated_at before update on public.wealth_accounts
  for each row execute procedure extensions.moddatetime (updated_at);

create index on public.wealth_accounts (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- wealth_snapshots : valeur d'un compte à une date. Une par compte et par
-- jour (la dernière saisie l'emporte). value = devise du compte,
-- value_eur = contre-valeur en euros, base de tous les totaux.
-- ---------------------------------------------------------------------------
create table public.wealth_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  account_id uuid not null references public.wealth_accounts (id) on delete cascade,
  as_of date not null,
  value numeric(14, 2) not null,
  value_eur numeric(14, 2) not null,

  unique (account_id, as_of)
);

alter table public.wealth_snapshots enable row level security;

create policy "wealth_snapshots owner read" on public.wealth_snapshots
  for select to authenticated using ((select auth.uid()) = user_id);
-- Écriture front limitée aux comptes manuels de l'utilisateur.
create policy "wealth_snapshots owner write manual" on public.wealth_snapshots
  for all to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (select 1 from public.wealth_accounts a where a.id = account_id and a.user_id = (select auth.uid()) and a.source = 'manual')
  )
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.wealth_accounts a where a.id = account_id and a.user_id = (select auth.uid()) and a.source = 'manual')
  );

revoke all on public.wealth_snapshots from anon, authenticated;
grant select, insert, update, delete on public.wealth_snapshots to authenticated;

create trigger wealth_snapshots_updated_at before update on public.wealth_snapshots
  for each row execute procedure extensions.moddatetime (updated_at);

create index on public.wealth_snapshots (user_id, as_of);
create index on public.wealth_snapshots (account_id, as_of desc);

-- ---------------------------------------------------------------------------
-- wealth_holdings : lignes d'un compte à une date (titres IBKR). Écrites
-- uniquement par le worker : lecture seule côté front.
-- ---------------------------------------------------------------------------
create table public.wealth_holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  account_id uuid not null references public.wealth_accounts (id) on delete cascade,
  as_of date not null,
  symbol text not null check (char_length(symbol) between 1 and 40),
  name text check (char_length(name) <= 160),
  asset_class text not null check (asset_class in ('action', 'etf', 'obligation', 'fonds', 'option', 'crypto', 'cash', 'autre')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  quantity numeric(20, 6) not null,
  avg_cost numeric(20, 6),
  price numeric(20, 6) not null,
  value_eur numeric(14, 2) not null,

  unique (account_id, as_of, symbol)
);

alter table public.wealth_holdings enable row level security;

create policy "wealth_holdings owner read" on public.wealth_holdings
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.wealth_holdings from anon, authenticated;
grant select on public.wealth_holdings to authenticated;

create index on public.wealth_holdings (account_id, as_of desc);
