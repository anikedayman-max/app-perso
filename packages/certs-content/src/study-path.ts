import type { Cert, Lesson, Question } from "./content/schema.ts";

type Placed = Pick<Lesson, "id" | "skillIds" | "sectionIds">;

/** File names are editorial IDs, not the learner's study order. */
export function orderLessons<L extends Placed>(cert: Pick<Cert, "domains">, lessons: L[]): L[] {
  const positions = new Map<string, number>();
  let rank = 0;
  for (const domain of cert.domains) {
    for (const section of domain.sections) {
      positions.set(section.id, rank++);
      for (const skill of section.skills) positions.set(skill.id, rank++);
    }
  }
  const position = (lesson: L) =>
    Math.min(
      ...[...lesson.sectionIds, ...lesson.skillIds].map((id) => positions.get(id) ?? Infinity),
    );
  return [...lessons].sort((a, b) => position(a) - position(b) || a.id.localeCompare(b.id));
}

/** First skill of the lesson that has a playable question: where "practise this lesson" leads. */
export function practiceSkill(lesson: Placed, questions: Question[]): string | undefined {
  const related = questions.find(
    (q) =>
      (q.type === "single" || q.type === "multi") &&
      q.skillIds.some(
        (id) =>
          lesson.skillIds.includes(id) ||
          lesson.sectionIds.some((section) => id.startsWith(`${section}.`)),
      ),
  );
  const skill = related?.skillIds.find(
    (id) =>
      lesson.skillIds.includes(id) ||
      lesson.sectionIds.some((section) => id.startsWith(`${section}.`)),
  );
  return skill;
}

export function practiceHref(lesson: Placed, questions: Question[]): string | undefined {
  const skill = practiceSkill(lesson, questions);
  return skill ? `/drill?mode=skill:${skill}` : undefined;
}
