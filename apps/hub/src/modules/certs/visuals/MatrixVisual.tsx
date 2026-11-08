import { useState } from 'react';
import { labelText, type ContentMode, type Visual } from '@perso/certs-content';
import { ghostBtn } from '../ui';

type MatrixData = Extract<Visual, { kind: 'matrix' }>;

/** Tableau complet ; en mode rappel, chaque cellule se révèle au toucher. */
export function MatrixVisual({ visual, mode }: { visual: MatrixData; mode: ContentMode }) {
  const [recall, setRecall] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());

  return (
    <figure className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-medium">{labelText(visual.caption, mode)}</figcaption>
        {visual.recall && (
          <button
            type="button"
            aria-pressed={recall}
            className={ghostBtn}
            onClick={() => {
              setRecall((on) => !on);
              setRevealed(new Set());
            }}
          >
            {recall ? '👁 Tout afficher' : '🙈 Mode rappel'}
          </button>
        )}
      </div>
      <div className="overflow-x-auto rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
        <table className="w-full min-w-[28rem] text-sm">
          <thead className="bg-neutral-100 text-left dark:bg-neutral-800">
            <tr>
              <th scope="col" className="px-3 py-2" />
              {visual.columns.map((c, i) => (
                <th key={i} scope="col" className="px-3 py-2 font-medium">
                  {labelText(c, mode)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 bg-white dark:divide-neutral-800 dark:bg-neutral-900">
            {visual.rows.map((row, r) => (
              <tr key={r}>
                <th scope="row" className="px-3 py-2 text-left align-top font-medium">
                  {labelText(row.label, mode)}
                </th>
                {row.cells.map((cell, c) => {
                  const key = `${r}:${c}`;
                  const hidden = recall && !revealed.has(key);
                  return (
                    <td key={c} className="px-3 py-2 align-top">
                      {hidden ? (
                        <button
                          type="button"
                          aria-label="Valeur masquée, toucher pour révéler"
                          onClick={() => setRevealed((s) => new Set(s).add(key))}
                          className="rounded-lg bg-neutral-100 px-3 py-1 dark:bg-neutral-800"
                        >
                          ?
                        </button>
                      ) : (
                        labelText(cell, mode)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
