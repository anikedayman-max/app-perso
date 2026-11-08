import type { FlashcardFile, Lesson, Localized } from "./content/schema.ts";
import type { RecapVisual } from "./visuals/recap.ts";
import { dueAt, isDue, sm2, type SM2State } from "./srs.ts";

export const NEW_CARDS_PER_DAY = 10;
export const SESSION_CARD_LIMIT = 30;
const TIME_ZONE = "Europe/Paris";
const INITIAL: SM2State = { ease: 2.5, interval: 0, reps: 0 };

export type Rating = "again" | "hard" | "good" | "easy";

export type DeckCard = {
  id: string;
  lessonId: string;
  kind: "definition" | "fact" | "trap" | "comparison" | "visual";
  front: Localized;
  back: Localized;
  visual?: RecapVisual;
};

export type CardState = SM2State & { dueAt: number; lapses: number; createdAt: string };

export function buildDeck(files: FlashcardFile[], lessons: Lesson[] = []): DeckCard[] {
  const textCards: DeckCard[] = files.flatMap((file) =>
    file.cards.map((c) => ({
      id: `${file.lessonId}:${c.id}`,
      lessonId: file.lessonId,
      kind: c.kind,
      front: c.front,
      back: c.back,
    })),
  );
  const visualCards: DeckCard[] = lessons.flatMap((lesson) =>
    lesson.visual.kind === "component"
      ? []
      : [
          {
            id: `${lesson.id}:__visual`,
            lessonId: lesson.id,
            kind: "visual",
            front: lesson.title,
            back: lesson.visual.caption,
            visual: lesson.visual,
          },
        ],
  );
  return [...textCards, ...visualCards];
}

const dayOf = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);

export function pickSession(input: {
  deck: DeckCard[];
  states: Map<string, CardState>;
  now: number;
  newPerDay?: number;
  limit?: number;
}): DeckCard[] {
  const { deck, states, now, newPerDay = NEW_CARDS_PER_DAY, limit = SESSION_CARD_LIMIT } = input;
  const due = deck
    .filter((c) => {
      const s = states.get(c.id);
      return s !== undefined && isDue(s.dueAt, now);
    })
    .sort((a, b) => states.get(a.id)!.dueAt - states.get(b.id)!.dueAt);

  const today = dayOf(new Date(now));
  const startedToday = [...states.values()].filter(
    (s) => dayOf(new Date(s.createdAt)) === today,
  ).length;
  const fresh = deck
    .filter((c) => !states.has(c.id))
    .slice(0, Math.max(0, newPerDay - startedToday));

  return [...due, ...fresh].slice(0, limit);
}

export function applyReview(before: CardState | undefined, rating: Rating, now: number): CardState {
  const next = sm2(before ?? INITIAL, rating);
  const forgotten = rating === "again" && before !== undefined && before.reps > 0;
  return {
    ...next,
    dueAt: dueAt(next, now),
    lapses: (before?.lapses ?? 0) + (forgotten ? 1 : 0),
    createdAt: before?.createdAt ?? new Date(now).toISOString(),
  };
}
