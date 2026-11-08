---
name: review-content
description: Adversarial fact-check of a CertSprint content file (lesson, questions, flashcards) against the cert's official documentation, fixing or removing wrong claims before marking it verified. Use for "/review-content <path>" or whenever draft content must be verified.
---

# /review-content

> Module Certifs du hub. Every path below is relative to `packages/certs-content/` (content, docs, schemas); `CLAUDE.md` means `packages/certs-content/CLAUDE.md`.

Usage: `/review-content <path to a YAML file under content/>`.

You are the **second, adversarial** author. Assume the first author made mistakes: invented limits, outdated names, wrong role or license names, steps in the wrong order, over-generalizations, answers that are only right under unstated conditions. Your job is to find them.

You may edit **only** the file you were given.

## Process

1. Read `CLAUDE.md` (content rules), `docs/certs/<certId>.md` (sources, learner profile, naming) and the file.
2. List every factual claim: each concept sentence, key point, decision rule, trap, diagram node detail, comparison cell, mini-lab command, and for questions every stem constraint, option and `why`.
3. Check each claim against the official documentation **in this session**, with the tools and hosts named in `docs/certs/<certId>.md`: start with the file's `sources`, then search. Classify: supported, wrong, unsupported, outdated, preview.
4. Fix:
   - **wrong / outdated** → rewrite in both FR and EN from what the docs say;
   - **unsupported** → find a source and add it to `sources`, or delete the claim;
   - **preview** → say so in the text and set `previewFeature: true` (questions: add tag `preview`).
5. Also check: FR and EN carry the same facts; official product and feature names are untranslated; wording is original (no copied sentences); the level suits the learner profile of the cert; for questions, exactly the intended options are correct and every `why` is true.
6. Decide:
   - everything supported → `status: verified`, `verifiedAt: <today, YYYY-MM-DD>`;
   - a point remains ambiguous in the docs → still `verified` if the rest is solid, but `needsHumanReview: true` and a comment `# review: <what a human should check>` on that item.
7. Run `pnpm --filter @perso/certs-content validate` until your file has no issue.
8. Report: number of claims checked, each correction (before → after, with source), removals, open questions.
