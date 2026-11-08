import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { compareBlueprint, parseStudyGuide, type StudyGuide } from "../../src/content/drift.ts";
import { certSchema } from "../../src/content/schema.ts";

const html = readFileSync(
  path.join(process.cwd(), "tests/fixtures/sc500-skills-measured.html"),
  "utf8",
);
const cert = certSchema.parse(
  parse(readFileSync(path.join(process.cwd(), "content/certs/sc-500/cert.yaml"), "utf8")),
);

describe("parseStudyGuide", () => {
  const guide = parseStudyGuide(html);

  it("reads the four domains with their weights, skipping audience profile and summary", () => {
    expect(guide.domains.map((d) => [d.title, d.weight])).toEqual([
      ["Manage identity, access, and governance", { min: 20, max: 25 }],
      ["Secure storage, databases, and networking", { min: 25, max: 30 }],
      ["Secure compute", { min: 20, max: 25 }],
      ["Manage and monitor security posture", { min: 20, max: 25 }],
    ]);
  });

  it("reads 12 sections and 87 skills with whitespace normalized", () => {
    const sections = guide.domains.flatMap((d) => d.sections);
    expect(sections).toHaveLength(12);
    expect(sections.flatMap((s) => s.skills)).toHaveLength(87);
    expect(sections[0].skills[2]).toBe(
      "Implement and configure authentication methods, including multifactor authentication (MFA) and passwordless",
    );
  });

  it("uses the current outline when the page also lists the previous one", () => {
    const twoVersions = `
      <h2>Skills measured as of July 27, 2026</h2>
      <h3>Networking (100%)</h3><h4>Section new</h4><ul><li><p>Skill new</p></li></ul>
      <h2>Skills measured prior to July 27, 2026</h2>
      <h3>Networking (100%)</h3><h4>Section old</h4><ul><li><p>Skill old</p></li></ul>
      <h2>Study resources</h2>`;
    const parsed = parseStudyGuide(twoVersions);
    expect(parsed.domains[0].sections).toEqual([{ title: "Section new", skills: ["Skill new"] }]);
  });

  it("returns no domains when the page has no skills outline", () => {
    expect(parseStudyGuide("<h2>Something else</h2>").domains).toEqual([]);
  });
});

describe("compareBlueprint", () => {
  const fresh = () => structuredClone(parseStudyGuide(html)) as StudyGuide;

  it("finds no drift between cert.yaml and the study guide it was seeded from", () => {
    expect(compareBlueprint(cert, fresh())).toEqual([]);
  });

  it("reports a changed weight", () => {
    const guide = fresh();
    guide.domains[1].weight = { min: 30, max: 35 };
    expect(compareBlueprint(cert, guide)).toEqual([
      expect.objectContaining({
        kind: "changed",
        level: "domain",
        title: "Secure storage, databases, and networking",
      }),
    ]);
  });

  it("reports added and removed skills", () => {
    const guide = fresh();
    guide.domains[0].sections[0].skills.push("Implement brand new control");
    guide.domains[3].sections[2].skills.pop();
    const drift = compareBlueprint(cert, guide);
    expect(drift).toContainEqual(
      expect.objectContaining({
        kind: "added",
        level: "skill",
        title: "Implement brand new control",
      }),
    );
    expect(drift).toContainEqual(
      expect.objectContaining({
        kind: "removed",
        level: "skill",
        title: "Enable and configure Microsoft agents and Security Store agents",
        id: "D4.3.4",
      }),
    );
  });

  it("reports a skill that moved to another section", () => {
    const guide = fresh();
    const moved = guide.domains[0].sections[0].skills.shift()!;
    guide.domains[0].sections[1].skills.push(moved);
    expect(compareBlueprint(cert, guide)).toEqual([
      expect.objectContaining({ kind: "moved", level: "skill", title: moved, id: "D1.1.1" }),
    ]);
  });

  it("reports renamed sections as one removed and one added", () => {
    const guide = fresh();
    guide.domains[2].sections[0].title = "Implement security for AI workloads";
    const drift = compareBlueprint(cert, guide);
    expect(drift).toContainEqual(
      expect.objectContaining({ kind: "removed", level: "section", id: "D3.1" }),
    );
    expect(drift).toContainEqual(
      expect.objectContaining({
        kind: "added",
        level: "section",
        title: "Implement security for AI workloads",
      }),
    );
  });
});
