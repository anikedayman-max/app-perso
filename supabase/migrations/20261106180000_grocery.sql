-- Module "Courses" : profil nutritionnel et liste de courses (écrits par le
-- front), menus de la semaine (écrits par le worker grocery, lus par le front).

-- Enseignes fréquentées. Contrainte CHECK plutôt qu'une table : 4 valeurs
-- stables, ajouter une enseigne = une migration d'une ligne.
-- 'any' = indifférent (n'importe quel magasin).

-- ---------------------------------------------------------------------------
-- grocery_profile : une ligne par utilisateur, éditée depuis le front
-- ---------------------------------------------------------------------------
create table public.grocery_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Objectif qualitatif ("plus de protéines, moins de transformé…")
  goal text not null default '' check (char_length(goal) <= 1000),
  -- Repères chiffrés indicatifs, optionnels
  kcal_target smallint check (kcal_target between 1200 and 5000),
  protein_g_target smallint check (protein_g_target between 30 and 400),
  training_days smallint not null default 3 check (training_days between 0 and 7),
  meals_per_day smallint not null default 3 check (meals_per_day between 2 and 6),
  dislikes text not null default '' check (char_length(dislikes) <= 500),
  -- Ce que tu achètes où ; c'est ce texte qui guide la répartition par magasin
  store_notes text not null default
    'Jardin du Val : fruits, légumes, herbes fraîches.
Lidl : protéines (skyr, fromage blanc, œufs, poulet, thon), féculents complets, oléagineux.
Aldi : laitiers, surgelés (légumes, poisson).
G20 : dépannage uniquement (pain, appoint).'
    check (char_length(store_notes) <= 2000),

  unique (user_id)
);

alter table public.grocery_profile enable row level security;

create policy "grocery_profile owner read" on public.grocery_profile
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "grocery_profile owner write" on public.grocery_profile
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.grocery_profile from anon, authenticated;
grant select, insert, update on public.grocery_profile to authenticated;

create trigger grocery_profile_updated_at before update on public.grocery_profile
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- grocery_meal_plans : menus de la semaine, écrits par le worker uniquement
-- ---------------------------------------------------------------------------
create table public.grocery_meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  week_start date not null, -- lundi
  summary text not null,
  -- [{ "day": "YYYY-MM-DD", "training": bool, "meals": [{ "slot", "title", "kcal", "protein_g" }] }]
  days jsonb not null default '[]'::jsonb,
  model text not null,

  unique (user_id, week_start)
);

alter table public.grocery_meal_plans enable row level security;

create policy "grocery_meal_plans owner read" on public.grocery_meal_plans
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.grocery_meal_plans from anon, authenticated;
grant select on public.grocery_meal_plans to authenticated;

-- ---------------------------------------------------------------------------
-- grocery_items : la liste. Écrite par le front (ajout, coche) ET par le
-- worker (articles issus du menu, source = 'plan').
-- ---------------------------------------------------------------------------
create table public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  name text not null check (char_length(name) between 1 and 120),
  quantity text check (char_length(quantity) <= 40),
  store text not null default 'any' check (store in ('lidl', 'aldi', 'jardin_du_val', 'g20', 'any')),
  category text not null default 'autre' check (category in
    ('fruits_legumes', 'proteines', 'laitiers', 'feculents', 'epicerie', 'surgeles', 'boissons', 'autre')),
  source text not null default 'manual' check (source in ('manual', 'plan')),
  meal_plan_id uuid references public.grocery_meal_plans (id) on delete set null,
  checked_at timestamptz
);

alter table public.grocery_items enable row level security;

create policy "grocery_items owner read" on public.grocery_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "grocery_items owner write" on public.grocery_items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.grocery_items from anon, authenticated;
grant select, insert, update, delete on public.grocery_items to authenticated;

create index on public.grocery_items (user_id, store, category);

create trigger grocery_items_updated_at before update on public.grocery_items
  for each row execute procedure extensions.moddatetime (updated_at);
