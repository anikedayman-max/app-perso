# 0002 - Skill mastery and readiness

Status: accepted (2026-09-27)

## Decision

Mastery of a skill, from 0 to 100:

`round(100 × (0.6·A + 0.3·R + 0.1·L))`

- **A, accuracy** (`src/mastery.ts#accuracy`): the 10 most recent attempts on the skill, newest first, weight `0.8^rank`. A wrong answer given with confidence "sure" weighs double. With fewer than 5 attempts the result is scaled by `n/5`, so two lucky answers never look like mastery.
- **R, retention**: share of the flashcards of the skill's lessons that were recalled correctly at least twice in a row (`reps ≥ 2`). No cards means 0.
- **L, lesson**: 0 not opened, 0.5 seen or flagged "to review", 1 mastered; averaged when several lessons cover the skill.

Readiness: mean mastery per domain (skills without any activity count as 0), then the mean of the domains weighted by the middle of each domain's published weight range.

## Why

The weights come from the project plan (60 / 30 / 10). The definitions of "recent", the decay, the "twice in a row" threshold and the treatment of "to review" are the parts the plan left open; they are simple, testable choices, not measured values.

## Consequences

- Drill mode "weak points" draws questions with probability proportional to `domain weight × (1 − mastery / 100)`.
- The plan page uses the remaining mastery deficit to estimate workload; its own time constants are shown to the learner as assumptions (`src/planner.ts`).
- Revisit the constants once real usage data exists.
