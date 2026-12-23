import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  createRng,
  pick,
  pickDrillQuestions,
  scoreQuestion,
  type Confidence,
  type ContentMode,
  type DrillMode,
  type PlayableQuestion,
} from '@perso/certs-content';
import { recordAttempt } from './api';
import { useQuestions } from './content';
import { domainWeight, type Study } from './study';
import { Bilingual, BASE, card, link, Loading, muted, Notice, PageTitle, plural, primaryBtn, softBtn } from './ui';

const SESSION_SIZE = 10;
const CONFIDENCES: { value: Confidence; label: string }[] = [
  { value: 'sure', label: 'Sûr' },
  { value: 'unsure', label: 'Hésitant' },
  { value: 'guess', label: 'Au hasard' },
];

function parseMode(raw: string | null): DrillMode | undefined {
  if (raw === 'mixed' || raw === 'weak' || raw === 'errors') return { kind: raw };
  if (raw?.startsWith('domain:')) return { kind: 'domain', domainId: raw.slice(7) };
  if (raw?.startsWith('skill:')) return { kind: 'skill', skillId: raw.slice(6) };
  return undefined;
}

function latestByQuestion(study: Study) {
  const latest = new Map<string, { correct: boolean; createdAt: string }>();
  for (const a of study.attempts) {
    const seen = latest.get(a.question_id);
    if (!seen || a.created_at > seen.createdAt) latest.set(a.question_id, { correct: a.correct, createdAt: a.created_at });
  }
  return latest;
}

export function DrillPage({ study }: { study: Study }) {
  const [params] = useSearchParams();
  const questions = useQuestions(study.certId);
  const [run, setRun] = useState(0);
  const raw = params.get('mode');
  const mode = parseMode(raw);
  if (study.isPending || questions.isPending) return <Loading />;
  if (!study.index || !questions.data) return <Notice tone="error">Chargement des questions impossible.</Notice>;
  const { cert } = study.index;
  const playable = questions.data;

  if (!mode) return <DrillMenu study={study} questions={playable} />;

  const skills = cert.domains.flatMap((d) => d.sections.flatMap((s) => s.skills));
  const subject =
    mode.kind === 'mixed' ? 'Toutes les compétences' : mode.kind === 'weak'
      ? 'Points faibles'
      : mode.kind === 'errors'
        ? 'Mes erreurs'
        : mode.kind === 'domain'
          ? pick(cert.domains.find((d) => d.id === mode.domainId)?.title ?? mode.domainId, 'fr')
          : pick(skills.find((s) => s.id === mode.skillId)?.title ?? mode.skillId, 'fr');

  return (
    <div className="space-y-4">
      <PageTitle title="Quiz" eyebrow={subject} back={{ to: `${BASE}/entrainement`, label: 'Choisir un autre quiz' }}>
        Questions en anglais, comme à l'examen. Explications dans la langue du contenu.
      </PageTitle>
      <DrillRunner
        key={`${raw}:${run}`}
        pickQuestions={() =>
          pickDrillQuestions({
            questions: playable,
            mode,
            masteryBySkill: study.masteries,
            domainWeight: domainWeight(study.index!),
            attempts: [...latestByQuestion(study)].map(([questionId, a]) => ({ questionId, ...a })),
            count: SESSION_SIZE,
            rng: createRng(Date.now()),
          })
        }
        mode={study.settings.contentMode}
        lessonTitle={(id) => {
          const l = study.index?.lessons.find((x) => x.id === id);
          return l ? pick(l.title, 'fr') : 'la leçon';
        }}
        onAnswer={(q, answer, correct, seconds, confidence) =>
          recordAttempt(study.certId, { questionId: q.id, skillIds: q.skillIds, answer, correct, seconds, confidence })
        }
        onRestart={() => setRun((r) => r + 1)}
      />
    </div>
  );
}

function DrillMenu({ study, questions }: { study: Study; questions: PlayableQuestion[] }) {
  const { cert } = study.index!;
  const latest = latestByQuestion(study);
  const wrong = questions.filter((q) => latest.get(q.id)?.correct === false).length;
  const countFor = (prefix: string) => questions.filter((q) => q.skillIds.some((id) => id.startsWith(prefix))).length;
  const skills = cert.domains.flatMap((d) => d.sections.flatMap((s) => s.skills.map((k) => ({ ...k, count: questions.filter((q) => q.skillIds.includes(k.id)).length }))));
  const tile = `${card} block space-y-1 p-4 active:scale-[0.99]`;

  return (
    <div className="space-y-5">
      <PageTitle title={`Quiz · ${cert.code}`}>
        {questions.length} questions originales en anglais, à choix simple ou multiple. Chaque réponse est expliquée après validation.
      </PageTitle>
      {questions.length > 0 && (
        <div className={`${card} space-y-3 p-5`}>
          <h3 className="font-semibold">Quiz type examen</h3>
          <p className={`text-sm ${muted}`}>Une série aléatoire sur tous les sujets disponibles, sans chronomètre.</p>
          <Link to="?mode=mixed" className={`${primaryBtn} w-full`}>Commencer · {plural(Math.min(SESSION_SIZE, questions.length), 'question', 'questions')}</Link>
          <Link to={`${BASE}/examen`} className={`block text-center text-sm ${link}`}>Passer un examen blanc chronométré →</Link>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="?mode=weak" className={`${tile} ring-2 ring-violet-500/40`}>
          <span className="text-2xl">🎯</span>
          <span className="block font-semibold text-violet-700 dark:text-violet-300">Points faibles</span>
          <span className={`block text-sm ${muted}`}>Tirage pondéré par le poids du domaine et ta maîtrise.</span>
        </Link>
        {wrong > 0 ? (
          <Link to="?mode=errors" className={tile}>
            <span className="text-2xl">↻</span>
            <span className="block font-semibold">Mes erreurs</span>
            <span className={`block text-sm ${muted}`}>{plural(wrong, 'question ratée', 'questions ratées')} à la dernière tentative.</span>
          </Link>
        ) : (
          <div className={`${tile} opacity-60`}>
            <span className="text-2xl">↻</span>
            <span className="block font-semibold">Mes erreurs</span>
            <span className={`block text-sm ${muted}`}>Aucune erreur à reprendre.</span>
          </div>
        )}
      </div>
      <section className="space-y-2">
        <h3 className="font-semibold">Par domaine</h3>
        <ul className="space-y-2">
          {cert.domains.map((d) => {
            const count = countFor(`${d.id}.`);
            return (
              <li key={d.id}>
                {count > 0 ? (
                  <Link to={`?mode=domain:${d.id}`} className={tile}>
                    <span className="block font-medium">
                      <span className={`mr-2 font-mono text-sm ${muted}`}>{d.id}</span>
                      {pick(d.title, 'fr')}
                    </span>
                    <span className={`block text-sm ${muted}`}>{plural(count, 'question', 'questions')}</span>
                  </Link>
                ) : (
                  <div className={`rounded-3xl border border-dashed border-neutral-300 p-4 text-sm dark:border-neutral-700 ${muted}`}>
                    <span className="mr-2 font-mono">{d.id}</span>
                    {pick(d.title, 'fr')} · bientôt
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <details className={`${card} p-4`}>
        <summary className="min-h-11 cursor-pointer font-semibold">Par compétence</summary>
        <ul className="mt-2 space-y-2">
          {skills
            .filter((s) => s.count > 0)
            .map((s) => (
              <li key={s.id}>
                <Link to={`?mode=skill:${s.id}`} className="block rounded-2xl bg-neutral-100 p-3 text-sm active:scale-[0.99] dark:bg-neutral-800/60">
                  <span className={`mr-2 font-mono text-xs ${muted}`}>{s.ref ?? s.id}</span>
                  {pick(s.title, 'fr')}
                  <span className={`block text-xs ${muted}`}>{plural(s.count, 'question', 'questions')}</span>
                </Link>
              </li>
            ))}
        </ul>
      </details>
    </div>
  );
}

function DrillRunner({
  pickQuestions,
  mode,
  lessonTitle,
  onAnswer,
  onRestart,
}: {
  pickQuestions: () => PlayableQuestion[];
  mode: ContentMode;
  lessonTitle: (lessonId: string) => string;
  onAnswer: (q: PlayableQuestion, answer: string[], correct: boolean, seconds: number, confidence: Confidence | null) => void;
  onRestart: () => void;
}) {
  // Tirage figé pour la session : les réponses modifient la maîtrise, pas la liste.
  const [questions] = useState(pickQuestions);
  const [index, setIndex] = useState(0);
  const [given, setGiven] = useState<string[]>([]);
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<{ correct: boolean; lessonId: string }[]>([]);
  const [shownAt, setShownAt] = useState(() => Date.now());

  if (questions.length === 0) {
    return (
      <div className={`${card} space-y-3 p-5`}>
        <p>Aucune question pour ce choix pour l'instant.</p>
        <Link to={`${BASE}/entrainement`} className={link}>
          ‹ Choisir un autre quiz
        </Link>
      </div>
    );
  }

  const question = questions[index];
  if (!question) {
    const right = results.filter((r) => r.correct).length;
    const toReview = [...new Set(results.filter((r) => !r.correct).map((r) => r.lessonId))];
    return (
      <div className={`${card} space-y-4 p-5`}>
        <p className="text-xl font-semibold">
          {right} / {results.length} bonnes réponses
        </p>
        {toReview.length > 0 && (
          <div className="space-y-1">
            <p className={`text-sm ${muted}`}>Leçons à revoir :</p>
            <ul className="space-y-1 text-sm">
              {toReview.map((id) => (
                <li key={id}>
                  <Link to={`${BASE}/lecons/${id}`} className={link}>
                    📖 {lessonTitle(id)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid gap-2">
          <button type="button" className={primaryBtn} onClick={onRestart}>
            Nouvelle session
          </button>
          <Link to={`${BASE}/entrainement`} className={softBtn}>
            Retour aux quiz
          </Link>
        </div>
      </div>
    );
  }

  const correctIds = question.options.filter((o) => o.correct).map((o) => o.id);
  const isRight = checked && scoreQuestion(question, given) === 1;

  const toggle = (id: string) => {
    if (checked) return;
    setGiven((prev) => (question.type === 'single' ? [id] : prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const validate = () => {
    const correct = scoreQuestion(question, given) === 1;
    onAnswer(question, given, correct, (Date.now() - shownAt) / 1000, confidence);
    setResults((r) => [...r, { correct, lessonId: question.lessonId }]);
    setChecked(true);
  };
  const next = () => {
    setIndex((i) => i + 1);
    setGiven([]);
    setConfidence(null);
    setChecked(false);
    setShownAt(Date.now());
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="space-y-4">
      <p className={`text-sm ${muted}`}>
        Question {index + 1} / {questions.length}
      </p>
      <fieldset className="space-y-3">
        <legend lang="en" className="mb-1 text-lg font-semibold leading-snug">
          {question.stem.en}
        </legend>
        <p className={`text-sm ${muted}`}>{question.type === 'single' ? 'Une seule réponse.' : 'Plusieurs réponses.'}</p>
        <div className="space-y-2">
          {question.options.map((o) => {
            const chosen = given.includes(o.id);
            const good = correctIds.includes(o.id);
            const tone = !checked
              ? chosen
                ? 'ring-2 ring-violet-500'
                : 'ring-1 ring-black/5 dark:ring-white/10'
              : good
                ? 'ring-2 ring-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                : chosen
                  ? 'ring-2 ring-red-500 bg-red-50 dark:bg-red-950/40'
                  : 'ring-1 ring-black/5 dark:ring-white/10';
            return (
              <label key={o.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-4 dark:bg-neutral-900 ${tone}`}>
                <input
                  type={question.type === 'single' ? 'radio' : 'checkbox'}
                  name={`q-${question.id}`}
                  checked={chosen}
                  disabled={checked}
                  onChange={() => toggle(o.id)}
                  className="mt-1 size-4 accent-violet-600"
                />
                <span className="min-w-0 flex-1 space-y-1">
                  <span lang="en" className="block">
                    {o.en}
                  </span>
                  {checked && (
                    <span className={`flex gap-2 text-sm ${muted}`}>
                      <span aria-label={good ? 'Bonne réponse' : chosen ? 'Mauvaise réponse' : undefined}>{good ? '✓' : chosen ? '✗' : '·'}</span>
                      <Bilingual value={o.why} mode={mode} />
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {!checked ? (
        <div className="space-y-3">
          <div role="group" aria-label="Confiance" className="flex flex-wrap items-center gap-2">
            <span className={`text-sm ${muted}`}>Confiance :</span>
            {CONFIDENCES.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={confidence === c.value}
                onClick={() => setConfidence(confidence === c.value ? null : c.value)}
                className={`rounded-full px-3 py-1.5 text-sm ${confidence === c.value ? 'bg-violet-600 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button type="button" className={`${primaryBtn} w-full`} disabled={given.length === 0} onClick={validate}>
            Valider
          </button>
        </div>
      ) : (
        <div className="space-y-3" role="status">
          <p className={`text-lg font-semibold ${isRight ? 'text-emerald-600' : 'text-red-600'}`}>{isRight ? '✓ Bonne réponse' : '✗ Pas tout à fait'}</p>
          <p className="text-sm leading-relaxed">
            <Bilingual value={question.explanation} mode={mode} />
          </p>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Link to={`${BASE}/lecons/${question.lessonId}`} className={link}>
              📖 Revoir la leçon
            </Link>
            {question.sources.slice(0, 2).map((url) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" className={link}>
                Doc officielle ↗
              </a>
            ))}
          </p>
          <button type="button" className={`${primaryBtn} w-full`} onClick={next}>
            {index + 1 === questions.length ? 'Terminer' : 'Question suivante'}
          </button>
        </div>
      )}
    </div>
  );
}
