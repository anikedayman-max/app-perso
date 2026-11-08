import { describe, expect, it } from "vitest";
import {
  domainSummaries,
  nextLessonId,
  skillStatuses,
  type CertSkeleton,
  type LessonSkeleton,
} from "../../src/progress.ts";

const cert: CertSkeleton = {
  domains: [
    {
      id: "D1",
      sections: [{ skills: [{ id: "D1.1.1" }, { id: "D1.1.2" }, { id: "D1.1.3" }] }],
    },
    { id: "D2", sections: [{ skills: [{ id: "D2.1.1" }] }] },
  ],
};

const lesson = (id: string, skillIds: string[], prerequisites: string[] = []): LessonSkeleton => ({
  id,
  kind: skillIds.length ? "skill" : "foundation",
  skillIds,
  prerequisites,
});

const lessons = [
  lesson("found", []),
  lesson("pim", ["D1.1.1"], ["found"]),
  lesson("ca", ["D1.1.2"], ["found"]),
];

describe("skillStatuses", () => {
  it("marks skills without a lesson, and lessons never opened", () => {
    const s = skillStatuses(cert, lessons, new Map());
    expect(s.get("D1.1.1")).toBe("todo");
    expect(s.get("D1.1.3")).toBe("no-lesson");
    expect(s.get("D2.1.1")).toBe("no-lesson");
  });

  it("follows the lesson status, review winning over the others", () => {
    const s = skillStatuses(
      cert,
      [...lessons, lesson("pim2", ["D1.1.1"])],
      new Map([
        ["pim", "mastered"],
        ["pim2", "review"],
        ["ca", "seen"],
      ]),
    );
    expect(s.get("D1.1.1")).toBe("review");
    expect(s.get("D1.1.2")).toBe("seen");
  });

  it("is mastered only when every lesson of the skill is mastered", () => {
    const two = [...lessons, lesson("pim2", ["D1.1.1"])];
    const partial = skillStatuses(cert, two, new Map([["pim", "mastered"]]));
    expect(partial.get("D1.1.1")).toBe("seen");
    const full = skillStatuses(
      cert,
      two,
      new Map([
        ["pim", "mastered"],
        ["pim2", "mastered"],
      ]),
    );
    expect(full.get("D1.1.1")).toBe("mastered");
  });
});

describe("domainSummaries", () => {
  it("counts skills per status for each domain", () => {
    const statuses = skillStatuses(cert, lessons, new Map([["pim", "mastered"]]));
    const [d1, d2] = domainSummaries(cert, statuses);
    expect(d1).toMatchObject({ id: "D1", total: 3 });
    expect(d1.counts).toMatchObject({ mastered: 1, todo: 1, "no-lesson": 1 });
    expect(d2.counts["no-lesson"]).toBe(1);
  });
});

describe("nextLessonId", () => {
  it("proposes prerequisites first", () => {
    expect(nextLessonId(lessons, new Map())).toBe("found");
  });

  it("moves on once the prerequisite is seen", () => {
    expect(nextLessonId(lessons, new Map([["found", "seen"]]))).toBe("pim");
  });

  it("brings back lessons marked to review before new ones", () => {
    const statuses = new Map([
      ["found", "mastered"],
      ["pim", "mastered"],
      ["ca", "review"],
    ] as const);
    expect(nextLessonId(lessons, new Map(statuses))).toBe("ca");
  });

  it("returns undefined when everything is mastered", () => {
    const all = new Map(lessons.map((l) => [l.id, "mastered"] as const));
    expect(nextLessonId(lessons, all)).toBeUndefined();
  });
});
