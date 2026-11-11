# Patrimoine : 4 vues et import par capture — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer le filtre Tout/Perso/Pro du module Patrimoine par 4 vues (France/Maroc × Perso/Pro) avec accueil à cartes, ajouter un bloc « Autres patrimoines » et un import des soldes marocains par capture d'écran lue par Claude vision.

**Architecture:** Aucune migration. Une fonction pure `viewOf` (shared) classe chaque compte par `entity` × pays. Le hub affiche accueil / détail de vue / filtre à 5 choix. Le worker `wealth` gagne une route navigateur `POST /scan` (JWT + CORS, modèle `workers/nutrition`) qui renvoie une proposition de soldes ; le front la fait valider puis écrit via les mutations existantes (RLS comptes manuels).

**Tech Stack:** React 19, react-router, TanStack Query, Tailwind, Zod 4, Cloudflare Workers, vitest (déjà dans le workspace via `certs-content`).

**Spec:** `docs/superpowers/specs/2026-11-11-patrimoine-vues-design.md`

## Global Constraints

- Aucune migration SQL, aucune nouvelle table, aucune dépendance front ajoutée (seulement `vitest` en devDependency de `packages/shared` et `workers/wealth`).
- France = `zone` ∈ {`fr`, `intl`} ; Maroc = `zone` = `ma`. Catégories « autres patrimoines » : `immobilier`, `crypto`, `or`, `materiel`, `autre` (libellé `autre` : « Divers »). `viewOf` renvoie `null` pour elles.
- Le front n'appelle jamais Anthropic ; `ANTHROPIC_API_KEY` reste un secret du worker. Variable publique `VITE_WEALTH_WORKER_URL`.
- Image : base64 ≤ 1 400 000 caractères (comme Nutrition), JPEG, 1600 px max, qualité 0,8. Jamais stockée ni loguée.
- Le modèle ne doit jamais estimer un solde : illisible → `null`. Maximum 20 comptes par réponse.
- Aucun enregistrement avant le bouton « Enregistrer » de l'écran de validation.
- Budget crons inchangé (3/5). Un module ne dépend pas des autres modules (CLAUDE.md §10.5).
- Valeur mémorisée du filtre : clé `wealth:scope` ; toute valeur inconnue (dont `perso`, `pro`) retombe sur `all`.

## Review Focus

- Compte IBKR `intl` Pro → France Pro, pas Maroc : test `viewOf`.
- Compte `ma` de catégorie `immobilier` → `null` (autre patrimoine), pas dans Maroc Perso : test `viewOf`.
- Montant lu « 12 345,67 », « 12,345.67 », « 1 234 » ou « abc » : test `parseScanAmount`.
- Réponse Claude entourée de ```json, avec champs en trop ou un 21ᵉ compte : test `sanitizeScan`.
- Requête `/scan` sans jeton, avec jeton d'un autre utilisateur, avec origine non autorisée, corps invalide : tests handler.
- Valeur `localStorage` ancienne (`perso`) : retombe sur `all` (test `readScope`).

---

## File Structure

| Fichier | Responsabilité |
|---|---|
| `packages/shared/src/wealth.ts` | Vues, `viewOf`, totaux par vue, types de compte, schémas du scan |
| `packages/shared/tests/wealth-views.test.ts` | Tests des vues et du schéma de scan |
| `workers/wealth/src/scan.ts` | Prompt, appel Claude vision, `extractJson`, `parseScanAmount`, `sanitizeScan` |
| `workers/wealth/src/index.ts`, `env.ts`, `wrangler.jsonc` | Route `/scan`, CORS, env |
| `workers/wealth/tests/scan.test.ts`, `tests/handler.test.ts` | Tests worker |
| `packages/shared/src/wealth.ts` (Task 3) | `parseScope`, `inScope`, `scopeEntity` (purs, testés) |
| `apps/hub/src/modules/wealth/ui.tsx` | `ScopeProvider`/`ScopeSwitch` à 5 choix, styles des vues |
| `apps/hub/src/modules/wealth/OverviewPage.tsx` | Accueil : global, Perso/Pro, 4 cartes, Autres patrimoines |
| `apps/hub/src/modules/wealth/ViewPage.tsx` | Détail d'une vue |
| `apps/hub/src/modules/wealth/CapturePage.tsx`, `image.ts` | Import par capture |
| `apps/hub/src/modules/wealth/api.ts` | `useScanCapture` |
| `apps/hub/src/modules/wealth/index.tsx`, `AccountsPage.tsx`, `PositionsPage.tsx`, `GoalsPage.tsx`, `NewAccountPage.tsx` | Routes et filtre |

---

### Task 1: Vues et schémas du scan dans `packages/shared`

**Files:**
- Modify: `packages/shared/src/wealth.ts` (ajout en fin de section « calculs purs »), `packages/shared/package.json` (script `test`, devDependency `vitest`)
- Create: `packages/shared/vitest.config.ts`, `packages/shared/tests/wealth-views.test.ts`

**Interfaces:**
- Produces:
  - `WEALTH_VIEWS` (`['fr-perso','fr-pro','ma-perso','ma-pro']`), `type WealthView`, `WEALTH_VIEW_LABELS: Record<WealthView,string>` (« France Perso », « France Pro », « Maroc Perso », « Maroc Pro »), `viewParts(v: WealthView): { entity: WealthEntity; country: 'fr' | 'ma' }`, `wealthView = z.enum(WEALTH_VIEWS)`.
  - `isOtherAsset(a: Pick<WealthAccount,'category'>): boolean`
  - `viewOf(a: Pick<WealthAccount,'entity'|'zone'|'category'>): WealthView | null`
  - `accountKind(category: WealthCategory): 'courant' | 'titres' | 'autre'` (`cash`,`livret` → courant ; `pea`,`cto`,`assurance_vie` → titres ; sinon autre)
  - `viewSummary<A extends Pick<WealthAccount,'id'|'entity'|'zone'|'category'>>(accounts: A[], latest: Map<string,{as_of:string; value_eur:number}>): Record<WealthView, { value: number; count: number; lastAsOf: string | null }>` ; `count` = comptes de la vue, `lastAsOf` = plus récente date de relevé.
  - `WEALTH_SCAN_KINDS = ['courant','titres','autre']`, `wealthScanRequest` (`image` base64 100–1 400 000 caractères, `entity: wealthEntity`, `currency: /^[A-Z]{3}$/`), `wealthScanAccount` (`name` 1–80, `kind`, `balance: number | null`, `currency: string | null`), `wealthScanResponse` (`accounts` max 20, `note: string | null`), types `WealthScanAccount`, `WealthScanResponse`.

- [ ] **Step 1: Ajouter vitest au package.** Dans `packages/shared/package.json` : script `"test": "vitest run"`, devDependency `"vitest": "^5.0.2"` ; créer `vitest.config.ts` (environment node, `include: ['tests/**/*.test.ts']`) ; `pnpm install` à la racine. Vérifier : `pnpm --filter @perso/shared test` s'exécute (« No test files found » accepté à ce stade).
- [ ] **Step 2: Écrire les tests** dans `tests/wealth-views.test.ts`, sans toucher `src` :
  - `viewOf`: `{entity:'pro',zone:'intl',category:'cto'}` → `'fr-pro'` ; `{perso,fr,pea}` → `'fr-perso'` ; `{perso,ma,cash}` → `'ma-perso'` ; `{pro,ma,cto}` → `'ma-pro'` ; `{perso,ma,immobilier}` → `null` ; `{perso,intl,crypto}` → `null` ; `{perso,fr,autre}` → `null`.
  - `accountKind('livret')` = `'courant'`, `'pea'` = `'titres'`, `'or'` = `'autre'`.
  - `viewSummary`: 3 comptes (FR perso 100 € + 50 €, MA perso 200 €, un immobilier perso 999 €) → `fr-perso` = `{value:150,count:2,lastAsOf:<max>}`, `ma-perso.value` = 200, les vues vides valent `{value:0,count:0,lastAsOf:null}`, l'immobilier n'est dans aucune vue.
  - `wealthScanResponse.parse` : accepte `balance: null`, rejette un `balance` de type string, rejette 21 comptes.
- [ ] **Step 3: Lancer, constater l'échec.** `pnpm --filter @perso/shared test` → FAIL (symboles absents).
- [ ] **Step 4: Implémenter** les symboles listés dans Interfaces dans `packages/shared/src/wealth.ts`. `viewSummary` ignore les comptes archivés si l'appelant les a déjà filtrés (il ne filtre pas lui-même). Arrondir les totaux au centime (helper `cents` existant).
- [ ] **Step 5: Lancer.** `pnpm --filter @perso/shared test` → PASS ; `pnpm --filter @perso/shared typecheck` → sans erreur.
- [ ] **Step 6: Commit.** `git add packages/shared pnpm-lock.yaml && git commit -m "patrimoine : vues France/Maroc x perso/pro et schemas du scan"`

---

### Task 2: Route `POST /scan` du worker `wealth`

**Files:**
- Create: `workers/wealth/src/scan.ts`, `workers/wealth/vitest.config.ts`, `workers/wealth/tests/scan.test.ts`, `workers/wealth/tests/handler.test.ts`
- Modify: `workers/wealth/src/index.ts`, `workers/wealth/src/env.ts`, `workers/wealth/wrangler.jsonc`, `workers/wealth/package.json` (script `test`, devDependency `vitest`)

**Interfaces:**
- Consumes: `wealthScanRequest`, `wealthScanResponse`, `WealthScanResponse` (Task 1).
- Produces (`scan.ts`):
  - `SYSTEM: string` — prompt système en français : lire des soldes de comptes bancaires/titres sur une capture, JSON strict `{"accounts":[{"name","kind":"courant"|"titres"|"autre","balance":string|null,"currency":string|null}],"note":string|null}`, ne jamais estimer, `null` si illisible, ignorer ce qui n'est pas un solde.
  - `extractJson(text: string): unknown` (même comportement que Nutrition : premier `{` au dernier `}`, erreur sinon)
  - `parseScanAmount(v: unknown): number | null` — nombre fini accepté ; chaîne : espaces (dont insécables) retirés ; si virgule ET point, le dernier des deux est le séparateur décimal ; une virgule seule = décimale ; résultat arrondi à 2 décimales ; sinon `null`.
  - `sanitizeScan(raw: unknown): WealthScanResponse` — écarte les comptes invalides plutôt que tout rejeter, `name` tronqué à 80, plafond 20, `note` tronquée à 500.
  - `readCapture(env: Pick<Env,'ANTHROPIC_API_KEY'|'CLAUDE_MODEL'>, image: string, knownNames: string[], fetchImpl?: typeof fetch): Promise<WealthScanResponse & { model: string; inputTokens: number; outputTokens: number }>` — appelle `https://api.anthropic.com/v1/messages` (modèle `CLAUDE_MODEL` ou `claude-haiku-5-5`, `max_tokens` 1500, timeout 60 s, image `image/jpeg`) ; le message texte contient la liste `knownNames` pour harmoniser les libellés.
- `index.ts` : `/scan` et `OPTIONS /scan` sont traités avant le garde `/agent/`.

- [ ] **Step 1: vitest.** Script `test`, devDependency `vitest`, `vitest.config.ts` (node, `tests/**/*.test.ts`) ; `pnpm install`.
- [ ] **Step 2: Tests `scan.test.ts`:** `parseScanAmount` — `'12 345,67'`→12345.67, `'12,345.67'`→12345.67, `'1 234'`→1234, `'1.234,5'`→1234.5, `'abc'`→null, `''`→null, `null`→null, `42.456`→42.46. `extractJson` — accepte ```` ```json {…} ``` ````, lève sans accolades. `sanitizeScan` — ignore un compte sans nom, remplace un `kind` inconnu par `'autre'`, convertit `balance: '1 000,50'` en 1000.5 et `'illisible'` en `null`, plafonne à 20, ignore les champs inconnus. `readCapture` avec `fetchImpl` simulé : renvoie les comptes nettoyés, envoie `x-api-key` et l'image dans le corps, lève `Anthropic 401: …` sur réponse non-ok sans inclure la clé dans le message.
- [ ] **Step 3: Tests `handler.test.ts`** avec `vi.mock('@perso/workers-shared')` (remplacer `createAdminClient` par un faux client : `auth.getUser(token)` renvoie l'utilisateur selon le jeton, `from('wealth_accounts').select…` renvoie deux noms) et `vi.mock('../src/scan')` pour `readCapture` : sans `authorization` → 401 ; jeton d'un autre utilisateur → 401 ; corps `{}` → 400 ; image trop courte → 400 ; `OPTIONS /scan` avec origine autorisée → 204 + `access-control-allow-origin` ; origine non autorisée → pas d'en-tête CORS ; cas nominal → 200 `{accounts,note}` et `readCapture` appelé avec les noms connus ; `readCapture` qui lève `Anthropic 401` → 502 `{error:'anthropic_key'}`, `credit balance` → `'anthropic_credit'`, autre → `'scan_failed'` ; `/agent/context` sans jeton agent → toujours 401 (non-régression).
- [ ] **Step 4: Lancer, constater l'échec** (`pnpm --filter @perso/worker-wealth test`).
- [ ] **Step 5: Implémenter `scan.ts`** (signatures ci-dessus, `fetch` natif, pas de SDK, comme `workers/nutrition/src/vision.ts`).
- [ ] **Step 6: Implémenter la route dans `index.ts`.** Copier la forme de `corsHeaders`/`json` de `workers/nutrition/src/index.ts` (méthodes `POST, OPTIONS`). Ordre dans `fetch` : (1) `OPTIONS /scan` → 204 + CORS ; (2) `POST /scan` → jeton `Bearer` requis, `assertEnv(env, REQUIRED_SCAN)`, `db.auth.getUser(token)` doit renvoyer `OWNER_USER_ID` sinon 401, `wealthScanRequest.safeParse` sinon 400 `{error:'bad_request'}`, lecture des noms des comptes manuels de l'entité en zone `ma` non archivés, `readCapture`, journal `{job:'wealth:scan', event:'done', accounts, in, out}` (jamais l'image), 200 `{accounts, note}` ; erreurs → 502 avec les codes ci-dessus ; (3) le reste conserve le garde `/agent/` actuel.
- [ ] **Step 7: `env.ts` et `wrangler.jsonc`.** `Env` ajoute `ALLOWED_ORIGINS: string` ; corriger le commentaire « ANTHROPIC_API_KEY inutilisée » ; exporter `REQUIRED_SCAN = [...REQUIRED, 'ALLOWED_ORIGINS', 'ANTHROPIC_API_KEY']`. `wrangler.jsonc` : var `ALLOWED_ORIGINS` = celle de `workers/nutrition/wrangler.jsonc`, commentaires mis à jour (route `/scan`, secret `ANTHROPIC_API_KEY`).
- [ ] **Step 8: Vérifier.** `pnpm --filter @perso/worker-wealth test` → PASS ; `pnpm --filter @perso/worker-wealth typecheck` → sans erreur.
- [ ] **Step 9: Commit.** `git add workers/wealth pnpm-lock.yaml && git commit -m "patrimoine : worker wealth, route /scan (lecture de capture par Claude vision)"`

---

### Task 3: Filtre à 5 choix (`ui.tsx`, pages existantes)

**Files:**
- Modify: `packages/shared/src/wealth.ts`, `packages/shared/tests/wealth-views.test.ts`, `apps/hub/src/modules/wealth/ui.tsx`, `AccountsPage.tsx`, `PositionsPage.tsx`, `GoalsPage.tsx`

**Interfaces:**
- Produces, dans `packages/shared/src/wealth.ts` (testable) :
  - `type WealthScope = 'all' | WealthView`, `parseScope(v: unknown): WealthScope` (valeur inconnue, dont `'perso'`/`'pro'` → `'all'`)
  - `inScope(a: Pick<WealthAccount,'entity'|'zone'|'category'>, scope: WealthScope): boolean` — `all` → tout ; sinon `viewOf(a) === scope`
  - `scopeEntity(scope: WealthScope): WealthEntity | null` — `null` pour `all`, l'entité de la vue sinon
- `ui.tsx` : réexporte `Scope = WealthScope` et utilise `parseScope` dans `readScope` ; `ScopeSwitch` affiche 5 boutons défilables horizontalement (« Tout », « 🇫🇷 Perso », « 🇫🇷 Pro », « 🇲🇦 Perso », « 🇲🇦 Pro ») ; `VIEW_STYLE: Record<WealthView,{icon:string}>` ; `inScope` n'est plus défini dans `ui.tsx` (importé de shared).

- [ ] **Step 1: Tests** dans `packages/shared/tests/wealth-views.test.ts` : `parseScope('perso')`→`'all'`, `parseScope('fr-pro')`→`'fr-pro'`, `parseScope(null)`→`'all'` ; `inScope` d'un IBKR `{pro,intl,cto}` avec `'fr-pro'` → true et avec `'ma-pro'` → false ; `inScope` d'un immobilier avec `'fr-perso'` → false et avec `'all'` → true ; `scopeEntity('ma-pro')`=`'pro'`, `scopeEntity('all')`=`null`.
- [ ] **Step 2: Lancer, constater l'échec.**
- [ ] **Step 3: Implémenter** dans shared, puis adapter `ui.tsx` (suppression de l'ancien `inScope`, `ScopeSwitch`, `readScope` via `parseScope`).
- [ ] **Step 4: Adapter les pages.** `AccountsPage` et `PositionsPage` : import de `inScope` depuis `@perso/shared`. `GoalsPage` : `const scopeEntity = scopeEntity(scope)` (renommer la variable locale pour éviter le conflit), `Simulator` utilise `valueOf(null, entité)` ; le filtre pays ne s'applique pas aux objectifs (spec §4.3). Dans `AccountsPage`, `scope === 'all'` conditionne l'affichage de la pastille Perso/Pro comme avant.
- [ ] **Step 5: Vérifier.** `pnpm --filter @perso/shared test` → PASS ; `pnpm typecheck` → sans erreur.
- [ ] **Step 6: Commit.** `git commit -am "patrimoine : filtre a 5 choix (tout, France/Maroc x perso/pro)"`

---

### Task 4: Accueil à cartes, bloc « Autres patrimoines », détail d'une vue

**Files:**
- Create: `apps/hub/src/modules/wealth/ViewPage.tsx`
- Modify: `apps/hub/src/modules/wealth/OverviewPage.tsx`, `index.tsx`, `ui.tsx` (si nouveaux styles)

**Interfaces:**
- Consumes: `viewOf`, `viewSummary`, `isOtherAsset`, `accountKind`, `WEALTH_VIEWS`, `WEALTH_VIEW_LABELS`, `viewParts` (Task 1), `wealthBreakdown`, `latestByAccount`, `netWorthSeries` (existants).
- Produces: route `vue/:view` → `ViewPage` (export `ViewPage`). Le `Chart` de `OverviewPage` devient exporté (`export function Chart`) pour être réutilisé par `ViewPage`.

- [ ] **Step 1: Accueil.** `OverviewPage` ignore le scope (le sélecteur n'y est plus affiché) et rend, dans l'ordre : patrimoine net global (inchangé, tous les comptes non archivés), `Split` « Perso / Pro » (toujours affiché si ≥ 2 parts, avec la ligne « dont autres patrimoines » de chaque entité quand non nulle), 4 cartes `<Link to={`${BASE}/vue/${v}`}>` (libellé, drapeau, total, `n comptes`, date du dernier relevé ; carte vide : texte « Aucun compte » + lien « Ajouter »), bloc « Autres patrimoines » (comptes où `isOtherAsset`, groupés par catégorie avec `CATEGORY_STYLE`, `autre` libellé « Divers », total, `EntityPill`, lien vers `comptes/:id`, bouton `+ Ajouter un patrimoine` → `comptes/nouveau`), puis `Allocation` et « Par zone » existants. L'état vide global (aucun compte) est conservé.
- [ ] **Step 2: `ViewPage`.** `useParams` ; si `:view` n'est pas dans `WEALTH_VIEWS` (`wealthView.safeParse`) → `<Navigate to={BASE} replace />`. Affiche lien « ‹ Vue », titre, total, `Chart` (via `netWorthSeries` des comptes de la vue), puis deux sections « Comptes courants » et « Comptes titres » (par `accountKind`, sous-total, liens `comptes/:id`, date) ; section vide masquée ; état vide avec bouton « Ajouter un compte » ; bouton `+ Nouveau compte` → `comptes/nouveau?view=<v>` ; pour les vues `ma-*`, bouton « 📷 Importer une capture » → `comptes/capture?view=<v>`.
- [ ] **Step 3: Routes** dans `index.tsx` : `vue/:view` → `ViewPage`. `showTabs` reste vrai sur `vue/...` ? Non : les onglets et le sélecteur ne s'affichent que sur les 4 pages d'onglet ; le `ScopeSwitch` n'est affiché que sur Positions, Comptes, Objectifs (pas sur Vue).
- [ ] **Step 4: Vérifier.** `pnpm typecheck` → sans erreur ; `pnpm dev`, ouvrir `/patrimoine` : 4 cartes, bloc Autres patrimoines, clic sur une carte → détail, `/patrimoine/vue/zzz` → redirige vers l'accueil.
- [ ] **Step 5: Commit.** `git add apps/hub && git commit -m "patrimoine : accueil a 4 cartes, autres patrimoines, detail d'une vue"`

---

### Task 5: Import par capture (front)

**Files:**
- Create: `apps/hub/src/modules/wealth/CapturePage.tsx`, `apps/hub/src/modules/wealth/image.ts`
- Modify: `apps/hub/src/modules/wealth/api.ts`, `index.tsx`, `NewAccountPage.tsx`, `apps/hub/src/vite-env.d.ts`, `apps/hub/.env.example`

**Interfaces:**
- Consumes: `wealthScanResponse`, `WealthScanAccount`, `accountKind`, `viewParts` (Task 1), `useCreateAccount`, `useSaveSnapshot`, `today`, `parseAmount`, `parseRate`, `round2`.
- Produces:
  - `image.ts` : `toJpegBase64(file: File, maxSide = 1600, quality = 0.8): Promise<string>` (canvas, base64 sans préfixe `data:` ; copie adaptée de `toJpeg` de `modules/nutrition/PhotoPage.tsx`, pas d'import entre modules).
  - `api.ts` : `useScanCapture()` — mutation `(v: { image: string; entity: WealthEntity; currency: string }) => Promise<WealthScanResponse>`, appelle `${VITE_WEALTH_WORKER_URL}/scan` avec `Authorization: Bearer <session>`, table de messages d'erreur (`anthropic_credit`, `anthropic_key`, `unauthorized`, `bad_request`, repli « Lecture impossible (<status>) ») ; erreur claire si la variable est absente.
  - Route `comptes/capture` → `CapturePage` (placée avant `comptes/:id`).

- [ ] **Step 1: Variable d'environnement.** `VITE_WEALTH_WORKER_URL?: string` dans `vite-env.d.ts`, ligne factice dans `.env.example` (`VITE_WEALTH_WORKER_URL=https://wealth.xxx.workers.dev`).
- [ ] **Step 2: `image.ts` et `useScanCapture`** (signatures ci-dessus).
- [ ] **Step 3: `CapturePage`.** Vue d'origine lue dans `?view=` (défaut `ma-perso` ; une vue non Maroc est ramenée à `ma-perso`) avec deux boutons pour basculer Maroc Perso / Maroc Pro. Étape 1 : choix du fichier, aperçu, bouton « Lire la capture » (désactivé pendant l'envoi). Étape 2 (validation) : une ligne par compte détecté avec `<select>` de rapprochement (comptes manuels non archivés de l'entité en zone `ma` ; « ➕ Nouveau compte » par défaut si aucun nom ne correspond exactement, insensible à la casse ; « Ignorer »), champ solde MAD (`parseAmount`, vide si `null` avec avertissement et ligne bloquante tant qu'elle n'est ni complétée ni ignorée), un seul champ taux « 1 EUR = x MAD » prérempli avec le dernier `value / value_eur` d'un snapshot d'un compte MAD, contre-valeur EUR affichée par ligne et en total. Bouton « Enregistrer » désactivé tant que le taux est invalide ou qu'une ligne est incomplète ; il enchaîne `useCreateAccount` (catégorie `cash` si `kind` = courant, `cto` si titres, `autre` sinon ; `entity`, `zone: 'ma'`, `currency: 'MAD'`, `first` = valeur du jour) ou `useSaveSnapshot` (compte existant), puis navigue vers `vue/<view>`. Erreurs : `ErrorBanner` ; zéro compte détecté → message + bouton « Choisir une autre image ». L'image reste sélectionnée en cas d'échec.
- [ ] **Step 4: `NewAccountPage`.** Lit `?view=` : préremplit `entity` et `zone` (`ma` → MAD, sinon `fr`) via `viewParts`, pour les boutons « Nouveau compte » des vues.
- [ ] **Step 5: Vérifier.** `pnpm typecheck` et `pnpm build` (scan anti-secrets du bundle) → sans erreur ; en `pnpm dev`, avec le worker simulé ou réel, l'écran de validation s'affiche et l'enregistrement crée/met à jour les comptes MAD d'une vue Maroc.
- [ ] **Step 6: Commit.** `git add apps/hub && git commit -m "patrimoine : import des soldes marocains par capture"`

---

### Task 6: Documentation, vérification complète, déploiement

**Files:**
- Modify: `workers/wealth/AGENT.md`, `CLAUDE.md` (§2 mention du worker `wealth`)

- [ ] **Step 1: Documenter.** `AGENT.md` : section « Route /scan (hub) » (JWT, CORS, secret `ANTHROPIC_API_KEY`, aucun stockage de l'image, coût) ; `CLAUDE.md` §2 : la phrase sur `workers/wealth/src/agent.ts` mentionne aussi la lecture des captures par `/scan`.
- [ ] **Step 2: Vérification complète.** `pnpm typecheck`, `pnpm --filter @perso/shared test`, `pnpm --filter @perso/worker-wealth test`, `pnpm build` → tous sans erreur ; `node scripts/check-secrets.mjs apps/hub` → propre.
- [ ] **Step 3: Revue.** Relire le diff de la branche contre la spec (sections 3 à 5) : chaque exigence a un code et un test.
- [ ] **Step 4: Déployer le worker.** `cd workers/wealth && pnpm exec wrangler deploy`. Vérifier : `curl -s -X POST https://wealth.<compte>.workers.dev/scan` → 401 `{"error":"unauthorized"}` ; `OPTIONS` avec l'origine du hub → 204.
- [ ] **Step 5: Secret.** `pnpm exec wrangler secret put ANTHROPIC_API_KEY` (clé fournie par l'utilisateur ; jamais écrite dans un fichier).
- [ ] **Step 6: Front.** Définir `VITE_WEALTH_WORKER_URL` dans les variables de build Cloudflare Pages ; pousser la branche, ouvrir la PR, fusionner dans la branche principale (le build Pages part au push) ; vérifier que le bundle déployé contient la nouvelle route.
- [ ] **Step 7: Mettre à jour la PR/commit final** et résumer ce qui reste à faire par l'utilisateur (première vraie capture, ajustement du prompt si une banque marocaine est mal lue).
