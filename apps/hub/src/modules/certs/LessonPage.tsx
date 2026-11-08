import { useEffect, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { pick, type ContentMode, type Label, type Lesson, type Localized } from '@perso/certs-content';
import { markLessonSeen, saveSettings, setLessonStatus } from './api';
import { useGlossary, useLesson } from './content';
import { createAnnotator } from './glossary';
import type { Study } from './study';
import { Badge, BASE, card, LabelText, labelText, link, Loading, muted, Notice, PageTitle, primaryBtn, Segmented, softBtn } from './ui';
import { LessonVisual } from './visuals/LessonVisual';

const LAB_LANGUAGES: Record<NonNullable<Lesson['miniLab']>['language'], string> = {
  azcli: 'Azure CLI',
  powershell: 'PowerShell',
  bicep: 'Bicep',
  terraform: 'Terraform',
  kql: 'KQL',
  json: 'JSON',
  python: 'Python',
  typescript: 'TypeScript',
  bash: 'Bash',
  markdown: 'Markdown',
};

const WEIGHT = {
  high: { label: 'Souvent testé', className: 'bg-violet-600 text-white dark:bg-violet-500' },
  medium: { label: 'Parfois testé', className: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300' },
  low: { label: 'Rarement testé', className: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300' },
} as const;

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-28 space-y-3">
      <h3 id={id} className="text-lg font-semibold tracking-tight">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Cell({ label, mode }: { label: Label; mode: ContentMode }) {
  if (typeof label === 'string' || mode !== 'bilingual') return <>{labelText(label, mode)}</>;
  return <LabelText value={label} mode={mode} />;
}

export function LessonPage({ study }: { study: Study }) {
  const { lessonId } = useParams();
  const { certId, settings, index } = study;
  const lesson = useLesson(certId, lessonId);
  const glossary = useGlossary();
  const mode = settings.contentMode;
  const status = lessonId ? study.lessonStates.get(lessonId) : undefined;

  const known = lessonId ? study.lessonStates.has(lessonId) : true;
  useEffect(() => {
    if (lessonId && lesson.data && !known) markLessonSeen(certId, lessonId);
  }, [certId, lessonId, lesson.data, known]);

  if (lesson.isPending) return <Loading />;
  if (!lesson.data || !index) {
    return (
      <div className="space-y-4">
        <Notice>Cette leçon n'existe pas pour la certification active ({index?.cert.code ?? certId}).</Notice>
        <Link to={`${BASE}/lecons`} className={link}>
          ‹ Toutes les leçons
        </Link>
      </div>
    );
  }

  const l = lesson.data;
  const meta = index.lessons.find((x) => x.id === l.id);
  const annotate = createAnnotator(glossary.data ?? []);
  const titleLocale = mode === 'bilingual' ? 'fr' : mode;
  // Construit dans l'ordre de lecture : les infobulles du glossaire tombent sur les premières occurrences.
  const prose = (value: Localized, className = '') =>
    mode === 'bilingual' ? (
      <div className={`grid gap-1 ${className}`}>
        <p lang="fr">{annotate(value.fr, 'fr')}</p>
        <p lang="en" className={muted}>
          {annotate(value.en, 'en')}
        </p>
      </div>
    ) : (
      <p lang={mode} className={className}>
        {annotate(value[mode], mode)}
      </p>
    );
  const tldr = l.tldr.fr.map((fr, i) => ({ fr, en: l.tldr.en[i] ?? fr }));

  return (
    <article className="space-y-8 [overflow-wrap:break-word]">
      <div className="space-y-3">
        <PageTitle back={{ to: `${BASE}/lecons`, label: `Leçons ${index.cert.code}` }} title={l.title[titleLocale]}>
          {mode === 'bilingual' && l.title.en !== l.title.fr ? <span lang="en">{l.title.en}</span> : null}
        </PageTitle>
        <div className="flex flex-wrap gap-1.5">
          {l.kind === 'foundation' && <Badge>🧱 Fondation</Badge>}
          {[...l.skillIds, ...l.sectionIds].map((id) => (
            <Badge key={id} className="bg-neutral-100 font-mono text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {id}
            </Badge>
          ))}
          <Badge>{l.level === 'core' ? 'Essentiel' : 'Avancé'}</Badge>
          <Badge>⏱ {l.estMinutes} min</Badge>
          {l.previewFeature && <Badge className="bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">Preview</Badge>}
        </div>
        {l.status === 'draft' && <Notice>Brouillon : ce contenu n'a pas encore passé la relecture adversariale.</Notice>}
        {l.needsHumanReview && <Notice>À relire : certains points de la documentation sont ambigus.</Notice>}
        {l.prerequisites.length > 0 && (
          <p className="text-sm">
            <span className={muted}>À lire avant : </span>
            {l.prerequisites.map((id, i) => {
              const p = index.lessons.find((x) => x.id === id);
              return (
                <span key={id}>
                  {i > 0 && ', '}
                  <Link to={`${BASE}/lecons/${id}`} className={link}>
                    {p ? pick(p.title, 'fr') : id}
                  </Link>
                </span>
              );
            })}
          </p>
        )}
      </div>

      <div className="sticky top-[calc(6.5rem+env(safe-area-inset-top))] z-[4] -mx-4 space-y-2 bg-neutral-50/90 px-4 py-2 backdrop-blur dark:bg-neutral-950/90">
        <Segmented<ContentMode>
          label="Langue du contenu"
          value={mode}
          onChange={(m) => saveSettings(settings, { contentMode: m })}
          options={[
            { value: 'fr', label: 'Français' },
            { value: 'en', label: 'English' },
            { value: 'bilingual', label: 'FR + EN' },
          ]}
        />
      </div>

      <Block id="visual" title="Visuel">
        <LessonVisual visual={l.visual} mode={mode} lessonId={l.id} />
      </Block>

      <Block id="tldr" title="En bref">
        <ul className="space-y-2 rounded-2xl border-l-4 border-violet-500 bg-violet-50 py-3 pr-4 pl-4 dark:bg-violet-950/40">
          {tldr.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-violet-600 dark:text-violet-400" aria-hidden>
                ✓
              </span>
              {prose(item, 'min-w-0 flex-1')}
            </li>
          ))}
        </ul>
      </Block>

      <Block id="concepts" title="Comprendre">
        <div className="space-y-4 leading-7">
          {l.concepts.map((c, i) => (
            <div key={i}>{prose(c)}</div>
          ))}
        </div>
      </Block>

      <Block id="key-points" title="Points clés">
        <ul className="space-y-3">
          {l.keyPoints.map((kp) => (
            <li key={kp.id} className={`${card} space-y-2 p-4`}>
              {prose(kp)}
              <Badge className={WEIGHT[kp.examWeight].className}>{WEIGHT[kp.examWeight].label}</Badge>
            </li>
          ))}
        </ul>
      </Block>

      {l.comparison && (
        <Block id="comparison" title="Comparaison">
          {l.comparison.title && (
            <p className="text-sm font-medium">
              <Cell label={l.comparison.title} mode={mode} />
            </p>
          )}
          <div className="overflow-x-auto rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
            <table className="w-full min-w-[32rem] text-sm">
              <thead className="bg-neutral-100 text-left dark:bg-neutral-800">
                <tr>
                  <td className="px-3 py-2" />
                  {l.comparison.columns.map((c, i) => (
                    <th key={i} scope="col" className="px-3 py-2 font-medium">
                      <Cell label={c} mode={mode} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 bg-white dark:divide-neutral-800 dark:bg-neutral-900">
                {l.comparison.rows.map((row, r) => (
                  <tr key={r} className="align-top">
                    <th scope="row" className="px-3 py-2 text-left font-medium">
                      <Cell label={row.label} mode={mode} />
                    </th>
                    {row.cells.map((cell, c) => (
                      <td key={c} className="px-3 py-2">
                        <Cell label={cell} mode={mode} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      )}

      {l.decisionRules.length > 0 && (
        <Block id="decision-rules" title="Règles de décision">
          <ul className="space-y-2">
            {l.decisionRules.map((rule, i) => (
              <li key={i} className="flex gap-3 rounded-2xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800/60">
                <span aria-hidden>🪧</span>
                {prose(rule, 'min-w-0 flex-1')}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {l.examTraps.length > 0 && (
        <Block id="exam-traps" title="Pièges d'examen">
          <ul className="space-y-2">
            {l.examTraps.map((trap, i) => (
              <li key={i} className="flex gap-3 rounded-2xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:ring-amber-900">
                <span aria-hidden>⚠️</span>
                {prose(trap, 'min-w-0 flex-1')}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {l.miniLab && (
        <Block id="mini-lab" title="Mini-lab">
          <div className="flex gap-3">
            <span aria-hidden>🧪</span>
            {prose(l.miniLab.goal, 'min-w-0 flex-1')}
          </div>
          <figure className="overflow-hidden rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
            <figcaption className={`bg-neutral-100 px-3 py-1.5 font-mono text-xs dark:bg-neutral-800 ${muted}`}>{LAB_LANGUAGES[l.miniLab.language]}</figcaption>
            <pre className="overflow-x-auto bg-white p-4 text-sm leading-6 dark:bg-neutral-900">
              <code>{l.miniLab.code}</code>
            </pre>
          </figure>
          {l.miniLab.notes && prose(l.miniLab.notes, 'text-sm')}
        </Block>
      )}

      <section className={`${card} space-y-4 p-5`}>
        <div>
          <h3 className="font-semibold">Et maintenant ?</h3>
          <p className={`text-sm ${muted}`}>Où en es-tu sur cette leçon ? Puis ancre-la avec les cartes et les questions.</p>
        </div>
        <Segmented<'mastered' | 'review'>
          label="État de la leçon"
          value={status === 'mastered' || status === 'review' ? status : null}
          onChange={(s) => setLessonStatus(certId, l.id, s)}
          options={[
            { value: 'mastered', label: '✓ Maîtrisée' },
            { value: 'review', label: '↻ À revoir' },
          ]}
        />
        <div className="grid gap-2 sm:grid-cols-2">
          {meta?.hasCards && (
            <Link to={`${BASE}/cartes?lecon=${l.id}`} className={primaryBtn}>
              🃏 Cartes de la leçon
            </Link>
          )}
          {meta?.practiceSkill && (
            <Link to={`${BASE}/entrainement?mode=skill:${meta.practiceSkill}`} className={meta.hasCards ? softBtn : primaryBtn}>
              🎯 Questions sur ce sujet
            </Link>
          )}
        </div>
      </section>

      <Block id="sources" title="Sources officielles">
        <ul className="space-y-1.5 text-sm">
          {l.sources.map((url) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer" className={`break-all ${link}`}>
                ↗ {new URL(url).pathname.replace(/^\/[a-z]{2}-[a-z]{2}\//, '')}
              </a>
            </li>
          ))}
        </ul>
      </Block>
    </article>
  );
}
