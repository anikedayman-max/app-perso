import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { ArchivePage, BASE, DayPage, StarredPage, TodayPage } from './pages';
import { SettingsPage } from './SettingsPage';
import { NEWS_ENDPOINT, useRefreshNews, useRefreshState } from './api';
import { ErrorBanner, softBtn } from './ui';

// Chemins absolus : sous "veille/*", un lien relatif se résout depuis l'URL
// courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Jour', icon: '📰', end: true },
  { to: `${BASE}/archives`, label: 'Archives', icon: '🗂️' },
  { to: `${BASE}/favoris`, label: 'Favoris', icon: '★' },
  { to: `${BASE}/reglages`, label: 'Réglages', icon: '⚙️' },
];

export default function NewsModule() {
  const location = useLocation();
  const refresh = useRefreshNews();
  const state = useRefreshState();
  const running = !!state.data?.run_id && Date.now() - Date.parse(state.data.started_at) < 5 * 60_000;
  const busy = refresh.isPending || running;
  const status = busy ? 'La nouvelle édition est en préparation. Tu peux continuer ta lecture.' : refresh.data?.status === 'updated' ? 'La nouvelle édition est prête.' : refresh.data?.status === 'busy' ? 'Une édition est déjà en préparation ; elle apparaîtra automatiquement.' : refresh.data?.status === 'current' ? 'L’édition du jour est à jour.' : null;
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3 pt-2">
        <div><h1 className="text-2xl font-bold tracking-tight">Veille IA<span className="text-indigo-500">.</span></h1><p className="mt-1 text-xs text-neutral-500 sm:text-sm">Ton briefing pour comprendre ce qui change.</p></div>
        <button type="button" onClick={() => refresh.mutate()} disabled={busy || !NEWS_ENDPOINT} className={`${softBtn} min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500`}><span aria-hidden="true" className={busy ? 'animate-spin' : ''}>↻</span>{busy ? 'Actualisation…' : 'Actualiser'}</button>
      </header>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-500"><span className="flex items-center gap-1.5"><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${busy ? 'animate-pulse bg-amber-500' : state.data?.last_error ? 'bg-amber-500' : state.data?.completed_at ? 'bg-emerald-500' : 'bg-neutral-400'}`} />À partir de 7 h (heure de Paris)</span><span>Vérification de l’écran chaque minute</span></div>
      {status && <p role="status" aria-live="polite" className="text-xs text-neutral-500">{status}</p>}
      <ErrorBanner error={refresh.error} />
      {state.data?.last_error && !busy && <p role="status" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{state.data.last_error}</p>}
      <nav aria-label="Vues de la veille IA" className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 bg-neutral-50/95 px-4 py-2 backdrop-blur dark:bg-neutral-950/95">
        <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
          {tabs.map((t) => {
            const isActive = t.end ? location.pathname === BASE || location.pathname.startsWith(`${BASE}/jour/`) : location.pathname.startsWith(t.to);
            return <Link
              key={t.to}
              to={{ pathname: t.to, search: location.search }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs transition focus-visible:outline-2 focus-visible:outline-indigo-500 sm:text-sm ${isActive ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}
            >
              <span aria-hidden="true">{t.icon}</span>
              {t.label}
            </Link>;
          })}
        </div>
      </nav>

      <Routes>
        <Route index element={<TodayPage />} />
        <Route path="archives" element={<ArchivePage />} />
        <Route path="jour/:day" element={<DayPage />} />
        <Route path="favoris" element={<StarredPage />} />
        <Route path="reglages" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to={BASE} replace />} />
      </Routes>
    </div>
  );
}
