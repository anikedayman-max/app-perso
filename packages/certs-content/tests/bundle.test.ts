import path from "node:path";
import { describe, expect, it } from "vitest";
import { bundleFiles, type CertIndex, type CertSummary } from "../src/bundle.ts";
import { loadContent } from "../src/content/load.ts";
import type { DeckCard } from "../src/flashcards.ts";
import type { Question } from "../src/content/schema.ts";

const { content, issues } = loadContent(path.join(import.meta.dirname, "..", "content"));
const files = bundleFiles(content);

describe("bundle for the hub", () => {
  it("starts from valid content", () => {
    expect(issues).toEqual([]);
  });

  it("lists every cert and writes one file per lesson", () => {
    const certs = files.get("certs.json") as CertSummary[];
    expect(certs.map((c) => c.id).sort()).toEqual(content.certs.map((c) => c.cert.id).sort());
    for (const { cert, lessons } of content.certs) {
      for (const l of lessons) expect(files.has(`${cert.id}/lessons/${l.id}.json`)).toBe(true);
    }
  });

  it("keeps the index light and consistent with the deck", () => {
    for (const { cert, lessons } of content.certs) {
      const index = files.get(`${cert.id}/index.json`) as CertIndex;
      const deck = files.get(`${cert.id}/deck.json`) as DeckCard[];
      expect(index.lessons).toHaveLength(lessons.length);
      expect(index.lessons[0]).not.toHaveProperty("concepts");
      expect(index.cards.map((c) => c.id)).toEqual(deck.map((c) => c.id));
    }
  });

  it("ships only the question types the hub renders", () => {
    for (const { cert } of content.certs) {
      const questions = files.get(`${cert.id}/questions.json`) as Question[];
      expect(questions.length).toBeGreaterThan(0);
      expect(questions.every((q) => q.type === "single" || q.type === "multi")).toBe(true);
    }
  });
});
