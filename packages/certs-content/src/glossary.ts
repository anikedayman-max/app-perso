import type { GlossaryEntry } from "./content/schema.ts";

export type Segment = { text: string; entryId?: string };

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Splits text into plain and glossary segments. Only the first occurrence of each entry is
 * marked; `used` carries that state across all the fields of one lesson.
 */
export function createGlossaryMatcher(entries: GlossaryEntry[]) {
  const byForm = new Map<string, string>();
  for (const e of entries) {
    for (const form of [e.term, e.expansion, ...e.aliases]) if (form) byForm.set(form, e.id);
  }
  const forms = [...byForm.keys()].sort((a, b) => b.length - a.length);
  const pattern =
    forms.length > 0
      ? new RegExp(
          `(?<![\\p{L}\\p{N}])(?:${forms.map(escapeRegExp).join("|")})(?![\\p{L}\\p{N}])`,
          "gu",
        )
      : undefined;

  return function match(text: string, used: Set<string>): Segment[] {
    if (!pattern) return [{ text }];
    const segments: Segment[] = [];
    let plain = "";
    let last = 0;
    for (const m of text.matchAll(pattern)) {
      const entryId = byForm.get(m[0])!;
      if (used.has(entryId)) continue;
      used.add(entryId);
      plain += text.slice(last, m.index);
      if (plain) segments.push({ text: plain });
      segments.push({ text: m[0], entryId });
      plain = "";
      last = m.index + m[0].length;
    }
    plain += text.slice(last);
    if (plain) segments.push({ text: plain });
    return segments;
  };
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function searchGlossary(entries: GlossaryEntry[], query: string): GlossaryEntry[] {
  const q = fold(query.trim());
  const sorted = [...entries].sort((a, b) => a.term.localeCompare(b.term));
  if (!q) return sorted;
  return sorted.filter((e) =>
    [e.term, e.expansion ?? "", ...e.aliases, e.definition.fr, e.definition.en].some((field) =>
      fold(field).includes(q),
    ),
  );
}
