-- Module "Piano" : profil, journal d'entraînement (écrits par le front),
-- programme de la semaine (écrit par le front -- planificateur local -- ou
-- par le worker piano pour l'agent hebdomadaire).
-- Aucun audio n'est stocké : les enregistrements Jam restent sur l'appareil.

-- ---------------------------------------------------------------------------
-- piano_profile : une ligne par utilisateur
-- ---------------------------------------------------------------------------
create table public.piano_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- 1 Fondation, 2 Couleur, 3 Virtuose
  level smallint not null default 2 check (level between 1 and 3),
  styles text[] not null default '{oriental,flamenco}' check (
    cardinality(styles) >= 1 and styles <@ array['oriental', 'flamenco', 'neoclassique']
  ),
  minutes_per_session smallint not null default 20 check (minutes_per_session between 10 and 90),
  days_per_week smallint not null default 5 check (days_per_week between 1 and 7),
  note_names text not null default 'solfege' check (note_names in ('solfege', 'lettres', 'aucun')),
  octave_free boolean not null default true,
  notes text not null default '' check (char_length(notes) <= 1000),

  unique (user_id)
);

alter table public.piano_profile enable row level security;

create policy "piano_profile owner read" on public.piano_profile
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "piano_profile owner write" on public.piano_profile
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.piano_profile from anon, authenticated;
grant select, insert, update on public.piano_profile to authenticated;

create trigger piano_profile_updated_at before update on public.piano_profile
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- piano_log : une ligne par exercice travaillé. Références = identifiants du
-- catalogue versionné (packages/shared/src/piano-content.ts), pas de FK.
-- ---------------------------------------------------------------------------
create table public.piano_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  day date not null,
  kind text not null check (kind in ('echo', 'jam', 'atelier')),
  ref text not null check (char_length(ref) between 1 and 60),
  score smallint check (score between 0 and 100),
  tempo_pct smallint check (tempo_pct between 25 and 150),
  duration_s integer not null default 0 check (duration_s between 0 and 14400)
);

alter table public.piano_log enable row level security;

create policy "piano_log owner read" on public.piano_log
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "piano_log owner write" on public.piano_log
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.piano_log from anon, authenticated;
grant select, insert, delete on public.piano_log to authenticated;

create index on public.piano_log (user_id, day desc);

-- ---------------------------------------------------------------------------
-- piano_plans : programme d'une semaine
-- ---------------------------------------------------------------------------
create table public.piano_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  week_start date not null, -- lundi
  theme text not null check (char_length(theme) <= 30),
  summary text not null check (char_length(summary) <= 600),
  coach_note text check (char_length(coach_note) <= 1200),
  -- [{ day, rest, title, items: [{ kind, ref, minutes, note? }] }]
  -- Validé par Zod (packages/shared/src/piano.ts) côté front et worker.
  days jsonb not null default '[]'::jsonb check (jsonb_typeof(days) = 'array'),
  model text not null,

  unique (user_id, week_start)
);

alter table public.piano_plans enable row level security;

create policy "piano_plans owner read" on public.piano_plans
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "piano_plans owner write" on public.piano_plans
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.piano_plans from anon, authenticated;
grant select, insert, update, delete on public.piano_plans to authenticated;
