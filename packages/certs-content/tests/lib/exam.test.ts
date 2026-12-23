import { describe, expect, it } from "vitest";
import { createRng } from "../../src/selection.ts";
import { drawMockExam, examDurationSeconds, gradeExam, pickExamQuestions, toExamQuestion } from "../../src/exam.ts";
import type { Question } from "../../src/content/schema.ts";
import { option, validSingleQuestion } from "../content/builders.ts";

const single = (id: string, correct = "a") =>
  ({
    ...validSingleQuestion(),
    id,
    options: [option("a", correct === "a"), option("b", correct === "b")],
  }) as Question & { type: "single" };

describe("exam", () => {
  it("draws distinct mock exams without changing the bank or repeating questions", () => {
    const ids = Array.from({ length: 30 }, (_, i) => String(i));
    const bank = ids.map((id) => single(id));
    const draw = (seed: number) => drawMockExam(bank, 15, createRng(seed)).map((q) => q.id);
    expect(new Set(draw(3)).size).toBe(15);
    expect(draw(3)).not.toEqual(draw(7));
    expect(draw(3)).toEqual(draw(3));
    expect(drawMockExam(bank, 50, createRng(3))).toHaveLength(30);
    expect(bank.map((q) => q.id)).toEqual(ids);
  });

  it("grades answers and scores out of 1000", () => {
    const qs = [single("q1"), single("q2"), single("q3", "b"), single("q4")];
    const result = gradeExam(qs, { q1: ["a"], q2: ["b"], q3: ["b"] });
    expect(result.correct).toBe(2);
    expect(result.total).toBe(4);
    expect(result.score).toBe(500);
    expect(result.perQuestion.q4).toBe(0);
  });

  it("never exposes correct flags or explanations to the client", () => {
    const client = toExamQuestion(single("q1"));
    expect(JSON.stringify(client)).not.toMatch(/correct|why|explanation/);
    expect(client.options.map((o) => o.id)).toEqual(["a", "b"]);
  });

  it("only picks question types the runner can render, capped at the limit", () => {
    const yesno = {
      ...validSingleQuestion(),
      id: "yn",
      type: "yesno-series",
    } as unknown as Question;
    const picked = pickExamQuestions([single("q1"), yesno, single("q2"), single("q3")], 2);
    expect(picked.map((q) => q.id)).toEqual(["q1", "q2"]);
  });

  it("scales the duration to the number of questions asked", () => {
    expect(examDurationSeconds(50, { questionCount: 50, durationMinutes: 100 })).toBe(6000);
    expect(examDurationSeconds(10, { questionCount: 50, durationMinutes: 100 })).toBe(1200);
  });
});
