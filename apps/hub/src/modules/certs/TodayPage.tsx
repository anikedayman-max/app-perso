import { useMemo } from 'react';
import { Link } from 'react-router';
import { nextLessonId, pickSession, pick } from '@perso/certs-content';
import { useDeck } from './content';
import type { Study } from './study';
import { Bar, BASE, card, link, muted, PageTitle, plural, primaryBtn } from './ui';

export function TodayPage({ study }: { study: Study }) {
  const { index, lessonStates, cardStates, ready } = study;
  const deck = useDeck(study.certId);
  const dueCards = useMemo(
    () => (deck.data ? pickSession({ deck: deck.data, states: cardStates, now: Date.now() }).length : 0),
    [deck.data, cardStates],
  );
  if (!index) return null;
  const { cert, lessons } = index;
  const nextId = nextLessonId(lessons, lessonStates);
  const next = lessons.find((l) => l.id === nextId);
  const review = next && lessonStates.get(next.id) === 'review';

  const steps = [
    { icon: '📖', title: 'Apprendre', hint: 'Une leçon visuelle de 10 à 15 minutes.', to: next ? `${BASE}/lecons/${next.id}` : `${BASE}/lecons` },
    { icon: '🃏', title: 'Réviser', hint: dueCards ? `${plural(dueCards, 'carte', 'cartes')} à revoir aujourd'hui.` : 'Aucune carte due pour l’instant.', to: `${BASE}/cartes?format=revision` },
    { icon: '🎯', title: "S'entraîner", hint: 'Questions ciblées sur tes points faibles.', to: `${BASE}/entrainement?mode=weak` },
  ];

  return (
    <div className="space-y-5">
      <PageTitle eyebrow={`Préparation ${cert.code}`} title="Aujourd'hui">
        Une leçon, tes cartes dues, puis un entraînement ciblé.
      </PageTitle>

      <section className={`${card} relative overflow-hidden p-5`}>
        <div className="absolute inset-y-0 left-0 w-1.5 bg-violet-500" />
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">{review ? '↻ À revoir' : '📖 Leçon recommandée'}</p>
        <h3 className="mt-2 text-xl font-semibold leading-snug">
          {next ? pick(next.title, 'fr') : lessons.length ? 'Toutes les leçons disponibles sont maîtrisées 🎉' : 'Pas encore de leçon pour cette certification.'}
        </h3>
        {next && (
          <>
            <p className={`mt-2 text-sm leading-relaxed ${muted}`}>{next.summary.fr}</p>
            <p className={`mt-3 text-sm ${muted}`}>⏱ {next.estMinutes} min</p>
            <Link to={`${BASE}/lecons/${next.id}`} className={`${primaryBtn} mt-4 w-full`}>
              {review ? 'Reprendre la leçon' : 'Commencer'} →
            </Link>
          </>
        )}
      </section>

      <section className={`${card} p-5`}>
        <div className="flex items-baseline justify-between">
          <h3 className={`text-sm font-medium ${muted}`}>Préparation estimée</h3>
          <Link to={`${BASE}/progres`} className={`text-sm ${link}`}>
            Détail →
          </Link>
        </div>
        <p className="mt-1 text-4xl font-bold tabular-nums text-violet-600 dark:text-violet-400">
          {ready.overall}
          <span className="ml-1 text-xl">%</span>
        </p>
        <div className="mt-3">
          <Bar value={ready.overall} />
        </div>
        <p className={`mt-3 text-xs leading-relaxed ${muted}`}>
          Pondérée par le poids des domaines à l'examen. Une compétence sans leçon ni question compte pour 0.
        </p>
      </section>

      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link to={s.to} className={`${card} flex h-full items-start gap-3 p-4 active:scale-[0.99]`}>
              <span className="text-2xl">{s.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{s.title}</span>
                  <span className={`font-mono text-xs ${muted}`}>0{i + 1}</span>
                </span>
                <span className={`mt-0.5 block text-sm ${muted}`}>{s.hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <p className={`text-xs leading-relaxed ${muted}`}>
        {plural(lessons.length, 'leçon', 'leçons')} et {plural(index.questionCount, 'question', 'questions')} disponibles pour {cert.code}.{' '}
        <Link to={`${BASE}/plan`} className={link}>
          Planifier jusqu'à l'examen
        </Link>
      </p>
    </div>
  );
}
