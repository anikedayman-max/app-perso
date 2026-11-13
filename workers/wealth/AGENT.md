# Agent « patrimoine » (module Patrimoine)

Tâche planifiée Claude (abonnement, aucun crédit API) qui relève les valeurs
des comptes Interactive Brokers et Qonto et les dépose via ce worker
(CLAUDE.md §2). Elle lit les connecteurs **en lecture seule** et n'a aucun
accès direct à Supabase. Les autres comptes se saisissent dans le hub.

## Qui relève quoi

| Compte | Classement par défaut | Relevé par |
|---|---|---|
| Interactive Brokers perso | perso, international | la tâche planifiée (connecteur IBKR, un seul compte) |
| Qonto (société) | pro, France | la tâche planifiée (connecteur Qonto) |
| Interactive Brokers pro | pro, international | ce worker, par le Flex Web Service d'IBKR |
| Banques, PEA, Maroc, or… | choisi à la création | saisie manuelle dans le hub |

Le classement perso / pro et la zone se corrigent dans le hub ; un relevé ne les
écrase jamais. Le relevé Flex part à la fin de chaque `PUT /agent/snapshot`
(un seul déclencheur quotidien, aucun cron), ou seul par `POST /agent/flex`.

## Route `POST /scan` (appelée par le hub, pas par l'agent)

Le hub envoie la capture d'écran des soldes de comptes marocains (JPEG base64
≤ 1,4 Mo, réduite à 1280 px côté navigateur) avec `{ image, entity, currency }`.
Le worker la fait lire par un modèle de vision **Cloudflare Workers AI**
(liaison `AI`, modèle `CAPTURE_MODEL`, défaut `@cf/google/gemma-4-26b-a4b-it`)
et renvoie `{ accounts: [{ name, kind, balance, currency }], note }` : une
**proposition**, rien n'est écrit en base. Le hub la fait valider (rapprochement
avec les comptes existants, taux EUR/MAD) puis enregistre lui-même via la RLS
des comptes manuels.

- Coût : nul. Allocation gratuite de 10 000 neurons par jour ; une capture en
  consomme environ 20. Aucune clé API, aucun secret à poser.
- Auth : JWT de session Supabase en `Authorization`, réservé à `OWNER_USER_ID` ;
  CORS limité à `ALLOWED_ORIGINS` (`wrangler.jsonc`).
- Un solde illisible revient à `null` : le modèle n'estime jamais un montant.
- La capture n'est ni stockée ni loguée (seuls le nombre de comptes et de
  jetons le sont).
- Codes d'erreur : `unauthorized` (401), `bad_request` (400),
  `ai_quota` (allocation du jour épuisée) / `scan_failed` (502).
- Changer de modèle : un modèle de vision accessible au plan gratuit (la page
  tarifs de Workers AI liste ceux qui exigent le plan payant), puis
  `wrangler deploy`.

## Compte IBKR pro (Flex Web Service)

Un jeton Flex ne permet que de télécharger un rapport : lecture seule par
construction. À faire une fois, connecté au **compte IBKR de la société** :

1. Portail IBKR → Performance & Reports → Flex Queries → créer une
   **Activity Flex Query** (format XML, période « Last Business Day ») avec les
   sections :
   - Account Information (champs Account ID, Currency)
   - Open Positions (Symbol, Description, Asset Class, Sub Category, Currency,
     Quantity, Mark Price, Position Value, Cost Basis Price, FX Rate To Base,
     Conid ; option « Summary »)
   - Cash Report (Currency, Ending Cash)
   - Net Asset Value (NAV) in Base (Total), facultative
   - Conversion Rates, obligatoire si la devise de base n'est pas l'euro
2. Noter le **Query ID**, puis Flex Web Service → activer et générer le **jeton**.
3. Les déposer comme secrets (jamais dans le dépôt) :
   ```bash
   cd workers/wealth
   pnpm exec wrangler secret put IBKR_FLEX_TOKEN
   pnpm exec wrangler secret put IBKR_FLEX_QUERY_ID
   ```
4. Tester : `curl -s -X POST -H "authorization: Bearer $TOKEN" https://wealth.<compte>.workers.dev/agent/flex`
   Une donnée manquante (taux, devise de base, liquidités) donne une erreur qui
   nomme la section à ajouter : rien n'est estimé.

Non vérifié contre un vrai rapport IBKR au moment de l'écriture : le format
suit la documentation Flex (attributs `OpenPosition`, `CashReportCurrency`,
`ConversionRate`). Le premier `POST /agent/flex` fait foi.

## Mise en service

```bash
# 1. Jeton dédié (à garder pour la tâche planifiée, jamais versionné)
TOKEN="agt_$(openssl rand -hex 32)"; echo "$TOKEN"
printf '%s' "$TOKEN" | shasum -a 256 | cut -d' ' -f1   # -> AGENT_TOKEN_SHA256 dans wrangler.jsonc

# 2. Déploiement (après `supabase db push` de la migration wealth)
cd workers/wealth
pnpm exec wrangler secret put SUPABASE_SECRET_KEY
pnpm exec wrangler deploy

# 3. Test
curl -s -H "authorization: Bearer $TOKEN" https://wealth.<compte>.workers.dev/agent/context | head -c 400
```

Dans la tâche planifiée, mettre **le jeton `agt_…`**, pas son empreinte.

## Prompt de la tâche (chaque jour ou chaque semaine, ~20 h Europe/Paris)

```text
Tu relèves le patrimoine du module « Patrimoine » de mon app perso et tu le
déposes via son worker. Ne modifie aucun dépôt, n'affiche jamais le jeton.

RÈGLE ABSOLUE : lecture seule. Outils autorisés UNIQUEMENT :
- Interactive Brokers : get_account_summary, get_account_balances, get_account_positions
- Qonto : list_bank_accounts
Tout autre outil IBKR ou Qonto est interdit (ordres, alertes, watchlists,
virements, cartes, factures…). En cas de doute : n'appelle pas l'outil.

TOKEN='agt_A_REMPLACER'   # si la valeur vaut encore agt_A_REMPLACER : arrête-toi, « Jeton non configuré ».
API=https://wealth.<compte>.workers.dev

1. curl -s -H "authorization: Bearer $TOKEN" $API/agent/context > /tmp/ctx.json
   401 : jeton refusé, arrête-toi et signale-le.
   Contenu : today, known_accounts (comptes déjà connus, avec external_ref),
   categories, asset_classes, format (forme attendue).

2. IBKR : pour chaque compte, valeur nette (net liquidation) et positions.
   - Compte : source "ibkr", external_ref = identifiant du compte IBKR,
     category "cto" (sauf si known_accounts indique autre chose), currency =
     devise de base du compte, value = valeur nette, value_eur = contre-valeur EUR.
   - Lignes : symbol, name, asset_class (action, etf, obligation, fonds,
     option, crypto, cash, autre), currency, quantity, avg_cost (PRU, ou null),
     price, value_eur.

3. Qonto : un compte par compte bancaire. source "qonto", external_ref =
   identifiant du compte Qonto, category "cash", value = solde, value_eur =
   solde en EUR, holdings [].

   Un symbole n'apparaît qu'une fois par compte : pour une option, symbol =
   description complète du contrat ; liquidités = une ligne par devise
   (ex. "CASH.USD").

   Taux de change (value_eur) : utilise UNIQUEMENT les taux ou contre-valeurs
   en devise de base que renvoient get_account_summary / get_account_balances.
   Si une devise n'y figure pas : n'invente et n'estime aucun taux, arrête-toi
   et signale « taux EUR/<devise> indisponible ».

4. Garde les external_ref de known_accounts pour les comptes déjà connus.
   Écris le JSON avec Python (json.dump, ensure_ascii=False) dans /tmp/snap.json :
   {"as_of": today, "accounts": [...]}

5. curl -s -w "\n%{http_code}" -X PUT -H "authorization: Bearer $TOKEN" \
     -H "content-type: application/json" --data-binary @/tmp/snap.json $API/agent/snapshot
   200 = terminé. 422 invalid_snapshot : lis "detail", corrige, renvoie (2 essais max).

6. Réponse finale courte en français : date, nombre de comptes et de lignes,
   total en EUR, ou l'erreur rencontrée.
```
