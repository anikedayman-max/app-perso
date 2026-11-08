---
name: lesson
description: Write one CertSprint lesson (YAML) for one to three blueprint skills, or a foundation lesson for a section, researched in the cert's official documentation during the session. Use for "/lesson D1.1.1", "/lesson --foundation D1.1", or any request to create or rewrite a file in content/certs/<cert>/lessons/.
---

# /lesson

> Module Certifs du hub. Every path below is relative to `packages/certs-content/` (content, docs, schemas); `CLAUDE.md` means `packages/certs-content/CLAUDE.md`.

Usage: `/lesson <skillId> [<skillId>…]` or `/lesson --foundation <sectionId>`.

You write **one** lesson file: `content/certs/<certId>/lessons/<lessonId>.yaml`. Touch no other file.

## 1. Read first

- `CLAUDE.md` — content rules and layout.
- `docs/certs/<certId>.md` — the cert's source of truth, learner profile, id prefixes and naming rules. It overrides the SC-500 examples below.
- `content/certs/<certId>/cert.yaml` — exact skill titles (English titles are the official wording).
- `src/content/schema.ts` — `lessonSchema` is the contract; the validator rejects anything else.
- Any lesson in `lessons/` with `status: verified` — style reference.

## 2. Research (mandatory, during this session)

- Use the research tools and hosts named in `docs/certs/<certId>.md`. Only hosts listed in `sourceHosts` of `cert.yaml` pass validation.
- Read at least 3 relevant pages. Prefer concept and how-to pages over marketing pages.
- **Every statement you write must come from a page you read in this session.** No limits, SKUs, license names, role names or portal paths from memory. If the docs do not settle a point, leave it out or flag it (`needsHumanReview: true` plus a YAML comment `# review: <what to check>` next to the item).
- Note whether the feature (or part of it) is in **preview** according to the docs → `previewFeature: true` and say so in the text.

## 3. Audience and tone

- Learner: as described in `docs/certs/<certId>.md`. Always explain the mechanism before the exam traps.
- French: clear, neutral, impersonal ("on", infinitives), no anglicisms except official names. English: plain, concise.
- **Never translate official product or feature names** (lists in `docs/certs/<certId>.md`). In `label` fields, write such names as a plain string (same in both languages).
- Original wording only: synthesize and rephrase, never copy more than a short phrase from the docs. Never reproduce or imitate real exam questions.
- FR and EN say the same thing (same facts, same number of list items).

## 4. Shape of the lesson (see template below)

- `id`: `<certPrefix>-d<domain>-<slug>` (e.g. `sc500-d1-pim`, `ccarf-d1-agentic-loop`); file name = id + `.yaml`.
- `kind: skill` with `skillIds` (1–3), or `kind: foundation` with `sectionIds`.
- `estMinutes`: 10–15. `level`: `core` (mechanism-first) or `advanced` (assumes the core lesson).
- `visual` (comes first in the reader): **one message**, ≤ 12 nodes, labels ≤ 4 words, each node's `detail` = 1–2 sentences. Use `kind: flow` for sequences, `architecture` for components, `decision` for "which option" trees (decision nodes use `shape: decision`), `matrix` for comparisons. Node ids: letters/digits/underscore only.
- `tldr`: ≤ 5 bullets, the 30-second version.
- `concepts`: 3–5 paragraphs of 40–90 words each: what it is, the problem it solves, how it works, prerequisites / licensing, how it interacts with neighbouring features.
- `keyPoints`: 6–10 self-contained, testable facts, each becomes a flashcard. `examWeight`: `high` for things the exam loves (differences, prerequisites, order of steps, "best option" criteria).
- `comparison` (optional): "X vs Y" table when two features are easy to confuse.
- `decisionRules`: "If <constraint> → <choice>" style, the way exam scenarios are phrased.
- `examTraps`: classic confusions and wrong-but-plausible answers.
- `miniLab` (optional): short snippet with a goal, in a language allowed for the cert. Only commands, fields and parameters you saw in the docs.
- `sources`: every official page you relied on (English URLs).
- `status: draft`, no `verifiedAt`. `prerequisites`: lesson ids to read first (foundation lessons).

## 5. Validate

Run `pnpm --filter @perso/certs-content validate` and fix every issue **in your file** (ignore issues other files may have while other authors are writing). Repeat until your file has none.

## 6. Report back

File path; the sources you used; each statement you were unsure about; preview features; 5–15 glossary candidates (term, expansion, one-line definition FR/EN, source URL).

## Template

```yaml
id: sc500-d1-example
certId: sc-500
kind: skill # or foundation (then sectionIds instead of skillIds)
skillIds: [D1.1.1]
estMinutes: 12
level: core
prerequisites: [sc500-d1-entra-foundations]
title:
  fr: "…"
  en: "…"
tldr:
  fr: ["…", "…"]
  en: ["…", "…"]
visual:
  kind: flow # flow | architecture | decision | matrix
  direction: LR # LR | TB
  caption: { fr: "…", en: "…" }
  recall: true
  groups: [] # optional subgraphs: [{ id: grp1, label: { fr: "…", en: "…" } }]
  nodes:
    - id: request
      label: { fr: "Demande", en: "Request" } # or a plain string for an official name
      shape: box # box | round | decision | database | stadium
      detail: { fr: "…", en: "…" }
  edges:
    - { from: request, to: approval, label: { fr: "…", en: "…" } }
concepts:
  - { fr: "…", en: "…" }
keyPoints:
  - { id: kp-activation, fr: "…", en: "…", examWeight: high }
comparison: # optional
  title: { fr: "…", en: "…" }
  columns: ["Option A", "Option B"]
  rows:
    - label: { fr: "…", en: "…" }
      cells: [{ fr: "…", en: "…" }, { fr: "…", en: "…" }]
decisionRules:
  - { fr: "Si … → …", en: "If … → …" }
examTraps:
  - { fr: "…", en: "…" }
miniLab: # optional
  goal: { fr: "…", en: "…" }
  language: azcli # azcli | powershell | bicep | terraform | kql | json | python | typescript | bash | markdown
  code: |
    az …
sources:
  - https://learn.microsoft.com/en-us/…
status: draft
previewFeature: false
needsHumanReview: false
```
