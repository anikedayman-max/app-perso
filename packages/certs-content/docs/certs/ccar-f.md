# CCAR-F authoring guide

Claude Certified Architect – Foundations. Read with `CLAUDE.md` before writing or reviewing CCAR-F content.

## Source of truth

- **Scope** comes from the official exam guide (v1.0, effective July 2026; URL in `cert.yaml`): the 30 task statements, their "Knowledge of" and "Skills in" bullets, the 6 scenarios and the appendix. Teach nothing outside it; cover every bullet of the task statements a lesson claims.
- **Facts** come from the official documentation, read during the session:
  - Claude API and platform: `platform.claude.com` (index: `https://platform.claude.com/llms.txt`);
  - Claude Code and the Agent SDK: `code.claude.com` (index: `https://code.claude.com/docs/llms.txt`; append `.md` to a page URL for its Markdown);
  - Model Context Protocol: `modelcontextprotocol.io` (index: `https://modelcontextprotocol.io/llms.txt`);
  - Anthropic engineering articles on `www.anthropic.com` for architecture patterns.
- The guide itself may be cited for exam-oriented judgments it states (for example, anti-patterns it names). A statement about how a product behaves still needs the docs.
- Third-party study guides, "practice exams" and question banks are dumps under brief rule 6: never read or use them.

## When the guide and the docs disagree

The guide is dated; the products move fast. Example: the guide calls the subagent-spawning tool the **Task tool**; current Claude Code docs call it the **Agent tool**. Teach the current behavior from the docs, name both terms, and add a `# review:` comment plus `needsHumanReview: true` when the difference could change an exam answer.

## Learner profile

Cloud architect / DevSecOps engineer who uses Claude Code daily as a user. **No assumed experience building with the Claude API, the Agent SDK or MCP servers.** Explain the mechanism first (what the API returns, how the loop continues, which file configures what), then the architecture decision, then the exam traps. No generic programming recaps.

## Exam shape to write for

- 60 items, 120 min, 4 scenarios drawn from 6; multiple choice and multiple response.
- Questions are scenario-based judgments about architecture, configuration and trade-offs. Tie questions to one of the 6 official scenarios with `caseStudyId`: `support-agent`, `claude-code-dev`, `research-system`, `dev-productivity`, `claude-code-ci`, `data-extraction`.
- `decisionRules` should read like those scenarios: "If <constraint> → <choice>".

## Conventions

- Blueprint: one section per domain (`D1.1`), one skill per task statement; `ref` keeps the guide's number (skill `D1.1.3` = task statement 1.3). Say "task statement 1.3" in text, never the internal id.
- Ids: lessons `ccarf-d<domain>-<slug>`, questions `ccarf-q-<nnnn>`.
- Never translate product and API names: Claude Code, Agent SDK, Model Context Protocol, `CLAUDE.md`, `stop_reason`, `tool_use`, `tool_choice`, plan mode, hooks, subagents, skills, slash commands, Message Batches API.
- Question stems and options in English as on the real exam; explanations in both languages.
- `miniLab` languages: `python`, `typescript`, `bash`, `json`, `markdown`. Only APIs, fields and flags seen in the docs.
