import type { Question } from "./content/schema.ts";

/** Score a single-answer question (exact match). */
export function scoreSingle(q: Question & { type: "single" }, answer: string[]): number {
  if (answer.length !== 1) return 0;
  const correct = q.options.find((o) => o.correct);
  return correct && correct.id === answer[0] ? 1 : 0;
}

/** Score a multi-answer question (all correct, no wrong, ≥ 1 correct). */
export function scoreMulti(q: Question & { type: "multi" }, answer: string[]): number {
  const correct = new Set(q.options.filter((o) => o.correct).map((o) => o.id));
  const given = new Set(answer);
  if (given.size === 0 || given.size !== correct.size) return 0;
  for (const id of given) if (!correct.has(id)) return 0;
  return 1;
}

/** Score 0-1 based on type. Works for single/multi only. */
export function scoreQuestion(q: Question, answer: string[]): number {
  if (q.type === "single") {
    const qs = q as unknown as Question & { type: "single" };
    return scoreSingle(qs, answer);
  }
  if (q.type === "multi") {
    const qm = q as unknown as Question & { type: "multi" };
    return scoreMulti(qm, answer);
  }
  return 0;
}

/** Exam score: (correct / total) * 1000, rounded. */
export function examScore(correct: number, total: number): number {
  return Math.round((correct / total) * 1000);
}
