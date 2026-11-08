import type { Visual } from "../content/schema.ts";
import type { GraphVisual } from "./mermaid.ts";

export type RecapVisual = Exclude<Visual, { kind: "component" }>;

export function recapGroups(visual: GraphVisual) {
  const groups =
    visual.recap ??
    visual.nodes.map((n) => ({
      title: typeof n.label === "string" ? { fr: n.label, en: n.label } : n.label,
      nodeIds: [n.id],
    }));
  return groups.map((group, index) => ({
    title: group.title,
    nodes: visual.nodes.filter((n) => group.nodeIds.includes(n.id)),
    outgoing: groups.flatMap((target, targetIndex) =>
      targetIndex !== index &&
      visual.edges.some((e) => group.nodeIds.includes(e.from) && target.nodeIds.includes(e.to))
        ? [targetIndex]
        : [],
    ),
  }));
}
