import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { applyReview, isDue, pick, pickSession, SESSION_CARD_LIMIT, type ContentMode, type DeckCard, type Rating } from '@perso/certs-content';
import { saveCardState } from './api';
import { useDeck, useLesson } from './content';
import type { Study } from './study';
import { Bilingual, BASE, card, fmtClock, input, link, Loading, muted, Notice, PageTitle, primaryBtn, Segmented, softBtn } from './ui';
import { RecapDiagram } from './visuals/RecapDiagram';

const SESSION_SECONDS = 600;
const RATINGS: { value: Rating; label: string; className: string }[] = [
  { value: 'again', label: 'À revoir', className: softBtn },
  { value: 'hard', label: 'Difficile', className: primaryBtn },
  { value: 'good', label: 'Bien', className: primaryBtn },
  { value: 'easy', label: 'Facile', className: primaryBtn },
];
const KIND: Record<DeckCard['kind'], string> = {
  definition: 'Définition',
  fact: 'Fait',
  trap: 'Piège',
  comparison: 'Comparaison',
  visual: 'Récap visuel',
};

export function FlashcardsPage({ study }: { study: Study }) {
  const [params, setParams] = useSearchParams();
  const format = params.get('format');
  const view = format === 'revision' || format === 'visuel' ? format : 'fiches';
  const lessonId = params.get('lecon');
  const lessons = study.index?.lessons ?? [];
  const current = lessons.find((l) => l.id === lessonId);
  const selected = current ?? (view === 'fiches' ? lessons[0] : undefined);

  return (
    <div className="space-y-4">
      <PageTitle title="Cartes">
        {view === 'fiches' ? 'Une fiche par leçon, avec les idées clés et les pièges à éviter.' : 'Retourne chaque carte et indique ce que tu as retenu pour planifier la prochaine révision.'}
      </PageTitle>
      <Segmented
        label="Type de cartes"
        value={view}
        onChange={(format) => setParams((p) => { p.set('format', format); return p; })}
        options={[
          { value: 'fiches', label: 'Fiches' },
          { value: 'revision', label: 'Révision' },
          { value: 'visuel', label: 'Visuels' },
        ]}
      />
      <select className={input} aria-label="Leçon à réviser" value={selected?.id ?? ''}
        onChange={(e) => setParams((p) => {
          if (e.target.value) p.set('lecon', e.target.value);
          else p.delete('lecon');
          return p;
        })}>
        {view !== 'fiches' && <option value="">Toutes les leçons</option>}
        {lessons.map((l, i) => <option key={l.id} value={l.id}>{i + 1}. {pick(l.title, 'fr')}</option>)}
      </select>
      {view === 'fiches' ? (
        selected ? <SummaryCard study={study} lessonId={selected.id} /> : <Notice>Aucune fiche disponible.</Notice>
      ) : (
        <ReviewCards study={study} lessonId={current?.id} visualOnly={view === 'visuel'} />
      )}
    </div>
  );
}

function SummaryCard({ study, lessonId }: { study: Study; lessonId: string }) {
  const { data, isPending } = useLesson(study.certId, lessonId);
  if (isPending) return <Loading />;
  if (!data || !study.index) return <Notice tone="error">Impossible de charger cette fiche.</Notice>;
  const { lessons } = study.index;
  const pos = lessons.findIndex((l) => l.id === lessonId);
  const skill = lessons[pos]?.practiceSkill;
  const mode = study.settings.contentMode;
  const prev = lessons[pos - 1];
  const next = lessons[pos + 1];
  return (
    <>
      <article key={lessonId} className={`${card} space-y-4 p-5`}>
        <div aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-300">Fiche {pos + 1} / {lessons.length}</p>
          <h3 className="mt-1 text-lg font-bold leading-tight"><Bilingual value={data.title} mode={mode} /></h3>
        </div>
        <ul className="list-disc space-y-3 pl-5 text-sm leading-relaxed marker:text-violet-500">
          {data.tldr.fr.map((fr, i) => <li key={i}><Bilingual value={{ fr, en: data.tldr.en[i] ?? fr }} mode={mode} /></li>)}
        </ul>
        {data.examTraps.length > 0 && (
          <details className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
            <summary className="cursor-pointer font-semibold">Pièges d’examen ({data.examTraps.length})</summary>
            {data.examTraps.map((trap, i) => <p key={i} className="mt-3"><Bilingual value={trap} mode={mode} /></p>)}
          </details>
        )}
        <div className={`flex flex-wrap gap-4 text-sm ${link}`}>
          <Link to={`${BASE}/lecons/${lessonId}`}>Leçon détaillée</Link>
          <Link to={`?format=revision&lecon=${lessonId}`}>Réviser cette fiche</Link>
          {skill && <Link to={`${BASE}/entrainement?mode=skill:${skill}`}>Quiz du sujet</Link>}
        </div>
      </article>
      <nav className="flex justify-between gap-2" aria-label="Parcourir les fiches">
        {prev && <Link className={softBtn} to={`?lecon=${prev.id}`}>‹ Précédente</Link>}
        {next && <Link className={`${primaryBtn} ml-auto`} to={`?lecon=${next.id}`}>Fiche suivante ›</Link>}
      </nav>
    </>
  );
}

function ReviewCards({ study, lessonId, visualOnly }: { study: Study; lessonId?: string; visualOnly: boolean }) {
  const deck = useDeck(study.certId);
  const [run, setRun] = useState(0);
  if (study.isPending || deck.isPending) return <Loading />;
  if (!study.index || !deck.data) return <Notice tone="error">Impossible de charger les cartes.</Notice>;
  const lesson = study.index.lessons.find((l) => l.id === lessonId);
  const selected = deck.data.filter((c) => (!lesson || c.lessonId === lesson.id) && (!visualOnly || c.kind === 'visual'));
  const now = Date.now();
  const session = pickSession({ deck: selected, states: study.cardStates, now });
  const due = selected.filter((c) => {
    const s = study.cardStates.get(c.id);
    return s !== undefined && isDue(s.dueAt, now);
  }).length;
  const fresh = session.filter((c) => !study.cardStates.has(c.id)).length;
  const nextHref = lesson?.practiceSkill ? `${BASE}/entrainement?mode=skill:${lesson.practiceSkill}` : `${BASE}/entrainement?mode=weak`;

  return (
    <div className="space-y-4">
      <p className={`rounded-2xl bg-neutral-100 px-4 py-3 text-sm dark:bg-neutral-800/60 ${muted}`}>
        {due} due(s), {fresh} nouvelle(s) sur {selected.length} cartes. Session de 10 min, {SESSION_CARD_LIMIT} cartes au plus.
      </p>
      {session.length === 0 ? (
        <div className={`${card} space-y-3 p-5`}>
          <p>{selected.length ? 'Aucune carte prévue pour le moment. Tu peux toujours relire les fiches.' : 'Aucune carte de ce type pour cette sélection.'}</p>
          <Link to={nextHref} className={primaryBtn}>
            🎯 S'entraîner
          </Link>
        </div>
      ) : (
        <FlashcardSession
          key={`${lesson?.id ?? 'all'}:${visualOnly}:${run}`}
          cards={session}
          mode={study.settings.contentMode}
          onReview={(c, rating) => saveCardState(study.certId, c.id, applyReview(study.cardStates.get(c.id), rating, Date.now()))}
          nextHref={nextHref}
          onRestart={() => setRun((r) => r + 1)}
        />
      )}
    </div>
  );
}

function useClock(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function FlashcardSession({
  cards: initial,
  mode,
  onReview,
  nextHref,
  onRestart,
}: {
  cards: DeckCard[];
  mode: ContentMode;
  onReview: (card: DeckCard, rating: Rating) => void;
  nextHref: string;
  onRestart: () => void;
}) {
  // Session figée au démarrage : chaque révision modifie les états, la liste ne doit pas bouger.
  const [cards] = useState(initial);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const now = useClock(true);
  const remaining = Math.max(0, SESSION_SECONDS - Math.round((now - startedAt) / 1000));
  const current = cards[index];
  const finished = !current || remaining === 0;

  const rate = (rating: Rating) => {
    if (!current) return;
    onReview(current, rating);
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('button, a, select, input, textarea')) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && e.key >= '1' && e.key <= '4') {
        const r = RATINGS[Number(e.key) - 1];
        if (r) rate(r.value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (finished) {
    return (
      <div className={`${card} space-y-4 p-6 text-center`}>
        <p className="text-4xl">🎉</p>
        <p className="text-xl font-semibold">Session terminée</p>
        <p className={muted}>{index} carte(s) révisée(s).</p>
        <div className="grid gap-2">
          <Link to={nextHref} className={primaryBtn}>
            🎯 Enchaîner sur des questions
          </Link>
          <button type="button" className={softBtn} onClick={onRestart}>
            Nouvelle session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`flex items-center justify-between text-sm ${muted}`}>
        <span>
          Carte {index + 1} / {cards.length}
        </span>
        <span className="font-mono" aria-label="Temps restant">
          ⏱ {fmtClock(remaining)}
        </span>
      </div>
      <div className={`${card} min-h-56 space-y-4 p-5`}>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">{KIND[current.kind]}</p>
        <p className="text-lg font-semibold">
          <Bilingual value={current.front} mode={mode} />
        </p>
        {current.visual && (
          <>
            <p className={`text-sm ${muted}`}>Retrouve les repères de ce récap.</p>
            <RecapDiagram key={`${current.id}:${revealed}`} visual={current.visual} mode={mode} masked={!revealed} />
          </>
        )}
        {revealed && (
          <div className="space-y-3 border-t border-neutral-100 pt-4 dark:border-neutral-800" aria-live="polite">
            {!current.visual && <Bilingual value={current.back} mode={mode} />}
            <Link to={`${BASE}/lecons/${current.lessonId}`} className={`block text-sm ${link}`}>
              Revoir la leçon
            </Link>
          </div>
        )}
      </div>
      {revealed ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RATINGS.map((r) => (
            <button key={r.value} type="button" className={`${r.className} h-14`} onClick={() => rate(r.value)}>
              {r.label}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className={`${primaryBtn} h-14 w-full`} onClick={() => setRevealed(true)}>
          Retourner la carte
        </button>
      )}
    </div>
  );
}
