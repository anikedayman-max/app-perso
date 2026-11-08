import { describe, expect, it } from "vitest";
import { certSchema, flashcardSchema, glossaryEntrySchema } from "../../src/content/schema.ts";
import { t, validCert } from "./builders.ts";

function certIssues(input: unknown): string[] {
  const result = certSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}

type Domain = {
  weight: { min: number; max: number };
  sections: { id: string; skills: { id: string }[] }[];
};

describe("certSchema", () => {
  it("accepts a valid blueprint", () => {
    expect(certIssues(validCert())).toEqual([]);
  });

  it("rejects a skill that is not nested under its section id", () => {
    const cert = validCert();
    (cert.domains as Domain[])[0].sections[0].skills[0].id = "D2.1.1";
    expect(certIssues(cert).length).toBeGreaterThan(0);
  });

  it("rejects duplicate skill ids", () => {
    const cert = validCert();
    (cert.domains as Domain[])[0].sections[0].skills[1].id = "D1.1.1";
    expect(certIssues(cert).length).toBeGreaterThan(0);
  });

  it("rejects a weight range whose min exceeds its max", () => {
    const cert = validCert();
    (cert.domains as Domain[])[0].weight = { min: 30, max: 25 };
    expect(certIssues(cert).length).toBeGreaterThan(0);
  });

  it("allows an official resource without a url only when it is not yet available", () => {
    const cert = validCert();
    const parsed = certSchema.parse(cert);
    expect(
      parsed.officialResources.find((r) => r.kind === "practice-assessment")?.url,
    ).toBeUndefined();
  });

  it("rejects an official resource that is not served over https", () => {
    const cert = validCert();
    (cert.officialResources as { url?: string }[])[0].url = "http://example.com/guide";
    expect(certIssues(cert).some((m) => m.startsWith("officialResources.0.url"))).toBe(true);
  });

  it("accepts exam codes outside the Microsoft XX-000 pattern", () => {
    expect(certIssues({ ...validCert(), code: "CCAR-F" })).toEqual([]);
  });

  it("requires at least one source host", () => {
    expect(certIssues({ ...validCert(), sourceHosts: [] }).length).toBeGreaterThan(0);
  });

  it("keeps an optional official reference on a skill", () => {
    const cert = validCert();
    (
      cert.domains as { sections: { skills: { ref?: string }[] }[] }[]
    )[0].sections[0].skills[0].ref = "1.3";
    expect(certSchema.parse(cert).domains[0].sections[0].skills[0].ref).toBe("1.3");
  });
});

describe("flashcardSchema", () => {
  it("accepts a bilingual card", () => {
    const card = {
      id: "pim-def",
      kind: "definition",
      front: t("PIM ?", "PIM?"),
      back: t("Réponse", "Answer"),
    };
    expect(flashcardSchema.safeParse(card).success).toBe(true);
  });
});

describe("glossaryEntrySchema", () => {
  it("accepts an acronym entry with a learn source", () => {
    const entry = {
      id: "pim",
      term: "PIM",
      expansion: "Privileged Identity Management",
      definition: t(
        "Service de gestion des accès privilégiés",
        "Privileged access management service",
      ),
      sources: [
        "https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/pim-configure",
      ],
    };
    expect(glossaryEntrySchema.safeParse(entry).success).toBe(true);
  });
});
