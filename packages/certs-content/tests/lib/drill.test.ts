import { describe, expect, it } from "vitest";
import { pickDrillQuestions, type DrillQuestion } from "../../src/drill.ts";
import { createRng } from "../../src/selection.ts";

const q = (id: string, skillId: string): DrillQuestion => ({ id, skillIds: [skillId] });

const questions = [
  q("a1", "D1.1.1"),
  q("a2", "D1.1.1"),
  q("b1", "D1.1.2"),
  q("c1", "D2.1.1"),
  q("c2", "D2.1.1"),
];

const base = {
  questions,
  masteryBySkill: new Map<string, number>(),
  domainWeight: () => 25,
  attempts: [],
  count: 10,
  rng: createRng(7),
};

describe("pickDrillQuestions", () => {
  it("draws mixed quizzes from the whole bank, including mastered topics", () => {
    const picked = pickDrillQuestions({ ...base, mode: { kind: "mixed" }, masteryBySkill: new Map([["D1.1.1", 100]]) });
    expect(picked.map((q) => q.id).sort()).toEqual(["a1", "a2", "b1", "c1", "c2"]);
  });

  it("filters by skill", () => {
    const ids = pickDrillQuestions({ ...base, mode: { kind: "skill", skillId: "D1.1.1" } }).map(
      (x) => x.id,
    );
    expect(ids.sort()).toEqual(["a1", "a2"]);
  });

  it("filters by domain", () => {
    const ids = pickDrillQuestions({ ...base, mode: { kind: "domain", domainId: "D2" } }).map(
      (x) => x.id,
    );
    expect(ids.sort()).toEqual(["c1", "c2"]);
  });

  it("errors mode keeps only questions whose latest attempt was wrong", () => {
    const attempts = [
      { questionId: "a1", correct: false, createdAt: "2026-09-01T10:00:00Z" },
      { questionId: "a1", correct: true, createdAt: "2026-09-02T10:00:00Z" },
      { questionId: "b1", correct: true, createdAt: "2026-09-01T10:00:00Z" },
      { questionId: "b1", correct: false, createdAt: "2026-09-03T10:00:00Z" },
      { questionId: "c1", correct: false, createdAt: "2026-09-03T10:00:00Z" },
    ];
    const ids = pickDrillQuestions({ ...base, attempts, mode: { kind: "errors" } }).map(
      (x) => x.id,
    );
    expect(ids.sort()).toEqual(["b1", "c1"]);
  });

  it("weak mode skips fully mastered skills and favours the weakest", () => {
    const masteryBySkill = new Map([
      ["D1.1.1", 100],
      ["D1.1.2", 80],
      ["D2.1.1", 0],
    ]);
    const first = { c: 0, b: 0 };
    for (let seed = 0; seed < 300; seed++) {
      const [pick] = pickDrillQuestions({
        ...base,
        masteryBySkill,
        count: 1,
        rng: createRng(seed),
        mode: { kind: "weak" },
      });
      expect(["a1", "a2"]).not.toContain(pick.id);
      if (pick.id.startsWith("c")) first.c++;
      else first.b++;
    }
    expect(first.c).toBeGreaterThan(first.b * 2);
  });

  it("weights by domain weight too", () => {
    const heavy = {
      ...base,
      domainWeight: (skillId: string) => (skillId.startsWith("D2") ? 100 : 1),
    };
    let d2 = 0;
    for (let seed = 0; seed < 300; seed++) {
      const [pick] = pickDrillQuestions({
        ...heavy,
        count: 1,
        rng: createRng(seed),
        mode: { kind: "weak" },
      });
      if (pick.id.startsWith("c")) d2++;
    }
    expect(d2).toBeGreaterThan(200);
  });

  it("caps the number of questions", () => {
    expect(pickDrillQuestions({ ...base, count: 3, mode: { kind: "weak" } })).toHaveLength(3);
  });
});
