# Veille IA

Le worker produit une édition par jour. Son unique cron se déclenche chaque
heure : à partir de 7 h Europe/Paris, il prépare l'édition manquante puis ne
fait plus de collecte si elle existe. Une panne est retentée à l'heure suivante.
L'heure locale reste correcte au changement hiver/été. Le hub vérifie les
données toutes les minutes et au retour au premier plan ; il peut rattraper
un bulletin manquant via `POST /refresh` authentifié avec la session du propriétaire.

Les flux sont classés selon les sujets suivis, avec une première sélection
qui varie les sources. Le résumé est rédigé en français par Claude si une
clé est disponible. À défaut, Workers AI reçoit seulement les titres et
extraits de quinze articles au maximum et en retient jusqu'à cinq. Le résumé
en tête d'édition reprend jusqu'à trois faits en indiquant leur source. Les URL,
les dates et les sources sont reprises des flux par le worker. Le profil
et les favoris restent hors du message destiné à Workers AI. Si les deux
services sont indisponibles, l'édition présente des extraits signalés comme
tels, dans leur langue d'origine. Les déclenchements suivants peuvent compléter
le résumé du jour à partir de ces extraits sans remplacer les articles ni
modifier les états de lecture ou les favoris.
L'agent planifié existant peut aussi lire les pages HTML et faire une
recherche plus riche (voir [AGENT.md](AGENT.md)).

## Mise en service

1. Sur une nouvelle instance, vérifier que les tables de veille existent et que
   `public.news_refresh_state` est absente. Appliquer une seule fois le fichier
   `workers/news/sql/20261111190000_news_reliability.sql` avec
   `supabase db query --remote --file workers/news/sql/20261111190000_news_reliability.sql`
   depuis la racine. Cet ajout isolé crée le statut protégé par RLS, la
   réservation temporaire et la publication transactionnelle. Ne pas le rejouer
   si ces objets sont déjà présents.
2. Déployer `workers/news` (`pnpm exec wrangler deploy` dans ce dossier).
   Le secret Supabase existant reste nécessaire. Vérifier la liaison AI dans la sortie de Wrangler. Anthropic est optionnel.
3. Construire et déployer le hub avec ses variables publiques Supabase habituelles.
   `VITE_NEWS_WORKER_URL` permet de remplacer l'URL du worker existant.
   Pour un nouveau domaine du hub, mettre aussi à jour `ALLOWED_ORIGINS`.

Ne pas déployer le worker avant la migration. Les commandes ci-dessus ne sont
pas exécutées par les tests et aucun déploiement n'est implicite.

## Tests

Depuis la racine : `pnpm test:news` (worker et aides d'affichage), `pnpm typecheck`,
`pnpm build`. Le build requiert les variables publiques du hub.

`tests/database.sql` est un test d'intégration à lancer **uniquement dans une
base PostgreSQL vide jetable**, avec `psql -v ON_ERROR_STOP=1 -f workers/news/tests/database.sql`.
Il crée les rôles et le schéma minimaux, applique les vraies migrations puis
vérifie rollback, rejeu, déduplication, réservation et isolation par propriétaire.
Les tests locaux ont été exécutés avec PostgreSQL 16 ; le projet Supabase cible 17.

## Bornes et fonctionnement

Au plus dix sources, 64 Ko et trente entrées complètes par source, douze secondes
par lecture. Les entrées sans date vérifiable, futures, anciennes ou déjà
présentées sont exclues. Les pages HTML ne sont pas interprétées par le cron.
Si tous les flux échouent, aucun bulletin vide n'est publié. Même règle si la
collecte est partiellement en panne et n'a trouvé aucun article récent.
Une réservation expire après cinq minutes si le processus s'arrête ; une reprise
manuelle après un échec est limitée à une tentative toutes les deux minutes.
La rétention existante de 90 jours et la conservation des favoris sont maintenues.

Le graphique présente le nombre d'articles par édition, sans déduire une tendance
du secteur IA : un jour sans édition est distinct d'une édition à zéro article.

## Bulletin hebdomadaire

L’accueil `/veille` affiche le récapitulatif de la dernière semaine **complète**
(lundi–dimanche, calendrier Europe/Paris). Les éditions quotidiennes restent dans
`/veille/quotidien`. Le cron existant, sans nouveau déclencheur, collecte d’abord
les flux puis tente le récapitulatif manquant dès le lundi à 7 h. Les jours
suivants permettent de rattraper un échec. `POST /refresh/weekly` utilise les
mêmes contrôles de session propriétaire et de CORS que `/refresh`.

La collecte archive les extraits datés des 14 derniers jours avant la sélection
quotidienne (300 articles maximum par passage). L’archive brute reste privée au
worker et est purgée après 35 jours. Le récap interroge jusqu’à 500 archives et
500 articles des éditions quotidiennes, sur la période de publication exacte ;
les éditions quotidiennes permettent aussi d’amorcer la première semaine après
installation. La couverture n’est pas exhaustive : les flux bornés, absences de
collecte et extraits manquants peuvent écarter des publications.

La synthèse reçoit jusqu’à 80 extraits, choisit jusqu’à huit nouveautés et peut
regrouper plusieurs articles sur une même annonce. Titres, liens, dates et noms
de sources sont reconstruits depuis les références validées. Les références
inventées ou répétées invalident la réponse. La factualité du texte généré reste
une limite du modèle : les sources sont affichées pour permettre la vérification.
Aucun texte intégral ni contournement de paywall. Sans IA utilisable, les extraits
originaux sont signalés et regroupés seulement lorsque leurs titres sont très
proches et leurs numéros de version identiques.

Chaque semaine publiée est conservée telle quelle, avec une réservation
expirable et une écriture conditionnée au propriétaire de cette réservation.
Une semaine sans articles n’est pas publiée et reste éligible à une reprise.
L’historique conserve 26 semaines. Les favoris quotidiens restent indépendants.
Les sources et préférences déjà enregistrées ne sont pas réinitialisées ; seuls
les nouveaux profils par défaut couvrent aussi explicitement les médias et la
recherche, et les consignes système ne sont plus orientées Azure uniquement.

### Déployer cette évolution

Après les prérequis quotidiens ci-dessus, appliquer la migration versionnée
`supabase/migrations/20261224070000_news_weekly.sql`, puis déployer le worker et
enfin le hub. Ne pas déployer le worker hebdomadaire avant ses tables et sa
fonction de réservation. Vérifier l’historique des migrations avant un `db push`
car le correctif quotidien précédent était livré séparément dans `workers/news/sql`.
Aucun ajout de secret ni de Cron Trigger. La synthèse utilise la clé Anthropic
existante si disponible, sinon la liaison Workers AI, sinon les extraits.

Validation complémentaire : les tests `weekly.test.ts` couvrent les frontières
Paris/UTC, le passage à l’heure d’été, le regroupement, les références sources,
les échecs et les reprises, l’authentification et l’écriture conditionnelle.
`apps/hub/tests/news-weekly.test.tsx` vérifie le rendu du bulletin, les liens,
l’absence d’édition, le repli sans IA et une semaine archivée indisponible.

L’état des sources est visible en bas de l’accueil hebdomadaire : flux accessible,
page sans RSS/Atom ou échec, heure du contrôle et dernier succès conservé même
après une panne. Seules les sources du dernier passage sont affichées.
Le test SQL `tests/weekly-database.sql` vérifie les réservations, leur expiration,
le délai de reprise, les droits et la RLS ainsi que la conservation du dernier
succès. Il se lance uniquement dans une base jetable avec le schéma `auth` minimal
et la migration hebdomadaire appliquée.
