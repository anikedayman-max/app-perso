import { NavLink, Navigate, Route, Routes } from 'react-router';
import { ArchivePage, BASE, DayPage, StarredPage, TodayPage } from './pages';
import { SettingsPage } from './SettingsPage';

// Chemins absolus : sous "veille/*", un lien relatif se résout depuis l'URL
// courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Jour', icon: '📰', end: true },
  { to: `${BASE}/archives`, label: 'Archives', icon: '🗂️' },
  { to: `${BASE}/favoris`, label: 'Favoris', icon: '★' },
  { to: `${BASE}/reglages`, label: 'Réglages', icon: '⚙️' },
];

export default function NewsModule() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <nav className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 bg-neutral-50/90 px-4 py-2 backdrop-blur dark:bg-neutral-950/90">
        <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex flex-1 items-center justify-center gap-1 rounded-xl py-2 transition ${isActive ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`
              }
            >
              <span>{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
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
