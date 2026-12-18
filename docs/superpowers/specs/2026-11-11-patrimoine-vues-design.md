# Patrimoine : 4 vues (France / Maroc × Perso / Pro) et import par capture

Date : 2026-11-11 · Module : `apps/hub/src/modules/wealth`, `workers/wealth`, `packages/shared/src/wealth.ts`

> **Mise à jour du 18 décembre 2026**
>
> La navigation et le calcul des sous-totaux décrits ci-dessous sont remplacés par deux filtres indépendants. On choisit d’abord Ensemble, Perso ou Pro, puis Toutes zones, France ou Maroc. Synthèse, Comptes et Positions partagent ce choix. Les objectifs restent définis par titulaire, toutes zones confondues.
>
> Chaque compte ou bien actif appartient à une seule zone de synthèse. France regroupe France et International, Maroc regroupe les lignes marocaines. Les biens immobiliers, la crypto, l’or, le matériel et les autres biens sont inclus dans leur zone et leur titulaire. La somme des deux pays rejoint donc le total du titulaire. Les lignes sans relevé restent visibles et la synthèse signale le total incomplet.
>
> La fonction `wealthCountry` définit le rattachement géographique. La fonction `viewOf` reste réservée aux vues bancaires pour le rapprochement des captures en MAD. Les anciennes adresses `/patrimoine/vue/:view` ouvrent la synthèse avec les deux filtres correspondants.

## 1. Objectif

Aujourd'hui le module sépare le patrimoine par un filtre Tout / Perso / Pro. On veut :

1. **Quatre vues** : France Perso, France Pro, Maroc Perso, Maroc Pro, plus une vue globale qui sépare Pro et Perso.
2. **Saisie des comptes marocains par capture d'écran**, lue par Claude vision, validée par l'utilisateur avant enregistrement (plusieurs comptes par capture).
3. **Autres patrimoines saisis à la main** (immobilier, bitcoin, or, matériel) dans un bloc dédié de la vue globale.

Usage : mono-utilisateur, iPhone et Mac (CLAUDE.md §1).

## 2. Décisions (validées avec l'utilisateur)

| Sujet | Décision |
|---|---|
| Lecture des captures | Dans l'app : le front envoie l'image au worker `wealth`, qui appelle Claude Haiku (vision). Même mécanique que la photo de repas du module Nutrition. |
| Contenu extrait | Soldes de plusieurs comptes par capture (nom, type courant / titres, solde en MAD). Pas de lecture des lignes titre par titre. |
| Navigation | Page d'accueil avec 4 cartes, un clic ouvre le détail d'une vue. |
| Autres patrimoines | Bloc dédié sur la page d'accueil, compté dans le global et dans le total Perso ou Pro, hors des 4 cartes. |
| Schéma SQL | Aucune migration : `entity` et `zone` existent déjà sur `wealth_accounts`. |

## 3. Appartenance aux vues

Une vue est le couple (`entity`, pays). Fonction pure dans `packages/shared/src/wealth.ts` :

```ts
export const WEALTH_VIEWS = ['fr-perso', 'fr-pro', 'ma-perso', 'ma-pro'] as const;
export type WealthView = (typeof WEALTH_VIEWS)[number];

/** Vue d'un compte, ou null pour un « autre patrimoine » (hors des 4 cartes). */
export function viewOf(a: Pick<WealthAccount, 'entity' | 'zone' | 'category'>): WealthView | null
```

Règles :

- Pays : `zone = ma` → Maroc ; `zone = fr` ou `zone = intl` → France. Les comptes IBKR (perso et SASU) sont classés `intl` mais relèvent d'entités françaises, ils tombent donc dans France Perso et France Pro.
- La ventilation « Par zone » de la vue globale reste fr / ma / intl (inchangée).
- **Autres patrimoines** : catégories `immobilier`, `crypto`, `or`, `materiel`, et `autre` (voir ci-dessous). `viewOf` renvoie `null` pour ces comptes. Ils comptent dans le total global et dans le total de leur `entity`, jamais dans une des 4 cartes.
- Les catégories financières (`cash`, `livret`, `pea`, `cto`, `assurance_vie`) appartiennent toujours à une vue.
- Un compte d'une catégorie « autre patrimoine » sur une plateforme (ex. crypto sur un compte synchronisé) reste classé « autre patrimoine » : la catégorie prime sur la zone.

Choix explicite : la catégorie `autre` (ni banque ni titres) rejoint « Autres patrimoines » et s'affiche sous le libellé « Divers ».

Conséquence à connaître : le total Perso (resp. Pro) de la répartition globale inclut les autres patrimoines Perso (resp. Pro), donc il est supérieur à la somme des deux cartes Perso (resp. Pro) par pays. L'écran l'indique par une ligne « dont autres patrimoines ».

## 4. Interface

### 4.1 Vue (accueil, onglet « Vue »)

1. Patrimoine net global : total, variation 1 mois / 1 an, courbe, dernière date de relevé (composants actuels de `OverviewPage`).
2. Répartition **Perso / Pro** (le `Split` actuel, toujours affiché, plus seulement pour le filtre « Tout »).
3. Quatre cartes (FR Perso, FR Pro, MA Perso, MA Pro) : nom, drapeau, total en EUR, nombre de comptes, date du dernier relevé. Chaque carte est un lien vers `/patrimoine/vue/:view`. Une carte sans compte propose « Ajouter un compte ».
4. Bloc « Autres patrimoines » : lignes groupées par type (immobilier, crypto, or, matériel, divers), avec total et pastille Perso / Pro. Bouton « + Ajouter un patrimoine » vers `comptes/nouveau`.
5. Répartition par classe d'actifs (`Allocation`) et par zone (`Split`) sur le périmètre global.

### 4.2 Détail d'une vue (`/patrimoine/vue/:view`)

- Bouton retour « ‹ Vue », titre, total, courbe de la vue (via `netWorthSeries` sur les comptes de la vue).
- Comptes groupés en **Comptes courants** (`cash`, `livret`) et **Comptes titres** (`pea`, `cto`, `assurance_vie`), avec sous-total et lien vers `comptes/:id`.
- Vues Maroc : bouton « Importer une capture » vers `comptes/capture?view=ma-perso`.
- Vues France : bouton « + Nouveau compte » avec entité et zone préremplies.
- Un `:view` inconnu redirige vers l'accueil du module.

### 4.3 Filtre des autres onglets

Le `ScopeSwitch` (Tout / Perso / Pro) devient un filtre à cinq choix : Tout, FR Perso, FR Pro, MA Perso, MA Pro. Il alimente Positions, Comptes et Objectifs, est mémorisé sur l'appareil comme aujourd'hui (`localStorage`, avec repli si indisponible) et n'apparaît plus sur l'onglet Vue (qui a ses cartes). Les anciennes valeurs mémorisées (`perso`, `pro`) retombent sur « Tout ».

Dans Comptes, « Tout » affiche tous les comptes ; un filtre de vue affiche les comptes de la vue (les « autres patrimoines » n'apparaissent que sous « Tout »). Les objectifs (`wealth_goals.entity`) gardent leur périmètre perso / pro : le filtre par pays ne s'y applique pas, le filtre FR / MA Perso se traduit en `entity = perso`.

### 4.4 Import par capture (`/patrimoine/comptes/capture`)

Étapes :

1. **Choix de l'image** (`<input type="file" accept="image/*">`). Contexte préselectionné depuis la vue d'origine : `entity`, `zone = ma`, devise MAD. L'utilisateur peut changer la vue (Maroc Perso ↔ Maroc Pro) avant d'envoyer.
2. **Réduction côté navigateur** : redimensionnement à 1600 px maximum sur le grand côté, JPEG qualité 0,8, cible ≤ 1 Mo, encodé en base64 (comme le scan de repas).
3. **Envoi** : `POST {WEALTH_WORKER_URL}/scan` avec le JWT de session Supabase. Corps : `{ image, entity, currency }`.
4. **Écran de validation** : une ligne par compte détecté, avec
   - un sélecteur de rapprochement : compte existant (comptes manuels de la même entité et zone Maroc) ou « Nouveau compte » (nom et type préremplis) ou « Ignorer » ;
   - le solde en MAD, modifiable ;
   - un seul champ « 1 EUR = x MAD », prérempli avec le dernier taux utilisé pour un compte MAD (déduit de `value / value_eur`), obligatoire sinon ;
   - la contre-valeur en EUR affichée en direct.
   Aucune écriture avant le bouton « Enregistrer ».
5. **Enregistrement** par le front, avec les mutations existantes : `useCreateAccount` (compte neuf avec première valeur) ou `useSaveSnapshot` (compte existant), date du jour. La RLS n'autorise l'écriture que sur les comptes `source = manual`, ce qui convient ici.
6. Retour à la vue Maroc d'origine, qui se met à jour par invalidation du cache TanStack Query.

Cas d'erreur affichés dans l'écran : image illisible ou aucun compte détecté (message + possibilité de recommencer ou de saisir à la main) ; montant `null` pour une ligne (la ligne est signalée et doit être complétée ou ignorée) ; échec réseau ou 401 / 5xx du worker (bandeau d'erreur existant `ErrorBanner`, aucune donnée perdue : l'image reste sélectionnée).

## 5. Worker `wealth` : route `POST /scan`

Le worker n'expose aujourd'hui que des routes `/agent/*` serveur à serveur, sans CORS. On ajoute une route appelée par le navigateur, sur le modèle de `workers/nutrition/src/index.ts` et `workers/day` (CLAUDE.md §2, « Action à la demande ») :

- Routage : `/agent/*` inchangé (jeton `agt_…`). `/scan` (et `OPTIONS /scan`) est traité avant le garde `startsWith('/agent/')`, avec `corsHeaders(env, origin)` limité à `ALLOWED_ORIGINS`.
- Authentification : JWT de session Supabase en `Authorization`, `auth.getUser(token)` doit renvoyer `OWNER_USER_ID`. Sinon 401.
- Corps validé par Zod : `image` (base64, taille maximale ~1,5 Mo), `entity` ∈ {perso, pro}, `currency` (MAD). Sinon 400.
- Appel à l'API Anthropic (`CLAUDE_MODEL`, défaut Haiku) avec l'image et un prompt système demandant du JSON strict :
  `{ "accounts": [ { "name": string, "kind": "courant" | "titres" | "autre", "balance": string | null, "currency": string | null } ], "note": string | null }`.
- Contexte fourni à Claude : les noms des comptes manuels existants de l'entité (pour harmoniser les libellés). Aucun montant existant n'est envoyé.
- Règles du prompt : ne jamais estimer ni déduire un solde ; si un montant est illisible, renvoyer `null` ; ignorer ce qui n'est pas un solde de compte.
- Réponse nettoyée comme `sanitizeScan` dans Nutrition : extraction du JSON, Zod, plafonds (≤ 20 comptes), `balance` converti en nombre à 2 décimales ou `null`. Réponse 200 `{ accounts, note }`. Pas de persistance : le worker n'écrit rien en base.
- L'image n'est ni stockée ni loguée. Les journaux contiennent seulement route, modèle et nombre de jetons.
- `Env` : ajout de `ALLOWED_ORIGINS` et de `CLAUDE_MODEL` (facultatif), `ANTHROPIC_API_KEY` devient requis pour cette route (secret `wrangler secret put ANTHROPIC_API_KEY`). Le commentaire « ANTHROPIC_API_KEY inutilisée » de `env.ts` est corrigé. `wrangler.jsonc` reçoit `ALLOWED_ORIGINS` (mêmes origines que Nutrition) et un commentaire sur le secret.
- Budget des crons inchangé (aucun cron ajouté, CLAUDE.md §8). CPU : la charge reste faible (corps ≤ 1,5 Mo, un seul `JSON.parse`), identique au scan de repas.

Le front n'appelle jamais Anthropic directement et ne détient aucun secret (CLAUDE.md §2 et §11). Une variable `VITE_WEALTH_WORKER_URL` (valeur publique) suit le modèle des autres modules ; à ajouter dans `apps/hub/.env.example`.

## 6. Composants et fichiers touchés

| Fichier | Changement |
|---|---|
| `packages/shared/src/wealth.ts` | `WEALTH_VIEWS`, `WEALTH_VIEW_LABELS`, `viewOf`, `isOtherAsset`, totaux par vue ; schémas Zod `wealthScanRequest` / `wealthScanResponse` |
| `apps/hub/src/modules/wealth/ui.tsx` | `Scope` devient `'all' \| WealthView`, `inScope` utilise `viewOf`, `ScopeSwitch` à 5 choix ; styles des vues |
| `apps/hub/src/modules/wealth/OverviewPage.tsx` | Accueil : global, Perso / Pro, 4 cartes, bloc Autres patrimoines |
| `apps/hub/src/modules/wealth/ViewPage.tsx` (nouveau) | Détail d'une vue |
| `apps/hub/src/modules/wealth/CapturePage.tsx` (nouveau) | Import par capture : choix, réduction, validation, enregistrement |
| `apps/hub/src/modules/wealth/api.ts` | `useScanCapture` (appel du worker avec le JWT) |
| `apps/hub/src/modules/wealth/index.tsx` | Routes `vue/:view` et `comptes/capture`, filtre masqué sur l'accueil |
| `apps/hub/src/modules/wealth/AccountsPage.tsx`, `PositionsPage.tsx`, `GoalsPage.tsx` | Utilisent le filtre à 5 choix |
| `apps/hub/src/modules/wealth/NewAccountPage.tsx` | Préremplissage entité / zone depuis la vue d'origine |
| `workers/wealth/src/index.ts`, `env.ts`, `scan.ts` (nouveau), `wrangler.jsonc` | Route `/scan`, CORS, appel Claude vision |
| `workers/wealth/AGENT.md`, `CLAUDE.md` §2 | Documentent la route `/scan` et le secret |

Aucun nouveau package, aucune nouvelle table, aucune dépendance front ajoutée.

## 7. Tests

- `packages/shared` : `viewOf` (perso/pro × fr/intl/ma, `intl` → France, catégories « autre patrimoine » → `null`), totaux par vue, schéma `wealthScanResponse` (solde illisible → `null`, plafond de comptes, rejet d'un solde non numérique). Ce package n'a pas encore de tests : le plan décidera d'y ajouter `vitest` (déjà utilisé dans le workspace par `certs-content`) ou de placer ces tests ailleurs.
- `workers/wealth` : handler `/scan` avec `fetch` simulé : jeton absent → 401, JWT d'un autre utilisateur → 401, corps invalide → 400, réponse Claude en JSON invalide ou hors schéma → erreur propre sans fuite de détail, origine CORS non autorisée, cas nominal.
- Front : `pnpm typecheck` et `pnpm build` (scan anti-secrets du bundle) ; vérification manuelle des 4 cartes, du détail d'une vue et d'un import de capture réel sur `pnpm dev` / `pnpm --filter hub preview`.
- Chaque capture réelle reste validée par l'utilisateur à l'écran : le test de bout en bout du prompt se fait avec de vraies captures lors de la mise en service.

## 8. Hors périmètre

- Lecture des lignes (titres, quantités, cours) depuis une capture.
- Connexion automatique aux banques marocaines.
- Rattachement d'un patrimoine à une vue par pays (volontairement écarté : bloc dédié).
- Changement de schéma SQL ou de l'agent planifié (Qonto et IBKR perso inchangés, IBKR pro par Flex inchangé).
- Conversion automatique MAD → EUR : le taux reste saisi par l'utilisateur.

## 9. Risques et points de vigilance

- **Coût** : chaque capture appelle l'API Anthropic (Haiku vision), seul poste payant. Quelques captures par mois : quelques centimes.
- **Fiabilité de la lecture** : des captures d'applis bancaires marocaines (libellés en arabe ou français, séparateurs variés) peuvent être mal lues. D'où la validation obligatoire à l'écran et le refus d'estimer.
- **Premier déploiement** : le secret `ANTHROPIC_API_KEY` doit être posé sur le worker `wealth` avant d'utiliser la capture ; sans lui, le worker répond une erreur claire et la saisie manuelle reste disponible.
- **Compatibilité** : l'ancien filtre mémorisé (`perso` / `pro`) est ignoré proprement (repli sur « Tout »).
