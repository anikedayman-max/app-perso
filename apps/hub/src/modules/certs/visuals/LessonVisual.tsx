import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router';
import type { ContentMode, Visual } from '@perso/certs-content';
import { BASE, card, ghostBtn, muted, softBtn } from '../ui';
import { MatrixVisual } from './MatrixVisual';
import { RecapDiagram } from './RecapDiagram';

// Chunk séparé : Mermaid ne se télécharge qu'à l'ouverture du schéma détaillé.
const GraphVisual = lazy(() => import('./GraphVisual').then((m) => ({ default: m.GraphVisual })));

export function LessonVisual({ visual, mode, lessonId }: { visual: Visual; mode: ContentMode; lessonId: string }) {
  const [masked, setMasked] = useState(false);
  const [detailed, setDetailed] = useState(false);
  if (visual.kind === 'component') return null;

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-4 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-violet-600 dark:text-violet-400">🧭 Récap visuel</p>
            <p className={`text-xs ${muted}`}>L'essentiel de la leçon en quelques repères.</p>
          </div>
          <button type="button" aria-pressed={masked} className={softBtn} onClick={() => setMasked(!masked)}>
            {masked ? '👁 Révéler' : '🧠 Tester ma mémoire'}
          </button>
        </div>
        <RecapDiagram key={String(masked)} visual={visual} mode={mode} masked={masked} />
        <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
          <Link to={`${BASE}/cartes?lecon=${lessonId}&format=visuel`} className={ghostBtn}>
            🃏 Réviser en carte
          </Link>
          <button type="button" aria-expanded={detailed} className={ghostBtn} onClick={() => setDetailed(!detailed)}>
            {detailed ? 'Masquer le schéma détaillé' : 'Schéma détaillé'}
          </button>
        </div>
      </div>
      {detailed &&
        (visual.kind === 'matrix' ? (
          <MatrixVisual visual={visual} mode={mode} />
        ) : (
          <Suspense fallback={<p className={`text-sm ${muted}`}>Chargement du schéma…</p>}>
            <GraphVisual visual={visual} mode={mode} />
          </Suspense>
        ))}
    </div>
  );
}
