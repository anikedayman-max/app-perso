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
