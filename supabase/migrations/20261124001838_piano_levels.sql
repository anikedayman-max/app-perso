-- Module "Piano" v2 : progression par niveaux au lieu d'un plan par jour.
--
-- La progression se calcule sur les agrégats du journal (vue piano_stats) :
-- elle ne dépend que de ce qui a été réussi, pas du calendrier.
-- Le nettoyage (plan hebdomadaire, colonnes inutiles) est dans la migration
-- suivante, piano_cleanup : le hub v2 ignore ces colonnes, l'ordre est sûr.

-- Nouveaux types d'entrée : morceau célèbre travaillé, phrase validée à la main.
alter table public.piano_log drop constraint if exists piano_log_kind_check;
alter table public.piano_log
  add constraint piano_log_kind_check check (kind in ('echo', 'jam', 'atelier', 'morceau', 'valide'));

-- Agrégats par exercice : quelques dizaines de lignes quelle que soit
-- l'ancienneté du journal (pas de limite PostgREST à 1000 lignes à gérer).
-- security_invoker : la RLS de piano_log s'applique à l'appelant.
create view public.piano_stats with (security_invoker = true) as
select
  user_id,
  kind,
  ref,
  count(*)::int as sessions,
  max(score)::int as best,
  (count(*) filter (where score >= 85 and coalesce(tempo_pct, 100) >= 90))::int as good,
  coalesce(sum(duration_s), 0)::int as seconds,
  max(day) as last_day
from public.piano_log
group by user_id, kind, ref;

revoke all on public.piano_stats from anon, authenticated;
grant select on public.piano_stats to authenticated;
