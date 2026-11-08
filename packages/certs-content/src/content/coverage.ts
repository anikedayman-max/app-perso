import type { CertContent } from "./load.ts";

/** Brief section 8: ≥ 1 lesson and ≥ 5 questions per skill, ≥ 8 flashcards per lesson. */
export const THRESHOLDS = {
  lessonsPerSkill: 1,
  flashcardsPerLesson: 8,
  questionsPerSkill: 5,
} as const;

export type SkillCoverage = {
  skillId: string;
  domainId: string;
  sectionId: string;
  title: string;
  lessons: number;
  flashcards: number;
  questions: number;
  ok: boolean;
};
export type LessonCoverage = { lessonId: string; flashcards: number; ok: boolean };
export type CoverageReport = {
  skills: SkillCoverage[];
  lessons: LessonCoverage[];
  complete: boolean;
};

export function computeCoverage(content: CertContent): CoverageReport {
  const dedicated = new Map<string, number>();
  for (const file of content.flashcardFiles) {
    dedicated.set(file.lessonId, (dedicated.get(file.lessonId) ?? 0) + file.cards.length);
  }
  // Every key point also becomes a flashcard.
  const cardsPerLesson = new Map(
    content.lessons.map((l) => [l.id, l.keyPoints.length + (dedicated.get(l.id) ?? 0)]),
  );

  const lessons = content.lessons.map((l) => {
    const flashcards = cardsPerLesson.get(l.id) ?? 0;
    return { lessonId: l.id, flashcards, ok: flashcards >= THRESHOLDS.flashcardsPerLesson };
  });

  const skills = content.cert.domains.flatMap((domain) =>
    domain.sections.flatMap((section) =>
      section.skills.map((skill): SkillCoverage => {
        const skillLessons = content.lessons.filter(
          (l) => l.kind === "skill" && l.skillIds.includes(skill.id),
        );
        const flashcardCounts = skillLessons.map((l) => cardsPerLesson.get(l.id) ?? 0);
        const questions = content.questions.filter((q) => q.skillIds.includes(skill.id)).length;
        return {
          skillId: skill.id,
          domainId: domain.id,
          sectionId: section.id,
          title: skill.title.en,
          lessons: skillLessons.length,
          flashcards: flashcardCounts.reduce((a, b) => a + b, 0),
          questions,
          ok:
            skillLessons.length >= THRESHOLDS.lessonsPerSkill &&
            flashcardCounts.every((n) => n >= THRESHOLDS.flashcardsPerLesson) &&
            questions >= THRESHOLDS.questionsPerSkill,
        };
      }),
    ),
  );

  return { skills, lessons, complete: skills.every((s) => s.ok) && lessons.every((l) => l.ok) };
}
