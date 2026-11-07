-- Module "Sport" : profil d'entraînement et journal des séances (écrits par
-- le front), programme de la semaine (écrit par le front -- planificateur
-- local -- ou par le worker training pour l'agent hebdomadaire).

-- ---------------------------------------------------------------------------
-- training_profile : une ligne par utilisateur
-- ---------------------------------------------------------------------------
create table public.training_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  goal text not null default 'muscle' check (goal in ('force', 'muscle', 'seche', 'forme')),
  level text not null default 'intermediaire' check (level in ('debutant', 'intermediaire', 'avance')),
  days_per_week smallint not null default 3 check (days_per_week between 2 and 6),
  session_min smallint not null default 60 check (session_min between 20 and 120),
  location text not null default 'salle' check (location in ('salle', 'maison')),
  -- Matériel disponible à la maison (ignoré en salle). Valeurs : catalogue
  -- packages/shared/src/training-exercises.ts (EQUIPMENT).
  equipment text[] not null default '{}' check (
    equipment <@ array['barre', 'halteres', 'banc', 'barre_traction', 'poulie', 'kettlebell', 'barres_paralleles', 'elastique']
  ),
  -- 0 = lundi
  preferred_days smallint[] not null default '{}' check (preferred_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  notes text not null default '' check (char_length(notes) <= 1000),

  unique (user_id)
);

alter table public.training_profile enable row level security;

create policy "training_profile owner read" on public.training_profile
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "training_profile owner write" on public.training_profile
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.training_profile from anon, authenticated;
grant select, insert, update on public.training_profile to authenticated;

create trigger training_profile_updated_at before update on public.training_profile
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- training_programs : programme d'une semaine
-- ---------------------------------------------------------------------------
create table public.training_programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  week_start date not null, -- lundi
  summary text not null,
  coach_note text check (char_length(coach_note) <= 1200),
  deload boolean not null default false,
  -- [{ day, kind, title, focus, est_min, blocks: [{ type, title, rounds?, items: [{ ex, sets, reps, time_s, rest_s }] }] }]
  -- Validé par Zod (packages/shared/src/training.ts) côté front et worker.
  days jsonb not null default '[]'::jsonb check (jsonb_typeof(days) = 'array'),
  model text not null,

  unique (user_id, week_start)
);

alter table public.training_programs enable row level security;

create policy "training_programs owner read" on public.training_programs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "training_programs owner write" on public.training_programs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.training_programs from anon, authenticated;
grant select, insert, update, delete on public.training_programs to authenticated;

-- ---------------------------------------------------------------------------
-- training_sessions : journal. id généré côté client (uuid) : la séance en
-- cours est upsertée à chaque série, un rejeu après coupure réseau ne crée
-- pas de doublon.
-- ---------------------------------------------------------------------------
create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  day date not null,
  week_start date not null,
  title text not null check (char_length(title) <= 60),
  kind text not null check (kind in ('strength', 'circuit', 'mobility', 'rest')),
  started_at timestamptz not null,
  finished_at timestamptz,
  duration_s integer not null default 0 check (duration_s >= 0),
  -- [{ ex, target: { reps, time_s, kg }, sets: [{ reps, kg, time_s, rpe, at }] }]
  entries jsonb not null default '[]'::jsonb check (jsonb_typeof(entries) = 'array'),
  feeling smallint check (feeling between 1 and 5),
  notes text not null default '' check (char_length(notes) <= 1000)
);

alter table public.training_sessions enable row level security;

create policy "training_sessions owner read" on public.training_sessions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "training_sessions owner write" on public.training_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.training_sessions from anon, authenticated;
grant select, insert, update, delete on public.training_sessions to authenticated;

create index on public.training_sessions (user_id, started_at desc);

create trigger training_sessions_updated_at before update on public.training_sessions
  for each row execute procedure extensions.moddatetime (updated_at);
