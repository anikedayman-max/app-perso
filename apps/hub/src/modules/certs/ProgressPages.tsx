import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import {
  domainSummaries,
  phases,
  pick,
  PLAN_ASSUMPTIONS,
  recommend,
  remainingSkills,
  searchGlossary,
  SKILL_STATUSES,
  skillStatuses,
  type SkillStatus,
} from '@perso/certs-content';
import { useExams } from './api';
import { useGlossary } from './content';
import type { Study } from './study';
import { Bar, BASE, card, fmtDate, input, link, Loading, muted, PageTitle } from './ui';

const STATUS: Record<SkillStatus, { label: string; cell: string; bar: string; glyph: string }> = {
  mastered: { label: 'Maîtrisée', cell: 'bg-emerald-100 ring-emerald-400 dark:bg-emerald-950', bar: 'bg-emerald-500', glyph: '✓' },
  seen: { label: 'Vue', cell: 'bg-sky-100 ring-sky-400 dark:bg-sky-950', bar: 'bg-sky-500', glyph: '◐' },
  review: { label: 'À revoir', cell: 'bg-amber-100 ring-amber-400 dark:bg-amber-950', bar: 'bg-amber-500', glyph: '↻' },
  todo: { label: 'À faire', cell: 'bg-white ring-neutral-300 dark:bg-neutral-900 dark:ring-neutral-700', bar: 'bg-neutral-400', glyph: '·' },
  'no-lesson': { label: 'Sans leçon', cell: 'bg-neutral-100 ring-neutral-200 text-neutral-400 dark:bg-neutral-800 dark:ring-neutral-800', bar: 'bg-neutral-200 dark:bg-neutral-700', glyph: '–' },
};

function ExamCurve({ scores, passing }: { scores: number[]; passing: number }) {
  const w = 320;
  const h = 120;
  const x = (i: number) => (scores.length === 1 ? w / 2 : 12 + (i * (w - 24)) / (scores.length - 1));
  const y = (s: number) => h - 12 - (s / 1000) * (h - 24);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`Scores : ${scores.join(', ')} ; seuil ${passing}`}>
      <line x1="0" x2={w} y1={y(passing)} y2={y(passing)} className="stroke-amber-500" strokeDasharray="4 4" />
      {scores.length > 1 && <polyline fill="none" className="stroke-violet-500" strokeWidth="2" points={scores.map((s, i) => `${x(i)},${y(s)}`).join(' ')} />}
      {scores.map((s, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(s)} r="4" className="fill-violet-500" />
          <text x={x(i)} y={y(s) - 8} textAnchor="middle" className="fill-current text-[10px]">
            {s}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function DashboardPage({ study }: { study: Study }) {
  const { exams } = useExams(study.certId);
  if (study.isPending) return <Loading />;
  if (!study.index) return null;
  const { cert, lessons } = study.index;
  const statuses = skillStatuses(cert, lessons, study.lessonStates);
  const summaries = domainSummaries(cert, statuses);
  const lessonOf = (skillId: string) => lessons.find((l) => l.skillIds.includes(skillId))?.id;

  return (
    <div className="space-y-5">
      <PageTitle title="Progrès" eyebrow={cert.code}>
        Maîtrise par compétence : 60 % réponses récentes, 30 % cartes retenues, 10 % leçon lue.
      </PageTitle>

      <section className={`${card} p-5`}>
        <h3 className={`text-sm font-medium ${muted}`}>Préparation estimée</h3>
        <p className="mt-1 text-4xl font-bold tabular-nums text-violet-600 dark:text-violet-400">{study.ready.overall} %</p>
        <div className="mt-3">
          <Bar value={study.ready.overall} />
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="font-semibold">Domaines</h3>
        {cert.domains.map((d, i) => {
          const s = summaries[i];
          if (!s) return null;
          return (
            <div key={d.id} className={`${card} space-y-2 p-4`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">
                  <span className={`mr-2 font-mono text-sm ${muted}`}>{d.id}</span>
                  {pick(d.title, 'fr')}
                </p>
                <p className={`text-xs ${muted}`}>
                  {d.weight.min === d.weight.max ? `${d.weight.min} %` : `${d.weight.min}-${d.weight.max} %`} de l'examen · maîtrise {study.ready.byDomain[i] ?? 0} % · {s.counts.mastered}/{s.total} maîtrisées
                </p>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800" aria-hidden>
                {SKILL_STATUSES.map((k) => (
                  <div key={k} className={STATUS[k].bar} style={{ width: `${(s.counts[k] / s.total) * 100}%` }} />
                ))}
              </div>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <h3 className="font-semibold">Carte des compétences</h3>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {SKILL_STATUSES.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span className={`flex size-5 items-center justify-center rounded ring-1 ${STATUS[k].cell}`} aria-hidden>
                {STATUS[k].glyph}
              </span>
              {STATUS[k].label}
            </li>
          ))}
        </ul>
        {cert.domains.map((d) => (
          <div key={d.id} className="space-y-1.5">
            <h4 className={`text-sm font-medium ${muted}`}>
              {d.id} · {pick(d.title, 'fr')}
            </h4>
            <ul className="flex flex-wrap gap-1.5">
              {d.sections.flatMap((sec) =>
                sec.skills.map((k) => {
                  const status = statuses.get(k.id) ?? 'no-lesson';
                  const lessonId = lessonOf(k.id);
                  const label = `${k.ref ?? k.id} · ${pick(k.title, 'fr')} · ${STATUS[status].label} · maîtrise ${study.masteries.get(k.id) ?? 0} %`;
                  const cell = (
                    <span className={`flex h-9 min-w-16 items-center justify-center gap-1 rounded-lg px-1.5 font-mono text-xs ring-1 ${STATUS[status].cell}`}>
                      <span aria-hidden>{STATUS[status].glyph}</span>
                      {k.ref ?? k.id}
                    </span>
                  );
                  return (
                    <li key={k.id} title={label}>
                      {lessonId ? (
                        <Link to={`${BASE}/lecons/${lessonId}`} aria-label={label}>
                          {cell}
                        </Link>
                      ) : (
                        <span role="img" aria-label={label}>
                          {cell}
                        </span>
                      )}
                    </li>
                  );
                }),
              )}
            </ul>
          </div>
        ))}
      </section>

      <section className={`${card} space-y-2 p-5`}>
        <h3 className="font-semibold">Examens blancs</h3>
        {exams.length === 0 ? (
          <p className={`text-sm ${muted}`}>
            Aucun pour l'instant.{' '}
            <Link to={`${BASE}/examen`} className={link}>
              En passer un
            </Link>
          </p>
        ) : (
          <>
            <ExamCurve scores={exams.map((e) => e.score)} passing={cert.passingScore} />
            <p className={`text-xs ${muted}`}>
              Seuil {cert.passingScore} · {exams.map((e) => `${fmtDate(e.finished_at, { dateStyle: 'short' })} : ${e.score}`).join(' · ')}
            </p>
          </>
        )}
      </section>
    </div>
  );
}

// ------------------------------------------------------------- plan

const PLAN_KEY = 'certs:plan';
function readPlan(): { days: number; minutes: number } {
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    if (raw) return JSON.parse(raw) as { days: number; minutes: number };
  } catch {
    // valeurs par défaut
  }
  return { days: 21, minutes: 60 };
}

const clamp = (n: number, min: number, max: number) => (Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min);

export function PlanPage({ study }: { study: Study }) {
  const [plan, setPlan] = useState(readPlan);
  if (study.isPending) return <Loading />;
  if (!study.index) return null;
  const { cert } = study.index;
  const days = clamp(plan.days, PLAN_ASSUMPTIONS.minDays, 60);
  const minutes = clamp(plan.minutes, 15, 240);
  const skillsRemaining = remainingSkills([...study.masteries.values()]);
  const result = recommend({ skillsRemaining, examMinutes: cert.exam.durationMinutes.value, minutesPerDay: minutes, days });
  const split = phases(days);
  const change = (patch: Partial<typeof plan>) => {
    const next = { ...plan, ...patch };
    setPlan(next);
    try {
      localStorage.setItem(PLAN_KEY, JSON.stringify(next));
    } catch {
      // réglage de confort, perdu au rechargement en navigation privée
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle title="Plan" eyebrow={cert.code}>
        Charge restante estimée à partir de ta maîtrise actuelle.
      </PageTitle>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm font-medium">
          Jours avant l'examen
          <input type="number" inputMode="numeric" min={PLAN_ASSUMPTIONS.minDays} max={60} value={plan.days} onChange={(e) => change({ days: Number(e.target.value) })} className={input} />
        </label>
        <label className="space-y-1 text-sm font-medium">
          Minutes par jour
          <input type="number" inputMode="numeric" min={15} max={240} step={5} value={plan.minutes} onChange={(e) => change({ minutes: Number(e.target.value) })} className={input} />
        </label>
      </div>
      <section className={`${card} space-y-2 p-5`}>
        <p className="text-xl font-semibold text-violet-600 dark:text-violet-400">
          Recommandé : {result.recommendedDays} jours à {minutes} min/jour
        </p>
        <p className={`text-sm ${muted}`}>
          Environ {skillsRemaining} compétence(s) à combler, soit ~{Math.round(result.workloadMinutes / 60)} h de travail.
        </p>
        <p role="status" className={`font-medium ${result.fits ? 'text-emerald-600' : 'text-amber-600'}`}>
          {result.fits ? '✓ Ça tient dans ton calendrier.' : `Trop juste : il faudrait ~${result.requiredMinutesPerDay ?? 0} min/jour.`}
        </p>
      </section>
      <section className={`${card} space-y-1 p-5 text-sm`}>
        <h3 className="mb-1 font-semibold">Découpage sur {days} jours</h3>
        <p>📖 {split.learn} jours d'apprentissage</p>
        <p>↻ {split.catchUp} jours de rattrapage</p>
        <p>📝 {split.exams} jours d'examens blancs</p>
      </section>
      <p className={`text-xs leading-relaxed ${muted}`}>
        Hypothèses : {PLAN_ASSUMPTIONS.lessonMinutes} min par leçon, {PLAN_ASSUMPTIONS.drillMinutes} min d'entraînement par leçon, {PLAN_ASSUMPTIONS.mockExams} examens blancs suivis
        chacun d'une correction de même durée. Ce sont des estimations, pas des mesures.
      </p>
    </div>
  );
}

// ------------------------------------------------------------- glossaire

export function GlossaryPage({ study }: { study: Study }) {
  const glossary = useGlossary();
  const [query, setQuery] = useState('');
  // Lien depuis une infobulle : pushState ne déclenche ni :target ni le défilement.
  const target = decodeURIComponent(useLocation().hash.slice(1));
  useEffect(() => {
    if (target && glossary.data) document.getElementById(target)?.scrollIntoView({ block: 'start' });
  }, [target, glossary.data]);
  if (glossary.isPending) return <Loading />;
  const mode = study.settings.contentMode;
  const shown = searchGlossary(glossary.data ?? [], query);
  const langs = mode === 'bilingual' ? (['fr', 'en'] as const) : ([mode] as const);

  return (
    <div className="space-y-4">
      <PageTitle title="Glossaire">Sigles et termes des leçons, avec leur source officielle.</PageTitle>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un terme…" className={input} />
      <p className={`text-sm ${muted}`} aria-live="polite">
        {shown.length} terme(s)
      </p>
      <div className="space-y-3">
        {shown.map((e) => (
          <article key={e.id} id={e.id} className={`${card} scroll-mt-32 space-y-2 p-4 ${e.id === target ? 'ring-2 ring-violet-500' : ''}`}>
            <h3 className="font-semibold">
              {e.term}
              {e.expansion && <span className={`font-normal ${muted}`}> -- {e.expansion}</span>}
            </h3>
            {langs.map((lang, i) => (
              <p key={lang} lang={lang} className={`text-sm ${i > 0 ? muted : ''}`}>
                {e.definition[lang]}
              </p>
            ))}
            <p className="flex flex-wrap gap-x-3 text-xs">
              {e.sources.map((url) => (
                <a key={url} href={url} target="_blank" rel="noreferrer" className={link}>
                  Source ↗
                </a>
              ))}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
