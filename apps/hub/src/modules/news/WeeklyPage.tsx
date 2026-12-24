import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { lastCompleteNewsWeek } from '@perso/shared';
import { useRefreshNews, useWeeklyDigests, useWeeklyState } from './api';
import { card, ErrorBanner, fmtDay, input, Skeleton, softBtn } from './ui';
import { SourceHealth } from './SourceHealth';

export function WeeklyPage() {
  const editions = useWeeklyDigests();
  const state = useWeeklyState();
  const refresh = useRefreshNews(true);
  const [params, setParams] = useSearchParams();
  const [now, setNow] = useState(Date.now());
  const attempted = useRef('');
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const target = lastCompleteNewsWeek(new Date(now));
  const latest = editions.data?.[0];
  const selected = params.get('semaine');
  const digest = selected ? editions.data?.find((d) => d.week_start === selected) : latest;
  const current = latest?.week_start === target.start;
  const busy = refresh.isPending || (!!state.data?.run_id && now - Date.parse(state.data.started_at) < 300_000);
  const ready = editions.isSuccess && state.isSuccess && !current && !busy;
  const mutate = refresh.mutate;
  useEffect(() => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(now));
    if (!ready || hour < 7 || !navigator.onLine || attempted.current === target.start) return;
    attempted.current = target.start;
    mutate();
  }, [ready, now, target.start, mutate]);

  return <div className="space-y-5">
    <section className={`${card} space-y-3 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">Le récap hebdomadaire</p>
          <h2 className="mt-1 text-xl font-bold">L’essentiel de l’IA, en quelques minutes</h2></div>
        <button type="button" disabled={busy} onClick={() => refresh.mutate()} className={`${softBtn} min-h-11`}>{busy ? 'Préparation…' : 'Actualiser'}</button>
      </div>
      <p className="text-sm leading-relaxed text-neutral-500">Chaque lundi dès 7 h, heure de Paris : les nouveautés de la semaine précédente, regroupées par annonce et reliées aux articles consultés.</p>
      <p role="status" className="text-xs text-neutral-500">{busy ? 'Le bulletin est en préparation. Le dernier reste consultable.' : current ? 'Dernière semaine complète disponible.' : `Édition attendue : du ${fmtDay(target.start)} au ${fmtDay(target.end)}.`}</p>
      <ErrorBanner error={refresh.error} />
      <ErrorBanner error={state.error} />
      {!busy && !current && state.data?.last_error && <p role="status" className="text-sm text-amber-700 dark:text-amber-300">{state.data.last_error}</p>}
      {refresh.data?.status === 'cooldown' && refresh.data.day === target.start && !current && !busy && <p role="status" className="text-sm text-neutral-500">Nouvel essai possible deux minutes après la dernière tentative.</p>}
    </section>
    <ErrorBanner error={editions.error} />
    {editions.isPending ? <Skeleton h="h-64" /> : <>
      {!!editions.data?.length && <label className="block text-sm font-medium">Parcourir les semaines
        <select className={`${input} mt-2`} value={selected ?? ''} onChange={(e) => setParams((previous) => {
          const next = new URLSearchParams(previous);
          if (e.target.value) next.set('semaine', e.target.value); else next.delete('semaine');
          return next;
        })}>
          <option value="">Dernier bulletin</option>
          {editions.data.map((d) => <option key={d.id} value={d.week_start}>{fmtDay(d.week_start)} — {fmtDay(d.week_end)}</option>)}
        </select>
      </label>}
      {digest ? <>
        <section className={`${card} space-y-3 p-5`}>
          <h2 className="text-lg font-bold">Du {fmtDay(digest.week_start)} au {fmtDay(digest.week_end)}</h2>
          <p className="text-xs text-neutral-500">{digest.stories.length} nouveautés · {digest.article_count} articles collectés · {digest.source_count} sources</p>
          <h3 className="text-sm font-semibold">À retenir</h3>
          <p className="whitespace-pre-line text-sm leading-relaxed">{digest.summary}</p>
          <p className="text-xs leading-relaxed text-neutral-500">{digest.model.startsWith('rss:') ? 'Synthèse IA indisponible : extraits des sources, dans leur langue d’origine. Le regroupement est limité aux titres très proches.' : 'Synthèse en français à partir des titres et extraits disponibles. Les articles complets ne sont pas analysés.'}</p>
        </section>
        {digest.stories.map((story, index) => <article key={`${digest.id}:${index}`} className={`${card} space-y-3 p-5`}>
          <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">{story.category}</span><span className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">{story.availability}</span></div>
          <h3 className="text-lg font-bold leading-snug">{index + 1}. {story.title}</h3>
          <p className="text-sm leading-relaxed">{story.summary}</p>
          {story.impact && <p className="rounded-2xl bg-indigo-50 p-3 text-sm text-indigo-950 dark:bg-indigo-950/40 dark:text-indigo-100"><strong>Pourquoi c’est utile · </strong>{story.impact}</p>}
          <details className="border-t border-neutral-100 pt-3 text-sm dark:border-neutral-800" open>
            <summary className="cursor-pointer font-semibold">Articles sources ({story.sources.length})</summary>
            <ul className="mt-2 space-y-2">{story.sources.map((source) => <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="block rounded-lg py-2 text-indigo-700 hover:underline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300">{source.title} <span aria-hidden>↗</span><span className="sr-only"> (nouvel onglet)</span></a>
              <p className="text-xs text-neutral-500">{source.source} · {fmtDay(source.published_at.slice(0, 10))} · extrait consulté</p>
            </li>)}</ul>
          </details>
        </article>)}
      </> : !editions.error && <div className={`${card} space-y-3 p-8 text-center`}>
        <h2 className="font-semibold">{selected ? 'Ce bulletin n’est plus disponible.' : 'Le premier récap arrive ici'}</h2>
        <p className="text-sm text-neutral-500">La collecte quotidienne alimente le bulletin hebdomadaire. Aucun bulletin vide n’est publié si les articles de la semaine manquent.</p>
        {selected && <button className={softBtn} onClick={() => setParams({})}>Dernier bulletin</button>}
        <Link to="/veille/quotidien" className="block min-h-11 py-3 text-sm font-semibold text-indigo-600 dark:text-indigo-300">Consulter les éditions quotidiennes →</Link>
      </div>}
    </>}
    <SourceHealth />
  </div>;
}
