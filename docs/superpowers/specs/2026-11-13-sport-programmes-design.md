# Sport : choix du programme, séance ciblée, cardio en option, progression par cycles

Date : 2026-11-13 · Module : `apps/hub/src/modules/training`, `packages/shared/src/training*.ts`, `workers/training`

## 1. Objectif

Donner plus de choix dans le module Sport, sur des bases de coach de musculation, et faire progresser au fil des semaines :

1. **Choisir son programme** dans le profil : Auto (actuel), Full body, Haut / Bas, PPL, Split par muscle.
2. **Cibler un ou plusieurs muscles** : remplacer la séance d'un jour par une séance construite pour les muscles choisis.
3. **Pas de cardio dans la séance de musculation** : échauffement sans sauts ni course, plus de finisher imposé ; un **finisher cardio de 10 min en option**, coché au lancement.
4. **Progression sur plusieurs semaines** : cycle de 6 semaines (5 de construction, 1 allégée), volume et intensité qui montent dans le cycle, en plus de la double progression déjà en place.

## 2. Décisions (validées avec l'utilisateur)

| Sujet | Décision |
|---|---|
| Programmes proposés | Full body, Haut / Bas, PPL, Split par muscle, plus « Auto » (comportement actuel). |
| Cardio | Séance musculation pure par défaut ; finisher cardio 10 min optionnel par séance. Les jours « Circuit cardio » ne restent qu'en mode Auto avec l'objectif Forme ou Sèche (choix explicite de l'utilisateur par son objectif). |
| Séance ciblée | Remplace la séance du jour choisi ; plusieurs muscles possibles. |

## 3. Bases « coach » retenues

- Volume : 10 à 20 séries difficiles par muscle et par semaine pour l'hypertrophie (méta-analyse Schoenfeld, Ogborn & Krieger 2017 ; repères MEV/MAV de Renaissance Periodization).
- Fréquence : chaque muscle 2 fois par semaine fait en général mieux qu'une seule (Schoenfeld et al. 2016) : PPL sur 6 jours et Haut / Bas sur 4 jours sont recommandés ; le split par muscle (1 fois par semaine) reste proposé avec cette mention.
- Ordre : polyarticulaires lourds d'abord, isolations ensuite. Fourchettes et repos existants (`SCHEMES`) conservés.
- Échauffement : mobilité générale (3-4 min) puis **séries d'approche** sur le premier exercice (≈ 50 % × 8, puis 70 % × 4), pas de cardio.
- Progression : double progression séance après séance (existante) + cycle de 6 semaines :
  - semaines 1-2 : volume de base, 2-3 répétitions en réserve (RIR 2-3) ;
  - semaines 3-4 : +1 série sur les exercices d'accessoire, RIR 1-2 ;
  - semaine 5 : +1 série d'accessoire, RIR 0-1 sur la dernière série ;
  - semaine 6 : allégée (deload, une série de moins, -10 %).
  La position dans le cycle = nombre de semaines régulières consécutives (≥ `days_per_week - 1` séances finies) modulo 6. Cela corrige aussi le défaut actuel où la semaine qui suit un deload redéclenchait un deload.

## 4. Données

- Migration `supabase/migrations/20261113120000_training_split.sql` : `training_profile.split text not null default 'auto' check (split in ('auto','full_body','upper_lower','ppl','split_muscle'))`.
- `packages/shared/src/training.ts` : `SPLITS`, `SPLIT_LABELS`, champ `split` dans `trainingProfile` (`default('auto')`).
- Aucune autre table. Le finisher optionnel n'est pas stocké dans le programme : il est ajouté au plan de la séance au lancement (le journal garde ce qui a été fait). La séance ciblée remplace le jour dans `training_programs.days` (même mécanisme que l'échange d'exercice).

## 5. Catalogue

- Nouveau type `Muscle` : `pecs`, `dos`, `epaules`, `biceps`, `triceps`, `quadriceps`, `ischios_fessiers`, `mollets`, `abdos` ; `muscleOf(exercise)` (déduit du schéma moteur, surchargeable par exercice). Nouveau schéma moteur `calves`.
- 21 exercices ajoutés (salle surtout) : développé incliné haltères / barre, écarté haltères / poulie, presse pectoraux, tirage horizontal, pull-over poulie, face pull, oiseau, élévations latérales poulie, curl barre / marteau / poulie, extension poulie, barre au front, presse à cuisses, leg extension, leg curl, soulevé de terre, mollets debout, relevé de jambes, crunch poulie. Les ids existants ne changent pas.
- Illustrations : alias vers la figure la plus proche (`poses.ts`), sinon l'icône par défaut déjà gérée par `Figure`.

## 6. Planificateur (`training-planner.ts`)

- `scheduleFor(split, goal, n)` : séquence de séances selon le programme ; `splitFallback(split, n)` donne le programme effectif et un message si le nombre de jours ne convient pas (PPL < 3 jours → Haut / Bas ; Split par muscle < 4 jours → PPL, < 3 → Full body).
- Gabarits enrichis (PUSH, PULL, LEGS, UPPER, LOWER avec isolations et mollets) et nouveaux gabarits du split par muscle (PECS, DOS, JAMBES, EPAULES, BRAS, EPAULES_BRAS). Une deuxième occurrence du même gabarit dans la semaine décale les variantes (PPL ×2 : exercices différents).
- Plus de finisher dans `buildStrengthDay` ; `withFinisher(day, level)` l'ajoute à la demande.
- Échauffement sans cardio + note « séries d'approche » sur le premier exercice principal.
- `cycleWeek(ctx)` (1-6), `needsDeload` = semaine 6 ; séries d'accessoire +1 en semaines 3-5 ; résumé de la semaine avec « Semaine n/6 du cycle » et la consigne RIR.
- `buildTargetedDay(muscles, profile, day, history)` : séance ciblée (1 muscle → 4 exercices, 2 → 3 chacun, 3+ → 2 chacun ; mollets 1, ordre des gros muscles aux petits), puis ajustée à `session_min`.
- `weeklySetsByMuscle(days)` : séries de travail par muscle sur la semaine (affichées avec la plage 10-20).

## 7. Interface

- Profil : sélecteur « Programme » (5 choix) avec la mention coach et le message de repli si les jours ne conviennent pas. Enregistrer recalcule la semaine (comportement actuel).
- Semaine : bouton « 🎯 Cibler des muscles » sur le jour affiché (y compris un jour de repos) → feuille de choix multiple → « Remplacer la séance ». Case « ＋ Finisher cardio 10 min » avant de démarrer une séance de musculation. Volume hebdomadaire par muscle dans l'en-tête. Note de séries d'approche visible dans la liste et dans le lecteur.
- Worker `training` : transmet `split` à l'agent hebdomadaire ; `AGENT.md` lui demande de respecter le programme choisi et l'absence de cardio en séance.

## 8. Tests

`packages/shared/tests/training-planner.test.ts` : chaque programme × jours (titres attendus, repli), aucune séance de musculation ne contient de bloc `circuit` ni d'exercice `cardio`, `withFinisher` ajoute un bloc circuit, `cycleWeek` (1, 3, 6 → deload, 7 → 1), séries d'accessoire +1 en semaine 3, séance ciblée (exercices du bon muscle, sans doublon, matériel respecté, durée), `weeklySetsByMuscle`, profil sans `split` → `auto`. Front : `pnpm typecheck`, `pnpm build`.

## 9. Déploiement

Migration poussée sur Supabase avant le front (le front envoie `split`). Worker `training` redéployé (il embarque le planificateur). Merge sur `main` → Cloudflare Pages.

## 10. Hors périmètre

Nouvelles illustrations dessinées, programmes périodisés sur plusieurs mois au-delà du cycle de 6 semaines, suivi des mensurations.
