import { useState } from 'react';
import { Link } from 'react-router';
import { pick, type LessonState } from '@perso/certs-content';
import type { Study } from './study';
import { Badge, BASE, card, fmtDate, input, link, muted, PageTitle, plural } from './ui';

const STATUS: Record<LessonState | 'unread', { label: string; className: string }> = {
  unread: { label: 'Non lue', className: 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400' },
  seen: { label: 'Vue', className: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' },
  review: { label: 'À revoir', className: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  mastered: { label: 'Maîtrisée', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
};

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export function LearnPage({ study }: { study: Study }) {
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState('');
  const [status, setStatus] = useState('');
  if (!study.index) return null;
  const { cert, lessons } = study.index;
  const states = study.lessonStates;
  const sections = cert.domains.flatMap((d) => d.sections);
  const studyGuide = cert.officialResources.find((r) => r.kind === 'study-guide');

  const rows = lessons.map((l) => ({
    lesson: l,
    status: states.get(l.id),
    domains: [...new Set([...l.skillIds, ...l.sectionIds].map((id) => id.split('.')[0]))],
    haystack: fold(
      [
        pick(l.title, 'fr'),
        l.summary.fr,
        ...l.skillIds,
        ...sections.filter((s) => l.sectionIds.includes(s.id) || l.skillIds.some((id) => id.startsWith(`${s.id}.`))).map((s) => pick(s.title, 'fr')),
      ].join(' '),
    ),
  }));
  const q = fold(query.trim());
  const shown = rows.filter(
    (r) => (!domain || r.domains.includes(domain)) && (!status || (status === 'unread' ? !r.status : r.status === status)) && r.haystack.includes(q),
  );

  return (
    <div className="space-y-4">
      <PageTitle title={`Leçons ${cert.code}`}>
        Cours détaillés, schémas et exercices pratiques. Programme vérifié le {fmtDate(`${cert.blueprintVerifiedAt}T00:00:00`, { dateStyle: 'long' })}.{' '}
        {studyGuide?.url && (
          <a href={studyGuide.url} target="_blank" rel="noreferrer" className={link}>
            Guide officiel ↗
          </a>
        )}
      </PageTitle>

      <div className={`flex flex-wrap gap-x-5 gap-y-2 text-sm ${link}`}>
        <Link to={`${BASE}/jour`}>Ma séance du jour →</Link>
        <Link to={`${BASE}/progres`}>Mes progrès →</Link>
      </div>

      <div className="space-y-2">
        <input type="search" placeholder="Rechercher une leçon, une compétence…" value={query} onChange={(e) => setQuery(e.target.value)} className={input} />
        <div className="grid grid-cols-2 gap-2">
          <select value={domain} onChange={(e) => setDomain(e.target.value)} className={input} aria-label="Domaine">
            <option value="">Tous les domaines</option>
            {cert.domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.id} · {pick(d.title, 'fr')}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={input} aria-label="État">
            <option value="">Tous les états</option>
            {(['unread', 'seen', 'review', 'mastered'] as const).map((s) => (
              <option key={s} value={s}>
                {STATUS[s].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p role="status" className={`text-sm ${muted}`}>
        {plural(shown.length, 'leçon', 'leçons')}
      </p>

      <ul className="space-y-3">
        {shown.map(({ lesson: l, status: s }) => (
          <li key={l.id}>
            <Link to={`${BASE}/lecons/${l.id}`} className={`${card} block space-y-2 p-4 active:scale-[0.99]`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-violet-600 dark:text-violet-400">
                  {l.kind === 'foundation' ? '🧱 Fondation' : l.skillIds.join(' · ')}
                </span>
                <Badge className={STATUS[s ?? 'unread'].className}>{STATUS[s ?? 'unread'].label}</Badge>
              </div>
              <h3 className="font-semibold leading-snug">{pick(l.title, 'fr')}</h3>
              <p className={`line-clamp-2 text-sm ${muted}`}>{l.summary.fr}</p>
              <p className={`text-xs ${muted}`}>
                ⏱ {l.estMinutes} min{l.status === 'draft' ? ' · brouillon' : ''}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <details className={`${card} p-4`}>
        <summary className="min-h-11 cursor-pointer font-semibold">Programme complet ({cert.domains.reduce((n, d) => n + d.sections.reduce((m, s) => m + s.skills.length, 0), 0)} compétences)</summary>
        <div className="mt-3 space-y-5">
          {cert.domains.map((d) => (
            <section key={d.id} className="space-y-2">
              <h3 className="font-semibold">
                <span className={`mr-2 font-mono text-sm ${muted}`}>{d.id}</span>
                {pick(d.title, 'fr')}
                <span className={`ml-2 text-xs font-normal ${muted}`}>{d.weight.min === d.weight.max ? `${d.weight.min} %` : `${d.weight.min}-${d.weight.max} %`}</span>
              </h3>
              {d.sections.map((s) => (
                <div key={s.id} className="space-y-1 pl-2">
                  <p className="text-sm font-medium">
                    <span className={`mr-2 font-mono text-xs ${muted}`}>{s.id}</span>
                    {pick(s.title, 'fr')}
                  </p>
                  <ol className="space-y-1 pl-2">
                    {s.skills.map((k) => {
                      const covering = lessons.filter((l) => l.skillIds.includes(k.id));
                      return (
                        <li key={k.id} className="grid grid-cols-[4rem_1fr] gap-2 text-sm">
                          <span className={`font-mono text-xs leading-5 ${muted}`}>{k.ref ?? k.id}</span>
                          <span>
                            {pick(k.title, 'fr')}
                            {covering.length === 0 ? (
                              <span className={`block text-xs ${muted}`}>Leçon à venir</span>
                            ) : (
                              covering.map((l) => (
                                <Link key={l.id} to={`${BASE}/lecons/${l.id}`} className={`block text-xs ${link}`}>
                                  📖 {pick(l.title, 'fr')}
                                </Link>
                              ))
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </section>
          ))}
        </div>
      </details>
    </div>
  );
}
