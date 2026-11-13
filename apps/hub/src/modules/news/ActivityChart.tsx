import { Link, useSearchParams } from 'react-router';
import { today, useDigests } from './api';
import { activitySeries } from './view';
import { ErrorBanner, Skeleton, card, fmtDay } from './ui';

const shortDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function ActivityChart({ selectedDay }: { selectedDay?: string }) {
  const digests = useDigests();
  const [params, setParams] = useSearchParams();
  const days = params.get('period') === '30' ? 30 : 14;
  // Keep older editions in view when arriving from an archive link.
  const validDay = selectedDay && /^\d{4}-\d{2}-\d{2}$/.test(selectedDay) && Number.isFinite(Date.parse(`${selectedDay}T12:00:00Z`));
  const end = validDay && selectedDay < today() ? selectedDay : today();
  const series = activitySeries(digests.data ?? [], end, days);
  const max = Math.max(1, ...series.map((s) => s.count));
  const total = series.reduce((sum, s) => sum + s.count, 0);
  const editions = series.filter((s) => s.available).length;
  return <section className={`${card} p-4 sm:p-5`} aria-label="Activité de la veille">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-sm font-semibold">Le rythme de ta veille</h2><p className="mt-1 text-xs text-neutral-500">{total} articles · {editions} édition{editions > 1 ? 's' : ''} sur {days} jours</p></div>
      <div className="flex gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800" role="group" aria-label="Période du graphique">{[14, 30].map((n) => <button key={n} type="button" aria-pressed={days === n} onClick={() => setParams((prev) => { const next = new URLSearchParams(prev); next.set('period', String(n)); return next; }, { replace: true })} className={`min-h-9 rounded-lg px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-indigo-500 ${days === n ? 'bg-white shadow-sm dark:bg-neutral-700' : 'text-neutral-500'}`}>{n} j</button>)}</div>
    </div>
    {digests.isPending ? <div className="mt-5"><Skeleton h="h-32" /></div> : digests.error ? <div className="mt-4"><ErrorBanner error={digests.error} /></div> : <>
      <div className="relative mt-5">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-3 flex h-28 flex-col justify-between"><div className="border-t border-dashed border-neutral-200 dark:border-neutral-800" /><div className="border-t border-dashed border-neutral-200 dark:border-neutral-800" /><div className="border-t border-neutral-200 dark:border-neutral-700" /></div>
        <ol className="relative flex gap-1 sm:gap-2" aria-label={`Articles par jour sur les ${days} derniers jours`}>{series.map((s) => {
          const active = selectedDay === s.day;
          const description = `${fmtDay(s.day)} : ${s.available ? `${s.count} article${s.count > 1 ? 's' : ''}` : 'aucune édition'}`;
          const contents = <><span aria-hidden="true" className={`mb-1 text-[10px] font-semibold ${active ? 'text-indigo-700 dark:text-indigo-300' : 'text-neutral-400'}`}>{s.count || '·'}</span><span aria-hidden="true" className={`block w-full max-w-8 rounded-t-md transition group-hover:bg-indigo-400 ${s.available ? active ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-indigo-300 dark:bg-indigo-700' : 'border border-dashed border-neutral-300 dark:border-neutral-700'}`} style={{ height: `${s.count ? Math.max(6, (s.count / max) * 92) : 4}px` }} /><span aria-hidden="true" className={`mt-2 text-[9px] ${active ? 'font-bold text-indigo-700 dark:text-indigo-300' : 'text-neutral-400'}`}>{days === 14 || Number(s.day.slice(-2)) % 5 === 0 || s.day === end ? Number(s.day.slice(-2)) : '·'}</span></>;
          return <li key={s.day} className="min-w-0 flex-1">{s.available ? <Link to={{ pathname: `/veille/jour/${s.day}`, search: params.toString() }} aria-label={description} aria-current={active ? 'date' : undefined} title={description} className="group flex h-36 flex-col items-center justify-end rounded-md px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500">{contents}</Link> : <div aria-label={description} title={description} className="flex h-36 flex-col items-center justify-end px-0.5">{contents}</div>}</li>;
        })}</ol>
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-neutral-500"><span>{shortDate(series[0]!.day)}</span><span>{shortDate(end)}</span></div>
      <p className="mt-3 text-[11px] text-neutral-500">Touche une barre pour ouvrir l’édition. Pointillés : aucune édition disponible.</p>
    </>}
  </section>;
}
