# CLAUDE.md -- Contenu du module Certifs (ex-CertSprint)

Préparation aux certifications (SC-500, CCAR-F), contenu FR/EN. Ce package
contient le **contenu** (YAML), ses schémas Zod, la logique d'étude pure
(SM-2, maîtrise, notation, planificateur) et le build qui alimente la PWA.
L'interface vit dans `apps/hub/src/modules/certs/`, la progression dans les
tables `cert_*` (migration `supabase/migrations/20261108100000_certs.sql`).
Le CLAUDE.md racine s'applique ; ce fichier ajoute les règles du contenu.

Historique et décisions : `docs/adr/` (0004 = intégration au hub),
cahier des charges d'origine `docs/BRIEF.md`, guides par certif
`docs/certs/<certId>.md`.

## Commandes (depuis la racine du dépôt)

| Commande | Rôle |
|---|---|
| `pnpm --filter @perso/certs-content validate` | Schémas + contrôles croisés de `content/` |
| `pnpm --filter @perso/certs-content test` | Vitest : schémas, contenu réel, SM-2, maîtrise, bundle |
| `pnpm --filter @perso/certs-content typecheck` | |
| `pnpm --filter @perso/certs-content coverage` | Matrice compétence × {leçons, cartes, questions} ; `-- --strict` échoue sous les cibles |
| `pnpm --filter @perso/certs-content links` | Vérifie que chaque URL source répond (réseau) |
| `pnpm --filter @perso/certs-content drift` | Compare `cert.yaml` au guide d'étude Microsoft Learn en ligne (réseau) |
| `pnpm --filter hub content` | Génère le JSON du hub (`apps/hub/src/modules/certs/generated/`, gitignoré). Lancé par `pnpm dev` et `pnpm build` |

Les scripts tournent sous Node sans transpilation (`--experimental-strip-types`) :
imports avec extension `.ts`, pas d'`enum` ni de propriété de paramètre
(`erasableSyntaxOnly` le vérifie). `src/content/load.ts` utilise `node:fs` :
jamais exporté par `src/index.ts`, que le navigateur importe.

## Disposition du contenu

```
content/
  glossary.yaml                              entries: [{ id, term, expansion?, definition{fr,en}, sources }]
  certs/<certId>/cert.yaml                   domaines → sections → compétences (titres EN = guide officiel), sourceHosts
  certs/<certId>/lessons/<lessonId>.yaml     une leçon par fichier, nom = id
  certs/<certId>/questions/<skillId>.yaml    { questions: [...] }, chaque question liste cette compétence
  certs/<certId>/flashcards/<lessonId>.yaml  { lessonId, cards: [...] }
```

- Ids : slugs minuscules (`sc500-d1-pim`, `sc500-q-0001`) ; compétences `D1.1.1` ;
  ids de nœuds de schéma compatibles Mermaid (`[A-Za-z][A-Za-z0-9_]*`).
- Ids de leçon et de question **uniques toutes certifs confondues** : la
  progression est indexée par ces ids (le chargeur l'impose).
- Texte localisé `{ fr, en }` ; une chaîne simple = nom officiel non traduit.
- Visuel `kind` : `flow | architecture | decision` (≤ 12 nœuds), `matrix`, ou
  `component` (composant React dédié, à déclarer dans `src/visuals/components.ts`).
- Question `type` : `single | multi | yesno-series | ordering | matching | dropdown-completion`.
  **Le hub n'affiche que `single` et `multi`** (les autres ne partent pas dans le bundle).

## Règles de contenu (vérifiées par `validate`)

- **Ne jamais inventer un fait technique.** Toute affirmation s'appuie sur une
  URL officielle (`sources`, ≥ 1) dont l'hôte figure dans `sourceHosts` de la
  certif. Vérifier la documentation pendant la session (outils par certif dans
  `docs/certs/<certId>.md`) avant d'écrire.
- **Contenu 100 % original.** Pas de dumps, pas de vraies questions d'examen,
  pas d'ExamTopics ni de "practice exams" tiers, pas de longues copies de la
  doc : synthétiser, reformuler, citer.
- FR **et** EN sur chaque champ ; `why` obligatoire sur chaque option.
- Tout naît en `status: draft` ; un relecteur adverse vérifie chaque
  affirmation puis passe en `verified` + `verifiedAt`.
- Signaler les fonctionnalités en preview (`previewFeature: true`) et les
  docs ambiguës (`needsHumanReview: true`).
- Les noms officiels de produits ne sont jamais traduits.

Skills de rédaction : `/lesson` et `/review-content` (`.claude/skills/` à la
racine).

## Ce qui part dans la PWA

`src/bundle.ts` découpe le contenu validé : `certs.json`, `glossary.json`, et
par certif `index.json` (blueprint + métadonnées des leçons + ids de cartes),
`deck.json`, `questions.json`, `lessons/<id>.json`. Tout est public (bundle
servi par Cloudflare Pages) : aucun secret ni donnée personnelle ici.

Si un fichier généré approche 4 Mo (`maximumFileSizeToCacheInBytes` dans
`apps/hub/vite.config.ts`), le découper : au-delà, Workbox ne le précache
plus, sans erreur, et il ne marche plus hors ligne.
