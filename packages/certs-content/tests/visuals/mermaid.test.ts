import { describe, expect, it } from "vitest";
import { toMermaid, type GraphVisual } from "../../src/visuals/mermaid.ts";

function visual(patch: Partial<GraphVisual> = {}): GraphVisual {
  return {
    kind: "flow",
    direction: "LR",
    caption: { fr: "Légende", en: "Caption" },
    recall: true,
    groups: [],
    nodes: [
      {
        id: "eligible",
        label: { fr: "Éligible", en: "Eligible" },
        detail: { fr: "d", en: "d" },
        shape: "box",
      },
      { id: "active", label: "Active", detail: { fr: "d", en: "d" }, shape: "box" },
    ],
    edges: [{ from: "eligible", to: "active", label: { fr: "activation", en: "activation" } }],
    ...patch,
  };
}

const lines = (source: string) => source.split("\n").map((l) => l.trim());

describe("toMermaid", () => {
  it("writes a flowchart in the requested direction with labeled edges", () => {
    expect(lines(toMermaid(visual(), "fr"))).toEqual([
      "flowchart LR",
      'eligible["Éligible"]',
      'active["Active"]',
      'eligible -->|"activation"| active',
    ]);
  });

  it("picks English labels and keeps untranslated names as they are", () => {
    const source = toMermaid(visual({ direction: "TB" }), "en");
    expect(source).toContain("flowchart TB");
    expect(source).toContain('eligible["Eligible"]');
    expect(source).toContain('active["Active"]');
  });

  it("stacks French and English in bilingual mode, once when they are identical", () => {
    const source = toMermaid(visual(), "bilingual");
    expect(source).toContain('eligible["Éligible<br/>Eligible"]');
    expect(source).toContain('-->|"activation"|');
  });

  it("maps node shapes to Mermaid syntax", () => {
    const shapes = ["box", "round", "decision", "database", "stadium"] as const;
    const nodes = shapes.map((shape) => ({
      id: shape,
      label: shape,
      detail: { fr: "d", en: "d" },
      shape,
    }));
    expect(lines(toMermaid(visual({ nodes, edges: [] }), "en")).slice(1)).toEqual([
      'box["box"]',
      'round("round")',
      'decision{"decision"}',
      'database[("database")]',
      'stadium(["stadium"])',
    ]);
  });

  it("wraps grouped nodes in subgraphs", () => {
    const source = toMermaid(
      visual({
        groups: [{ id: "tenant", label: "Microsoft Entra ID" }],
        nodes: [
          {
            id: "user",
            label: "User",
            detail: { fr: "d", en: "d" },
            shape: "box",
            group: "tenant",
          },
          { id: "vm", label: "VM", detail: { fr: "d", en: "d" }, shape: "box" },
        ],
        edges: [],
      }),
      "en",
    );
    expect(lines(source)).toEqual([
      "flowchart LR",
      'subgraph tenant["Microsoft Entra ID"]',
      'user["User"]',
      "end",
      'vm["VM"]',
    ]);
  });

  it("escapes characters that would break the Mermaid syntax", () => {
    const nodes = [
      { id: "a", label: 'Say "hi" <now>', detail: { fr: "d", en: "d" }, shape: "box" as const },
      { id: "b", label: "B", detail: { fr: "d", en: "d" }, shape: "box" as const },
    ];
    const source = toMermaid(
      visual({ nodes, edges: [{ from: "a", to: "b", label: "x|y" }] }),
      "en",
    );
    expect(source).toContain('a["Say #quot;hi#quot; #lt;now#gt;"]');
    expect(source).toContain('a -->|"x#124;y"| b');
  });
});

describe("toMermaid recall mode", () => {
  it("replaces hidden node labels and all edge labels with a placeholder", () => {
    const source = toMermaid(visual(), "fr", { hidden: new Set(["eligible"]) });
    expect(source).toContain('eligible["?"]');
    expect(source).toContain('active["Active"]');
    expect(source).toContain("eligible --> active");
    expect(source).not.toContain("activation");
  });

  it("shows edge labels again once every node is revealed", () => {
    expect(toMermaid(visual(), "fr", { hidden: new Set() })).toContain('-->|"activation"|');
  });
});
