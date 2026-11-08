import { describe, expect, it } from "vitest";
import {
  accuracy,
  lessonScore,
  readiness,
  retention,
  skillMasteries,
  skillMastery,
  type Attempt,
} from "../../src/mastery.ts";

const at = (i: number) => new Date(Date.UTC(2026, 8, 1, 0, i)).toISOString();
/** Attempts listed oldest to newest. */
const attempts = (...marks: string[]): Attempt[] =>
  marks.map((m, i) => ({
    correct: m.startsWith("C"),
    confidence: m.endsWith("!") ? "sure" : m.endsWith("?") ? "unsure" : null,
    createdAt: at(i),
  }));

describe("accuracy", () => {
  it("is 0 without attempts", () => {
    expect(accuracy([])).toBe(0);
  });

  it("is 1 after five correct answers", () => {
    expect(accuracy(attempts("C", "C", "C", "C", "C"))).toBe(1);
  });

  it("is reduced while there are fewer than 5 attempts", () => {
    expect(accuracy(attempts("C", "C"))).toBeCloseTo(0.4);
  });

  it("weights recent attempts more (0.8 decay, newest first)", () => {
    const a = accuracy(attempts("W", "W", "W", "W", "C"));
    expect(a).toBeCloseTo(1 / (1 + 0.8 + 0.64 + 0.512 + 0.4096), 4);
    expect(accuracy(attempts("C", "W", "W", "W", "W"))).toBeLessThan(a);
  });

  it("only looks at the 10 most recent attempts, whatever the input order", () => {
    const old = attempts(..."WWWWWWWWWW".split(""), ..."CCCCCCCCCC".split(""));
    expect(accuracy(old)).toBe(1);
    expect(accuracy([...old].reverse())).toBe(1);
  });

  it("counts a sure-but-wrong answer double", () => {
    const unsure = accuracy(attempts("W?", "C", "C", "C", "C"));
    const sure = accuracy(attempts("W!", "C", "C", "C", "C"));
    expect(sure).toBeLessThan(unsure);
  });
});

describe("retention and lesson score", () => {
  it("is the share of the skill's cards recalled at least twice in a row", () => {
    const states = new Map([
      ["l:a", { reps: 3 }],
      ["l:b", { reps: 1 }],
    ]);
    expect(retention(["l:a", "l:b", "l:c", "l:d"], states)).toBe(0.25);
    expect(retention([], states)).toBe(0);
  });

  it("scores lessons 0 / 0.5 / 1 and averages them", () => {
    expect(lessonScore([undefined])).toBe(0);
    expect(lessonScore(["seen"])).toBe(0.5);
    expect(lessonScore(["review"])).toBe(0.5);
    expect(lessonScore(["mastered", "seen"])).toBe(0.75);
    expect(lessonScore([])).toBe(0);
  });
});

describe("skillMastery", () => {
  it("weights accuracy 60%, retention 30% and lesson 10%", () => {
    expect(skillMastery({ accuracy: 1, retention: 1, lesson: 1 })).toBe(100);
    expect(skillMastery({ accuracy: 0, retention: 0, lesson: 0.5 })).toBe(5);
    expect(skillMastery({ accuracy: 0.5, retention: 0.5, lesson: 0 })).toBe(45);
  });
});

describe("readiness", () => {
  it("averages skills per domain, then weights domains by their mid weight", () => {
    const result = readiness([
      { weight: { min: 20, max: 30 }, masteries: [100, 50] },
      { weight: { min: 10, max: 20 }, masteries: [0] },
    ]);
    expect(result.byDomain).toEqual([75, 0]);
    expect(result.overall).toBe(Math.round((75 * 25 + 0 * 15) / 40));
  });
});

describe("skillMasteries", () => {
  const cert = {
    domains: [{ id: "D1", sections: [{ skills: [{ id: "D1.1.1" }, { id: "D1.1.2" }] }] }],
  };
  const lessons = [{ id: "pim", kind: "skill" as const, skillIds: ["D1.1.1"], prerequisites: [] }];
  const deck = [
    { id: "pim:a", lessonId: "pim" },
    { id: "pim:b", lessonId: "pim" },
  ];

  it("combines attempts, cards and lesson status per skill", () => {
    const result = skillMasteries({
      cert,
      lessons,
      deck,
      cardStates: new Map([
        ["pim:a", { reps: 3 }],
        ["pim:b", { reps: 2 }],
      ]),
      lessonStates: new Map([["pim", "mastered"]]),
      attempts: [1, 2, 3, 4, 5].map((i) => ({
        skillId: "D1.1.1",
        correct: true,
        confidence: null,
        createdAt: at(i),
      })),
    });
    expect(result.get("D1.1.1")).toBe(100);
  });

  it("scores a skill with nothing done at 0, including skills without any lesson", () => {
    const result = skillMasteries({
      cert,
      lessons,
      deck,
      cardStates: new Map(),
      lessonStates: new Map(),
      attempts: [],
    });
    expect(result.get("D1.1.1")).toBe(0);
    expect(result.get("D1.1.2")).toBe(0);
  });

  it("only counts the attempts made on that skill", () => {
    const result = skillMasteries({
      cert,
      lessons,
      deck,
      cardStates: new Map(),
      lessonStates: new Map(),
      attempts: [1, 2, 3, 4, 5].map((i) => ({
        skillId: "D1.1.2",
        correct: true,
        confidence: null,
        createdAt: at(i),
      })),
    });
    expect(result.get("D1.1.2")).toBe(60);
    expect(result.get("D1.1.1")).toBe(0);
  });
});
