import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { labelText, toMermaid, type ContentMode, type GraphVisual as GraphData, type Localized } from '@perso/certs-content';
import { ghostBtn, muted } from '../ui';

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');
function subscribeDark(onChange: () => void) {
  const media = darkQuery();
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

// Le hub suit le thème du système (Tailwind dark:) : mêmes teintes ici.
const THEMES = {
  light: { background: '#ffffff', mainBkg: '#f5f3ff', primaryColor: '#f5f3ff', primaryTextColor: '#171717', primaryBorderColor: '#7c3aed', nodeBorder: '#7c3aed', lineColor: '#737373', textColor: '#171717', clusterBkg: '#fafafa', clusterBorder: '#e5e5e5', edgeLabelBackground: '#ffffff' },
  dark: { background: '#171717', mainBkg: '#2e1065', primaryColor: '#2e1065', primaryTextColor: '#f5f5f5', primaryBorderColor: '#a78bfa', nodeBorder: '#a78bfa', lineColor: '#a3a3a3', textColor: '#f5f5f5', clusterBkg: '#262626', clusterBorder: '#404040', edgeLabelBackground: '#171717' },
};

/** Mermaid donne à chaque nœud un id du type "…flowchart-<nodeId>-<n>". */
function nodeIdOf(el: Element): string | undefined {
  return el.getAttribute('data-id') ?? el.id.match(/flowchart-(.+)-\d+$/)?.[1];
}

function Detail({ text, mode }: { text: Localized; mode: ContentMode }) {
  if (mode !== 'bilingual') return <span lang={mode}>{text[mode]}</span>;
  return (
    <span className="grid gap-1">
      <span lang="fr">{text.fr}</span>
      <span lang="en" className={muted}>
        {text.en}
      </span>
    </span>
  );
}

/**
 * Schéma détaillé. Mermaid (lourd) n'est chargé qu'ici, à la demande : le
 * récap par défaut de la leçon est en pur React.
 */
export function GraphVisual({ visual, mode }: { visual: GraphData; mode: ContentMode }) {
  const dark = useSyncExternalStore(subscribeDark, () => darkQuery().matches, () => false);
  const [recall, setRecall] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const container = useRef<HTMLDivElement>(null);
  const renderId = `mmd${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  useEffect(() => {
    let cancelled = false;
    const nodes = new Map(visual.nodes.map((n) => [n.id, n]));
    (async () => {
      try {
        const { default: mermaid } = await import('mermaid');
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: { ...THEMES[dark ? 'dark' : 'light'], fontFamily: getComputedStyle(document.body).fontFamily, fontSize: '14px' },
          flowchart: { htmlLabels: true, useMaxWidth: false },
        });
        const source = toMermaid(visual, mode, { hidden: recall ? hidden : undefined });
        const { svg } = await mermaid.render(`${renderId}-${dark ? 'd' : 'l'}`, source);
        if (cancelled || !container.current) return;
        container.current.innerHTML = svg;
        for (const el of container.current.querySelectorAll<SVGGElement>('g.node')) {
          const id = nodeIdOf(el);
          const node = id ? nodes.get(id) : undefined;
          if (!id || !node) continue;
          const isHidden = recall && hidden.has(id);
          el.setAttribute('tabindex', '0');
          el.setAttribute('role', 'button');
          el.setAttribute('aria-label', isHidden ? 'Nœud masqué' : labelText(node.label, mode));
          el.style.cursor = 'pointer';
          const activate = () => {
            setSelected(id);
            if (isHidden)
              setHidden((current) => {
                const next = new Set(current);
                next.delete(id);
                return next;
              });
          };
          el.addEventListener('click', activate);
          el.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            activate();
          });
        }
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visual, mode, recall, hidden, dark, renderId]);

  const selectedNode = visual.nodes.find((n) => n.id === selected);
  const nodeName = (id: string) => {
    const node = visual.nodes.find((n) => n.id === id);
    return node ? labelText(node.label, mode) : id;
  };

  return (
    <figure className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-medium">
          <Detail text={visual.caption} mode={mode} />
        </figcaption>
        {visual.recall && (
          <div className="flex items-center gap-1">
            {recall && hidden.size > 0 && (
              <button type="button" className={ghostBtn} onClick={() => setHidden(new Set())}>
                Tout révéler
              </button>
            )}
            <button
              type="button"
              aria-pressed={recall}
              className={ghostBtn}
              onClick={() => {
                setHidden(new Set(recall ? [] : visual.nodes.map((n) => n.id)));
                setRecall((on) => !on);
                setSelected(null);
              }}
            >
              {recall ? '👁 Normal' : '🙈 Mode rappel'}
            </button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white p-4 ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
        {status === 'loading' && <p className={`text-sm ${muted}`}>Chargement du schéma…</p>}
        {status === 'error' && <p className="text-sm text-red-600">Schéma indisponible : la version texte est ci-dessous.</p>}
        <div ref={container} className="flex min-w-fit justify-center [&_svg]:h-auto [&_svg]:max-w-none" />
      </div>

      <div role="status" aria-live="polite" className="min-h-12 rounded-2xl bg-neutral-100 px-4 py-3 text-sm dark:bg-neutral-800/60">
        {selectedNode ? (
          <>
            <p className="font-medium">{labelText(selectedNode.label, mode)}</p>
            <Detail text={selectedNode.detail} mode={mode} />
          </>
        ) : (
          <span className={muted}>{recall ? 'Touche un « ? » pour le révéler.' : 'Touche un nœud pour son explication.'}</span>
        )}
      </div>

      <details open={status === 'error'} className="text-sm">
        <summary className={`min-h-11 cursor-pointer ${muted}`}>Version texte</summary>
        <ul className="mt-2 space-y-1.5">
          {visual.nodes.map((n) => (
            <li key={n.id}>
              <span className="font-medium">{labelText(n.label, mode)}</span> -- <Detail text={n.detail} mode={mode} />
            </li>
          ))}
          {visual.edges.map((e, i) => (
            <li key={`edge-${i}`} className={muted}>
              {nodeName(e.from)} → {nodeName(e.to)}
              {e.label ? ` (${labelText(e.label, mode)})` : ''}
            </li>
          ))}
        </ul>
      </details>
    </figure>
  );
}
