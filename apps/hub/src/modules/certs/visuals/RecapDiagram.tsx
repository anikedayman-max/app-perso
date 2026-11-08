import { useId, useState } from 'react';
import { labelText, recapGroups, type ContentMode, type RecapVisual } from '@perso/certs-content';
import { Bilingual, LabelText, muted } from '../ui';

/**
 * Récap visuel compact (pur React, sans Mermaid) : 2 à 5 repères numérotés,
 * détail au toucher. `masked` cache les contenus pour le rappel actif
 * (leçon en mode test, carte visuelle avant retournement).
 */
export function RecapDiagram({ visual, mode, masked = false }: { visual: RecapVisual; mode: ContentMode; masked?: boolean }) {
  const prefix = useId();
  const [selected, setSelected] = useState<number | null>(null);

  if (visual.kind === 'matrix') {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {visual.rows.map((row, index) => (
            <section key={index} className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
              <h3 className="mb-3 flex items-start gap-3 font-semibold">
                <span className="mt-0.5 text-xs tabular-nums text-violet-600 dark:text-violet-400">{String(index + 1).padStart(2, '0')}</span>
                <LabelText value={row.label} mode={mode} />
              </h3>
              <dl className="space-y-3 text-sm">
                {row.cells.map((cell, c) => {
                  const column = visual.columns[c];
                  return (
                    <div key={c} className="space-y-1 border-t border-neutral-100 pt-2 dark:border-neutral-800">
                      <dt className={`font-medium ${muted}`}>{column && <LabelText value={column} mode={mode} />}</dt>
                      <dd className="leading-relaxed [overflow-wrap:anywhere]">
                        {masked ? <span className={muted}>? à retrouver</span> : <LabelText value={cell} mode={mode} />}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ))}
        </div>
        {!masked && (
          <p className={`text-sm leading-relaxed ${muted}`}>
            <Bilingual value={visual.caption} mode={mode} />
          </p>
        )}
      </div>
    );
  }

  const groups = recapGroups(visual);
  const active = selected === null || masked ? undefined : groups[selected];
  const related = active ? visual.edges.filter((e) => active.nodes.some((n) => n.id === e.from)) : [];
  const nodeLabel = (id: string) => {
    const n = visual.nodes.find((x) => x.id === id);
    return n ? labelText(n.label, mode) : id;
  };

  return (
    <div className="space-y-4">
      <ol className={`grid grid-cols-2 gap-3 ${groups.length === 3 ? 'lg:grid-cols-3' : ''} ${groups.length === 5 ? 'lg:grid-cols-5' : ''}`}>
        {groups.map((group, index) => (
          <li
            key={index}
            className={`flex min-w-0 flex-col rounded-2xl bg-white ring-1 transition dark:bg-neutral-900 ${
              selected === index && !masked ? 'ring-2 ring-violet-500' : 'ring-black/5 dark:ring-white/10'
            } ${groups.length % 2 === 1 ? 'last:col-span-2 lg:last:col-span-1' : ''}`}
          >
            <button
              type="button"
              disabled={masked}
              aria-expanded={!masked && selected === index}
              aria-controls={`${prefix}-detail`}
              onClick={() => setSelected(selected === index ? null : index)}
              className="flex min-h-24 flex-1 flex-col items-start gap-2 rounded-t-2xl p-4 text-left active:bg-neutral-50 disabled:cursor-default dark:active:bg-neutral-800"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold tabular-nums text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                {index + 1}
              </span>
              <span className="min-w-0 leading-snug font-semibold [overflow-wrap:anywhere]">
                {masked ? <span className={muted}>Repère {index + 1} ?</span> : <Bilingual value={group.title} mode={mode} />}
              </span>
            </button>
            {group.outgoing.length > 0 && (
              <div className={`flex flex-wrap items-center gap-1.5 border-t border-neutral-100 px-4 py-2 text-xs dark:border-neutral-800 ${muted}`}>
                <span aria-hidden>→</span>
                <span>mène à</span>
                {group.outgoing.map((to) => (
                  <span key={to} className="inline-flex size-5 items-center justify-center rounded-full ring-1 ring-neutral-300 font-semibold text-neutral-800 dark:ring-neutral-700 dark:text-neutral-200">
                    {to + 1}
                  </span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>

      {masked ? (
        <p className={`text-sm ${muted}`}>Retrouve de mémoire le contenu de chaque repère, puis révèle.</p>
      ) : (
        <>
          <div id={`${prefix}-detail`} aria-live="polite">
            {active ? (
              <section className="space-y-4 rounded-2xl bg-violet-50 p-4 dark:bg-violet-950/40">
                <h3 className="font-semibold">
                  <Bilingual value={active.title} mode={mode} />
                </h3>
                <dl className="grid gap-4 sm:grid-cols-2">
                  {active.nodes.map((node) => (
                    <div key={node.id} className="min-w-0 space-y-1">
                      <dt className="font-medium text-violet-700 dark:text-violet-300">
                        <LabelText value={node.label} mode={mode} />
                      </dt>
                      <dd className="text-sm leading-relaxed">
                        <Bilingual value={node.detail} mode={mode} />
                      </dd>
                    </div>
                  ))}
                </dl>
                {related.length > 0 && (
                  <ul className={`space-y-1.5 border-t border-violet-200 pt-3 text-sm dark:border-violet-900 ${muted}`}>
                    {related.map((edge, i) => (
                      <li key={i}>
                        ↗ {nodeLabel(edge.from)} → {nodeLabel(edge.to)}
                        {edge.label && <> · {labelText(edge.label, mode)}</>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : (
              <p className={`text-xs ${muted}`}>Touche un repère pour son détail.</p>
            )}
          </div>
          <div className="flex gap-3 rounded-2xl bg-neutral-100 p-4 text-sm leading-relaxed dark:bg-neutral-800/60">
            <span aria-hidden>💡</span>
            <Bilingual value={visual.caption} mode={mode} />
          </div>
        </>
      )}
    </div>
  );
}
