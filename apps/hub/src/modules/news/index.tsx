import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { useEffect, useState } from 'react';
import { ArchivePage, BASE, DayPage, StarredPage, TodayPage } from './pages';
import { SettingsPage } from './SettingsPage';
import { WeeklyPage } from './WeeklyPage';
import { useDailyNews } from './api';
import { ErrorBanner, softBtn } from './ui';

// Chemins absolus : sous "veille/*", un lien relatif se résout depuis l'URL
// courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Semaine', icon: '✨', end: true },
  { to: `${BASE}/quotidien`, label: 'Jour', icon: '📰' },
  { to: `${BASE}/archives`, label: 'Archives', icon: '🗂️' },
  { to: `${BASE}/favoris`, label: 'Favoris', icon: '★' },
  { to: `${BASE}/reglages`, label: 'Réglages', icon: '⚙️' },
];

export default function NewsModule() {
  const location = useLocation();
  const weekly = location.pathname === BASE || location.pathname === `${BASE}/`;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const { latest, state, refresh, busy, current, day } = useDailyNews(now);
  const status = refresh.data?.day === day && now - refresh.submittedAt < 120_000 ? refresh.data.status : undefined;
  const message = busy ? 'Préparation en cours…'
    : current ? 'Édition du jour disponible'
    : status === 'cooldown' ? 'Nouvel essai possible dans deux minutes'
    : status === 'busy' ? 'Édition en préparation'
    : 'Édition du jour en attente';
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Veille IA</h1>
          <p className="mt-1 text-xs text-neutral-500">Le récap de la semaine et le fil quotidien</p>
        </div>
        {!weekly && <button type="button" onClick={() => refresh.mutate()} disabled={busy}
          className={`${softBtn} min-h-11 focus-visible:outline-2 focus-visible:outline-indigo-500`}>
          <span aria-hidden="true" className={busy ? 'animate-spin' : ''}>↻</span>
          {busy ? 'Actualisation…' : 'Actualiser'}
        </button>}
      </header>
      {!weekly && <p role="status" className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
        <span aria-hidden className={`size-2 rounded-full ${busy ? 'animate-pulse bg-amber-500' : current ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
        {message}
      </p>}
      {!weekly && !current && <ErrorBanner error={refresh.error} />}
      {!weekly && state.error && <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">Suivi de la synchronisation indisponible.</p>}
      {!weekly && state.data?.last_error && !busy && !current && <p role="status" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{state.data.last_error}</p>}
      <nav aria-label="Vues de la veille IA" className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 bg-neutral-50/95 px-4 py-2 backdrop-blur dark:bg-neutral-950/95">
        <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
          {tabs.map((t) => {
            const isActive = t.end ? weekly : location.pathname.startsWith(t.to) || (t.to.endsWith('/quotidien') && location.pathname.startsWith(`${BASE}/jour/`));
            return <Link
              key={t.to}
              to={{ pathname: t.to, search: location.search }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs transition focus-visible:outline-2 focus-visible:outline-indigo-500 sm:text-sm ${isActive ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
            >
              <span aria-hidden="true" className="hidden sm:inline">{t.icon}</span>
              {t.label}
            </Link>;
          })}
        </div>
      </nav>

      <Routes>
        <Route index element={<WeeklyPage />} />
        <Route path="quotidien" element={<TodayPage latest={latest} />} />
        <Route path="archives" element={<ArchivePage />} />
        <Route path="jour/:day" element={<DayPage />} />
        <Route path="favoris" element={<StarredPage />} />
        <Route path="reglages" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to={BASE} replace />} />
      </Routes>
    </div>
  );
}
