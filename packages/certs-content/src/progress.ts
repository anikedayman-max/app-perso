export type LessonState = "seen" | "mastered" | "review";
export type SkillStatus = "no-lesson" | "todo" | "seen" | "review" | "mastered";

export type CertSkeleton = {
  domains: { id: string; sections: { skills: { id: string }[] }[] }[];
};
export type LessonSkeleton = {
  id: string;
  kind: "skill" | "foundation";
  skillIds: string[];
  prerequisites: string[];
};

/** Skill ids like D1.1.1 exist in every cert, so attempts are matched through their question. */
export function ownAttempts<T extends { questionId: string }>(
  questions: { id: string }[],
  attempts: T[],
): T[] {
  const ids = new Set(questions.map((q) => q.id));
  return attempts.filter((a) => ids.has(a.questionId));
}

export const SKILL_STATUSES: SkillStatus[] = ["mastered", "seen", "review", "todo", "no-lesson"];

export function skillStatuses(
  cert: CertSkeleton,
  lessons: LessonSkeleton[],
  states: Map<string, LessonState>,
): Map<string, SkillStatus> {
  const result = new Map<string, SkillStatus>();
  for (const domain of cert.domains) {
    for (const section of domain.sections) {
      for (const skill of section.skills) {
        const covering = lessons.filter((l) => l.skillIds.includes(skill.id));
        const own = covering.map((l) => states.get(l.id));
        let status: SkillStatus;
        if (covering.length === 0) status = "no-lesson";
        else if (own.includes("review")) status = "review";
        else if (own.every((s) => s === "mastered")) status = "mastered";
        else if (own.some((s) => s === "seen" || s === "mastered")) status = "seen";
        else status = "todo";
        result.set(skill.id, status);
      }
    }
  }
  return result;
}

export type DomainSummary = {
  id: string;
  total: number;
  counts: Record<SkillStatus, number>;
};

export function domainSummaries(
  cert: CertSkeleton,
  statuses: Map<string, SkillStatus>,
): DomainSummary[] {
  return cert.domains.map((domain) => {
    const counts: Record<SkillStatus, number> = {
      mastered: 0,
      seen: 0,
      review: 0,
      todo: 0,
      "no-lesson": 0,
    };
    let total = 0;
    for (const section of domain.sections) {
      for (const skill of section.skills) {
        counts[statuses.get(skill.id) ?? "no-lesson"]++;
        total++;
      }
    }
    return { id: domain.id, total, counts };
  });
}

/** To review first, then new lessons whose prerequisites were opened, then lessons seen but not mastered. */
export function nextLessonId(
  lessons: LessonSkeleton[],
  states: Map<string, LessonState>,
): string | undefined {
  const pending = lessons.filter((l) => states.get(l.id) !== "mastered");
  const review = pending.find((l) => states.get(l.id) === "review");
  if (review) return review.id;
  const fresh = pending.filter((l) => !states.has(l.id));
  const ready = fresh.find((l) => l.prerequisites.every((p) => states.has(p)));
  return (ready ?? fresh[0] ?? pending[0])?.id;
}
