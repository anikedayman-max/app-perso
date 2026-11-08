import { describe, expect, it } from "vitest";
import { computeCoverage, THRESHOLDS } from "../../src/content/coverage.ts";
import type { CertContent } from "../../src/content/load.ts";
import { certSchema, lessonSchema, questionSchema } from "../../src/content/schema.ts";
import { t, validCert, validLesson, validSingleQuestion } from "./builders.ts";

function content(overrides: Partial<CertContent> = {}): CertContent {
  return {
    cert: certSchema.parse(validCert()),
    lessons: [],
    questions: [],
    flashcardFiles: [],
    ...overrides,
  };
}

const keyPoints = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `kp${i}`,
    fr: `p${i}`,
    en: `p${i}`,
    examWeight: "medium",
  }));
const lesson = (patch: Record<string, unknown>) =>
  lessonSchema.parse({ ...validLesson(), ...patch });
const questions = (n: number, skill: string) =>
  Array.from({ length: n }, (_, i) =>
    questionSchema.parse({
      ...validSingleQuestion(),
      id: `q-${skill.toLowerCase().replaceAll(".", "-")}-${i}`,
      skillIds: [skill],
    }),
  );
const cards = (lessonId: string, n: number) => ({
  lessonId,
  cards: Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    kind: "fact" as const,
    front: t("Q"),
    back: t("R"),
    sources: [],
  })),
});

describe("computeCoverage", () => {
  it("uses the brief's thresholds", () => {
    expect(THRESHOLDS).toEqual({
      lessonsPerSkill: 1,
      flashcardsPerLesson: 8,
      questionsPerSkill: 5,
    });
  });

  it("lists every blueprint skill, flagging what is missing", () => {
    const report = computeCoverage(content());
    expect(report.skills.map((s) => s.skillId)).toEqual(["D1.1.1", "D1.1.2"]);
    expect(report.skills[1]).toMatchObject({ lessons: 0, questions: 0, ok: false });
    expect(report.complete).toBe(false);
  });

  it("counts key points and dedicated cards as a lesson's flashcards", () => {
    const report = computeCoverage(
      content({
        lessons: [lesson({ keyPoints: keyPoints(3) })],
        flashcardFiles: [cards("sc500-d1-pim", 5)],
      }),
    );
    expect(report.lessons).toEqual([{ lessonId: "sc500-d1-pim", flashcards: 8, ok: true }]);
  });

  it("marks a skill complete with a lesson of 8+ cards and 5+ questions", () => {
    const report = computeCoverage(
      content({
        lessons: [lesson({ keyPoints: keyPoints(8) })],
        questions: questions(5, "D1.1.1"),
      }),
    );
    expect(report.skills[0]).toMatchObject({
      skillId: "D1.1.1",
      lessons: 1,
      questions: 5,
      ok: true,
    });
    expect(report.skills[1].ok).toBe(false);
  });

  it("does not count foundation lessons as skill coverage", () => {
    const foundation = lesson({
      kind: "foundation",
      skillIds: [],
      sectionIds: ["D1.1"],
      keyPoints: keyPoints(8),
    });
    const report = computeCoverage(
      content({ lessons: [foundation], questions: questions(5, "D1.1.1") }),
    );
    expect(report.skills[0]).toMatchObject({ lessons: 0, ok: false });
  });

  it("is complete only when every skill and every lesson meets its threshold", () => {
    const pim = lesson({ keyPoints: keyPoints(8), skillIds: ["D1.1.1", "D1.1.2"] });
    const thin = lesson({ id: "sc500-d1-thin", keyPoints: keyPoints(2) });
    const covered = { questions: [...questions(5, "D1.1.1"), ...questions(5, "D1.1.2")] };
    expect(computeCoverage(content({ lessons: [pim], ...covered })).complete).toBe(true);
    expect(computeCoverage(content({ lessons: [pim, thin], ...covered })).complete).toBe(false);
  });
});
