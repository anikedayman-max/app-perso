import { useMemo } from 'react';
import { readiness, skillMasteries, type Attempt, type CertIndex } from '@perso/certs-content';
import { useAttempts, useCardStates, useLessonStates, useSettings, type AttemptRow } from './api';
import { useCertIndex } from './content';

/** Une tentative par compétence couverte : chaque compétence voit la réponse (ADR 0002). */
export function perSkill(attempts: AttemptRow[]): (Attempt & { skillId: string; questionId: string })[] {
  return attempts.flatMap((a) =>
    a.skill_ids.map((skillId) => ({
      skillId,
      questionId: a.question_id,
      correct: a.correct,
      confidence: a.confidence,
      createdAt: a.created_at,
    })),
  );
}

export function domainWeight(index: CertIndex) {
  return (skillId: string) => {
    const domain = index.cert.domains.find((d) => d.id === skillId.split('.')[0]);
    return domain ? (domain.weight.min + domain.weight.max) / 2 : 0;
  };
}

/** Tout ce dont les écrans d'étude dérivent leurs chiffres, pour la certif active. */
export function useStudy() {
  const { settings, isPending: settingsPending } = useSettings();
  const certId = settings.activeCertId;
  const index = useCertIndex(certId);
  const lessons = useLessonStates(certId);
  const cards = useCardStates(certId);
  const attempts = useAttempts(certId);

  const derived = useMemo(() => {
    if (!index.data) return undefined;
    const { cert } = index.data;
    const masteries = skillMasteries({
      cert,
      lessons: index.data.lessons,
      deck: index.data.cards,
      cardStates: cards.states,
      lessonStates: lessons.states,
      attempts: perSkill(attempts.attempts),
    });
    const ready = readiness(
      cert.domains.map((d) => ({
        weight: d.weight,
        masteries: d.sections.flatMap((s) => s.skills.map((k) => masteries.get(k.id) ?? 0)),
      })),
    );
    return { masteries, ready };
  }, [index.data, cards.states, lessons.states, attempts.attempts]);

  const isPending = settingsPending || index.isPending || lessons.isPending || cards.isPending || attempts.isPending;
  const error = index.error ?? lessons.error ?? cards.error ?? attempts.error;

  return {
    settings,
    certId,
    index: index.data,
    lessonStates: lessons.states,
    cardStates: cards.states,
    attempts: attempts.attempts,
    masteries: derived?.masteries ?? new Map<string, number>(),
    ready: derived?.ready ?? { byDomain: [], overall: 0 },
    isPending,
    error,
  };
}

export type Study = ReturnType<typeof useStudy>;
