import { describe, expect, it } from "vitest";
import { lessonSchema } from "../../src/content/schema.ts";
import { recapGroups } from "../../src/visuals/recap.ts";
import { buildDeck } from "../../src/flashcards.ts";
import { t, validLesson } from "../content/builders.ts";
import type { GraphVisual } from "../../src/visuals/mermaid.ts";

const graph = (): GraphVisual => ({
  kind: "flow",
  caption: t("Original caption"),
  direction: "LR",
  recall: true,
  groups: [],
  nodes: ["a", "b", "c", "d"].map((id) => ({ id, label: id, detail: t(id), shape: "box" })),
  edges: [
    { from: "a", to: "b" },
    { from: "b", to: "c", label: t("if allowed") },
    { from: "a", to: "c" },
    { from: "c", to: "a", label: t("retry") },
    { from: "c", to: "d" },
  ],
  recap: [
    { title: t("Start"), nodeIds: ["a", "b"] },
    { title: t("Act"), nodeIds: ["c"] },
    { title: t("Finish"), nodeIds: ["d"] },
  ],
});

describe("visual recaps", () => {
  it("preserves branches and loops between groups without inventing connections", () => {
    const visual = graph();
    const before = structuredClone(visual);
    const groups = recapGroups(visual);
    expect(groups.map((g) => g.outgoing)).toEqual([[1], [0, 2], []]);
    expect(groups[0].nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(visual).toEqual(before);
  });

  it("requires each original node exactly once, with both languages on group titles", () => {
    const parse = (visual: unknown) => lessonSchema.safeParse({ ...validLesson(), visual }).success;
    const visual = graph();
    expect(parse(visual)).toBe(true);
    expect(parse({ ...visual, recap: visual.recap!.slice(0, 2) })).toBe(false);
    expect(
      parse({ ...visual, recap: [...visual.recap!, { title: t("duplicate"), nodeIds: ["a"] }] }),
    ).toBe(false);
    expect(
      parse({ ...visual, recap: [...visual.recap!, { title: t("ghost"), nodeIds: ["ghost"] }] }),
    ).toBe(false);
    expect(
      parse({
        ...visual,
        recap: [{ title: { fr: "FR only" }, nodeIds: ["a", "b", "c"] }, visual.recap![2]],
      }),
    ).toBe(false);
  });

  it("adds a visual card per supported lesson using stable ids and the original content", () => {
    const lesson = lessonSchema.parse({ ...validLesson(), visual: graph() });
    const cards = buildDeck([], [lesson]);
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      id: `${lesson.id}:__visual`,
      kind: "visual",
      front: lesson.title,
      back: lesson.visual.caption,
      visual: lesson.visual,
    });
    const bespoke = lessonSchema.parse({
      ...validLesson(),
      visual: { kind: "component", component: "Custom", caption: t("Custom") },
    });
    expect(buildDeck([], [bespoke])).toEqual([]);
  });
});
