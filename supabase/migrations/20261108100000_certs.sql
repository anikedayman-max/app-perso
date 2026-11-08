-- Module "Certifs" (CertSprint) : progression de la préparation aux
-- certifications. Le contenu (leçons, questions, cartes) n'est PAS en base :
-- il est versionné dans packages/certs-content et livré avec la PWA.
--
-- Toutes ces tables sont écrites par le front, y compris hors ligne via la
-- file locale du module (apps/hub/src/modules/certs/outbox.ts) : chaque
-- écriture est rejouable sans effet de bord (id client, upsert, ou insert
-- ignoré s'il existe déjà).

create extension if not exists moddatetime schema extensions;

-- ---------------------------------------------------------------------------
-- Dernière écriture gagnante (CLAUDE.md §7) sur l'horloge du client :
-- changed_at est l'instant de l'action sur l'appareil, pas celui de l'envoi.
-- Une écriture faite hors ligne puis rejouée tard ne doit pas écraser une
-- écriture plus récente faite entre-temps depuis un autre appareil.
-- ---------------------------------------------------------------------------
create or replace function public.cert_keep_latest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.changed_at < old.changed_at then
    return old;
  end if;
  return new;
end
$$;

revoke all on function public.cert_keep_latest() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- cert_settings : une ligne par utilisateur
-- ---------------------------------------------------------------------------
create table public.cert_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),

  -- Dossier de packages/certs-content/content/certs/ (sc-500, ccar-f…)
  active_cert_id text not null check (active_cert_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  content_mode text not null default 'fr' check (content_mode in ('fr', 'en', 'bilingual')),

  unique (user_id)
);

alter table public.cert_settings enable row level security;

create policy "cert_settings owner read" on public.cert_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cert_settings owner write" on public.cert_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cert_settings from anon, authenticated;
grant select, insert, update on public.cert_settings to authenticated;

create trigger cert_settings_keep_latest before update on public.cert_settings
  for each row execute procedure public.cert_keep_latest();
create trigger cert_settings_updated_at before update on public.cert_settings
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- cert_lesson_progress : état d'une leçon. "seen" est posé à l'ouverture
-- (insert ignoré si une ligne existe : ne rétrograde jamais "mastered").
-- ---------------------------------------------------------------------------
create table public.cert_lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),

  cert_id text not null check (cert_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- Les ids de leçon sont uniques toutes certifs confondues (validé au build)
  lesson_id text not null check (char_length(lesson_id) between 1 and 100),
  status text not null check (status in ('seen', 'mastered', 'review')),

  unique (user_id, lesson_id)
);

alter table public.cert_lesson_progress enable row level security;

create policy "cert_lesson_progress owner read" on public.cert_lesson_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cert_lesson_progress owner write" on public.cert_lesson_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cert_lesson_progress from anon, authenticated;
grant select, insert, update on public.cert_lesson_progress to authenticated;

create trigger cert_lesson_progress_keep_latest before update on public.cert_lesson_progress
  for each row execute procedure public.cert_keep_latest();
create trigger cert_lesson_progress_updated_at before update on public.cert_lesson_progress
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- cert_flashcard_state : état SM-2 d'une carte ("<lessonId>:<cardId>")
-- ---------------------------------------------------------------------------
create table public.cert_flashcard_state (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),

  cert_id text not null check (cert_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  card_id text not null check (char_length(card_id) between 3 and 160),
  ease real not null check (ease between 1.3 and 2.5),
  interval_days integer not null check (interval_days between 0 and 36500),
  reps integer not null check (reps >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  due_at timestamptz not null,
  -- Première révision : alimente la limite de nouvelles cartes par jour
  first_review_at timestamptz not null,

  unique (user_id, card_id)
);

alter table public.cert_flashcard_state enable row level security;

create policy "cert_flashcard_state owner read" on public.cert_flashcard_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cert_flashcard_state owner write" on public.cert_flashcard_state
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cert_flashcard_state from anon, authenticated;
grant select, insert, update on public.cert_flashcard_state to authenticated;

create trigger cert_flashcard_state_keep_latest before update on public.cert_flashcard_state
  for each row execute procedure public.cert_keep_latest();
create trigger cert_flashcard_state_updated_at before update on public.cert_flashcard_state
  for each row execute procedure extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- cert_exam_attempts : examens blancs TERMINÉS. L'examen en cours vit dans
-- un brouillon local (minuteur et réponses survivent au rechargement) ; seul
-- le résultat est écrit. Rejeu : upsert sur l'id client.
-- ---------------------------------------------------------------------------
create table public.cert_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  cert_id text not null check (cert_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  question_ids text[] not null check (cardinality(question_ids) between 1 and 200),
  started_at timestamptz not null,
  finished_at timestamptz not null check (finished_at >= started_at),
  score smallint not null check (score between 0 and 1000)
);

alter table public.cert_exam_attempts enable row level security;

create policy "cert_exam_attempts owner read" on public.cert_exam_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cert_exam_attempts owner write" on public.cert_exam_attempts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.cert_exam_attempts from anon, authenticated;
grant select, insert, update on public.cert_exam_attempts to authenticated;

create index on public.cert_exam_attempts (user_id, cert_id, finished_at);

-- ---------------------------------------------------------------------------
-- cert_question_attempts : une réponse (entraînement ou examen). Journal en
-- ajout seul ; created_at est fourni par le client (heure de la réponse,
-- pas de l'envoi) car la maîtrise pondère les tentatives par récence.
-- skill_ids : toutes les compétences de la question, chacune voit la
-- tentative. cert_id lève l'ambiguïté des ids de compétence (D1.1.1 existe
-- dans chaque certif).
-- ---------------------------------------------------------------------------
create table public.cert_question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  cert_id text not null check (cert_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  question_id text not null check (char_length(question_id) between 1 and 100),
  skill_ids text[] not null check (cardinality(skill_ids) between 1 and 3),
  given_answer text[] not null,
  correct boolean not null,
  time_s integer not null check (time_s between 0 and 3600),
  confidence text check (confidence in ('sure', 'unsure', 'guess')),
  mode text not null check (mode in ('drill', 'exam')),
  exam_attempt_id uuid references public.cert_exam_attempts (id) on delete cascade,

  check ((mode = 'exam') = (exam_attempt_id is not null))
);

alter table public.cert_question_attempts enable row level security;

create policy "cert_question_attempts owner read" on public.cert_question_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cert_question_attempts owner insert" on public.cert_question_attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);

revoke all on public.cert_question_attempts from anon, authenticated;
grant select, insert on public.cert_question_attempts to authenticated;

create index on public.cert_question_attempts (user_id, cert_id, created_at desc);
create index on public.cert_question_attempts (exam_attempt_id) where exam_attempt_id is not null;
