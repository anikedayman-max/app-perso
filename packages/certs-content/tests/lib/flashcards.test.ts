import { describe, expect, it } from "vitest";
import {
  applyReview,
  buildDeck,
  NEW_CARDS_PER_DAY,
  pickSession,
  type CardState,
  type DeckCard,
} from "../../src/flashcards.ts";

const DAY = 86_400_000;
const NOW = Date.parse("2026-09-27T10:00:00Z");

const card = (lessonId: string, id: string): DeckCard => ({
  id: `${lessonId}:${id}`,
  lessonId,
  kind: "fact",
  front: { fr: "Q", en: "Q" },
  back: { fr: "R", en: "A" },
});

const state = (over: Partial<CardState> = {}): CardState => ({
  ease: 2.5,
  interval: 1,
  reps: 1,
  dueAt: NOW - 1,
  lapses: 0,
  createdAt: "2026-09-20T10:00:00.000Z",
  ...over,
});

describe("buildDeck", () => {
  it("prefixes card ids with the lesson id so ids never collide across lessons", () => {
    const deck = buildDeck([
      {
        lessonId: "l1",
        cards: [
          {
            id: "a",
            kind: "fact",
            front: { fr: "Q", en: "Q" },
            back: { fr: "R", en: "A" },
            sources: [],
          },
        ],
      },
      {
        lessonId: "l2",
        cards: [
          {
            id: "a",
            kind: "trap",
            front: { fr: "Q", en: "Q" },
            back: { fr: "R", en: "A" },
            sources: [],
          },
        ],
      },
    ]);
    expect(deck.map((c) => c.id)).toEqual(["l1:a", "l2:a"]);
    expect(deck[1]).toMatchObject({ lessonId: "l2", kind: "trap" });
  });
});

describe("pickSession", () => {
  const deck = [card("l", "1"), card("l", "2"), card("l", "3"), card("l", "4")];

  it("puts due cards first, oldest due date first, and skips cards not yet due", () => {
    const states = new Map([
      ["l:1", state({ dueAt: NOW - 1 * DAY })],
      ["l:2", state({ dueAt: NOW + 2 * DAY })],
      ["l:3", state({ dueAt: NOW - 3 * DAY })],
    ]);
    const ids = pickSession({ deck, states, now: NOW, limit: 10 }).map((c) => c.id);
    expect(ids).toEqual(["l:3", "l:1", "l:4"]);
  });

  it("caps new cards per day, counting the ones already started today", () => {
    const many = Array.from({ length: 25 }, (_, i) => card("l", String(i)));
    expect(pickSession({ deck: many, states: new Map(), now: NOW, limit: 50 })).toHaveLength(
      NEW_CARDS_PER_DAY,
    );
    const started = new Map(
      Array.from({ length: 4 }, (_, i) => [
        `l:${i}`,
        state({ dueAt: NOW + DAY, createdAt: "2026-09-27T08:00:00.000Z" }),
      ]),
    );
    const ids = pickSession({ deck: many, states: started, now: NOW, limit: 50 });
    expect(ids).toHaveLength(NEW_CARDS_PER_DAY - 4);
  });

  it("respects the session limit", () => {
    const states = new Map(deck.map((c) => [c.id, state()]));
    expect(pickSession({ deck, states, now: NOW, limit: 2 })).toHaveLength(2);
  });
});

describe("applyReview", () => {
  it("starts a new card from the default ease and schedules it", () => {
    const next = applyReview(undefined, "good", NOW);
    expect(next).toMatchObject({ reps: 1, interval: 1, lapses: 0 });
    expect(next.dueAt).toBe(NOW + DAY);
    expect(next.createdAt).toBe(new Date(NOW).toISOString());
  });

  it("keeps the first-seen date and counts a lapse when a learned card is forgotten", () => {
    const before = state({ reps: 4, interval: 10 });
    const next = applyReview(before, "again", NOW);
    expect(next.createdAt).toBe(before.createdAt);
    expect(next.lapses).toBe(1);
    expect(next.interval).toBe(1);
  });

  it("does not count a lapse for a card that was never recalled", () => {
    const next = applyReview(undefined, "again", NOW);
    expect(next.lapses).toBe(0);
  });
});
