import type { ContentBundle } from "./content/load.ts";
import type { Cert, GlossaryEntry, Lesson, Localized, Question } from "./content/schema.ts";
import { pickExamQuestions } from "./exam.ts";
import { buildDeck, type DeckCard } from "./flashcards.ts";
import { orderLessons, practiceSkill } from "./study-path.ts";

/**
 * What the hub ships: the YAML compiled into JSON files the PWA loads on demand and the
 * service worker precaches. Lessons are one file each so opening one lesson never pulls
 * the whole curriculum.
 */
export type CertSummary = { id: string; code: string; title: Localized };

export type LessonMeta = Pick<
  Lesson,
  | "id"
  | "certId"
  | "kind"
  | "skillIds"
  | "sectionIds"
  | "estMinutes"
  | "level"
  | "title"
  | "prerequisites"
  | "status"
  | "previewFeature"
  | "needsHumanReview"
> & {
  summary: Localized;
  /** Dedicated flashcards exist for this lesson (key points and visual cards aside). */
  hasCards: boolean;
  practiceSkill?: string;
};

export type CertIndex = {
  cert: Cert;
  /** In study order (blueprint order), not file order. */
  lessons: LessonMeta[];
  /** Card ids per lesson: enough for mastery without loading the deck. */
  cards: { id: string; lessonId: string }[];
  /** Questions of every type, including those the hub cannot render yet. */
  questionCount: number;
};

/** Only single and multi questions are rendered (drill and exam). */
export type PlayableQuestion = Question & { type: "single" | "multi" };

export type GeneratedFiles = Map<string, unknown>;

export function bundleFiles(bundle: ContentBundle): GeneratedFiles {
  const files: GeneratedFiles = new Map();
  const summaries: CertSummary[] = [];

  for (const { cert, lessons, questions, flashcardFiles } of bundle.certs) {
    const playable = pickExamQuestions(questions, Infinity);
    const deck: DeckCard[] = buildDeck(flashcardFiles, lessons);
    const withCards = new Set(flashcardFiles.filter((f) => f.cards.length > 0).map((f) => f.lessonId));

    const index: CertIndex = {
      cert,
      lessons: orderLessons(cert, lessons).map((l) => ({
        id: l.id,
        certId: l.certId,
        kind: l.kind,
        skillIds: l.skillIds,
        sectionIds: l.sectionIds,
        estMinutes: l.estMinutes,
        level: l.level,
        title: l.title,
        prerequisites: l.prerequisites,
        status: l.status,
        previewFeature: l.previewFeature,
        needsHumanReview: l.needsHumanReview,
        summary: { fr: l.tldr.fr[0] ?? "", en: l.tldr.en[0] ?? "" },
        hasCards: withCards.has(l.id),
        practiceSkill: practiceSkill(l, playable),
      })),
      cards: deck.map((c) => ({ id: c.id, lessonId: c.lessonId })),
      questionCount: questions.length,
    };

    files.set(`${cert.id}/index.json`, index);
    files.set(`${cert.id}/deck.json`, deck);
    files.set(`${cert.id}/questions.json`, playable satisfies PlayableQuestion[]);
    for (const lesson of lessons) files.set(`${cert.id}/lessons/${lesson.id}.json`, lesson);
    summaries.push({ id: cert.id, code: cert.code, title: cert.title });
  }

  files.set("certs.json", summaries);
  files.set("glossary.json", bundle.glossary satisfies GlossaryEntry[]);
  return files;
}
