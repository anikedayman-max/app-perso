-- Module "Patrimoine" : objectifs (montant cible à une date). Écrits par le
-- front. scope = null : patrimoine net entier ; sinon une catégorie de comptes.

create table public.wealth_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  name text not null check (char_length(name) between 1 and 80),
  target_eur numeric(14, 2) not null check (target_eur > 0),
  target_date date not null,
  scope text check (scope in ('cash', 'livret', 'pea', 'cto', 'assurance_vie', 'crypto', 'immobilier', 'autre')),
  -- Rendement annuel supposé (0.04 = 4 %) pour le calcul de l'effort mensuel.
  expected_return numeric(5, 4) not null default 0 check (expected_return between -0.5 and 0.5)
);

alter table public.wealth_goals enable row level security;

create policy "wealth_goals owner read" on public.wealth_goals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "wealth_goals owner write" on public.wealth_goals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.wealth_goals from anon, authenticated;
grant select, insert, update, delete on public.wealth_goals to authenticated;

create trigger wealth_goals_updated_at before update on public.wealth_goals
  for each row execute procedure extensions.moddatetime (updated_at);

create index on public.wealth_goals (user_id, target_date);
