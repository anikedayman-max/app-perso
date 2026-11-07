-- Module "Nutrition" : profil et cibles, catalogue d'aliments (Ciqual,
-- Open Food Facts, aliments perso), journal alimentaire, pesées et résultats
-- d'analyse photo. Tables écrites par le front (journal, profil, pesées,
-- aliments perso) sauf nutrition_scans (worker nutrition) et le seed Ciqual
-- (scripts/seed-ciqual.mjs).

create extension if not exists moddatetime schema extensions;
create extension if not exists pg_trgm schema extensions;
create extension if not exists unaccent schema extensions;

-- ---------------------------------------------------------------------------
-- Normalisation de texte pour la recherche : minuscules, sans accents
-- ("Pâtes" -> "pates"). unaccent() n'est pas immutable (son dictionnaire peut
-- changer), d'où ce wrapper avec dictionnaire explicite : il peut alimenter
-- une colonne générée. Dans public (et non private) car la colonne générée
-- l'exécute avec les droits de l'utilisateur qui insère.
-- ---------------------------------------------------------------------------
create or replace function public.nutrition_normalize(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, '')))
$$;

revoke all on function public.nutrition_normalize(text) from public, anon;
grant execute on function public.nutrition_normalize(text) to authenticated;

-- ---------------------------------------------------------------------------
-- nutrition_profile : une ligne par utilisateur. Les cibles (kcal, macros)
-- sont calculées dans le front à partir de ces champs ; rien n'est stocké en
-- double. Les champs physiques restent null tant que le profil n'est pas
-- rempli (écran Bienvenue).
-- ---------------------------------------------------------------------------
create table public.nutrition_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  sex text check (sex in ('homme', 'femme')),
  birth_year smallint check (birth_year between 1920 and 2015),
  height_cm smallint check (height_cm between 120 and 230),
  activity text not null default 'leger'
    check (activity in ('sedentaire', 'leger', 'actif', 'tres_actif', 'extreme')),
  goal text not null default 'maintenir' check (goal in ('perdre', 'maintenir', 'prendre')),
  -- Rythme visé, en kg par semaine (ignoré si goal = 'maintenir')
  rate_kg_week numeric(3, 2) not null default 0.5 check (rate_kg_week between 0 and 1),
  -- Remplace la cible calculée quand il est renseigné. Mêmes bornes que
  -- grocery_profile.kcal_target.
  kcal_override smallint check (kcal_override between 1200 and 5000),
  protein_g_kg numeric(3, 1) not null default 1.6 check (protein_g_kg between 0.8 and 3),
  fat_pct smallint not null default 30 check (fat_pct between 15 and 45),

  unique (user_id)
);

alter table public.nutrition_profile enable row level security;

create policy "nutrition_profile owner read" on public.nutrition_profile
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "nutrition_profile owner write" on public.nutrition_profile
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.nutrition_profile from anon, authenticated;
grant select, insert, update on public.nutrition_profile to authenticated;

create trigger nutrition_profile_updated_at before update on public.nutrition_profile
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- nutrition_foods : catalogue, valeurs pour 100 g.
--   ciqual : seed (scripts/seed-ciqual.mjs), source_ref = alim_code
--   off    : worker nutrition (code-barres), source_ref = EAN
--   custom : saisi dans le front, source_ref null
--   ai     : estimation d'une photo gardée comme aliment réutilisable
-- Un nutriment inconnu reste null (≠ 0). kcal est obligatoire : un aliment
-- sans énergie ne sert à rien dans un journal.
-- ---------------------------------------------------------------------------
create table public.nutrition_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  source text not null check (source in ('ciqual', 'off', 'custom', 'ai')),
  source_ref text check (char_length(source_ref) <= 32),
  name text not null check (char_length(name) between 1 and 200),
  brand text check (char_length(brand) <= 120),
  category text check (char_length(category) <= 120),
  kcal numeric(6, 1) not null check (kcal between 0 and 900),
  protein_g numeric(5, 1) check (protein_g between 0 and 100),
  carbs_g numeric(5, 1) check (carbs_g between 0 and 100),
  fat_g numeric(5, 1) check (fat_g between 0 and 100),
  fiber_g numeric(5, 1) check (fiber_g between 0 and 100),
  sugar_g numeric(5, 1) check (sugar_g between 0 and 100),
  salt_g numeric(5, 2) check (salt_g between 0 and 100),
  -- Portion usuelle : "1 yaourt" = 125 g
  serving_g numeric(6, 1) check (serving_g > 0 and serving_g <= 2000),
  serving_label text check (char_length(serving_label) <= 40),
  is_favorite boolean not null default false,
  search_text text generated always as (public.nutrition_normalize(name || ' ' || coalesce(brand, ''))) stored,

  -- NULLS DISTINCT (défaut) : plusieurs aliments perso sans source_ref.
  unique (user_id, source, source_ref)
);

alter table public.nutrition_foods enable row level security;

create policy "nutrition_foods owner read" on public.nutrition_foods
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "nutrition_foods owner write" on public.nutrition_foods
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.nutrition_foods from anon, authenticated;
grant select, insert, update, delete on public.nutrition_foods to authenticated;

create index on public.nutrition_foods using gin (search_text extensions.gin_trgm_ops);
create index on public.nutrition_foods (user_id, is_favorite) where is_favorite;

create trigger nutrition_foods_updated_at before update on public.nutrition_foods
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- nutrition_entries : le journal, une ligne par aliment mangé. id généré côté
-- client (comme training_sessions) : un ajout rejoué après coupure réseau ne
-- crée pas de doublon. Nom et valeurs sont figés à l'ajout : corriger un
-- aliment du catalogue ne réécrit pas l'historique.
-- ---------------------------------------------------------------------------
create table public.nutrition_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  day date not null,
  meal text not null check (meal in ('petit_dej', 'dejeuner', 'diner', 'collation')),
  -- null : aliment supprimé du catalogue, ou entrée issue d'une photo
  food_id uuid references public.nutrition_foods (id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  quantity_g numeric(6, 1) not null check (quantity_g > 0 and quantity_g <= 5000),
  kcal numeric(7, 1) not null check (kcal >= 0),
  protein_g numeric(6, 1) check (protein_g >= 0),
  carbs_g numeric(6, 1) check (carbs_g >= 0),
  fat_g numeric(6, 1) check (fat_g >= 0)
);

alter table public.nutrition_entries enable row level security;

create policy "nutrition_entries owner read" on public.nutrition_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "nutrition_entries owner write" on public.nutrition_entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.nutrition_entries from anon, authenticated;
grant select, insert, update, delete on public.nutrition_entries to authenticated;

create index on public.nutrition_entries (user_id, day);
create index on public.nutrition_entries (food_id);

create trigger nutrition_entries_updated_at before update on public.nutrition_entries
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- nutrition_weights : une pesée par jour (la dernière saisie l'emporte).
-- ---------------------------------------------------------------------------
create table public.nutrition_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  day date not null,
  weight_kg numeric(5, 2) not null check (weight_kg between 25 and 350),

  unique (user_id, day)
);

alter table public.nutrition_weights enable row level security;

create policy "nutrition_weights owner read" on public.nutrition_weights
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "nutrition_weights owner write" on public.nutrition_weights
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.nutrition_weights from anon, authenticated;
grant select, insert, update, delete on public.nutrition_weights to authenticated;

create trigger nutrition_weights_updated_at before update on public.nutrition_weights
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- nutrition_scans : estimation d'une photo de repas, écrite par le worker
-- nutrition. Le front ne fait que valider ou rejeter (colonne status) puis
-- crée lui-même les nutrition_entries. La photo n'est jamais stockée.
-- ---------------------------------------------------------------------------
create table public.nutrition_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  day date not null,
  meal text not null check (meal in ('petit_dej', 'dejeuner', 'diner', 'collation')),
  -- [{ name, quantity_g, kcal, protein_g, carbs_g, fat_g, confidence }]
  -- Validé par Zod (packages/shared/src/nutrition.ts) côté worker.
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  note text check (char_length(note) <= 500),
  model text not null,
  status text not null default 'propose' check (status in ('propose', 'valide', 'rejete'))
);

alter table public.nutrition_scans enable row level security;

create policy "nutrition_scans owner read" on public.nutrition_scans
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "nutrition_scans owner update" on public.nutrition_scans
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "nutrition_scans owner delete" on public.nutrition_scans
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.nutrition_scans from anon, authenticated;
grant select, delete on public.nutrition_scans to authenticated;
-- Le front ne réécrit pas l'estimation, il ne change que son statut.
grant update (status) on public.nutrition_scans to authenticated;

create index on public.nutrition_scans (user_id, created_at desc);

create trigger nutrition_scans_updated_at before update on public.nutrition_scans
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- nutrition_search(q) : recherche tolérante (accents, casse, fautes légères),
-- appelée en RPC par le front. security invoker : la RLS de nutrition_foods
-- s'applique. Chaque mot doit apparaître, sinon on retombe sur la similarité
-- trigramme (fautes de frappe). Favoris d'abord, puis les noms qui
-- commencent par la requête, puis les plus proches et les plus courts.
-- ---------------------------------------------------------------------------
create or replace function public.nutrition_search(q text, max_results integer default 30)
returns setof public.nutrition_foods
language sql
stable
security invoker
set search_path = ''
as $$
  with n as (
    select btrim(regexp_replace(public.nutrition_normalize(q), '[%_\\\s]+', ' ', 'g')) as q
  )
  select f.*
  from public.nutrition_foods f, n
  where char_length(n.q) >= 2
    and (
      not exists (
        select 1
        from unnest(string_to_array(n.q, ' ')) as w
        where f.search_text not like '%' || w || '%'
      )
      or extensions.word_similarity(n.q, f.search_text) >= 0.5
    )
  order by
    f.is_favorite desc,
    (f.search_text like n.q || '%') desc,
    extensions.word_similarity(n.q, f.search_text) desc,
    char_length(f.name)
  limit least(greatest(coalesce(max_results, 30), 1), 100)
$$;

revoke all on function public.nutrition_search(text, integer) from public, anon;
grant execute on function public.nutrition_search(text, integer) to authenticated;
