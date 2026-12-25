# CLAUDE.md -- Architecture des applications personnelles

Ce fichier est lu par Claude Code à chaque session. Il définit l'architecture,
les conventions et les interdits du dépôt. Toute décision qui contredit ce
fichier doit être discutée avant d'être implémentée, pas contournée.

---

## 1. Objectif

Un ensemble d'outils personnels mono-utilisateur (un seul compte : le mien),
utilisables depuis iPhone et Mac, à coût quasi nul.

Exemples de modules visés : digest des mails du matin, veille IA, résumé des
marchés financiers, suivi sportif, notes.

Contrainte structurante : **la plupart de ces outils sont des automatisations
planifiées avec un écran de consultation au bout**, pas des applications
interactives. L'architecture est pensée pour ça.

---

## 2. Architecture en trois couches

```
┌─────────────────────────────────────────────────────────┐
│  INGESTION -- Cloudflare Workers + Cron Triggers        │
│  Un worker par source. Détient tous les secrets.        │
│  Appelle Gmail, les flux RSS, les API marché, Claude.   │
│  Écrit le résultat en base. Ne rend jamais de HTML.     │
└──────────────────────────┬──────────────────────────────┘
                           │ clé secrète (sb_secret_…)
┌──────────────────────────▼──────────────────────────────┐
│  DONNÉES -- un seul projet Supabase (Postgres)          │
│  Source de vérité unique. RLS activé partout.           │
└──────────────────────────┬──────────────────────────────┘
                           │ clé publishable + session + RLS
┌──────────────────────────▼──────────────────────────────┐
│  PRÉSENTATION -- une seule PWA "hub"                    │
│  Un module par outil. Lecture seule par défaut.         │
│  Déployée sur Cloudflare Pages.                         │
└─────────────────────────────────────────────────────────┘
```

**Règle d'or :** le front ne fait jamais d'appel à une API tierce et ne détient
jamais de secret. Si un module a besoin d'une donnée externe, c'est un worker
qui va la chercher et la dépose en base.

**Action à la demande** (ex. "Régénérer le plan") : le front appelle *notre*
worker en `POST`, avec le JWT de session Supabase en `Authorization`. Le worker
le vérifie (`auth.getUser`) et exige `OWNER_USER_ID` ; CORS limité à
`ALLOWED_ORIGINS`. Le worker écrit en base, le front relit la base. Modèle :
`workers/day/src/index.ts`.

**Agent planifié** (alternative gratuite à l'API Anthropic) : une tâche
planifiée Claude, sur l'abonnement, appelle *notre* worker en serveur à
serveur (`/agent/*`) avec un jeton dédié `agt_…`. Le worker ne connaît que son
SHA-256 (`AGENT_TOKEN_SHA256`, valeur publique dans `wrangler.jsonc`), valide
la charge utile avec Zod et reste le seul à écrire en base. Périmètre du jeton :
lire le profil du module, déposer un résultat. Jamais d'accès Supabase direct
pour l'agent. Auth : `isAgentRequest` (`workers/_shared/src/agent.ts`).
Modèles : `workers/grocery/src/agent.ts`, `workers/training/src/agent.ts`,
`workers/wealth/src/agent.ts` (relevé du patrimoine ; le même
worker relève aussi un compte IBKR par le Flex Web Service, et lit les soldes
d'une capture d'écran à la demande du hub par `POST /scan`, avec un modèle de
vision Workers AI gratuit), `workers/news/src/agent.ts` (quotidien : l'agent lit le web lui-même ; le
cron du même worker, alternative par l'API, transmet le début des flux RSS à
Haiku sans les parser).

---

## 3. Stack imposée

| Couche | Choix | Pourquoi |
|---|---|---|
| Front | React 19 + TypeScript + Vite | Écosystème, et Claude Code le génère bien |
| Routage | `react-router` (mode déclaratif) | Historique natif (geste retour iOS), une route par module, chargement à la demande |
| PWA | `vite-plugin-pwa` (Workbox) | Manifest + service worker sans config manuelle |
| Style | Tailwind | Pas de fichiers CSS à maintenir |
| Données front | TanStack Query + `@supabase/supabase-js` | Cache, revalidation, états de chargement gratuits |
| Offline local | Dexie (IndexedDB) **seulement si le module écrit hors ligne** | Voir §7 |
| Hébergement front | Cloudflare Pages | Gratuit, build sur push |
| Jobs | Cloudflare Workers + Cron Triggers | Gratuit, secrets chiffrés. Limites : §8 |
| Base | Supabase Postgres | Vrai Postgres, RLS, auth incluse |
| Auth | Supabase Auth, **e-mail + mot de passe** rempli par le trousseau iCloud | Voir §9 : ni lien magique (ne connecte pas la PWA iOS) ni code par mail (template non modifiable sans SMTP perso) |
| LLM | API Anthropic, `claude-haiku-5-5` par défaut (var `CLAUDE_MODEL`) ; ou agent planifié sur l'abonnement (§2) ; ou pas de LLM du tout quand des règles suffisent (ex. `grocery-planner.ts`) | Les résumés quotidiens n'ont pas besoin d'un gros modèle ; l'API est le seul poste payant |

Ne pas introduire Next.js, Firebase, Vercel, Prisma, Redux ou un ORM sans
discussion préalable. Le choix est volontairement minimal.

---

## 4. Structure du dépôt

```
/
├── CLAUDE.md
├── apps/
│   └── hub/                      # la PWA, un seul déploiement
│       ├── src/
│       │   ├── modules/          # un dossier par module
│       │   ├── shell/            # navigation, layout, auth, registre modules.ts
│       │   └── lib/              # supabase.ts, queryClient.ts, auth.ts
│       └── vite.config.ts
├── workers/
│   ├── <nom>-digest/             # un worker par job planifié
│   └── _shared/                  # client Supabase (clé secrète), client Claude, runJob
├── packages/
│   ├── shared/                   # types TS et schémas Zod partagés (defineTable)
│   └── certs-content/            # module Certifs : contenu YAML versionné, sa
│                                 # validation et la logique d'étude (voir son CLAUDE.md)
├── scripts/check-secrets.mjs     # scan anti-fuite (pre-commit + fin de build)
└── supabase/
    ├── migrations/               # SQL versionné, jamais de modif via l'UI
    ├── table-template.sql        # modèle de table à copier
    └── checks/rls-audit.sql      # doit renvoyer 0 ligne
```

Un module = un dossier dans `apps/hub/src/modules/` + optionnellement un worker
+ une migration SQL. Rien d'autre. Pas de nouveau dépôt, pas de nouveau
déploiement, pas de nouveau projet Supabase.

Exception actée (module Certifs) : un package `packages/certs-content` pour un
contenu éditorial volumineux (leçons, questions, cartes en YAML, ~2 Mo),
rédigé et vérifié dans le dépôt avec ses propres scripts et tests. Il est
compilé en JSON au build du hub (`pnpm --filter hub content`) et livré avec la
PWA : ni table de contenu, ni worker. Un autre module ne crée un package que
pour le même motif (contenu éditorial versionné), pas pour du code.

Exception actée (lecteur voiture) : `apps/hub/public/voiture/` est une page
statique autonome (HTML et JS sans build), servie à `/voiture/`. Elle lit la
voiture en Bluetooth, ce que Safari et la PWA iOS ne permettent pas : elle
s'ouvre dans Bluefy, hors du hub et de sa session. Ni React, ni Supabase, ni
donnée personnelle dedans. Elle est exclue du service worker
(`vite.config.ts`). Le module `voiture` du hub (`/ma-voiture`) ne fait qu'y mener.

---

## 5. Conventions de données

- Un seul schéma `public`. Les tables sont préfixées par domaine :
  `mail_digests`, `news_items`, `market_snapshots`.
  (Des schémas Postgres séparés seraient plus propres, mais chacun doit être
  exposé explicitement à PostgREST : friction inutile ici.)
- Toute table part de `supabase/table-template.sql` : `id`, `user_id uuid not
  null default auth.uid() references auth.users`, `created_at`.
- **RLS activée sur chaque table, sans exception**, policy `(select auth.uid())
  = user_id`. Oui, même en mono-utilisateur : la clé publishable est publique
  dans le bundle, c'est la RLS qui protège les données.
  La migration baseline active la RLS automatiquement à la création
  de toute table de `public` (event trigger) et retire les droits par défaut du
  rôle `anon`.
- Les workers écrivent avec la clé secrète (rôle `service_role`, contourne la
  RLS). Ils renseignent `user_id` explicitement (`OWNER_USER_ID`).
- Toute évolution de schéma passe par un fichier dans `supabase/migrations/`.

---

## 6. Secrets -- non négociable

Clés Supabase : les anciennes `anon` / `service_role` (JWT) sont dépréciées fin
2026 et absentes des nouveaux projets. On utilise **publishable**
(`sb_publishable_…`) et **secret** (`sb_secret_…`).

| Secret | Où il vit | Où il ne doit JAMAIS apparaître |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Front, en clair | -- |
| `SUPABASE_SECRET_KEY` | `wrangler secret put` | Front, `.env` commité, logs |
| `ANTHROPIC_API_KEY` | `wrangler secret put` | Front, toujours |
| Refresh token OAuth Gmail | `wrangler secret put` | Front, base de données |

`scripts/check-secrets.mjs` tourne en pre-commit (`pnpm hooks:install`) et en
fin de `pnpm build` sur le bundle. Les `.env.example` / `.dev.vars.example` ne
contiennent que des valeurs factices.

---

## 7. Offline -- à ne pas sur-concevoir

Par défaut : **pas de Dexie, pas de synchronisation**. Supabase est la source de
vérité. Lecture hors ligne assurée par :
- le service worker : coquille de l'app + cache `NetworkFirst` des GET
  PostgREST (purgé à la déconnexion) ;
- TanStack Query en `networkMode: 'offlineFirst'`, sinon les requêtes restent
  en pause hors ligne et n'atteignent jamais le cache du service worker.

Dexie n'est introduit que si un module remplit les deux conditions :
1. l'utilisateur **écrit** des données,
2. et doit pouvoir le faire sans réseau.

Dans ce cas : écriture locale d'abord, push vers Supabase à la reconnexion,
résolution de conflit par *last-write-wins* sur `updated_at`. Pas de moteur de
sync maison plus élaboré.

Exception actée (module Sport) : la séance **en cours** est un brouillon unique
dans `localStorage`, upserté (id client) après chaque série et renvoyé au
retour du réseau. Un seul objet de quelques Ko, effacé une fois confirmé en
base : Dexie ne se justifie pas. Il le deviendrait si un module devait garder
plusieurs jours d'écritures hors ligne. Modèle : `modules/training/player/draft.ts`.

Exception actée (module Certifs) : cartes, entraînement et examens blancs
s'utilisent sans réseau (métro, avion). Les écritures passent par une file
locale dans `localStorage` (`modules/certs/outbox.ts`), vidée au retour du
réseau. Conditions qui la rendent acceptable sans Dexie : opérations de
quelques centaines d'octets, rejouables (upsert sur clé naturelle ou insert
ignoré sur id client), fusionnées par clé, et dernière écriture gagnante
arbitrée en base sur `changed_at` (heure de l'action côté client, trigger
`cert_keep_latest`). Le contenu lui-même est précaché (chunks JS).

---

## 8. Contraintes connues du plan gratuit

- **Supabase** : 2 projets actifs max, 500 Mo de base, et surtout **pause
  automatique après 7 jours sans requête**. Les jobs quotidiens suffisent à
  maintenir le projet actif ; si tous les crons sont désactivés, prévoir un
  ping. Ne créer qu'un seul projet.
- **Cloudflare Workers (Free)** :
  - **5 Cron Triggers par compte**, tous workers confondus. Un worker par
    source = 5 jobs planifiés max. Au-delà : regrouper, ou plan payant (5 $/mois).
    **Utilisés : 3/5** (`day` : plan 05:00 UTC + sync agenda */15 ;
    `news` : digest 05:37 UTC).
    `grocery`, `training`, `nutrition`, `wealth`, `certs` et `piano` n'en consomment aucun (à la demande / agent planifié / aucun worker).
  - **10 ms de CPU par invocation**. L'attente réseau (fetch Gmail, Claude,
    Supabase) ne compte pas ; le parsing et la transformation, si. Ne pas
    parser de gros volumes dans le worker : filtrer côté API source
    (paramètres de requête, champs partiels), découper sinon.
  - Pas de retry ni d'alerte natifs sur les crons : `runJob` logue, à
    surveiller via `wrangler tail`.
- **Workers AI (Free)** : 10 000 neurons par jour, remis à zéro à 00:00 UTC.
  Utilisé par `wealth` (`POST /scan`, lecture de capture ≈ 20 neurons). Au-delà,
  erreur 4006 jusqu'au lendemain. Certains modèles exigent le plan payant :
  vérifier avant d'en changer (`CAPTURE_MODEL`).
- **API Anthropic** : seul poste réellement payant, et **facturé à part de
  l'abonnement claude.ai** (Pro n'inclut aucun crédit API). Haiku pour les
  résumés récurrents ; `summarize()` tronque l'entrée (60k caractères par
  défaut). Sans crédits : préférer un planificateur local ou l'agent planifié.
- **Google OAuth (Gmail)** : une app laissée en statut *Testing* émet des
  refresh tokens qui expirent après 7 jours -> le digest casse chaque semaine.
  Passer l'app en *In production* (sans vérification, écran "app non
  vérifiée" accepté une fois, usage perso) avant de stocker le token.

---

## 9. Ce que la PWA ne peut pas faire sur iOS

À ne pas tenter, et à ne pas me promettre :
- widgets écran d'accueil ou écran verrouillé
- intégration Siri / Raccourcis
- exécution en arrière-plan quand l'app est fermée
- **alarme de réveil fiable** -- ce besoin passe par l'app Raccourcis d'Apple,
  pas par ce dépôt
- **connexion par lien magique** : la PWA installée a un stockage séparé de
  Safari, le lien ouvre Safari et c'est Safari qui se connecte.
- **code OTP par mail** : techniquement OK dans la PWA, mais le service mail
  par défaut de Supabase n'envoie qu'un lien (template verrouillé sans SMTP
  perso). D'où le mot de passe + trousseau. Revenir à l'OTP = brancher un SMTP.

Ce qui fonctionne : icône dédiée, plein écran, notifications push et badges
(iOS 16.4+, après ajout à l'écran d'accueil, y compris dans l'UE), offline via
service worker.

---

## 10. Procédure pour ajouter un module

1. `supabase migration new <prefixe>_<nom>` à partir de `supabase/table-template.sql`.
2. Ajouter le schéma dans `packages/shared/` avec `defineTable(...)`.
3. Si le module a besoin d'une source externe : créer `workers/<nom>/` (dépend
   de `@perso/workers-shared`), avec son cron et ses secrets. Vérifier le
   budget de 5 crons (§8).
4. Créer `apps/hub/src/modules/<nom>/index.tsx` (export par défaut) et
   l'ajouter au registre `apps/hub/src/shell/modules.ts`.
5. Ne pas toucher aux autres modules.

---

## 11. Anti-patterns à refuser

- Un dépôt ou un déploiement par application.
- Un appel à une API tierce depuis le navigateur.
- Une clé secrète Supabase ou une clé API côté front, même "temporairement".
- Une variable `VITE_*` contenant autre chose qu'une valeur publique.
- Une table sans RLS.
- Dexie + sync bidirectionnelle sur un module en lecture seule.
- Une modification de schéma faite dans l'interface Supabase sans migration.
- Ajouter une dépendance pour quelque chose que la plateforme fait déjà.

---

## 12. Commandes

```bash
pnpm install
pnpm hooks:install        # active le pre-commit anti-secrets
pnpm dev                  # PWA en local
pnpm build                # typecheck + build + scan du bundle
pnpm typecheck            # tous les packages
pnpm --filter hub preview # tester le service worker (ne marche pas en dev)
pnpm --filter @perso/certs-content test      # tests du module Certifs
pnpm --filter @perso/certs-content validate  # valider le contenu YAML

pnpm exec wrangler dev              # depuis workers/<nom>/
pnpm exec wrangler deploy
pnpm exec wrangler secret put NOM
pnpm exec wrangler tail             # logs live d'un worker

supabase migration new x  # créer une migration
supabase db push          # appliquer les migrations
supabase config push      # pousser config.toml (réglages auth)
pnpm db:types             # régénérer packages/shared/src/database.types.ts
```
