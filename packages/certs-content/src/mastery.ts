import type { CertSkeleton, LessonSkeleton, LessonState } from "./progress.ts";

export type Confidence = "sure" | "unsure" | "guess";
export type Attempt = { correct: boolean; confidence: Confidence | null; createdAt: string };

const RECENT = 10;
const DECAY = 0.8;
const FULL_CONFIDENCE_AT = 5;

/** A: recent accuracy, newest first with decaying weights; "sure but wrong" weighs double. */
export function accuracy(all: Attempt[]): number {
  const recent = [...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, RECENT);
  if (recent.length === 0) return 0;
  let right = 0;
  let total = 0;
  recent.forEach((attempt, i) => {
    const decay = DECAY ** i;
    const weight = !attempt.correct && attempt.confidence === "sure" ? 2 * decay : decay;
    total += weight;
    if (attempt.correct) right += weight;
  });
  return (right / total) * Math.min(1, recent.length / FULL_CONFIDENCE_AT);
}

/** R: share of the skill's cards recalled correctly at least twice in a row. */
export function retention(cardIds: string[], states: Map<string, { reps: number }>): number {
  if (cardIds.length === 0) return 0;
  return cardIds.filter((id) => (states.get(id)?.reps ?? 0) >= 2).length / cardIds.length;
}

/** L: 0 not opened, 0.5 seen (or flagged to review), 1 mastered; averaged over the skill's lessons. */
export function lessonScore(states: (LessonState | undefined)[]): number {
  if (states.length === 0) return 0;
  const value = (s: LessonState | undefined) => (s === "mastered" ? 1 : s ? 0.5 : 0);
  return states.reduce((sum, s) => sum + value(s), 0) / states.length;
}

export function skillMastery(parts: {
  accuracy: number;
  retention: number;
  lesson: number;
}): number {
  return Math.round(100 * (0.6 * parts.accuracy + 0.3 * parts.retention + 0.1 * parts.lesson));
}

export function readiness(
  domains: { weight: { min: number; max: number }; masteries: number[] }[],
): { byDomain: number[]; overall: number } {
  const means = domains.map((d) =>
    d.masteries.length === 0 ? 0 : d.masteries.reduce((a, b) => a + b, 0) / d.masteries.length,
  );
  const weights = domains.map((d) => (d.weight.min + d.weight.max) / 2);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const overall =
    totalWeight === 0 ? 0 : means.reduce((sum, m, i) => sum + m * (weights[i] ?? 0), 0) / totalWeight;
  return { byDomain: means.map(Math.round), overall: Math.round(overall) };
}

export function skillMasteries(input: {
  cert: CertSkeleton;
  lessons: LessonSkeleton[];
  deck: { id: string; lessonId: string }[];
  cardStates: Map<string, { reps: number }>;
  lessonStates: Map<string, LessonState>;
  attempts: (Attempt & { skillId: string })[];
}): Map<string, number> {
  const result = new Map<string, number>();
  for (const domain of input.cert.domains) {
    for (const section of domain.sections) {
      for (const skill of section.skills) {
        const covering = input.lessons.filter((l) => l.skillIds.includes(skill.id));
        const lessonIds = new Set(covering.map((l) => l.id));
        const cardIds = input.deck.filter((c) => lessonIds.has(c.lessonId)).map((c) => c.id);
        result.set(
          skill.id,
          skillMastery({
            accuracy: accuracy(input.attempts.filter((a) => a.skillId === skill.id)),
            retention: retention(cardIds, input.cardStates),
            lesson: lessonScore(covering.map((l) => input.lessonStates.get(l.id))),
          }),
        );
      }
    }
  }
  return result;
}
