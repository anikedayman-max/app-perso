import { describe, expect, it } from "vitest";
import { indexLessons } from "../../src/content/lesson-index.ts";
import { lessonSchema } from "../../src/content/schema.ts";
import { validLesson } from "./builders.ts";

const lesson = (over: Record<string, unknown>) => lessonSchema.parse({ ...validLesson(), ...over });

describe("indexLessons", () => {
  const pim = lesson({ id: "pim", skillIds: ["D1.1.1"] });
  const pe = lesson({ id: "pe", skillIds: ["D2.3.6", "D2.1.2"] });
  const foundation = lesson({
    id: "entra",
    kind: "foundation",
    skillIds: [],
    sectionIds: ["D1.1"],
  });
  const index = indexLessons([pim, pe, foundation]);

  it("lists skill lessons under every skill they cover", () => {
    expect(index.forSkill("D1.1.1").map((l) => l.id)).toEqual(["pim"]);
    expect(index.forSkill("D2.3.6").map((l) => l.id)).toEqual(["pe"]);
    expect(index.forSkill("D2.1.2").map((l) => l.id)).toEqual(["pe"]);
    expect(index.forSkill("D4.1.1")).toEqual([]);
  });

  it("lists foundation lessons under their sections, not under skills", () => {
    expect(index.foundationsFor("D1.1").map((l) => l.id)).toEqual(["entra"]);
    expect(index.foundationsFor("D1.2")).toEqual([]);
  });

  it("finds a lesson by id", () => {
    expect(index.byId("pe")?.id).toBe("pe");
    expect(index.byId("nope")).toBeUndefined();
  });
});
