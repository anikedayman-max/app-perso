import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  certExamAttempts,
  certFlashcardState,
  certLessonProgress,
  certQuestionAttempts,
  certSettings,
  type CertExamAttempt,
  type CertQuestionAttempt,
} from '@perso/shared';
import type { CardState, Confidence, ContentMode, LessonState } from '@perso/certs-content';
import { supabase } from '../../lib/supabase';
import { CERTS } from './content';
import { enqueue, usePendingOps, type CertTable, type Op } from './outbox';

/**
 * Lecture = dernière réponse de la base (cache NetworkFirst du service worker
 * hors ligne) + écritures encore dans la file locale, appliquées par-dessus.
 * L'écran reflète donc immédiatement ce qui vient d'être fait, réseau ou pas.
 */

const dbKey = (table: CertTable, ...rest: unknown[]) => ['certs', 'db', table, ...rest];
const nowIso = () => new Date().toISOString();

function pendingRows(ops: Op[], table: CertTable) {
  return ops.filter((o) => o.table === table).map((o) => o.row);
}

// ------------------------------------------------------------- réglages

export interface Settings {
  activeCertId: string;
  contentMode: ContentMode;
}

const DEFAULT_CERT = CERTS.some((c) => c.id === 'sc-500') ? 'sc-500' : (CERTS[0]?.id ?? '');

export function useSettings() {
  const ops = usePendingOps();
  const q = useQuery({
    queryKey: dbKey('cert_settings'),
    queryFn: async () => {
      const { data, error } = await supabase.from('cert_settings').select('*').maybeSingle();
      if (error) throw error;
      return data ? certSettings.row.parse(data) : null;
    },
  });
  const settings = useMemo<Settings>(() => {
    const row = { ...q.data, ...pendingRows(ops, 'cert_settings').at(-1) } as Partial<Record<string, unknown>>;
    const active = typeof row.active_cert_id === 'string' && CERTS.some((c) => c.id === row.active_cert_id) ? row.active_cert_id : DEFAULT_CERT;
    const mode = (row.content_mode as ContentMode | undefined) ?? 'fr';
    return { activeCertId: active, contentMode: mode };
  }, [q.data, ops]);
  return { settings, isPending: q.isPending, error: q.error };
}

export function saveSettings(current: Settings, patch: Partial<Settings>) {
  const next = { ...current, ...patch };
  enqueue({
    key: 'settings',
    table: 'cert_settings',
    onConflict: 'user_id',
    row: { active_cert_id: next.activeCertId, content_mode: next.contentMode, changed_at: nowIso() },
  });
}

// ------------------------------------------------------------- leçons

export function useLessonStates(certId: string) {
  const ops = usePendingOps();
  const q = useQuery({
    queryKey: dbKey('cert_lesson_progress', certId),
    queryFn: async () => {
      const { data, error } = await supabase.from('cert_lesson_progress').select('*').eq('cert_id', certId);
      if (error) throw error;
      return certLessonProgress.row.array().parse(data);
    },
  });
  const states = useMemo(() => {
    const map = new Map<string, LessonState>();
    for (const r of q.data ?? []) map.set(r.lesson_id, r.status);
    for (const op of ops) {
      if (op.table !== 'cert_lesson_progress' || op.row.cert_id !== certId) continue;
      const id = op.row.lesson_id as string;
      // "seen" n'écrase jamais un état existant (insert ignoré côté base)
      if (op.ignoreDuplicates && map.has(id)) continue;
      map.set(id, op.row.status as LessonState);
    }
    return map;
  }, [q.data, ops, certId]);
  return { states, isPending: q.isPending, error: q.error };
}

export function markLessonSeen(certId: string, lessonId: string) {
  enqueue({
    key: `lesson:${lessonId}:seen`,
    table: 'cert_lesson_progress',
    onConflict: 'user_id,lesson_id',
    ignoreDuplicates: true,
    row: { cert_id: certId, lesson_id: lessonId, status: 'seen', changed_at: nowIso() },
  });
}

export function setLessonStatus(certId: string, lessonId: string, status: 'mastered' | 'review') {
  enqueue({
    key: `lesson:${lessonId}`,
    table: 'cert_lesson_progress',
    onConflict: 'user_id,lesson_id',
    row: { cert_id: certId, lesson_id: lessonId, status, changed_at: nowIso() },
  });
}

// ------------------------------------------------------------- cartes

export function useCardStates(certId: string) {
  const ops = usePendingOps();
  const q = useQuery({
    queryKey: dbKey('cert_flashcard_state', certId),
    queryFn: async () => {
      const { data, error } = await supabase.from('cert_flashcard_state').select('*').eq('cert_id', certId);
      if (error) throw error;
      return certFlashcardState.row.array().parse(data);
    },
  });
  const states = useMemo(() => {
    const map = new Map<string, CardState>();
    const put = (r: Record<string, unknown>) =>
      map.set(r.card_id as string, {
        ease: r.ease as number,
        interval: r.interval_days as number,
        reps: r.reps as number,
        lapses: r.lapses as number,
        dueAt: Date.parse(r.due_at as string),
        createdAt: r.first_review_at as string,
      });
    for (const r of q.data ?? []) put(r);
    for (const r of pendingRows(ops, 'cert_flashcard_state')) if (r.cert_id === certId) put(r);
    return map;
  }, [q.data, ops, certId]);
  return { states, isPending: q.isPending, error: q.error };
}

export function saveCardState(certId: string, cardId: string, s: CardState) {
  enqueue({
    key: `card:${cardId}`,
    table: 'cert_flashcard_state',
    onConflict: 'user_id,card_id',
    row: {
      cert_id: certId,
      card_id: cardId,
      ease: s.ease,
      interval_days: s.interval,
      reps: s.reps,
      lapses: s.lapses,
      due_at: new Date(s.dueAt).toISOString(),
      first_review_at: s.createdAt,
      changed_at: nowIso(),
    },
  });
}

// ------------------------------------------------------------- tentatives

export type AttemptRow = Pick<
  CertQuestionAttempt,
  'id' | 'question_id' | 'skill_ids' | 'correct' | 'confidence' | 'mode' | 'exam_attempt_id' | 'given_answer' | 'created_at'
>;

/** Toutes les réponses de la certif. Mono-utilisateur : quelques milliers de lignes au plus. */
export function useAttempts(certId: string) {
  const ops = usePendingOps();
  const q = useQuery({
    queryKey: dbKey('cert_question_attempts', certId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cert_question_attempts')
        .select('id, question_id, skill_ids, correct, confidence, mode, exam_attempt_id, given_answer, created_at')
        .eq('cert_id', certId)
        .order('created_at', { ascending: false })
        .limit(5000);
      if (error) throw error;
      return certQuestionAttempts.row
        .pick({ id: true, question_id: true, skill_ids: true, correct: true, confidence: true, mode: true, exam_attempt_id: true, given_answer: true, created_at: true })
        .array()
        .parse(data);
    },
  });
  const attempts = useMemo(() => {
    const ids = new Set((q.data ?? []).map((a) => a.id));
    const pending = pendingRows(ops, 'cert_question_attempts')
      .filter((r) => r.cert_id === certId && !ids.has(r.id as string))
      .map((r) => r as unknown as AttemptRow);
    return [...pending, ...(q.data ?? [])];
  }, [q.data, ops, certId]);
  return { attempts, isPending: q.isPending, error: q.error };
}

export interface NewAttempt {
  questionId: string;
  skillIds: string[];
  answer: string[];
  correct: boolean;
  seconds: number;
  confidence: Confidence | null;
  examAttemptId?: string;
  at?: string;
}

export function attemptOp(certId: string, a: NewAttempt): Op {
  const id = crypto.randomUUID();
  return {
    key: `attempt:${id}`,
    table: 'cert_question_attempts',
    onConflict: 'id',
    ignoreDuplicates: true,
    row: {
      id,
      cert_id: certId,
      question_id: a.questionId,
      skill_ids: a.skillIds,
      given_answer: a.answer,
      correct: a.correct,
      time_s: Math.min(3600, Math.max(0, Math.round(a.seconds))),
      confidence: a.confidence,
      mode: a.examAttemptId ? 'exam' : 'drill',
      exam_attempt_id: a.examAttemptId ?? null,
      created_at: a.at ?? nowIso(),
    },
  };
}

export function recordAttempt(certId: string, a: NewAttempt) {
  enqueue(attemptOp(certId, a));
}

// ------------------------------------------------------------- examens

export function useExams(certId: string) {
  const ops = usePendingOps();
  const q = useQuery({
    queryKey: dbKey('cert_exam_attempts', certId),
    queryFn: async () => {
      const { data, error } = await supabase.from('cert_exam_attempts').select('*').eq('cert_id', certId).order('finished_at');
      if (error) throw error;
      return certExamAttempts.row.array().parse(data);
    },
  });
  const exams = useMemo(() => {
    const ids = new Set((q.data ?? []).map((e) => e.id));
    const pending = pendingRows(ops, 'cert_exam_attempts')
      .filter((r) => r.cert_id === certId && !ids.has(r.id as string))
      .map((r) => r as unknown as CertExamAttempt);
    return [...(q.data ?? []), ...pending].sort((a, b) => a.finished_at.localeCompare(b.finished_at));
  }, [q.data, ops, certId]);
  return { exams, isPending: q.isPending, error: q.error };
}

/** Le résultat et les réponses partent ensemble ; l'examen d'abord (clé étrangère). */
export function recordExam(
  certId: string,
  exam: { id: string; questionIds: string[]; startedAt: string; finishedAt: string; score: number },
  answers: NewAttempt[],
) {
  enqueue(
    {
      key: `exam:${exam.id}`,
      table: 'cert_exam_attempts',
      onConflict: 'id',
      ignoreDuplicates: true,
      row: {
        id: exam.id,
        cert_id: certId,
        question_ids: exam.questionIds,
        started_at: exam.startedAt,
        finished_at: exam.finishedAt,
        score: exam.score,
      },
    },
    ...answers.map((a) => attemptOp(certId, { ...a, examAttemptId: exam.id, at: exam.finishedAt })),
  );
}
