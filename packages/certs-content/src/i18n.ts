import type { Label } from "./content/schema.ts";

export type Locale = "fr" | "en";
/** How lesson content is shown; independent from the UI locale. */
export type ContentMode = Locale | "bilingual";

export function pick(text: Label, locale: Locale): string {
  return typeof text === "string" ? text : text[locale];
}

export function labelText(label: Label, mode: ContentMode): string {
  if (typeof label === "string") return label;
  if (mode !== "bilingual") return label[mode];
  return label.fr === label.en ? label.fr : `${label.fr} / ${label.en}`;
}
