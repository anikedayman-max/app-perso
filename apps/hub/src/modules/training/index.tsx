import { useEffect } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router';
import { useProfile } from './api';
import { ExercisesPage } from './ExercisesPage';
import { clearDraft, getDraft, useDraftSync } from './player/draft';
import { Player } from './player/Player';
import { ProfilePage } from './ProfilePage';
import { ProgressPage } from './ProgressPage';
import { ErrorBanner } from './ui';
import { WeekPage } from './WeekPage';
import { Welcome } from './Welcome';

// Chemins absolus : sous "sport/*", un lien relatif se résout depuis l'URL
// courante (splat) et l'onglet actif serait faux.
const BASE = '/sport'; // = path du registre shell/modules.ts
const tabs = [
  { to: BASE, label: 'Semaine', icon: '🗓️', end: true },
  { to: `${BASE}/progres`, label: 'Progrès', icon: '📈' },
  { to: `${BASE}/exercices`, label: 'Exos', icon: '📚' },
  { to: `${BASE}/profil`, label: 'Profil', icon: '🎯' },
];

export default function TrainingModule() {
  const profile = useProfile();
  const { pathname } = useLocation();
  const sync = useDraftSync();
  const inPlayer = pathname.startsWith(`${BASE}/seance`);

  // Séance terminée et confirmée en base : le brouillon local n'a plus lieu d'être.
  useEffect(() => {
    const d = getDraft();
    if (!inPlayer && d?.finished_at && d.synced >= d.dirty) clearDraft();
  }, [inPlayer, sync?.pending]);

  if (inPlayer) return <Player />;

  const needsOnboarding = !profile.isPending && !profile.data;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {!needsOnboarding && (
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
      )}

      <ErrorBanner error={profile.error} />

      {profile.isPending ? (
        <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />
      ) : needsOnboarding ? (
        <Welcome />
      ) : (
        <Routes>
          <Route index element={<WeekPage />} />
          <Route path="progres" element={<ProgressPage />} />
          <Route path="exercices" element={<ExercisesPage />} />
          <Route path="profil" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to={BASE} replace />} />
        </Routes>
      )}
    </div>
  );
}
