-- Module "Journée" : tâches (écrites par le front), événements Google
-- Calendar et plan Claude (écrits par le worker day, lus par le front).

create extension if not exists moddatetime schema extensions;

-- ---------------------------------------------------------------------------
-- day_tasks : lecture + écriture par le propriétaire
-- ---------------------------------------------------------------------------
create table public.day_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  title text not null check (char_length(title) between 1 and 200),
  notes text check (char_length(notes) <= 2000),
  priority smallint not null default 2 check (priority between 1 and 3), -- 1 = haute
  due_date date,
  estimate_min smallint check (estimate_min between 5 and 600),
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  done_at timestamptz,

  constraint day_tasks_schedule_pair check ((scheduled_start is null) = (scheduled_end is null)),
  constraint day_tasks_schedule_order check (scheduled_end > scheduled_start)
);

alter table public.day_tasks enable row level security;

create policy "day_tasks owner read" on public.day_tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "day_tasks owner write" on public.day_tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.day_tasks from anon, authenticated;
grant select, insert, update, delete on public.day_tasks to authenticated;

create index on public.day_tasks (user_id, due_date);

create trigger day_tasks_updated_at before update on public.day_tasks
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- day_events : copie de Google Calendar, écrite par le worker uniquement
-- ---------------------------------------------------------------------------
create table public.day_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  calendar_id text not null,
  google_event_id text not null,
  title text not null default '',
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,

  unique (user_id, calendar_id, google_event_id)
);

alter table public.day_events enable row level security;

create policy "day_events owner read" on public.day_events
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.day_events from anon, authenticated;
grant select on public.day_events to authenticated;

create index on public.day_events (user_id, starts_at);

create trigger day_events_updated_at before update on public.day_events
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- day_plans : un plan par jour, généré par Claude via le worker
-- ---------------------------------------------------------------------------
create table public.day_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  day date not null,
  summary text not null,
  -- [{ "start": "HH:MM", "end": "HH:MM", "task_id": uuid | null, "label": text }]
  blocks jsonb not null default '[]'::jsonb,
  unscheduled_task_ids jsonb not null default '[]'::jsonb,
  model text not null,

  unique (user_id, day)
);

alter table public.day_plans enable row level security;

create policy "day_plans owner read" on public.day_plans
  for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.day_plans from anon, authenticated;
grant select on public.day_plans to authenticated;
