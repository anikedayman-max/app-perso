import { describe, expect, it } from "vitest";
import { createGlossaryMatcher } from "../../src/glossary.ts";
import type { GlossaryEntry } from "../../src/content/schema.ts";

function entry(id: string, term: string, extra: Partial<GlossaryEntry> = {}): GlossaryEntry {
  return {
    id,
    term,
    aliases: [],
    definition: { fr: "déf", en: "def" },
    sources: ["https://learn.microsoft.com/en-us/entra/"],
    ...extra,
  };
}

const match = createGlossaryMatcher([
  entry("pim", "PIM", { expansion: "Privileged Identity Management" }),
  entry("entra-id", "Entra ID", { aliases: ["Microsoft Entra ID"] }),
  entry("ca", "Conditional Access"),
]);

describe("glossary matcher", () => {
  it("marks the first occurrence of a term and keeps the text around it", () => {
    expect(match("Activer PIM pour les rôles.", new Set())).toEqual([
      { text: "Activer " },
      { text: "PIM", entryId: "pim" },
      { text: " pour les rôles." },
    ]);
  });

  it("marks each term once per lesson through the shared set", () => {
    const used = new Set<string>();
    match("PIM d'abord.", used);
    expect(match("Puis PIM encore.", used)).toEqual([{ text: "Puis PIM encore." }]);
  });

  it("prefers the longest term and matches aliases and expansions", () => {
    expect(match("Microsoft Entra ID et Privileged Identity Management", new Set())).toEqual([
      { text: "Microsoft Entra ID", entryId: "entra-id" },
      { text: " et " },
      { text: "Privileged Identity Management", entryId: "pim" },
    ]);
  });

  it("only matches whole words", () => {
    expect(match("SPIM et PIMs", new Set())).toEqual([{ text: "SPIM et PIMs" }]);
    expect(match("(PIM),", new Set())).toEqual([
      { text: "(" },
      { text: "PIM", entryId: "pim" },
      { text: ")," },
    ]);
  });

  it("marks several different terms in one text", () => {
    const segments = match("Conditional Access et PIM", new Set());
    expect(segments.filter((s) => s.entryId).map((s) => s.entryId)).toEqual(["ca", "pim"]);
  });

  it("returns the text untouched when the glossary is empty", () => {
    expect(createGlossaryMatcher([])("PIM", new Set())).toEqual([{ text: "PIM" }]);
  });
});
