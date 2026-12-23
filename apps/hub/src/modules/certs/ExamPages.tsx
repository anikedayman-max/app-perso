import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { drawMockExam, examDurationSeconds, gradeExam, pick } from '@perso/certs-content';
import { recordExam, saveSettings, useExams } from './api';
import { useQuestions } from './content';
import type { Study } from './study';
import { Bilingual, BASE, card, fmtClock, fmtDate, link, Loading, muted, Notice, PageTitle, primaryBtn, softBtn } from './ui';

/**
 * Examen en cours = brouillon local (comme la séance du module Sport) :
 * minuteur ET réponses survivent à un rechargement ou à la fermeture de
 * l'app. Seul le résultat final part en base, avec les réponses.
 */
interface ExamDraft {
  v: 1;
  id: string;
  certId: string;
  questionIds: string[];
  startedAt: string;
  deadline: number;
  answers: Record<string, string[]>;
  marked: string[];
  position?: number;
}

const DRAFT_KEY = 'certs:exam';

function readDraft(): ExamDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as ExamDraft) : null;
  } catch {
    return null;
  }
}

function writeDraft(d: ExamDraft | null) {
  try {
    if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Navigation privée : l'examen tient en mémoire.
  }
}

// ------------------------------------------------------------- accueil

export function ExamPage({ study }: { study: Study }) {
  const questions = useQuestions(study.certId);
  const { exams } = useExams(study.certId);
  const navigate = useNavigate();
  if (study.isPending || questions.isPending) return <Loading />;
  if (!study.index || !questions.data) return <Notice tone="error">Chargement des questions impossible.</Notice>;
  const { cert } = study.index;
  const { questionCount, durationMinutes } = cert.exam;
  const bank = questions.data;
  const count = Math.min(bank.length, questionCount.value);
  const seconds = examDurationSeconds(count, { questionCount: questionCount.value, durationMinutes: durationMinutes.value });
  const available = cert.domains.filter((d) => bank.some((q) => q.skillIds.some((s) => s.startsWith(`${d.id}.`))));
  const draft = readDraft();

  const start = () => {
    const startedAt = new Date();
    writeDraft({
      v: 1,
      id: crypto.randomUUID(),
      certId: cert.id,
      questionIds: drawMockExam(bank, count, Math.random).map((q) => q.id),
      startedAt: startedAt.toISOString(),
      deadline: startedAt.getTime() + seconds * 1000,
      answers: {},
      marked: [],
    });
    navigate(`${BASE}/examen/en-cours`);
  };

  return (
    <div className="space-y-5">
      <PageTitle title="Examen blanc">Questions originales en anglais, tirées au sort sans répétition. Le corrigé apparaît à la fin.</PageTitle>
      {draft && (
        <Notice tone="info">
          Un examen {draft.certId === cert.id ? '' : `${draft.certId} `}est en cours.{' '}
          <Link to={`${BASE}/examen/en-cours`} className={link}>
            Le reprendre
          </Link>
        </Notice>
      )}
      <section className={`${card} space-y-4 p-5`}>
        {count === 0 ? (
          <Notice>Pas encore assez de questions pour un examen blanc.</Notice>
        ) : (
          <>
            <p className="text-lg font-semibold">{cert.code} · {count} questions · {Math.round(seconds / 60)} min</p>
            <p className={`text-sm ${muted}`}>
              Objectif de simulation de {cert.passingScore}/1000. Le score est indicatif.
              {(!questionCount.confirmed || !durationMinutes.confirmed) && ' Le format et la durée sont estimés.'}
            </p>
            {available.length < cert.domains.length && (
              <Notice>Programme partiel. Les questions portent sur {available.length} des {cert.domains.length} domaines ({available.map((d) => d.id).join(', ')}).</Notice>
            )}
            <button type="button" className={`${primaryBtn} w-full`} onClick={start} disabled={!!draft}>
              Démarrer l'examen
            </button>
          </>
        )}
        <Link to={`${BASE}/entrainement?mode=weak`} className={`block text-sm ${link}`}>
          Plutôt s'entraîner sur les points faibles
        </Link>
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold">Historique</h3>
        {exams.length === 0 ? (
          <p className={`text-sm ${muted}`}>Aucun examen terminé.</p>
        ) : (
          <ul className={`${card} divide-y divide-neutral-100 dark:divide-neutral-800`}>
            {[...exams].reverse().map((e) => (
              <li key={e.id}>
                <Link to={`${BASE}/examen/${e.id}`} className="flex items-center justify-between px-4 py-3">
                  <span className={`text-sm ${muted}`}>{fmtDate(e.finished_at, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  <span className={`font-semibold ${e.score >= cert.passingScore ? 'text-emerald-600' : ''}`}>{e.score}/1000</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ------------------------------------------------------------- en cours

export function ExamRunPage({ study }: { study: Study }) {
  const [draft, setDraft] = useState(readDraft);
  const questions = useQuestions(draft?.certId);
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const index = draft?.position ?? 0;
  const [reviewing, setReviewing] = useState(false);
  const sent = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const update = (patch: Partial<ExamDraft>) =>
    setDraft((d) => {
      if (!d) return d;
      const next = { ...d, ...patch };
      writeDraft(next);
      return next;
    });

  const byId = new Map((questions.data ?? []).map((q) => [q.id, q]));
  const asked = (draft?.questionIds ?? []).flatMap((id) => byId.get(id) ?? []);
  const remaining = draft ? Math.max(0, Math.round((draft.deadline - now) / 1000)) : 0;

  const submit = () => {
    if (!draft || sent.current || asked.length === 0) return;
    sent.current = true;
    const grade = gradeExam(asked, draft.answers);
    const finishedAt = new Date().toISOString();
    recordExam(
      draft.certId,
      { id: draft.id, questionIds: asked.map((q) => q.id), startedAt: draft.startedAt, finishedAt, score: grade.score },
      asked
        .filter((q) => (draft.answers[q.id] ?? []).length > 0)
        .map((q) => ({
          questionId: q.id,
          skillIds: q.skillIds,
          answer: draft.answers[q.id] ?? [],
          correct: grade.perQuestion[q.id] === 1,
          seconds: 0,
          confidence: null,
        })),
    );
    // Revenir sur la certif de l'examen si elle a changé entre-temps.
    if (draft.certId !== study.certId) saveSettings(study.settings, { activeCertId: draft.certId });
    writeDraft(null);
    navigate(`${BASE}/examen/${draft.id}`, { replace: true });
  };

  useEffect(() => {
    if (draft && questions.data && remaining === 0) submit();
  }, [remaining, questions.data]);

  if (!draft) return <Navigate to={`${BASE}/examen`} replace />;
  if (questions.isPending) return <Loading />;
  if (questions.error) return <Notice tone="error">Chargement impossible. Ton examen est conservé sur cet appareil.</Notice>;
  const question = asked[index];
  if (!question) {
    return (
      <div className="space-y-3">
        <Notice tone="error">Les questions de cet examen ne sont plus dans le contenu (mise à jour). Examen abandonné.</Notice>
        <button
          type="button"
          className={softBtn}
          onClick={() => {
            writeDraft(null);
            navigate(`${BASE}/examen`, { replace: true });
          }}
        >
          Retour
        </button>
      </div>
    );
  }

  const given = draft.answers[question.id] ?? [];
  const unanswered = asked.filter((q) => (draft.answers[q.id] ?? []).length === 0).length;
  const choose = (optionId: string) => {
    const next = question.type === 'single' ? [optionId] : given.includes(optionId) ? given.filter((x) => x !== optionId) : [...given, optionId];
    update({ answers: { ...draft.answers, [question.id]: next } });
  };
  const isMarked = draft.marked.includes(question.id);

  const header = (
    <div className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 flex items-center justify-between bg-neutral-50/90 px-4 py-2 backdrop-blur dark:bg-neutral-950/90">
      <span className={`text-sm ${muted}`}>
        {draft.certId.toUpperCase()} · {index + 1} / {asked.length}
      </span>
      <span className={`font-mono text-lg tabular-nums ${remaining < 300 ? 'text-red-600' : ''}`} aria-label="Temps restant">
        ⏱ {fmtClock(remaining)}
      </span>
    </div>
  );

  if (reviewing) {
    return (
      <div className="space-y-4">
        {header}
        <p className="font-medium">{unanswered === 0 ? 'Toutes les questions ont une réponse.' : `${unanswered} question(s) sans réponse.`}</p>
        <ol className="flex flex-wrap gap-2">
          {asked.map((q, i) => {
            const done = (draft.answers[q.id] ?? []).length > 0;
            const flagged = draft.marked.includes(q.id);
            return (
              <li key={q.id}>
                <button
                  type="button"
                  onClick={() => {
                    update({ position: i });
                    setReviewing(false);
                  }}
                  className={`flex size-11 items-center justify-center rounded-xl text-sm font-medium ${done ? 'bg-violet-100 dark:bg-violet-950' : 'bg-white ring-1 ring-black/10 dark:bg-neutral-900 dark:ring-white/10'} ${flagged ? 'ring-2 ring-amber-500' : ''}`}
                  aria-label={`Question ${i + 1}${flagged ? ', marquée' : ''}${done ? '' : ', sans réponse'}`}
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
        <p className={`text-sm ${muted}`}>Terminer l'examen ? Les réponses ne pourront plus être modifiées.</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={softBtn} onClick={() => setReviewing(false)}>
            Revoir
          </button>
          <button type="button" className={primaryBtn} onClick={submit}>
            Terminer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      <fieldset className="space-y-3">
        <legend lang="en" className="mb-1 text-lg font-semibold leading-snug">
          {question.stem.en}
        </legend>
        <p className={`text-sm ${muted}`}>{question.type === 'single' ? 'Une seule réponse.' : 'Plusieurs réponses.'}</p>
        <div className="space-y-2">
          {question.options.map((o) => (
            <label
              key={o.id}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-4 dark:bg-neutral-900 ${given.includes(o.id) ? 'ring-2 ring-violet-500' : 'ring-1 ring-black/5 dark:ring-white/10'}`}
            >
              <input
                type={question.type === 'single' ? 'radio' : 'checkbox'}
                name={`q-${question.id}`}
                checked={given.includes(o.id)}
                onChange={() => choose(o.id)}
                className="mt-1 size-4 accent-violet-600"
              />
              <span lang="en">{o.en}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className={softBtn} disabled={index === 0} onClick={() => update({ position: index - 1 })}>
          ‹ Préc.
        </button>
        <button
          type="button"
          aria-pressed={isMarked}
          className={isMarked ? `${softBtn} ring-2 ring-amber-500` : softBtn}
          onClick={() => update({ marked: isMarked ? draft.marked.filter((id) => id !== question.id) : [...draft.marked, question.id] })}
        >
          🚩 {isMarked ? 'Marquée' : 'Marquer'}
        </button>
        <button type="button" className={softBtn} disabled={index === asked.length - 1} onClick={() => update({ position: index + 1 })}>
          Suiv. ›
        </button>
      </div>
      <button type="button" className={`${primaryBtn} w-full`} onClick={() => setReviewing(true)}>
        Terminer l'examen
      </button>
    </div>
  );
}

// ------------------------------------------------------------- rapport

export function ExamReportPage({ study }: { study: Study }) {
  const { examId } = useParams();
  const { exams, isPending } = useExams(study.certId);
  const questions = useQuestions(study.certId);
  if (isPending || questions.isPending || study.isPending) return <Loading />;
  const exam = exams.find((e) => e.id === examId);
  if (!exam || !study.index) {
    return (
      <div className="space-y-3">
        <Notice>Examen introuvable pour la certification active.</Notice>
        <Link to={`${BASE}/examen`} className={link}>
          ‹ Examens blancs
        </Link>
      </div>
    );
  }
  const { cert } = study.index;
  const passed = exam.score >= cert.passingScore;
  const answers = new Map(study.attempts.filter((a) => a.exam_attempt_id === exam.id).map((a) => [a.question_id, a]));
  const byId = new Map((questions.data ?? []).map((q) => [q.id, q]));
  // Une question compte dans chaque domaine de ses compétences ; sans réponse = fausse.
  const domains = cert.domains
    .map((d) => {
      const ids = exam.question_ids.filter((id) => byId.get(id)?.skillIds.some((s) => s.startsWith(`${d.id}.`)));
      const right = ids.filter((id) => answers.get(id)?.correct === true).length;
      return { d, total: ids.length, right };
    })
    .filter((x) => x.total > 0);
  const wrongLessons = [
    ...new Set(exam.question_ids.filter((id) => answers.get(id)?.correct !== true).flatMap((id) => byId.get(id)?.lessonId ?? [])),
  ];

  return (
    <div className="space-y-5">
      <PageTitle title="Résultat" eyebrow={cert.code} back={{ to: `${BASE}/examen`, label: 'Examens blancs' }}>
        {fmtDate(exam.finished_at, { dateStyle: 'long', timeStyle: 'short' })}
      </PageTitle>
      <section className={`${card} space-y-1 p-6 text-center`}>
        <p className={`text-5xl font-bold tabular-nums ${passed ? 'text-emerald-600' : 'text-violet-600 dark:text-violet-400'}`}>{exam.score}</p>
        <p className="font-medium">{passed ? 'Seuil atteint 🎉' : 'Sous le seuil'}</p>
        <p className={`text-sm ${muted}`}>Seuil : {cert.passingScore}/1000 · estimation, barème officiel non public</p>
      </section>
      {domains.length > 0 && (
        <section className={`${card} space-y-3 p-5`}>
          <h3 className="font-semibold">Par domaine</h3>
          <ul className="space-y-3">
            {domains.map(({ d, total, right }) => (
              <li key={d.id} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span>
                    <span className={`mr-2 font-mono ${muted}`}>{d.id}</span>
                    {pick(d.title, 'fr')}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {right}/{total}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                  <div className="h-full bg-violet-500" style={{ width: `${(right / total) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-2">
        <h3 className="font-semibold">Corrigé de l’examen</h3>
        {questions.error && <Notice tone="error">Impossible de charger le corrigé.</Notice>}
        {exam.question_ids.map((id, i) => {
          const q = byId.get(id);
          const answer = answers.get(id);
          if (!q) return null;
          return (
            <details key={id} className={`${card} p-4 text-sm`}>
              <summary className="cursor-pointer font-medium">
                Question {i + 1} · {answer?.correct ? 'Correct' : answer ? 'Incorrect' : 'Sans réponse'}
              </summary>
              <p lang="en" className="my-3 font-medium">{q.stem.en}</p>
              <ul className="space-y-2">
                {q.options.map((option) => (
                  <li key={option.id} className={`rounded-xl p-3 ${option.correct ? 'bg-emerald-50 dark:bg-emerald-950' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                    {option.correct && <span className="font-semibold">✓ Bonne réponse · </span>}
                    {answer?.given_answer.includes(option.id) && <span className="font-semibold">Ton choix · </span>}
                    <span lang="en">{option.en}</span>
                    <Bilingual className={`mt-1 block ${muted}`} value={option.why} mode={study.settings.contentMode} />
                  </li>
                ))}
              </ul>
              <Bilingual className="my-3 block leading-relaxed" value={q.explanation} mode={study.settings.contentMode} />
              <Link className={link} to={`${BASE}/cartes?lecon=${q.lessonId}`}>Revoir la fiche →</Link>
            </details>
          );
        })}
      </section>
      {wrongLessons.length > 0 && (
        <section className={`${card} space-y-2 p-5`}>
          <h3 className="font-semibold">Leçons à revoir</h3>
          <ul className="space-y-1 text-sm">
            {wrongLessons.map((id) => {
              const l = study.index?.lessons.find((x) => x.id === id);
              return (
                <li key={id}>
                  <Link to={`${BASE}/lecons/${id}`} className={link}>
                    📖 {l ? pick(l.title, 'fr') : id}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <div className="grid gap-2">
        <Link to={`${BASE}/entrainement?mode=errors`} className={primaryBtn}>
          ↻ Reprendre mes erreurs
        </Link>
        <Link to={`${BASE}/examen`} className={softBtn}>
          Nouvel examen blanc
        </Link>
      </div>
    </div>
  );
}
