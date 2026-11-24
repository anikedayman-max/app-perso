-- Module "Piano" v2 : nettoyage après le passage aux niveaux.
-- piano_plans ne contenait qu'un plan régénérable (règles locales) et le
-- worker de l'agent hebdomadaire n'a jamais été déployé.

drop table if exists public.piano_plans;

-- Champs du profil devenus inutiles (niveau auto-déclaré, jours par semaine,
-- notes destinées à l'agent hebdomadaire).
alter table public.piano_profile
  drop column if exists level,
  drop column if exists days_per_week,
  drop column if exists notes;
