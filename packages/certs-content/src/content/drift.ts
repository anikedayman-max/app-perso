import { parse as parseHtml, type HTMLElement } from "node-html-parser";
import type { Cert } from "./schema.ts";

export type StudyGuide = {
  domains: {
    title: string;
    weight: { min: number; max: number };
    sections: { title: string; skills: string[] }[];
  }[];
};

export type Drift = {
  kind: "added" | "removed" | "changed" | "moved";
  level: "domain" | "section" | "skill";
  title: string;
  /** Blueprint id in cert.yaml, when the item exists there. */
  id?: string;
  detail?: string;
};

const clean = (text: string) => text.replace(/\s+/g, " ").trim();
const WEIGHTED_TITLE = /^(.*?)\s*\((\d+)(?:\s*[–-]\s*(\d+))?\s*%\)$/;

/**
 * Reads the "Skills measured" outline of a Microsoft Learn study guide: h3 = domain with its
 * weight, h4 = section, list items = skills. Pages that show two outlines ("as of" / "prior to")
 * are read from the current one.
 */
export function parseStudyGuide(html: string): StudyGuide {
  const root = parseHtml(html);
  const start = root.querySelectorAll("h2").find((h) => {
    const title = clean(h.text);
    return title.startsWith("Skills measured") && !title.includes("prior to");
  });
  const domains: StudyGuide["domains"] = [];
  if (!start) return { domains };

  let domain: StudyGuide["domains"][number] | undefined;
  let section: StudyGuide["domains"][number]["sections"][number] | undefined;
  for (
    let el: HTMLElement | null = start.nextElementSibling;
    el && el.tagName !== "H2";
    el = el.nextElementSibling
  ) {
    if (el.tagName === "H3") {
      const match = clean(el.text).match(WEIGHTED_TITLE);
      section = undefined;
      domain = match
        ? {
            title: match[1] ?? "",
            weight: { min: Number(match[2]), max: Number(match[3] ?? match[2]) },
            sections: [],
          }
        : undefined;
      if (domain) domains.push(domain);
    } else if (el.tagName === "H4" && domain) {
      section = { title: clean(el.text), skills: [] };
      domain.sections.push(section);
    } else if (el.tagName === "UL" && section) {
      section.skills.push(...el.querySelectorAll("li").map((li) => clean(li.text)));
    }
  }
  return { domains };
}

export function compareBlueprint(cert: Cert, guide: StudyGuide): Drift[] {
  const drift: Drift[] = [];

  const localDomains = new Map(cert.domains.map((d) => [d.title.en, d]));
  const onlineDomains = new Set(guide.domains.map((d) => d.title));
  for (const d of guide.domains) {
    const local = localDomains.get(d.title);
    if (!local) {
      drift.push({ kind: "added", level: "domain", title: d.title });
    } else if (local.weight.min !== d.weight.min || local.weight.max !== d.weight.max) {
      drift.push({
        kind: "changed",
        level: "domain",
        title: d.title,
        id: local.id,
        detail: `weight ${local.weight.min}–${local.weight.max}% → ${d.weight.min}–${d.weight.max}%`,
      });
    }
  }
  for (const d of cert.domains) {
    if (!onlineDomains.has(d.title.en))
      drift.push({ kind: "removed", level: "domain", title: d.title.en, id: d.id });
  }

  const localSections = cert.domains.flatMap((d) => d.sections);
  const onlineSections = guide.domains.flatMap((d) => d.sections);
  const localSectionTitles = new Set(localSections.map((s) => s.title.en));
  const onlineSectionTitles = new Set(onlineSections.map((s) => s.title));
  for (const s of onlineSections) {
    if (!localSectionTitles.has(s.title))
      drift.push({ kind: "added", level: "section", title: s.title });
  }
  for (const s of localSections) {
    if (!onlineSectionTitles.has(s.title.en)) {
      drift.push({ kind: "removed", level: "section", title: s.title.en, id: s.id });
    }
  }

  const localSkills = new Map(
    localSections.flatMap((s) =>
      s.skills.map((k) => [k.title.en, { id: k.id, section: s.title.en }] as const),
    ),
  );
  const onlineSkills = new Set<string>();
  for (const s of onlineSections) {
    for (const title of s.skills) {
      onlineSkills.add(title);
      const local = localSkills.get(title);
      if (!local) {
        drift.push({ kind: "added", level: "skill", title, detail: `in section "${s.title}"` });
      } else if (
        // A renamed section already shows up as removed + added; only flag moves between surviving sections.
        local.section !== s.title &&
        onlineSectionTitles.has(local.section) &&
        localSectionTitles.has(s.title)
      ) {
        drift.push({
          kind: "moved",
          level: "skill",
          title,
          id: local.id,
          detail: `"${local.section}" → "${s.title}"`,
        });
      }
    }
  }
  for (const [title, { id }] of localSkills) {
    if (!onlineSkills.has(title)) drift.push({ kind: "removed", level: "skill", title, id });
  }

  return drift;
}
