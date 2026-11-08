import { describe, expect, it } from "vitest";
import { certSchema, lessonSchema, questionSchema } from "../../src/content/schema.ts";
import { nextLessonId } from "../../src/progress.ts";
import { orderLessons, practiceHref } from "../../src/study-path.ts";
import { validCert, validLesson, validSingleQuestion } from "../content/builders.ts";

const cert = certSchema.parse(validCert());
const foundation = lessonSchema.parse({
  ...validLesson(),
  id: "z-foundation",
  kind: "foundation",
  skillIds: [],
  sectionIds: ["D1.1"],
});
const pim = lessonSchema.parse({ ...validLesson(), id: "b-pim", prerequisites: [foundation.id] });
const conditional = lessonSchema.parse({
  ...validLesson(),
  id: "a-conditional",
  skillIds: ["D1.1.2"],
});
const questions = [questionSchema.parse(validSingleQuestion())];

describe("study path", () => {
  it("starts with foundations and follows the blueprint independently of filenames", () => {
    const input = [conditional, pim, foundation];
    const ordered = orderLessons(cert, input);
    expect(ordered.map((l) => l.id)).toEqual([foundation.id, pim.id, conditional.id]);
    expect(input[0]).toBe(conditional);
    expect(nextLessonId(ordered, new Map())).toBe(foundation.id);
    expect(nextLessonId(ordered, new Map([[foundation.id, "seen"]]))).toBe(pim.id);
  });
  it("keeps revision priority even when ordering the curriculum", () => {
    expect(
      nextLessonId(
        orderLessons(cert, [conditional, pim, foundation]),
        new Map([[conditional.id, "review"]]),
      ),
    ).toBe(conditional.id);
  });
  it("links skill lessons and foundations to related playable questions only", () => {
    expect(practiceHref(pim, questions)).toBe("/drill?mode=skill:D1.1.1");
    expect(practiceHref(foundation, questions)).toBe("/drill?mode=skill:D1.1.1");
    expect(practiceHref(conditional, questions)).toBeUndefined();
    expect(practiceHref(pim, [])).toBeUndefined();
  });
});
