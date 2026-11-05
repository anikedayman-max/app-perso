-- Modèle de table (CLAUDE.md §5). Copier dans une migration :
--   supabase migration new <prefixe>_<nom>
-- puis remplacer <prefixe>_<nom> et les colonnes métier.

create table public.<prefixe>_<nom> (
  id uuid primary key default gen_random_uuid(),
  -- default auth.uid() : un insert depuis le front n'a pas à le fournir.
  -- Depuis un worker (clé secrète), auth.uid() est null -> l'insert échoue
  -- si user_id est oublié. Échec bruyant plutôt que ligne orpheline.
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()

  -- colonnes métier ici
);

-- Redondant avec le trigger de la baseline, mais explicite à la relecture.
alter table public.<prefixe>_<nom> enable row level security;

-- Lecture seule par défaut (CLAUDE.md §2). (select auth.uid()) : évalué une
-- fois par requête au lieu d'une fois par ligne.
create policy "<prefixe>_<nom> owner read"
  on public.<prefixe>_<nom> for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Droits explicites : Supabase accorde TOUT par défaut à authenticated, y
-- compris TRUNCATE, que la RLS ne filtre pas. On repart de zéro.
revoke all on public.<prefixe>_<nom> from anon, authenticated;
grant select on public.<prefixe>_<nom> to authenticated;

create index on public.<prefixe>_<nom> (user_id, created_at desc);

-- Module qui ÉCRIT depuis le front : ajouter
--   create policy "... owner write" on public.<prefixe>_<nom>
--     for all to authenticated
--     using ((select auth.uid()) = user_id)
--     with check ((select auth.uid()) = user_id);
--   grant insert, update, delete on public.<prefixe>_<nom> to authenticated;
-- + colonne updated_at et trigger :
--   create trigger <nom>_updated_at before update on public.<prefixe>_<nom>
--     for each row execute procedure extensions.moddatetime (updated_at);
