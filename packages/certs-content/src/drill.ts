import { weightedSample, type Rng } from "./selection.ts";

export type DrillQuestion = { id: string; skillIds: string[] };
export type DrillMode =
  | { kind: "mixed" }
  | { kind: "weak" }
  | { kind: "skill"; skillId: string }
  | { kind: "domain"; domainId: string }
  | { kind: "errors" };
export type PastAttempt = { questionId: string; correct: boolean; createdAt: string };

export function pickDrillQuestions<Q extends DrillQuestion>(input: {
  questions: Q[];
  mode: DrillMode;
  masteryBySkill: Map<string, number>;
  domainWeight: (skillId: string) => number;
  attempts: PastAttempt[];
  count: number;
  rng: Rng;
}): Q[] {
  const { questions, mode, masteryBySkill, domainWeight, attempts, count, rng } = input;

  const latest = new Map<string, PastAttempt>();
  for (const a of attempts) {
    const seen = latest.get(a.questionId);
    if (!seen || a.createdAt > seen.createdAt) latest.set(a.questionId, a);
  }

  const candidates = questions.filter((question) => {
    if (mode.kind === "skill") return question.skillIds.includes(mode.skillId);
    if (mode.kind === "domain")
      return question.skillIds.some((id) => id.startsWith(`${mode.domainId}.`));
    if (mode.kind === "errors") return latest.get(question.id)?.correct === false;
    return true;
  });

  // Weak points: domain weight × (1 − mastery), taken on the question's weakest skill.
  const weightOf = (question: Q) =>
    mode.kind === "weak"
      ? Math.max(
          ...question.skillIds.map(
            (id) => domainWeight(id) * (1 - (masteryBySkill.get(id) ?? 0) / 100),
          ),
        )
      : 1;

  return weightedSample(
    candidates.map((question) => ({ question, weight: weightOf(question) })),
    count,
    rng,
  ).map((x) => x.question);
}

export type DrillFeedback = {
  correct: boolean;
  correctIds: string[];
  explanation: { fr: string; en: string };
  options: { id: string; why: { fr: string; en: string } }[];
  lessonId: string;
  sources: string[];
};
