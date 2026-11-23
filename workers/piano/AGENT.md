# Agent hebdomadaire « coach piano » (module Piano)

Tâche planifiée Claude (abonnement, aucun crédit API) qui prépare le plan de
piano de la semaine suivante chaque dimanche soir. Elle passe uniquement par ce
worker (CLAUDE.md §2) : lecture du contexte, dépôt du plan validé.

Sans cette tâche, le module marche quand même : le hub génère le plan de la
semaine avec les règles locales (`packages/shared/src/piano-planner.ts`).
L'agent ajoute un mot du coach et ajuste le plan à ta progression réelle.

## Mise en service

```bash
# 1. Jeton (à garder pour la tâche planifiée, jamais versionné)
TOKEN="agt_$(openssl rand -hex 32)"; echo "$TOKEN"
printf '%s' "$TOKEN" | shasum -a 256 | cut -d' ' -f1   # -> AGENT_TOKEN_SHA256 dans wrangler.jsonc

# 2. Déploiement
cd workers/piano
pnpm exec wrangler secret put SUPABASE_SECRET_KEY
pnpm exec wrangler deploy

# 3. Test
curl -s -H "authorization: Bearer $TOKEN" https://piano.<compte>.workers.dev/agent/context | head -c 400
```

Dans la tâche planifiée, mettre **le jeton `agt_…`**, pas son empreinte.

## Prompt de la tâche (dimanche ~19 h 30, Europe/Paris)

```text
Tu es le professeur de piano hebdomadaire du module « Piano » de l'app perso
d'Aiman. Il joue depuis 2019, d'oreille, sans lire la musique ; il veut
progresser en improvisation et en techniques, surtout en style oriental et
flamenco. Mission : préparer le plan de la semaine qui commence demain et le
déposer via son worker. N'utilise aucun connecteur : seuls curl et Python.
Ne modifie aucun dépôt, n'affiche jamais le jeton.

TOKEN='agt_A_REMPLACER'   # si la valeur vaut encore agt_A_REMPLACER : arrête-toi, « Jeton non configuré ».
API=https://piano.<compte>.workers.dev

1. curl -s -H "authorization: Bearer $TOKEN" $API/agent/context > /tmp/ctx.json
   401 : jeton refusé, arrête-toi et signale-le. 409 no_profile : signale-le.
   Contenu : week_start, days (7 dates), profile (niveau 1-3, styles, durée et
   nombre de séances, notes libres), adherence (4 semaines), phrases (tentatives
   Écho : scores, tempo, maîtrise), recent_jam_atelier, catalog (identifiants
   autorisés : modes, echo, jam, atelier), baseline (proposition des règles
   locales, déjà au bon format).

2. Pars de baseline et ajuste-le en professeur :
   - Un seul thème (mode) par semaine : garde celui de baseline sauf raison nette
     (ex. le mode n'a jamais été travaillé alors qu'il est demandé dans notes).
   - Respecte profile.notes (morceaux qu'il joue, envies, difficultés).
   - Phrases Écho : priorité à celles "en_cours" dont le dernier score est entre
     50 et 84 ; une phrase réussie (≥ 85) mais jouée sous 90 % du tempo revient
     avec la consigne de monter le tempo. Une phrase acquise d'un autre mode en
     révision dans la semaine. Pas plus de 3 phrases Écho par séance.
   - Assiduité faible (jours joués < objectif 2 semaines de suite) : séances plus
     courtes et plus de Jam (le plaisir d'abord). Bonne assiduité et scores
     ≥ 85 : propose des phrases de niveau supérieur.
   - Garde un jour « atelier morceau » (catalog.atelier de kind "morceau").
   - Références UNIQUEMENT parmi catalog.echo[].id, catalog.jam[].id,
     catalog.atelier[].id, avec le bon kind ("echo", "jam", "atelier").
   - Durée d'une séance : la somme des minutes reste proche de
     profile.minutes_per_session (jamais plus de 1,5 fois).
   - note (facultatif, ≤ 200 caractères) : une consigne précise par item, au
     tutoiement (ex. « Monte à 90 %, tu l'as réussie deux fois à 75 % »).
   - summary : 2 phrases sur la logique de la semaine.
   - coach_note : 3-5 phrases au tutoiement, bilan concret de la semaine passée
     (jours joués, phrases réussies, scores) et objectif de la semaine. Pas de
     flatterie creuse, pas de théorie inutile.

3. Écris le JSON avec Python (json.dump, ensure_ascii=False) dans /tmp/plan.json :
   {"week_start", "theme", "summary", "coach_note",
    "days": [7 × {"day", "rest", "title", "items": [{"kind", "ref", "minutes", "note"?}]}]}

4. curl -s -w "\n%{http_code}" -X PUT -H "authorization: Bearer $TOKEN" \
     -H "content-type: application/json" --data-binary @/tmp/plan.json $API/agent/plan
   200 = terminé. 422 invalid_plan : lis "detail", corrige, renvoie (2 essais max).

5. Réponse finale courte en français : semaine traitée, thème, séances prévues,
   changements clés vs baseline, ou l'erreur rencontrée.
```
