import { Fragment, useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { createGlossaryMatcher, type GlossaryEntry, type Locale } from '@perso/certs-content';
import { BASE, link, muted } from './ui';

/**
 * Terme du glossaire : API Popover native (Safari 17+), pas de Radix. Le
 * navigateur gère l'ouverture au toucher, la fermeture par Échap ou en
 * touchant ailleurs, et l'affichage au-dessus de tout (top layer).
 */
function GlossaryTerm({ text, entry, lang }: { text: string; entry: GlossaryEntry; lang: Locale }) {
  const id = `gl-${useId().replace(/:/g, '')}`;
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        className="cursor-help underline decoration-violet-500/60 decoration-dotted underline-offset-4"
      >
        {text}
      </button>
      {/* span (et non div/p) : le terme vit au milieu d'un paragraphe. */}
      <span
        id={id}
        popover="auto"
        lang={lang}
        className="m-auto space-y-2 w-[min(22rem,calc(100vw-2rem))] rounded-3xl bg-white p-5 text-sm text-neutral-900 shadow-xl ring-1 ring-black/10 backdrop:bg-black/30 dark:bg-neutral-900 dark:text-neutral-100 dark:ring-white/10"
      >
        <span className="block font-semibold">
          {entry.term}
          {entry.expansion && <span className={`font-normal ${muted}`}> -- {entry.expansion}</span>}
        </span>
        <span className="block leading-relaxed">{entry.definition[lang]}</span>
        <Link to={`${BASE}/glossaire#${entry.id}`} className={`block ${link}`}>
          Voir dans le glossaire
        </Link>
      </span>
    </>
  );
}

export type Annotate = (text: string, lang: Locale) => ReactNode;

/**
 * Transforme le texte d'une leçon en nœuds, en marquant la première
 * occurrence de chaque terme du glossaire par langue. À appeler dans l'ordre
 * de lecture : "première" dépend de l'ordre des appels.
 */
export function createAnnotator(entries: GlossaryEntry[]): Annotate {
  const match = createGlossaryMatcher(entries);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const used = { fr: new Set<string>(), en: new Set<string>() };
  return (text, lang) =>
    match(text, used[lang]).map((segment, i) => {
      const entry = segment.entryId ? byId.get(segment.entryId) : undefined;
      return entry ? <GlossaryTerm key={i} text={segment.text} entry={entry} lang={lang} /> : <Fragment key={i}>{segment.text}</Fragment>;
    });
}
