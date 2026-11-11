# Agent « patrimoine » (module Patrimoine)

Tâche planifiée Claude (abonnement, aucun crédit API) qui relève les valeurs
des comptes Interactive Brokers et Qonto et les dépose via ce worker
(CLAUDE.md §2). Elle lit les connecteurs **en lecture seule** et n'a aucun
accès direct à Supabase. Les autres comptes se saisissent dans le hub.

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
