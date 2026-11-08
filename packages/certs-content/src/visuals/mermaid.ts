import type { Label, Visual } from "../content/schema.ts";
import type { ContentMode } from "../i18n.ts";

export type GraphVisual = Extract<Visual, { kind: "flow" | "architecture" | "decision" }>;

const SHAPES: Record<GraphVisual["nodes"][number]["shape"], [string, string]> = {
  box: ["[", "]"],
  round: ["(", ")"],
  decision: ["{", "}"],
  database: ["[(", ")]"],
  stadium: ["([", "])"],
};

function escape(text: string): string {
  return text
    .replaceAll('"', "#quot;")
    .replaceAll("<", "#lt;")
    .replaceAll(">", "#gt;")
    .replaceAll("|", "#124;");
}

function text(label: Label, mode: ContentMode): string {
  if (typeof label === "string") return escape(label);
  if (mode !== "bilingual") return escape(label[mode]);
  return label.fr === label.en ? escape(label.fr) : `${escape(label.fr)}<br/>${escape(label.en)}`;
}

/** In recall mode, `hidden` node labels become "?" and edge labels are dropped until all are revealed. */
export function toMermaid(
  visual: GraphVisual,
  mode: ContentMode,
  { hidden = new Set<string>() }: { hidden?: Set<string> } = {},
): string {
  const node = (n: GraphVisual["nodes"][number]) => {
    const [open, close] = SHAPES[n.shape];
    return `${n.id}${open}"${hidden.has(n.id) ? "?" : text(n.label, mode)}"${close}`;
  };

  const out = [`flowchart ${visual.direction}`];
  for (const group of visual.groups) {
    out.push(`  subgraph ${group.id}["${text(group.label, mode)}"]`);
    for (const n of visual.nodes.filter((n) => n.group === group.id)) out.push(`    ${node(n)}`);
    out.push("  end");
  }
  for (const n of visual.nodes.filter((n) => !n.group)) out.push(`  ${node(n)}`);
  for (const e of visual.edges) {
    out.push(
      e.label && hidden.size === 0
        ? `  ${e.from} -->|"${text(e.label, mode)}"| ${e.to}`
        : `  ${e.from} --> ${e.to}`,
    );
  }
  return out.join("\n");
}
