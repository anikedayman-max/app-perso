import { describe, expect, it } from "vitest";
import { lessonSchema } from "../../src/content/schema.ts";
import { t, validLesson } from "./builders.ts";

function issues(input: unknown): string[] {
  const result = lessonSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}

describe("lessonSchema", () => {
  it("accepts a complete lesson and applies defaults", () => {
    const parsed = lessonSchema.parse(validLesson());
    expect(parsed.previewFeature).toBe(false);
    expect(parsed.needsHumanReview).toBe(false);
    expect(parsed.prerequisites).toEqual([]);
  });

  it("requires both languages on localized text", () => {
    const lesson = validLesson();
    lesson.title = { fr: "Titre" };
    expect(issues(lesson).some((m) => m.startsWith("title.en"))).toBe(true);
  });

  it("requires the same number of TL;DR bullets in each language, 5 at most", () => {
    const lesson = validLesson();
    lesson.tldr = { fr: ["a", "b"], en: ["a"] };
    expect(issues(lesson).length).toBeGreaterThan(0);
    lesson.tldr = { fr: ["1", "2", "3", "4", "5", "6"], en: ["1", "2", "3", "4", "5", "6"] };
    expect(issues(lesson).length).toBeGreaterThan(0);
  });

  it("requires at least one https source (hosts are checked per cert by the loader)", () => {
    const lesson = validLesson();
    lesson.sources = [];
    expect(issues(lesson).length).toBeGreaterThan(0);
    lesson.sources = ["http://learn.microsoft.com/en-us/entra/"];
    expect(issues(lesson).some((m) => m.startsWith("sources.0"))).toBe(true);
  });

  it("requires verifiedAt once a lesson is verified", () => {
    const lesson = validLesson();
    lesson.status = "verified";
    expect(issues(lesson).some((m) => m.startsWith("verifiedAt"))).toBe(true);
    lesson.verifiedAt = "2026-09-26";
    expect(issues(lesson)).toEqual([]);
  });

  it("requires skillIds for skill lessons and sectionIds for foundation lessons", () => {
    const skill = validLesson();
    skill.skillIds = [];
    expect(issues(skill).some((m) => m.startsWith("skillIds"))).toBe(true);

    const foundation = validLesson();
    foundation.kind = "foundation";
    foundation.skillIds = [];
    expect(issues(foundation).some((m) => m.startsWith("sectionIds"))).toBe(true);
    foundation.sectionIds = ["D1.1"];
    expect(issues(foundation)).toEqual([]);
  });

  it("rejects malformed skill ids", () => {
    const lesson = validLesson();
    lesson.skillIds = ["D1-1-1"];
    expect(issues(lesson).some((m) => m.startsWith("skillIds.0"))).toBe(true);
  });

  it("requires 3 to 5 concept paragraphs", () => {
    const lesson = validLesson();
    lesson.concepts = [t("un"), t("deux")];
    expect(issues(lesson).some((m) => m.startsWith("concepts"))).toBe(true);
  });

  it("rejects duplicate keyPoint ids", () => {
    const lesson = validLesson();
    lesson.keyPoints = [
      { id: "kp1", fr: "a", en: "a", examWeight: "high" },
      { id: "kp1", fr: "b", en: "b", examWeight: "low" },
    ];
    expect(issues(lesson).some((m) => m.startsWith("keyPoints"))).toBe(true);
  });

  it("requires every comparison row to have one cell per column", () => {
    const lesson = validLesson();
    lesson.comparison = {
      columns: [t("Service endpoint"), t("Private endpoint")],
      rows: [{ label: t("IP"), cells: [t("publique", "public")] }],
    };
    expect(issues(lesson).some((m) => m.startsWith("comparison"))).toBe(true);
  });
});

describe("lesson visual", () => {
  it("accepts untranslated service names as plain string labels", () => {
    expect(issues(validLesson())).toEqual([]);
  });

  it("caps a diagram at 12 nodes", () => {
    const lesson = validLesson();
    const visual = lesson.visual as Record<string, unknown>;
    visual.nodes = Array.from({ length: 13 }, (_, i) => ({
      id: `n${i}`,
      label: `N${i}`,
      detail: t("d"),
    }));
    visual.edges = [];
    expect(issues(lesson).some((m) => m.startsWith("visual"))).toBe(true);
  });

  it("rejects edges that point to unknown nodes", () => {
    const lesson = validLesson();
    const visual = lesson.visual as Record<string, unknown>;
    visual.edges = [{ from: "eligible", to: "ghost" }];
    expect(issues(lesson).some((m) => m.startsWith("visual"))).toBe(true);
  });

  it("rejects duplicate node ids", () => {
    const lesson = validLesson();
    const visual = lesson.visual as Record<string, unknown>;
    visual.nodes = [
      { id: "a", label: "A", detail: t("d") },
      { id: "a", label: "B", detail: t("d") },
    ];
    visual.edges = [];
    expect(issues(lesson).some((m) => m.startsWith("visual"))).toBe(true);
  });

  it("accepts a matrix visual whose rows match its columns", () => {
    const lesson = validLesson();
    lesson.visual = {
      kind: "matrix",
      caption: t("Comparaison"),
      columns: [t("A"), t("B")],
      rows: [{ label: t("Critère"), cells: [t("oui", "yes"), t("non", "no")] }],
    };
    expect(issues(lesson)).toEqual([]);
  });

  it("accepts a bespoke component visual", () => {
    const lesson = validLesson();
    lesson.visual = {
      kind: "component",
      component: "PrivateEndpointFlow",
      caption: t("Flux", "Flow"),
    };
    expect(issues(lesson)).toEqual([]);
  });
});

describe("visual node shapes", () => {
  it("accepts known shapes and defaults to box", () => {
    const lesson = validLesson();
    const visual = lesson.visual as { nodes: Record<string, unknown>[] };
    visual.nodes[0].shape = "decision";
    const parsed = lessonSchema.parse(lesson);
    if (parsed.visual.kind === "matrix" || parsed.visual.kind === "component")
      throw new Error("graph expected");
    expect(parsed.visual.nodes.map((n) => n.shape)).toEqual(["decision", "box"]);
  });

  it("rejects unknown shapes", () => {
    const lesson = validLesson();
    (lesson.visual as { nodes: Record<string, unknown>[] }).nodes[0].shape = "hexagon-star";
    expect(issues(lesson).some((m) => m.startsWith("visual.nodes.0.shape"))).toBe(true);
  });
});
