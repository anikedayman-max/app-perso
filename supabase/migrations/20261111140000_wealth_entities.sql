-- Module "Patrimoine" : séparation perso / pro, zone géographique, nouvelles
-- catégories (or, matériel) et source "ibkr_flex" (compte IBKR relevé par le
-- worker via le Flex Web Service, sans passer par l'agent).

-- ---------------------------------------------------------------------------
-- wealth_accounts : entity (perso | pro) et zone (fr | ma | intl).
-- ---------------------------------------------------------------------------
alter table public.wealth_accounts
  add column entity text not null default 'perso' check (entity in ('perso', 'pro')),
  add column zone text not null default 'fr' check (zone in ('fr', 'ma', 'intl'));

-- Comptes déjà synchronisés : Qonto = société, IBKR (connecteur) = perso.
update public.wealth_accounts set entity = 'pro', zone = 'fr' where source = 'qonto';
update public.wealth_accounts set entity = 'perso', zone = 'intl' where source = 'ibkr';

alter table public.wealth_accounts drop constraint wealth_accounts_category_check;
alter table public.wealth_accounts add constraint wealth_accounts_category_check
  check (category in ('cash', 'livret', 'pea', 'cto', 'assurance_vie', 'crypto', 'immobilier', 'or', 'materiel', 'autre'));

alter table public.wealth_accounts drop constraint wealth_accounts_source_check;
alter table public.wealth_accounts add constraint wealth_accounts_source_check
  check (source in ('manual', 'ibkr', 'qonto', 'ibkr_flex'));

-- Le front peut reclasser n'importe quel compte (perso/pro, zone).
grant update (entity, zone) on public.wealth_accounts to authenticated;

create index on public.wealth_accounts (user_id, entity);

-- ---------------------------------------------------------------------------
-- wealth_goals : périmètre perso / pro (null = tout), catégories alignées.
-- ---------------------------------------------------------------------------
alter table public.wealth_goals
  add column entity text check (entity in ('perso', 'pro'));

alter table public.wealth_goals drop constraint wealth_goals_scope_check;
alter table public.wealth_goals add constraint wealth_goals_scope_check
  check (scope in ('cash', 'livret', 'pea', 'cto', 'assurance_vie', 'crypto', 'immobilier', 'or', 'materiel', 'autre'));
