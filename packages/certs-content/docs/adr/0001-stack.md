# ADR 0001 — Stack and deviations from the brief

- Status: accepted (2026-09-26)
- Context: brief section 3 recommends Next.js, TypeScript, Tailwind, shadcn/ui, Zod-validated content files, SQLite via Drizzle, Mermaid, next-intl, Vitest, Playwright, pnpm, Node LTS.

## Decision

Keep the recommended stack, with these deviations:

1. **SQLite driver: `@libsql/client` instead of `better-sqlite3`.** `better-sqlite3` is a V8-ABI native addon that must be rebuilt at each Node major upgrade; libsql ships ABI-stable prebuilt binaries and is a first-class Drizzle driver. Same `.db` file and SQL. Goal: nothing breaks after `brew upgrade`.
2. **Structured visuals instead of a raw Mermaid string.** A lesson visual is data (`kind`, `nodes[{id,label,detail{fr,en}}]`, `edges`), rendered to Mermaid per language at runtime. This gives bilingual labels, per-node explanations on click, a robust recall mode (labels hidden) and a Zod-enforced 12-node limit. `kind: matrix` renders as an HTML table; `kind: component` allows a bespoke React visual. Each diagram ships a text list of nodes/edges for screen readers.
3. **Questions: one YAML file per skill** (`questions/D1.1.2.yaml`), 87 files instead of ~435.
4. **Stable `id` on every lesson `keyPoint`** so derived flashcards keep their SRS state when a lesson is edited.
5. **`content:coverage` has a report mode (P1–P5) and a strict mode (P6+).**
6. **Design system path**: `design-system/certsprint/MASTER.md` (UI/UX Pro Max skill convention) instead of `design-system/MASTER.md`.
7. **Optional 20-question diagnostic** to calibrate initial mastery and the recommended preparation period.
8. **Runtime and tooling** (user asked for the simplest local setup to maintain): Homebrew `node` (26.x, LTS from October 2026) and Homebrew `pnpm` 12; CI pins Node 24 LTS. `engines.node >= 24`.
9. **CI local only for now**: the GitHub Actions workflow exists, but "green CI" means `pnpm --filter @perso/certs-content test` passes locally until a remote is set up.
10. **No Cache Components** (`cacheComponents` stays off): a single-user local app with per-request user state gains nothing from it.
11. **`case-study-item` is not a question type**: case-study questions use the normal interaction types and carry a `caseStudyId`.
12. **Lesson `level: core | advanced`** and a required `concepts` block (3–5 paragraphs): the learner has no AZ-500 background, so lessons explain mechanisms before traps.
13. **Tables arrive with their feature**: P1 only creates `settings`; the other tables of brief section 7 are added by migration in the phase that uses them.
14. **UI language lives in the `settings` row; the theme stays in a cookie** because it must be known before the first paint.

## Consequences

- Content authors (humans or Claude agents) write structured YAML, never raw diagram code.
- Upgrading Node never requires rebuilding native modules.
- Playwright starts `next` directly (not through `pnpm`), because pnpm 12 does not forward the stop signal to the child process and teardown would hang.
