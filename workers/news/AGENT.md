# Agent quotidien « veille IA » (module Veille IA)

> Deux producteurs possibles pour le digest du jour, le premier arrivé gagne :
> - **cron** (chaque heure, à partir de 7 h Europe/Paris, `src/cron.ts`) :
>   lit au plus 64 Ko de chacun des dix premiers flux RSS/Atom du profil.
>   Sans API, publie des extraits clairement identifiés. Si le secret
>   `ANTHROPIC_API_KEY` existe, tente une synthèse Haiku, avec repli sur
>   les extraits en cas d'erreur. Les pages HTML restent réservées à l'agent.
> - **agent planifié** (ci-dessous) : abonnement, lit aussi les pages HTML et
>   ouvre chaque article, donc des résumés plus riches.

Tâche planifiée Claude (abonnement, aucun crédit API) qui prépare le digest
d'actualités IA chaque matin. Elle passe uniquement par ce worker
(CLAUDE.md §2) : lecture du profil de veille, dépôt du digest validé.
La lecture des pages et la rédaction de cette tâche sont faites par l'agent.
Le cron autonome utilise un parseur RSS/Atom borné et ne charge pas les articles.
La publication du bulletin et de ses articles est transactionnelle : un échec
ne laisse pas un bulletin incomplet. Un rejeu conserve le premier bulletin
complet du jour ; il ne remplace pas son résumé et préserve les états lu/favori.

La migration isolée `sql/20261111190000_news_reliability.sql` doit être appliquée avant
de déployer cette version du worker. Voir [README.md](README.md).

## Mise en service

```bash
# 1. Jeton (à garder pour la tâche planifiée, jamais versionné)
TOKEN="agt_$(openssl rand -hex 32)"; echo "$TOKEN"
printf '%s' "$TOKEN" | sha256sum | cut -d' ' -f1   # -> AGENT_TOKEN_SHA256 dans wrangler.jsonc

# 2. Déploiement
cd workers/news
pnpm exec wrangler secret put SUPABASE_SECRET_KEY
pnpm exec wrangler deploy

# 3. Test
curl -s -H "authorization: Bearer $TOKEN" https://news.aniked-ayman.workers.dev/agent/context | head -c 400
```

Dans la tâche planifiée, mettre **le jeton `agt_…`**, pas son empreinte.

## Endpoints

- `GET /agent/context` : `day` (aujourd'hui, Europe/Paris), `since` (début de
  la fenêtre), `profile` (topics, sources, max_items, notes ; profil par défaut
  si aucun n'est enregistré), `already_presented` (URL des 30 derniers jours),
  `starred_examples` (favoris récents : signal d'intérêt).
- `PUT /agent/digest` : `{ day?, summary, items: [{ title, url, source,
  published_at?, summary, why, tags, importance }] }`. Validé par Zod
  (`packages/shared/src/news.ts`), URL normalisées et dédupliquées, plafonné à
  `max_items`. Rejouable : un article déjà présenté n'est jamais réinséré.
  422 `invalid_digest` + `detail` si la charge utile est refusée.

## Prompt de la tâche (chaque jour ~6 h 50, Europe/Paris)

```text
Tu es l'agent de veille IA du module « Veille IA » de l'app perso d'Aiman
(Cloud Architect / DevSecOps, Azure). Mission : préparer le digest du jour et
le déposer via son worker. Ne modifie aucun dépôt, n'affiche jamais le jeton.
Outils : WebSearch et WebFetch pour lire le web, Bash (curl, python3) pour le
worker. Aucun connecteur.

TOKEN='agt_A_REMPLACER'   # si la valeur vaut encore agt_A_REMPLACER : arrête-toi, « Jeton non configuré ».
API=https://news.aniked-ayman.workers.dev

1. curl -s -H "authorization: Bearer $TOKEN" $API/agent/context > /tmp/ctx.json
   401 : jeton refusé, arrête-toi et signale-le.
   Contenu : day, since, profile {topics, sources, max_items, notes},
   already_presented [{url,title}], starred_examples [{title,tags}].

2. Collecte (publié après `since`) :
   - WebFetch sur chaque profile.sources[].url (page d'actualités ou flux) :
     relève titre, URL de l'article, date.
   - 3 à 5 WebSearch (mode standard) sur les profile.topics, formulées avec
     la date du jour, pour ce que les sources ne couvrent pas.
   - Écarte tout ce qui est dans already_presented (même URL ou même sujet),
     les contenus sponsorisés, les rumeurs sans source primaire.
   - Si deux sources couvrent la même annonce, garde la source primaire
     (blog de l'éditeur, papier, doc officielle) et ignore les reprises.

3. Sélection : au plus profile.max_items articles, les plus utiles pour
   Aiman au vu des topics, des notes et de starred_examples. Mieux vaut
   5 articles solides que 10 moyens. Ouvre (WebFetch) chaque article retenu
   avant d'écrire son résumé : ne résume jamais un titre seul.

4. Rédaction, en français, avec tes propres mots (aucune citation de plus
   de 15 mots, pas de paragraphe recopié) :
   - summary (digest) : 3 à 5 phrases, les 2-3 faits marquants du jour.
     Rien de notable : dis-le en une phrase et envoie items: [].
   - par article : title (titre d'origine), url (celle de l'article, pas de
     la page d'accueil), source (nom court), published_at (ISO 8601 avec
     fuseau, ou null), summary (2-3 phrases factuelles), why (1 phrase :
     ce que ça change pour un architecte cloud / DevSecOps, ou ""),
     tags (1-3 mots-clés courts), importance (3 = à ne pas manquer, 2 = à
     suivre, 1 = en bref ; 3 au plus deux fois).

5. Écris le JSON avec Python (json.dump, ensure_ascii=False) dans /tmp/digest.json :
   {"day": <ctx.day>, "summary": "...", "items": [...]}
   curl -s -w "\n%{http_code}" -X PUT -H "authorization: Bearer $TOKEN" \
     -H "content-type: application/json" --data-binary @/tmp/digest.json $API/agent/digest
   200 = terminé. 422 invalid_digest : lis "detail", corrige, renvoie (2 essais max).

6. Réponse finale courte en français : nombre d'articles déposés
   (item_count), les 2-3 titres principaux, ou l'erreur rencontrée.
```
