import type { Question } from "./content/schema.ts";
import { weightedSample, type Rng } from "./selection.ts";
import { examScore, scoreQuestion } from "./scoring.ts";

type Renderable = Question & { type: "single" | "multi" };

export type ExamQuestion = {
  id: string;
  type: "single" | "multi";
  stem: string;
  options: { id: string; text: string }[];
};

export type ExamGrade = {
  correct: number;
  total: number;
  score: number;
  perQuestion: Record<string, number>;
};

const isRenderable = (q: Question): q is Renderable => q.type === "single" || q.type === "multi";

export function pickExamQuestions(questions: Question[], limit: number): Renderable[] {
  return questions.filter(isRenderable).slice(0, limit);
}

/** Shuffle only at the start of a mock exam. The build and saved drafts keep their order. */
export function drawMockExam(questions: Question[], limit: number, rng: Rng): Renderable[] {
  const pool = questions.filter(isRenderable).map((question) => ({ question, weight: 1 }));
  return weightedSample(pool, limit, rng).map(({ question }) => question);
}

/** Strips everything that would reveal the answer: correct flags, per-option `why`, explanation. */
export function toExamQuestion(q: Renderable): ExamQuestion {
  return {
    id: q.id,
    type: q.type,
    stem: q.stem.en,
    options: q.options.map((o) => ({ id: o.id, text: o.en })),
  };
}

export function gradeExam(questions: Question[], answers: Record<string, string[]>): ExamGrade {
  const perQuestion: Record<string, number> = {};
  for (const q of questions) perQuestion[q.id] = scoreQuestion(q, answers[q.id] ?? []);
  const correct = Object.values(perQuestion).filter((s) => s === 1).length;
  return {
    correct,
    total: questions.length,
    score: examScore(correct, questions.length),
    perQuestion,
  };
}

export function examDurationSeconds(
  asked: number,
  params: { questionCount: number; durationMinutes: number },
): number {
  return Math.round((asked * params.durationMinutes * 60) / params.questionCount);
}
