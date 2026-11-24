import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { JAM_BY_ID, LEVEL_OF, MODE_BY_ID, TECHNIQUES, TECHNIQUE_BY_ID, WORKSHOPS, WORKSHOP_BY_ID, modeSpelling, type NoteNames } from '@perso/shared';
import { today, useAddLog, useProfile, useRecentLog, useStats } from './api';
import { DemoBlock } from './Demo';
import { BASE, BackLink, ErrorBanner, Tag, card, levelLabel, primaryBtn, softBtn, styleLabel, tagLabel } from './ui';

export function AtelierList() {
  const stats = useStats().data ?? [];
  const done = (id: string) => stats.some((s) => s.kind === 'atelier' && s.ref === id);
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold text-neutral-500">Tes morceaux, autrement</h2>
        {WORKSHOPS.map((w) => (
          <Link key={w.id} to={`${BASE}/atelier/${w.id}`} className={`${card} flex items-center gap-3 p-4 active:scale-[0.99]`}>
            <span className="text-3xl">🎼</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{w.title}</p>
              <p className="text-xs text-neutral-500">{w.subtitle}</p>
            </div>
            {done(w.id) && <Tag tone="green">✓</Tag>}
          </Link>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold text-neutral-500">Techniques</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {TECHNIQUES.map((t) => (
            <Link key={t.id} to={`${BASE}/atelier/${t.id}`} className={`${card} block p-4 active:scale-[0.99]`}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{t.title}</p>
                {done(t.id) && <Tag tone="green">✓</Tag>}
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-neutral-500">{t.summary}</p>
              <p className="mt-2 flex flex-wrap gap-1.5">
                {t.style !== 'tous' && <Tag tone="amber">{styleLabel(t.style)}</Tag>}
                {t.tags.map((x) => (
                  <Tag key={x}>{tagLabel(x)}</Tag>
                ))}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/** "C'est travaillé" : journalise le temps passé sur la page (30 s à 30 min). */
function DoneButton({ refId }: { refId: string }) {
  const addLog = useAddLog();
  const log = useRecentLog().data ?? [];
  const opened = useRef(Date.now());
  useEffect(() => {
    opened.current = Date.now();
  }, [refId]);
  const doneToday = log.some((l) => l.kind === 'atelier' && l.ref === refId && l.day === today());
  return (
    <button
      className={`${doneToday ? softBtn : primaryBtn} w-full`}
      disabled={doneToday || addLog.isPending}
      onClick={() => addLog.mutate({ kind: 'atelier', ref: refId, duration_s: Math.min(1800, Math.max(30, (Date.now() - opened.current) / 1000)) })}
    >
      {doneToday ? '✓ Travaillé aujourd’hui' : 'C’est travaillé'}
    </button>
  );
}

export function AtelierDetail() {
  const { id = '' } = useParams();
  const names: NoteNames = useProfile().data?.note_names ?? 'solfege';
  const tech = TECHNIQUE_BY_ID[id];
  const ws = WORKSHOP_BY_ID[id];

  if (tech) {
    const jam = tech.jam ? JAM_BY_ID[tech.jam] : undefined;
    const mode = jam ? MODE_BY_ID[jam.mode] : undefined;
    return (
      <div className="space-y-4">
        <BackLink to={`${BASE}/atelier`} label="Atelier" />
        <div>
          <h2 className="text-xl font-bold">{tech.title}</h2>
          <p className="mt-1 text-xs text-neutral-500">{LEVEL_OF[`atelier:${tech.id}`] ? `Niveau ${LEVEL_OF[`atelier:${tech.id}`]} du parcours` : levelLabel(tech.level)}</p>
        </div>
        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{tech.summary}</p>
        <DemoBlock demo={tech.demo} names={names} spelling={mode ? modeSpelling(mode, mode.root) : undefined} />
        <section className={`${card} p-4`}>
          <h3 className="mb-2 font-semibold">Pas à pas</h3>
          <ol className="space-y-2 text-sm leading-relaxed">
            {tech.steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="rounded-3xl bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/50 dark:text-amber-100">
          <p className="font-semibold">🎯 Défi</p>
          <p className="mt-1 leading-relaxed">{tech.challenge}</p>
        </section>
        {jam && (
          <Link to={`${BASE}/jam/${jam.id}`} className={`${softBtn} w-full`}>
            Le mettre en pratique : {jam.title} ›
          </Link>
        )}
        <DoneButton refId={tech.id} />
      </div>
    );
  }

  if (ws) {
    const mode = MODE_BY_ID[ws.mode]!;
    const spelling = modeSpelling(mode, mode.root);
    return (
      <div className="space-y-4">
        <BackLink to={`${BASE}/atelier`} label="Atelier" />
        <div>
          <h2 className="text-xl font-bold">{ws.title}</h2>
          <p className="mt-1 text-sm text-neutral-500">{ws.subtitle}</p>
        </div>
        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          Tu connais déjà le morceau d’oreille : ici, on ne le réapprend pas, on lui ajoute des couches. Une étape par séance suffit.
        </p>
        {ws.steps.map((s, i) => {
          const t = s.technique ? TECHNIQUE_BY_ID[s.technique] : undefined;
          const j = s.jam ? JAM_BY_ID[s.jam] : undefined;
          return (
            <section key={i} className={`${card} space-y-3 p-4`}>
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-600 text-sm font-bold text-white dark:bg-amber-500 dark:text-neutral-950">{i + 1}</span>
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{s.text}</p>
                </div>
              </div>
              {s.demo && <DemoBlock demo={s.demo} names={names} spelling={spelling} compact />}
              {(t || j) && (
                <div className="flex flex-wrap gap-2">
                  {t && (
                    <Link to={`${BASE}/atelier/${t.id}`} className="rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold dark:bg-neutral-800">
                      Technique : {t.title} ›
                    </Link>
                  )}
                  {j && (
                    <Link to={`${BASE}/jam/${j.id}`} className="rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold dark:bg-neutral-800">
                      Jam : {j.title} ›
                    </Link>
                  )}
                </div>
              )}
            </section>
          );
        })}
        <DoneButton refId={ws.id} />
      </div>
    );
  }

  return <ErrorBanner error="Atelier introuvable." />;
}
