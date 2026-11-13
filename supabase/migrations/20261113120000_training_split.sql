-- Module "Sport" : choix de l'organisation de la semaine (programme).
-- auto = comportement historique (choisi d'après l'objectif et le nombre de
-- jours) ; les autres valeurs sont imposées par l'utilisateur dans son profil.
alter table public.training_profile
  add column split text not null default 'auto'
    check (split in ('auto', 'full_body', 'upper_lower', 'ppl', 'split_muscle'));
