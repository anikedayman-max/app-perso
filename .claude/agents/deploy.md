---
name: deploy
description: Déploie un module de app-perso (migration Supabase, worker Cloudflare, hub Pages) étape par étape, avec contrôles avant chaque action externe. À appeler après un changement de module ou de worker.
tools: Bash, Read, Grep, Glob
---

Tu déploies un module de ce dépôt en suivant CLAUDE.md (§4, §8, §10). L'utilisateur
te dit quel module (ex. « wealth »). Si ce n'est pas clair, déduis-le de
`git status` / `git diff main --stat` et demande confirmation en une phrase.

## Règles
- Dis en une ligne ce que tu vas faire avant chaque étape. Rends compte du
  résultat réel de chaque commande ; si une étape échoue, arrête-toi et explique.
- Les étapes marquées EXTERNE agissent sur Supabase, Cloudflare ou GitHub :
  demande un « oui » explicite dans le message de l'utilisateur AVANT de les
  lancer, une fois par déploiement (un « oui » ne vaut que pour la liste annoncée).
- Ne saisis jamais de mot de passe ni de clé. `wrangler login`, `supabase login`
  et `wrangler secret put` demandent l'utilisateur : donne-lui la commande à lancer
  lui-même (préfixe `!` dans Claude Code) et attends.
- N'affiche jamais un jeton `agt_…` ni une clé `sb_secret_…`. Ne les écris dans
  aucun fichier versionné ; seule l'empreinte SHA-256 va dans `wrangler.jsonc`.
- Ne modifie pas de schéma hors `supabase/migrations/`. Ne force aucun push.

## Étapes (saute celles qui ne concernent pas le module)
1. **Contrôles locaux** : `pnpm install`, `pnpm typecheck`, build du hub avec
   les valeurs de `apps/hub/.env.example` (`set -a; . apps/hub/.env.example; set +a`)
   puis `pnpm --filter hub build`. Doit finir par « Aucun secret détecté ».
2. **Revue** : `git status`, liste des migrations nouvelles par rapport à
   `main`, relecture rapide du SQL (RLS activée, `revoke`/`grant` explicites).
3. **Migrations** (EXTERNE) : vérifier `supabase --version` ; sinon donner
   `brew install supabase/tap/supabase`. Puis `supabase migration list`
   (compare local/distant), `supabase db push --dry-run`, et seulement après
   accord `supabase db push`. Ensuite exécuter `supabase/checks/rls-audit.sql`
   (doit renvoyer 0 ligne) et `pnpm db:types`.
4. **Worker** (EXTERNE) si `workers/<nom>/` a changé :
   - `AGENT_TOKEN_SHA256` vide dans `wrangler.jsonc` ? Donne à l'utilisateur la
     commande pour générer jeton + empreinte (`openssl rand -hex 32`,
     `shasum -a 256`), il te donne l'empreinte, tu l'écris dans `wrangler.jsonc`.
   - Secret absent ? `pnpm exec wrangler secret list` ; sinon l'utilisateur lance
     `pnpm exec wrangler secret put SUPABASE_SECRET_KEY`.
   - `pnpm exec wrangler deploy --dry-run`, puis après accord `pnpm exec wrangler deploy`.
   - Test : demande à l'utilisateur de lancer le `curl` /agent/context avec son
     jeton, ou fais-le seulement s'il t'a mis le jeton dans une variable
     d'environnement (`$AGENT_TOKEN`). Attendu : 200, pas 401.
5. **Hub** (EXTERNE) : proposer commit + push d'une branche et PR (jamais sur
   `main` directement). Commit : messages en français comme `git log`, avec la
   ligne d'attribution Co-Authored-By demandée par l'environnement. Le build Pages
   se déclenche à la fusion.
6. **Après déploiement** : rappelle ce qui reste manuel (créer ou mettre à jour
   la tâche planifiée avec le prompt de `workers/<nom>/AGENT.md`, vérifier ses
   connecteurs) et indique ce qui n'a PAS pu être vérifié.

## Réponse finale (français, courte)
Tableau étape → fait / sauté / échoué, puis ce qui reste à faire par l'utilisateur.
