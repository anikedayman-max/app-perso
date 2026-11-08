import { describe, expect, it } from "vitest";
import { questionSchema } from "../../src/content/schema.ts";
import { option, t, validSingleQuestion } from "./builders.ts";

function issues(input: unknown): string[] {
  const result = questionSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}

function question(overrides: Record<string, unknown>) {
  const q = validSingleQuestion();
  delete q.options;
  return { ...q, ...overrides };
}

describe("questionSchema — single and multi", () => {
  it("accepts a single-answer question", () => {
    expect(issues(validSingleQuestion())).toEqual([]);
  });

  it("requires exactly one correct option for single", () => {
    const q = validSingleQuestion();
    q.options = [option("a", true), option("b", true)];
    expect(issues(q).some((m) => m.startsWith("options"))).toBe(true);
  });

  it("requires a why on every option", () => {
    const q = validSingleQuestion();
    q.options = [option("a", true), { id: "b", fr: "B", en: "B", correct: false }];
    expect(issues(q).some((m) => m.startsWith("options.1.why"))).toBe(true);
  });

  it("requires at least two correct options for multi", () => {
    const q = question({
      type: "multi",
      options: [option("a", true), option("b", false), option("c", false)],
    });
    expect(issues(q).some((m) => m.startsWith("options"))).toBe(true);
    q.options = [option("a", true), option("b", true), option("c", false)];
    expect(issues(q)).toEqual([]);
  });

  it("rejects duplicate option ids", () => {
    const q = validSingleQuestion();
    q.options = [option("a", true), option("a", false)];
    expect(issues(q).some((m) => m.startsWith("options"))).toBe(true);
  });

  it("requires verifiedAt once verified", () => {
    const q = validSingleQuestion();
    q.status = "verified";
    expect(issues(q).some((m) => m.startsWith("verifiedAt"))).toBe(true);
  });
});

describe("questionSchema — multi-part types", () => {
  it("accepts a yes/no series with a why per statement", () => {
    const q = question({
      type: "yesno-series",
      statements: [
        {
          id: "s1",
          text: t("Affirmation 1", "Statement 1"),
          answer: "yes",
          why: t("car", "because"),
        },
        {
          id: "s2",
          text: t("Affirmation 2", "Statement 2"),
          answer: "no",
          why: t("car", "because"),
        },
      ],
    });
    expect(issues(q)).toEqual([]);
  });

  it("accepts an ordering whose correct order references known items", () => {
    const items = ["a", "b", "c"].map((id) => ({
      id,
      text: t(`Étape ${id}`, `Step ${id}`),
      why: t("car", "because"),
    }));
    const q = question({ type: "ordering", items, correctOrder: ["b", "a"] });
    expect(issues(q)).toEqual([]);
    q.correctOrder = ["b", "z"];
    expect(issues(q).some((m) => m.startsWith("correctOrder"))).toBe(true);
  });

  it("accepts a matching whose pairs reference known targets and choices, one pair per target", () => {
    const q = question({
      type: "matching",
      targets: [
        { id: "t1", text: t("Besoin 1", "Need 1") },
        { id: "t2", text: t("Besoin 2", "Need 2") },
      ],
      choices: [
        { id: "c1", text: "Azure Firewall" },
        { id: "c2", text: "Network security group" },
      ],
      pairs: [
        { targetId: "t1", choiceId: "c1", why: t("car", "because") },
        { targetId: "t2", choiceId: "c1", why: t("car", "because") },
      ],
    });
    expect(issues(q)).toEqual([]);
    q.pairs = [{ targetId: "t1", choiceId: "c1", why: t("car", "because") }];
    expect(issues(q).some((m) => m.startsWith("pairs"))).toBe(true);
  });

  it("accepts a dropdown completion with exactly one correct option per blank", () => {
    const blank = (id: string, correctIds: string[]) => ({
      id,
      options: ["x", "y"].map((o) => ({
        id: o,
        text: o,
        correct: correctIds.includes(o),
        why: t("car", "because"),
      })),
    });
    const q = question({
      type: "dropdown-completion",
      template: "az keyvault update --name kv1 {{b1}} {{b2}}",
      blanks: [blank("b1", ["x"]), blank("b2", ["y"])],
    });
    expect(issues(q)).toEqual([]);
    q.blanks = [blank("b1", ["x", "y"]), blank("b2", ["y"])];
    expect(issues(q).some((m) => m.startsWith("blanks"))).toBe(true);
  });

  it("requires every template placeholder to match a blank", () => {
    const q = question({
      type: "dropdown-completion",
      template: "{{b1}} {{b9}}",
      blanks: [
        {
          id: "b1",
          options: [
            { id: "x", text: "x", correct: true, why: t("car", "because") },
            { id: "y", text: "y", correct: false, why: t("car", "because") },
          ],
        },
      ],
    });
    expect(issues(q).some((m) => m.startsWith("template"))).toBe(true);
  });
});
