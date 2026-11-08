import { z } from 'zod';
import { defineTable } from './base';

// Module "Certifs" : progression seulement. Le contenu (leçons, questions,
// cartes) est livré avec la PWA, voir packages/certs-content.

const isoTs = z.iso.datetime({ offset: true });
const certId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const CERT_CONTENT_MODES = ['fr', 'en', 'bilingual'] as const;
export const CERT_LESSON_STATUSES = ['seen', 'mastered', 'review'] as const;
export const CERT_CONFIDENCES = ['sure', 'unsure', 'guess'] as const;

export const certSettings = defineTable({
  updated_at: isoTs,
  changed_at: isoTs,
  active_cert_id: certId,
  content_mode: z.enum(CERT_CONTENT_MODES),
});
export type CertSettings = z.infer<typeof certSettings.row>;

export const certLessonProgress = defineTable({
  updated_at: isoTs,
  changed_at: isoTs,
  cert_id: certId,
  lesson_id: z.string().min(1).max(100),
  status: z.enum(CERT_LESSON_STATUSES),
});
export type CertLessonProgress = z.infer<typeof certLessonProgress.row>;

export const certFlashcardState = defineTable({
  updated_at: isoTs,
  changed_at: isoTs,
  cert_id: certId,
  card_id: z.string().min(3).max(160),
  ease: z.number().min(1.3).max(2.5),
  interval_days: z.number().int().min(0),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  due_at: isoTs,
  first_review_at: isoTs,
});
export type CertFlashcardState = z.infer<typeof certFlashcardState.row>;

export const certExamAttempts = defineTable({
  cert_id: certId,
  question_ids: z.array(z.string()).min(1).max(200),
  started_at: isoTs,
  finished_at: isoTs,
  score: z.number().int().min(0).max(1000),
});
export type CertExamAttempt = z.infer<typeof certExamAttempts.row>;

export const certQuestionAttempts = defineTable({
  cert_id: certId,
  question_id: z.string().min(1).max(100),
  skill_ids: z.array(z.string()).min(1).max(3),
  given_answer: z.array(z.string()),
  correct: z.boolean(),
  time_s: z.number().int().min(0).max(3600),
  confidence: z.enum(CERT_CONFIDENCES).nullable(),
  mode: z.enum(['drill', 'exam']),
  exam_attempt_id: z.uuid().nullable(),
});
export type CertQuestionAttempt = z.infer<typeof certQuestionAttempts.row>;
