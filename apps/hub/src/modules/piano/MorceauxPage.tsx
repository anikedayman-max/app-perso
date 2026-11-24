import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { JAM_BY_ID, LEVEL_OF, MODE_BY_ID, PIECES, PIECE_BY_ID, STYLES, TECHNIQUE_BY_ID, WORKSHOP_BY_ID, youtubeSearch, type PianoStyle } from '@perso/shared';
import { today, useAddLog, useRecentLog, useStats } from './api';
import { BASE, BackLink, ErrorBanner, Tag, card, chip, primaryBtn, softBtn, styleLabel } from './ui';

export function MorceauxList() {
  const stats = useStats().data ?? [];
  const [style, setStyle] = useState<PianoStyle | 'tous'>('tous');
  const worked = (id: string) => stats.some((s) => s.kind === 'morceau' && s.ref === id);

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300`}>
        <p>
          <span className="font-semibold text-neutral-900 dark:text-neutral-100">Des morceaux célèbres à repiquer d’oreille.</span> Pour chacun : quoi écouter, comment s’y prendre, et les exercices de l’app qui y préparent. Les vidéos s’ouvrent sur YouTube.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={chip(style === 'tous')} onClick={() => setStyle('tous')}>
          Tout
        </button>
        {STYLES.map((s) => (
          <button key={s} className={chip(style === s)} onClick={() => setStyle(s)}>
            {styleLabel(s)}
          </button>
        ))}
      </div>
      {STYLES.filter((s) => style === 'tous' || s === style).map((s) => {
        const list = PIECES.filter((p) => p.style === s).sort((a, b) => a.level - b.level);
        return (
          <section key={s} className={`${card} overflow-hidden`}>
            <h2 className="border-b border-neutral-100 px-4 py-3 font-semibold dark:border-neutral-800">{styleLabel(s)}</h2>
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {list.map((p) => {
                const lvl = LEVEL_OF[`morceau:${p.id}`];
                return (
                  <li key={p.id}>
                    <Link to={`${BASE}/morceaux/${p.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{p.title}</p>
                        <p className="truncate text-xs text-neutral-500">{p.artist}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-xs text-amber-600">{'●'.repeat(p.level)}</span>
                        {worked(p.id) ? <Tag tone="green">✓</Tag> : lvl ? <Tag>Niv. {lvl}</Tag> : null}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function MorceauDetail() {
  const { id = '' } = useParams();
  const p = PIECE_BY_ID[id];
  const addLog = useAddLog();
  const recent = useRecentLog().data ?? [];
  const opened = useRef(Date.now());
  useEffect(() => {
    opened.current = Date.now();
  }, [id]);

  if (!p) return <ErrorBanner error="Morceau introuvable." />;
  const doneToday = recent.some((l) => l.kind === 'morceau' && l.ref === p.id && l.day === today());
  const lvl = LEVEL_OF[`morceau:${p.id}`];
  const mode = p.mode ? MODE_BY_ID[p.mode] : undefined;
  const jam = p.jam ? JAM_BY_ID[p.jam] : undefined;
  const ws = p.workshop ? WORKSHOP_BY_ID[p.workshop] : undefined;

  return (
    <div className="space-y-4">
      <BackLink to={`${BASE}/morceaux`} label="Morceaux" />
      <div>
        <h2 className="text-xl font-bold leading-tight">{p.title}</h2>
        <p className="mt-1 text-sm text-neutral-500">{p.artist}</p>
        <p className="mt-2 flex flex-wrap gap-1.5">
          <Tag tone="amber">{styleLabel(p.style)}</Tag>
          {mode && <Tag>{mode.name}</Tag>}
          {lvl && <Tag tone="indigo">Niveau {lvl} du parcours</Tag>}
        </p>
        <p className="mt-2 text-xs text-neutral-500">{p.context}</p>
      </div>

      <p className="text-sm leading-relaxed">{p.why}</p>

      <div className="grid grid-cols-2 gap-2">
        <a href={youtubeSearch(p.query)} target="_blank" rel="noreferrer" className={softBtn}>
          ▶ Écouter
        </a>
        <a href={youtubeSearch(p.query, true)} target="_blank" rel="noreferrer" className={softBtn}>
          🎹 Tutoriel
        </a>
      </div>

      <section className={`${card} p-4`}>
        <h3 className="mb-2 font-semibold">👂 À repérer en écoutant</h3>
        <ul className="space-y-2 text-sm leading-relaxed">
          {p.listen.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-amber-500">•</span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} p-4`}>
        <h3 className="mb-2 font-semibold">Comment t’y prendre</h3>
        <ol className="space-y-2 text-sm leading-relaxed">
          {p.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </section>

      {(ws || jam || p.techniques?.length) && (
        <section className="space-y-2">
          <h3 className="px-1 text-sm font-semibold text-neutral-500">Dans l’app, pour t’y préparer</h3>
          <div className="flex flex-wrap gap-2">
            {ws && (
              <Link to={`${BASE}/atelier/${ws.id}`} className="rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                Atelier : {ws.title} ›
              </Link>
            )}
            {p.techniques?.map((t) => (
              <Link key={t} to={`${BASE}/atelier/${t}`} className="rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold dark:bg-neutral-800">
                {TECHNIQUE_BY_ID[t]!.title} ›
              </Link>
            ))}
            {jam && (
              <Link to={`${BASE}/jam/${jam.id}`} className="rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold dark:bg-neutral-800">
                Jam : {jam.title} ›
              </Link>
            )}
          </div>
        </section>
      )}

      <button
        className={`${doneToday ? softBtn : primaryBtn} w-full`}
        disabled={doneToday || addLog.isPending}
        onClick={() => addLog.mutate({ kind: 'morceau', ref: p.id, duration_s: Math.min(3600, Math.max(60, (Date.now() - opened.current) / 1000)) })}
      >
        {doneToday ? '✓ Travaillé aujourd’hui' : 'Je l’ai travaillé'}
      </button>
    </div>
  );
}
