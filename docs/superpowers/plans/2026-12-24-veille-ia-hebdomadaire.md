# Veille IA hebdomadaire

Demande : résumer les nouveautés IA de la semaine à partir de plusieurs articles,
regrouper les annonces répétées et conserver des liens vérifiables.

- [x] Conserver les extraits collectés avant la sélection quotidienne ; rétention bornée.
- [x] Générer le récap de la dernière semaine complète (Paris), jusqu’à huit nouveautés,
  avec résumé, impact facultatif, catégorie, disponibilité et références multiples.
- [x] Prévoir un repli explicite sur extraits, une réservation expirable et une
  publication conditionnelle ; ne pas publier une semaine vide.
- [x] Afficher le récap en accueil, proposer l’historique et garder les éditions quotidiennes.
- [x] Afficher l’état des sources et conserver le dernier succès après un échec.
- [x] Tester les règles de temps, sources, publication, authentification et rendu.
- [x] Appliquer la migration en production (20261224070000, transaction avec historique).
- [ ] Déployer le worker et le hub via le circuit GitHub/Cloudflare existant.

Limites : les synthèses utilisent des extraits, pas les pages complètes ; la
validation garantit les références, pas chaque affirmation du modèle. La
couverture dépend des flux accessibles et des collectes effectuées. Le regroupement
sans IA est volontairement conservateur. Les profils déjà enregistrés sont conservés.

Validation locale : 36 tests worker, 4 tests de rendu, 2 tests de filtres ;
TypeScript sur les dix projets, build PWA, bundle worker en dry-run et scan
anti-secrets. Migration et assertions SQL exécutées dans PostgreSQL embarqué
(PGlite, installé seulement dans /tmp) : réservations, expiration, reprise,
propriétaire de réservation, publication immuable, grants, RLS et dernier
succès de collecte. Aucun déploiement distant et aucun contrôle visuel navigateur.

Publication préparée sur main distant 34f4317 pour conserver les modules plus
récents absents de la copie locale initiale. Migration hebdomadaire appliquée
séparément : aucun rejeu ni réparation des autres migrations distantes.
