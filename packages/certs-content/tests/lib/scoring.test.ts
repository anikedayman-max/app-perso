import { describe, expect, it } from "vitest";
import { examScore, scoreMulti, scoreSingle } from "../../src/scoring.ts";
import { validSingleQuestion, option } from "../content/builders.ts";
import type { Question } from "../../src/content/schema.ts";

describe("scoring", () => {
  it("scores single: exact match = 1, else = 0", () => {
    const q = validSingleQuestion() as Question & { type: "single" };
    expect(scoreSingle(q, ["a"])).toBe(1);
    expect(scoreSingle(q, ["b"])).toBe(0);
    expect(scoreSingle(q, [])).toBe(0);
  });

  it("scores multi: all correct, no wrong = 1", () => {
    const q = {
      ...validSingleQuestion(),
      type: "multi",
      options: [option("a", true), option("b", true), option("c", false)],
    } as Question & { type: "multi" };
    expect(scoreMulti(q, ["a", "b"])).toBe(1);
    expect(scoreMulti(q, ["a"])).toBe(0);
    expect(scoreMulti(q, ["a", "c"])).toBe(0);
  });

  it("computes exam score (correct/total)*1000", () => {
    expect(examScore(25, 50)).toBe(500);
    expect(examScore(35, 50)).toBe(700);
  });
});
