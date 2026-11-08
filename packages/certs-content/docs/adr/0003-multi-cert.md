# ADR 0003: Several certifications in one app

Date: 2026-09-27. Status: accepted.

## Context

CertSprint was built for SC-500 with Microsoft-only assumptions: every source had to be a learn.microsoft.com URL, exam codes had to look like `XX-000`, and the default cert was hard-coded. The learner now also prepares the Claude Certified Architect – Foundations exam (CCAR-F), whose sources are Anthropic's documentation and whose blueprint has two levels (domain → task statement) instead of three.

## Decision

- **Sources per cert.** Schemas only require https URLs; the loader checks each source host against `sourceHosts` in the cert's `cert.yaml`. The shared glossary accepts any host declared by some cert.
- **Keep the three-level blueprint.** A two-level guide gets one section per domain; skills keep the guide's own numbering in an optional `ref` shown in the UI. Every screen, the mastery model and the drill keep working unchanged.
- **Global ids.** Lesson and question ids must be unique across certs, because progress rows are keyed by them. Mastery filters attempts to the active cert's questions, since skill ids repeat across certs.
- **Switching** is a setting (`activeCertId`) changed from a header control; there is no cert in the URL.
- **Authoring rules per cert** live in `docs/certs/<certId>.md` (source of truth, learner profile, naming); the `/lesson` and `/review-content` skills read them.

## Consequences

- Adding a cert = a content folder, a `cert.yaml` with `sourceHosts`, and an authoring guide.
- `content:drift` only knows Microsoft Learn study guides; other guides are re-read by hand.
- Not done yet: a scenario-based mock exam (CCAR-F draws 4 of 6 scenarios), per-cert planner assumptions, per-cert exam history on the dashboard beyond what `exam_attempt.cert_id` already allows.
