import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { certSchema } from "../../src/content/schema.ts";

const file = path.join(process.cwd(), "content/certs/sc-500/cert.yaml");

describe("SC-500 blueprint (content/certs/sc-500/cert.yaml)", () => {
  const cert = certSchema.parse(parse(readFileSync(file, "utf8")));
  const skills = cert.domains.flatMap((d) => d.sections.flatMap((s) => s.skills));

  it("has the 87 skills of the study guide, split 22 / 16 / 29 / 20 by domain", () => {
    expect(skills).toHaveLength(87);
    expect(cert.domains.map((d) => d.sections.flatMap((s) => s.skills).length)).toEqual([
      22, 16, 29, 20,
    ]);
  });

  it("uses the official weight ranges", () => {
    expect(cert.domains.map((d) => [d.weight.min, d.weight.max])).toEqual([
      [20, 25],
      [25, 30],
      [20, 25],
      [20, 25],
    ]);
  });

  it("flags the AI sections D3.1 and D4.3 and no other", () => {
    const ai = cert.domains.flatMap((d) => d.sections).filter((s) => s.tags.includes("ai"));
    expect(ai.map((s) => s.id)).toEqual(["D3.1", "D4.3"]);
  });

  it("keeps unconfirmed exam parameters marked as such", () => {
    expect(cert.passingScore).toBe(700);
    expect(cert.exam.questionCount).toMatchObject({ value: 50, confirmed: false });
    expect(cert.exam.durationMinutes).toMatchObject({ value: 100, confirmed: false });
  });

  it("does not claim a practice assessment URL before Microsoft publishes it", () => {
    const pa = cert.officialResources.find((r) => r.kind === "practice-assessment");
    expect(pa).toBeDefined();
    expect(pa?.url).toBeUndefined();
  });
});
