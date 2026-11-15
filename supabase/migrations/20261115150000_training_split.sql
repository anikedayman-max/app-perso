-- Module "Sport" : organisation de la semaine choisie par l'utilisateur
-- (auto, full body, haut / bas, push-pull-legs). Lue par le planificateur
-- local (packages/shared/src/training-planner.ts) et par l'agent hebdomadaire.
alter table public.training_profile
  add column split text not null default 'auto'
  check (split in ('auto', 'full', 'upper_lower', 'ppl'));
