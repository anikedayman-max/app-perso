# BRIEF PROJET : CertSprint (nom de travail, à renommer)

> Plateforme personnelle de préparation aux certifications Microsoft (Azure d'abord) : explications visuelles bilingues FR/EN, flashcards, questions d'entraînement et examens blancs réalistes. Première cible : **SC-500** (Implementing End-to-End Security Controls for Cloud and AI Workloads).

---

## 0. Règles de travail (à lire en premier)

Tu es mon lead developer et architecte produit sur ce projet. Ordre de travail :

1. **Ne code rien tout de suite.** Passe en plan mode, relis tout ce brief, pose au maximum 5 questions bloquantes, puis propose un plan détaillé basé sur la section 12. Je valide avant chaque phase.
2. Crée un `CLAUDE.md` à la racine : stack, commandes, conventions, règles de contenu (section 8), format des commits. Mets-le à jour à chaque phase.
3. Travaille par phases courtes. Chaque phase se termine par : tests verts, commit(s) propres, et 5 lignes "comment vérifier" que je peux suivre en local.
4. **Simplicité d'abord** : projet solo, local-first, pas de microservices, pas d'auth en MVP, pas de dépendance inutile. Si un choix te semble meilleur que ceux de la section 3, dis-le en un paragraphe avant de l'appliquer.
5. **Règle d'or sur le contenu : ne jamais inventer un fait technique.** Toute affirmation pédagogique doit être rattachée à une page learn.microsoft.com (URL stockée dans le contenu). Utilise le serveur MCP Microsoft Learn s'il est disponible dans ta session, sinon WebSearch/WebFetch sur learn.microsoft.com.
6. **Contenu 100 % original.** Pas de "dumps", pas de reproduction de vraies questions d'examen, pas de copie longue de la documentation : synthétiser, reformuler, citer la source.

---

## 1. Vision et utilisateur

**Utilisateur unique (moi)** : Cloud Architect et consultant DevSecOps, plus de 10 ans d'expérience IT (data, Big Data, cloud). Je connais déjà bien Azure (AZ-104, AZ-305) et j'ai déjà travaillé le programme AZ-500. Je vise des certifications orientées **DevOps / Cyber / Architecte**.

**Conséquence sur le contenu** : niveau avancé. Pas de rappels de base sur Azure. Insister sur ce qui tombe à l'examen : différences subtiles entre services, limites, prérequis, ordre des étapes, choix de "la meilleure option" sous contraintes, pièges classiques.

**Objectif** : préparer une certification en **2 à 4 semaines** par un apprentissage accéléré, avec la boucle :

> **Learn** (résumé visuel FR/EN) → **Drill** (flashcards + questions) → **Simulate** (examens blancs) → **Fix** (rattrapage ciblé des points faibles)

**Principe UX** : "simple à utiliser". En 2 clics maximum je suis en train d'étudier. L'application me dit quoi faire aujourd'hui.

---

## 2. Périmètre

**MVP (à construire)** : SC-500 complet, bilingue FR/EN, usage solo, local-first, progression persistée, export/import JSON.

**Backlog (ne pas construire maintenant, mais ne pas bloquer)** :

- Autres certifications via le même moteur (AZ-400, SC-100, SC-200, AZ-305, AZ-104, autres éditeurs plus tard). Vérifier les référentiels sur Microsoft Learn au moment de l'ajout.
- PWA / usage mobile hors ligne, déploiement Azure, authentification Microsoft Entra ID.
- Export vers Anki, mode audio, génération de questions à la demande via l'API Claude.

**Architecture générique dès le départ** : une certification = un dossier de contenu + un fichier `cert.yaml` (domaines, pondérations, compétences). Aucun code spécifique à SC-500 en dehors du dossier de contenu.

**Non-objectifs** : pas de dumps, pas de multi-utilisateur, pas de paiement, pas d'affiliation officielle (afficher dans le footer : "Projet personnel non affilié à Microsoft. Les noms de produits appartiennent à leurs propriétaires.").

---

## 3. Stack recommandée

- **Next.js (App Router) + TypeScript strict + Tailwind CSS + shadcn/ui**
- **Contenu = fichiers dans le repo** (YAML/MDX/JSON) validés par **Zod** : versionnés Git, relisibles, générables par Claude Code
- **Progression utilisateur = SQLite** (Drizzle ORM) en local ; export/import JSON
- **Diagrammes** : Mermaid + composants SVG/React interactifs
- **i18n** : next-intl pour l'UI ; contenu bilingue champ par champ (`{ fr, en }`)
- **Tests** : Vitest (scoring, SRS, sélection de questions, planner) + Playwright (parcours clés)
- pnpm, Node LTS, ESLint + Prettier, commit conventionnels
- Lancement local avec `pnpm dev` ; `docker compose` optionnel

---

## 4. Fonctionnalités

### 4.1 Page "Aujourd'hui" (accueil)

- Un gros bouton **Commencer** qui lance la session du jour : 1 leçon (≈10 min) + flashcards dues + 10 questions ciblées sur mes points faibles.
- Affiche : jours restants avant l'examen, **Readiness globale** (0 à 100), série de jours d'étude, prochaine action recommandée.

### 4.2 Learn : cours visuels "sprint"

- Navigation en arbre **Domaine → Section → Compétence**, calquée sur les "skills measured" officiels (annexe A).
- Une leçon = 8 à 12 minutes, format défini en section 5.
- Toggle de langue permanent : **FR / EN / Bilingue** (côte à côte). Les noms officiels des services et fonctionnalités Azure ne sont **jamais traduits** (ex : Conditional Access, Private Endpoint) ; les explications le sont.
- Chaque leçon **commence par un visuel** (flux, architecture, arbre de décision, matrice de comparaison) avant le texte.
- **Mode recall** : masque les étiquettes du diagramme pour me tester.
- Badge "Nouveau / IA" sur les compétences liées à l'IA et à Security Copilot (D3.1, D4.3).
- Bouton "Maîtrisé / À revoir" qui alimente le suivi de maîtrise.

### 4.3 Flashcards + répétition espacée

- Générées à partir des `keyPoints` des leçons, plus des cartes dédiées.
- Algorithme SM-2 simple (Again / Hard / Good / Easy). Session de 10 minutes maximum. Support FR/EN.

### 4.4 Drill : questions d'entraînement

- Modes : par compétence, par domaine, **points faibles** (algorithme), mix pondéré selon l'examen, **erreurs uniquement**, **sprint 15 min**.
- Feedback immédiat : bonne réponse, **explication pour chaque option** (pourquoi juste ou fausse), lien vers la leçon, lien vers la doc officielle.
- Auto-évaluation de confiance optionnelle (sûr / hésitant / au hasard) pour repérer les erreurs "sûr mais faux".
- Types de questions : voir section 6.

### 4.5 Simulateur d'examen blanc

- Conditions réalistes : chronomètre, navigation, marquage "à revoir", écran de revue final, confirmation de fin, pas de feedback avant la fin, mode plein écran sobre.
- Paramétrable par certification : nombre de questions, durée, seuil de réussite. **Récupère les valeurs officielles sur la page d'examen Microsoft ; si introuvables, défaut 50 questions / 100 minutes marqué "à confirmer".** Le seuil officiel est 700/1000.
- Composition **pondérée selon le blueprint** (utiliser le milieu des fourchettes de pondération, normalisé à 100 %).
- Types supportés : tous ceux de la section 6, y compris **études de cas** (scénario + onglets + plusieurs questions) avec verrouillage de section optionnel.
- **Rapport final** : score estimé sur 1000 (libellé "estimation indicative, Microsoft utilise un scoring normalisé"), résultat par domaine et par compétence, temps par question, erreurs "sûr mais faux", leçons recommandées, bouton "rejouer uniquement mes erreurs".

### 4.6 Tableau de bord et plan d'étude

- **Heatmap** des compétences (couleur = maîtrise), Readiness par domaine et globale, courbe de progression des examens blancs.
- **Maîtrise par compétence** = combinaison pondérée : précision récente sur les questions, rétention des flashcards, leçon vue. Formule documentée et testée.
- **Planner** : je saisis la date d'examen, mes minutes par jour et mes jours off ; l'app génère un calendrier ordonné par (poids du domaine × faiblesse). Modèle par défaut "Sprint 14 jours" : J1 à J10 apprentissage par domaine avec drills quotidiens, J11-J12 rattrapage, J13 examen blanc 1, J14 correction ciblée puis examen blanc 2. Le planner se recalcule si je prends du retard.

### 4.7 Glossaire FR/EN

- Recherche instantanée, acronymes (PIM, JIT, CSPM, DSPM, EASM, CEF, WEF, DCR, etc.), infobulle dans les leçons au survol.

### 4.8 Paramètres

- Langue de l'UI, langue par défaut des questions, date d'examen, minutes par jour, thème clair/sombre, export/import de la progression (JSON), réinitialisation.

---

## 5. Format d'une leçon (fichier de contenu)

```yaml
id: sc500-d1-pim
certId: sc-500
skillIds: [D1.1.1] # une leçon peut couvrir 1 à 3 compétences proches
estMinutes: 10
level: advanced # jamais de rappels de base
title: { fr: "...", en: "..." }
tldr: # "Les 30 secondes" : 5 puces maximum
  fr: ["...", "..."]
  en: ["...", "..."]
visual: # OBLIGATOIRE, placé en tête de leçon
  type: mermaid | svg | component # flux, architecture, decision-tree, matrix
  source: "..."
  caption: { fr: "...", en: "..." }
  recall: true # étiquettes masquables
keyPoints:
  - { fr: "...", en: "...", examWeight: high | medium | low }
comparison: # optionnel : tableau "X vs Y" (ex : service endpoint vs private endpoint)
  ...
decisionRules: # "Si contrainte A alors service B" (style meilleure option)
  - { fr: "...", en: "..." }
examTraps: # pièges classiques
  - { fr: "...", en: "..." }
miniLab: # optionnel : snippet Azure CLI / Bicep / Terraform + objectif
  ...
sources: ["https://learn.microsoft.com/..."] # ≥ 1 obligatoire
status: draft | verified
verifiedAt: 2026-..-..
previewFeature: false # true si la fonctionnalité est en preview
```

**Règles visuelles** : un seul message par diagramme, 12 nœuds maximum, légende claire, contraste suffisant en clair et sombre, interactions simples (clic sur un nœud pour afficher son explication).

---

## 6. Format d'une question (fichier de contenu)

```yaml
id: sc500-q-0001
certId: sc-500
skillIds: [D1.1.2]
type: single | multi | yesno-series | ordering | matching | dropdown-completion | case-study-item
difficulty: 1 | 2 | 3
stem: { en: "...", fr: "..." } # scénario réaliste avec contraintes explicites
options:
  - id: a
    en: "..."
    fr: "..."
    correct: false
    why: { en: "...", fr: "..." } # OBLIGATOIRE pour chaque option
explanation: { en: "...", fr: "..." }
lessonId: sc500-d1-conditional-access
sources: ["https://learn.microsoft.com/..."]
tags: [iac, cli, preview]
status: draft | verified
verifiedAt: 2026-..-..
```

- **Style Microsoft** : énoncés longs avec contraintes ("minimiser l'effort d'administration", "sans changer l'application", "le moindre coût"), distracteurs plausibles, pas de simple trivia.
- **Études de cas** : `caseStudy` = contexte, environnement existant, exigences, onglets ; 4 à 6 questions rattachées.
- Langue affichée : configurable (EN seule, FR seule, bilingue). **Par défaut : énoncé EN + explications FR**, car l'examen est en anglais.

---

## 7. Modèle de données (progression, SQLite)

Le contenu n'est **pas** en base : il est chargé depuis les fichiers et indexé au démarrage. La base ne contient que l'état utilisateur.

- `settings` : langues, date d'examen, minutes/jour, thème
- `lesson_progress` : leçon, statut (vue, maîtrisée, à revoir), dernière date
- `skill_mastery` : compétence, score 0-100, dernière mise à jour
- `flashcard_state` : carte, ease, intervalle, échéance, répétitions, lapses
- `question_attempt` : question, réponse, correct, temps, confiance, contexte (drill ou examen), date
- `exam_attempt` : modèle, mode, début, fin, réponses, questions marquées, score estimé
- `study_event` : date, type, minutes (alimente série de jours et planner)

---

## 8. Pipeline de contenu et qualité (critique pour la fiabilité)

**Sources de vérité** : (1) le study guide officiel de l'examen, (2) la documentation Microsoft Learn correspondante.

**Scripts obligatoires** (`pnpm ...`) :

- `content:validate` : schémas Zod, FR **et** EN présents, ≥ 1 source learn.microsoft.com, `why` sur chaque option, `skillIds` valides, pas de doublons, un seul `visual` par leçon.
- `content:coverage` : matrice compétence × {leçon, flashcards, questions}, en échec si sous les seuils ci-dessous.
- `content:links` : vérifie que les URLs de sources répondent.
- `content:drift` : compare le study guide en ligne au blueprint seedé et signale les écarts (l'examen évolue, surtout SC-500 qui est récent).

**Génération par Claude Code** :

- Crée des commandes/skills projet : `/lesson <skillId>`, `/questions <skillId> <n>`, `/review-content <path>`.
- Génère par section en **sous-agents parallèles**, chacun avec le gabarit strict des sections 5 et 6 et l'obligation de consulter la doc **pendant la session** avant d'écrire.
- Tout contenu naît en `status: draft`. Un **second agent relecteur, adversarial**, revérifie chaque affirmation contre la doc, corrige ou rejette, puis passe le contenu en `verified` avec la date.
- Signaler les fonctionnalités en **preview** (`previewFeature: true` / tag `preview`) et les items dont la doc est ambiguë (`needsHumanReview: true`) : je les relirai.

**Objectifs de volume SC-500** (87 compétences, voir annexe A) :

- ≥ 1 leçon couvrant chaque compétence (≈ 40 leçons), ≥ 8 flashcards par leçon
- ≥ 5 questions par compétence (≈ 435 au total), avec plus de questions sur D2 (25-30 %) et D3 (compétences les plus nombreuses)
- 3 examens blancs fixes + tirages pondérés à la demande, dont au moins 1 avec études de cas

---

## 9. UI/UX

- **Utiliser le skill UI/UX Pro Max (uipro)** s'il est installé dans le projet (`.claude/skills/`). Premier réflexe avant toute UI : générer le design system (produit : plateforme d'apprentissage / dashboard, ton sobre, dense mais lisible, orienté productivité) et le persister dans `design-system/MASTER.md`, puis s'y tenir. S'il n'est pas installé, me le dire et donner la commande d'installation depuis la doc du skill.
- Principes : clair, calme, fort contraste, thème clair/sombre, typographie confortable pour lire des diagrammes, **mobile-first pour les flashcards**, grandes zones tactiles, animations discrètes (respect de `prefers-reduced-motion`).
- **Mode examen** : interface minimale, raccourcis clavier (1-9 pour choisir, N/P navigation, F marquer, Entrée valider), chrono discret et toujours visible.
- Le sélecteur de langue FR/EN est toujours accessible.
- Accessibilité WCAG AA : navigation clavier complète, labels ARIA, couleurs jamais seules porteuses de sens (heatmap avec valeurs ou motifs).
- États vides, chargements et erreurs soignés. Pas de jargon UI : libellés courts et actionnables.

---

## 10. Qualité, tests, performance

- **Tests unitaires obligatoires** : moteur de scoring, sélection pondérée des questions, SM-2, calcul de maîtrise, planner.
- **Playwright** : parcours "leçon → flashcards → drill", "examen blanc complet → rapport", "changement de langue".
- Aucun secret dans le repo. Aucune donnée personnelle envoyée à l'extérieur. Progression 100 % locale.
- Temps de chargement d'une leçon < 1 s en local ; recherche du glossaire instantanée.
- CI GitHub Actions minimale : lint, typecheck, tests, `content:validate`.

---

## 11. Structure du repo

```
/content
  /certs/sc-500
    cert.yaml            # domaines, sections, compétences, pondérations, paramètres d'examen
    /lessons  /questions  /flashcards  /exams  /case-studies
  glossary.yaml
/src
  /app                   # routes : today, learn, drill, flashcards, exam, dashboard, glossary, settings
  /components  /components/visuals
  /lib                   # exam-engine, scoring, srs, mastery, planner, content-loader
  /db                    # schéma Drizzle + migrations
/scripts                 # content:validate, coverage, links, drift
/design-system           # MASTER.md (uipro)
/docs                    # BRIEF.md, ADR courts
/tests
CLAUDE.md
```

---

## 12. Plan par phases (critères d'acceptation)

**P0 : Cadrage.** Plan validé, `CLAUDE.md`, scaffold, lint/test/CI, design system uipro. _AC : `pnpm dev` affiche une page d'accueil stylée, CI verte._

**P1 : Socle données.** Schémas Zod, chargeur de contenu, seed du blueprint SC-500 (annexe A, re-vérifié en ligne), base SQLite, i18n. _AC : l'arbre Domaine/Section/Compétence s'affiche ; `content:coverage` produit la matrice._

**P2 : Learn (pilote).** Lecteur de leçon, composants visuels, FR/EN/Bilingue, mode recall, glossaire. **3 leçons pilotes complètes** : PIM, Conditional Access, Private Endpoints vs Service Endpoints. _AC : je valide le format visuel et le niveau de détail. **STOP : attendre mon retour avant de produire le contenu à grande échelle.**_

**P3 : Flashcards et Drill.** Moteur de questions (tous les types), feedback détaillé, SM-2, modes de drill. 30 questions pilotes. _AC : session drill complète, stats enregistrées, tests SM-2 verts._

**P4 : Simulateur d'examen.** Chrono, revue, études de cas, scoring pondéré, rapport final, "rejouer mes erreurs". _AC : examen blanc de bout en bout avec rapport par domaine._

**P5 : Tableau de bord, planner, "Aujourd'hui".** Heatmap, Readiness, plan Sprint 14 jours, série de jours. _AC : à partir d'une date d'examen, l'app propose un plan et une session quotidienne._

**P6 : Contenu à l'échelle SC-500.** Génération parallèle par section, passe relecteur adversarial, seuils de couverture atteints. _AC : `content:validate`, `content:coverage` et `content:links` verts ; liste `needsHumanReview` fournie._

**P7 : Finitions.** Accessibilité, performance, export/import, README, PWA ; déploiement Azure en option (proposer Static Web Apps ou Container Apps avec estimation de coût avant d'agir).

---

## 13. Définition de "terminé" (chaque phase)

- Tests et lint verts, `content:validate` vert si du contenu a changé
- Aucun TODO bloquant, aucune donnée factice non signalée
- `CLAUDE.md` et `docs/` à jour
- Résumé de fin de phase : ce qui marche, ce qui reste, décisions prises, 5 lignes pour vérifier

---

## Annexe A : Blueprint SC-500 (snapshot du 26/09/2026)

Source : https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-500 (intitulés en anglais, langue de l'examen ; seuil de réussite : 700/1000). **Re-vérifier la page avant P1** et signaler tout écart. Pondérations : D1 20-25 %, D2 25-30 %, D3 20-25 %, D4 20-25 %.

### D1 Manage identity, access, and governance (20-25 %)

**D1.1 Secure access to resources by using Microsoft Entra ID**

- D1.1.1 Implement and configure Privileged Identity Management (PIM)
- D1.1.2 Implement conditional access policies
- D1.1.3 Implement and configure authentication methods, including MFA and passwordless
- D1.1.4 Implement and configure identity for applications, including enterprise applications and app registrations
- D1.1.5 Manage OAuth permission grants and consent settings
- D1.1.6 Implement and configure managed identities for Azure resources

**D1.2 Secure secrets and keys by using Azure Key Vault**

- D1.2.1 Deploy Key Vault
- D1.2.2 Configure Key Vault settings
- D1.2.3 Configure access to Key Vault
- D1.2.4 Configure firewall settings on Key Vault
- D1.2.5 Manage keys, secrets, and certificates
- D1.2.6 Scan for secrets by using Defender CSPM
- D1.2.7 Implement Defender for Key Vault

**D1.3 Implement governance to enforce security and regulatory compliance**

- D1.3.1 Implement and configure security controls by using Azure Policy, including built-in and custom policy definitions
- D1.3.2 Evaluate regulatory compliance by using Microsoft Defender for Cloud
- D1.3.3 Implement and configure security controls in Defender for Cloud, including security standards and recommendations
- D1.3.4 Implement resource locks
- D1.3.5 Manage Azure built-in role assignments
- D1.3.6 Manage custom roles, including Azure roles and Microsoft Entra roles
- D1.3.7 Evaluate and remediate overprivileged access assignments by using Azure RBAC
- D1.3.8 Configure security controls for backup protection by using Azure Backup security features
- D1.3.9 Implement and configure security controls by using infrastructure as code

### D2 Secure storage, databases, and networking (25-30 %)

**D2.1 Implement security for storage accounts**

- D2.1.1 Implement and configure security for storage accounts
- D2.1.2 Configure Azure Storage firewall rules
- D2.1.3 Implement Defender for Storage threat protection configurations
- D2.1.4 Manage access to storage, including access policies

**D2.2 Implement security for databases**

- D2.2.1 Implement platform-level security configurations in Azure SQL
- D2.2.2 Configure database auditing for Azure SQL Database and Azure SQL Managed Instance
- D2.2.3 Configure Defender for Databases protection across Azure database services

**D2.3 Implement security for Azure network services**

- D2.3.1 Implement and manage NSGs and ASGs
- D2.3.2 Implement and configure network access policies by using Azure Virtual Network Manager
- D2.3.3 Configure security for an Azure Virtual WAN
- D2.3.4 Implement and configure security for VPN connections
- D2.3.5 Implement and configure Microsoft Entra Private Access
- D2.3.6 Configure Azure private endpoints to secure access to PaaS resources
- D2.3.7 Configure Azure Private Link services to secure access to network resources
- D2.3.8 Implement and configure Azure Firewall
- D2.3.9 Evaluate effective security rules by using Azure Network Watcher diagnostics

### D3 Secure compute (20-25 %)

**D3.1 Implement security for AI** _(badge Nouveau / IA)_

- D3.1.1 Identify overexposure of data in SharePoint
- D3.1.2 Identify risks related to Microsoft Copilot and AI apps by using Microsoft Purview DSPM
- D3.1.3 Enable and configure real-time protection for Microsoft Copilot Studio agents
- D3.1.4 Implement conditional access for Microsoft Entra Agent ID
- D3.1.5 Analyze blast radius for security risks related to Entra Agent ID by using Defender XDR
- D3.1.6 Manage Entra Agent ID access
- D3.1.7 Configure and deploy AI Gateway in Azure API Management for Microsoft Foundry
- D3.1.8 Enable Defender for AI Service in Cloud Workload Protection in Defender for Cloud
- D3.1.9 Configure guardrails for agent security in Foundry
- D3.1.10 Monitor AI security by using the Data and AI security dashboard in Defender for Cloud
- D3.1.11 Manage agents in Microsoft 365 admin center

**D3.2 Implement security for servers and virtual machines**

- D3.2.1 Implement and configure disk encryption
- D3.2.2 Plan and implement Azure Bastion
- D3.2.3 Enable and enforce use of just-in-time (JIT) VM access
- D3.2.4 Extend security controls to hybrid and multicloud servers by using Azure Arc
- D3.2.5 Onboard servers to Defender for Servers, including hybrid and multicloud scenarios
- D3.2.6 Configure Defender for Servers settings, including vulnerability scanning and EDR
- D3.2.7 Implement and manage agentless scanning for VMs in Defender for Servers
- D3.2.8 Configure security features on a VM: secure boot, vTPM, integrity monitoring, security type
- D3.2.9 Enforce security configuration of Azure-managed servers by using Azure Machine Configuration

**D3.3 Implement security for application platform services**

- D3.3.1 Detect misconfigurations and runtime risks in container workloads by using Defender for Containers
- D3.3.2 Implement and configure security controls for AKS
- D3.3.3 Implement and configure security controls for Azure Container Registry
- D3.3.4 Implement and configure security controls for Azure Container Instances and Azure Container Apps
- D3.3.5 Implement and configure security controls for Azure Functions, including authentication and network access
- D3.3.6 Implement and configure security controls for Azure Logic Apps
- D3.3.7 Implement and configure security controls for Azure App Service
- D3.3.8 Implement and configure Azure Web Application Firewall
- D3.3.9 Implement security policies for back-end API protection by using API Management

### D4 Manage and monitor security posture (20-25 %)

**D4.1 Manage security posture by using Defender for Cloud**

- D4.1.1 Identify security risks by using Defender CSPM
- D4.1.2 Evaluate compliance against security frameworks by using Defender for Cloud
- D4.1.3 Enable and configure Defender for Cloud workload protection plans
- D4.1.4 Connect hybrid cloud and multicloud environments to Defender for Cloud, including AWS and GCP
- D4.1.5 Configure Microsoft Defender Vulnerability Management settings for Azure VMs
- D4.1.6 Discover unprotected assets and vulnerabilities by using Microsoft Defender EASM

**D4.2 Implement activity and event collection in Microsoft Sentinel**

- D4.2.1 Create and connect workspaces in Microsoft Sentinel
- D4.2.2 Assign roles in Microsoft Sentinel
- D4.2.3 Implement and use content hub solutions
- D4.2.4 Configure and use Microsoft data connectors for Azure resources
- D4.2.5 Implement and configure syslog and CEF event collections
- D4.2.6 Implement and configure collection of Windows Security events by using data collection rules, including WEF
- D4.2.7 Create custom log tables in the workspace to store ingested data
- D4.2.8 Implement automation rules and playbooks in Microsoft Sentinel
- D4.2.9 Implement data retention in Microsoft Sentinel data stores
- D4.2.10 Query Microsoft Purview Audit in Defender XDR

**D4.3 Implement Microsoft Security Copilot** _(badge Nouveau / IA)_

- D4.3.1 Configure workspaces for Security Copilot
- D4.3.2 Manage permissions and roles in Security Copilot
- D4.3.3 Enable and configure plugins
- D4.3.4 Enable and configure Microsoft agents and Security Store agents
