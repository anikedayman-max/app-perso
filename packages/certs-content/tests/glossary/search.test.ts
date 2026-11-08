import { describe, expect, it } from "vitest";
import { searchGlossary } from "../../src/glossary.ts";
import type { GlossaryEntry } from "../../src/content/schema.ts";

const entries: GlossaryEntry[] = [
  {
    id: "pim",
    term: "PIM",
    expansion: "Privileged Identity Management",
    aliases: [],
    definition: { fr: "Accès privilégié juste-à-temps", en: "Just-in-time privileged access" },
    sources: ["https://learn.microsoft.com/en-us/entra/"],
  },
  {
    id: "jit",
    term: "JIT",
    expansion: "Just-in-time VM access",
    aliases: ["accès JIT"],
    definition: {
      fr: "Ouverture temporaire des ports d'une VM",
      en: "Temporary opening of VM ports",
    },
    sources: ["https://learn.microsoft.com/en-us/azure/defender-for-cloud/"],
  },
];

const ids = (query: string) => searchGlossary(entries, query).map((e) => e.id);

describe("searchGlossary", () => {
  it("returns every entry, sorted by term, for an empty query", () => {
    expect(ids("")).toEqual(["jit", "pim"]);
    expect(ids("   ")).toEqual(["jit", "pim"]);
  });

  it("matches term, expansion and aliases, ignoring case", () => {
    expect(ids("pim")).toEqual(["pim"]);
    expect(ids("identity management")).toEqual(["pim"]);
    expect(ids("accès jit")).toEqual(["jit"]);
  });

  it("matches definitions in both languages, ignoring accents", () => {
    expect(ids("privilegie")).toEqual(["pim"]);
    expect(ids("ports")).toEqual(["jit"]);
  });

  it("returns nothing when no entry matches", () => {
    expect(ids("kubernetes")).toEqual([]);
  });
});
