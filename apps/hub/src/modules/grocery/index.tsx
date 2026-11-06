import { NavLink, Navigate, Route, Routes } from 'react-router';
import { useGenerating, useLastGenerateError, useProfile } from './api';
import { useElapsed } from './guess';
import { ListPage } from './ListPage';
import { MealsPage } from './MealsPage';
import { ProfilePage } from './ProfilePage';
import { ErrorBanner, GeneratingCard } from './ui';
import { Welcome } from './Welcome';

// Chemins absolus : sous une route "courses/*", un lien relatif se résout
// depuis l'URL courante (splat) et l'onglet actif serait faux.
const BASE = '/courses'; // = path du registre shell/modules.ts
const tabs = [
  { to: BASE, label: 'Liste', icon: '🧺', end: true },
  { to: `${BASE}/repas`, label: 'Repas', icon: '🍽️' },
  { to: `${BASE}/profil`, label: 'Profil', icon: '🎯' },
];

export default function GroceryModule() {
  const profile = useProfile();
  const generating = useGenerating();
  const genError = useLastGenerateError();
  const elapsed = useElapsed(generating);

  // Pas de profil = premier lancement : un seul écran, guidé.
  const needsOnboarding = !profile.isPending && !profile.data && !generating;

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
                  `flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                    isActive ? 'bg-white font-semibold shadow-sm dark:bg-neutral-900' : 'text-neutral-500'
                  }`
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
      {!generating && <ErrorBanner error={genError} />}

      {profile.isPending ? (
        <div className="h-64 animate-pulse rounded-3xl bg-neutral-200/60 dark:bg-neutral-800/60" />
      ) : generating ? (
        <GeneratingCard elapsed={elapsed} />
      ) : needsOnboarding ? (
        <Welcome />
      ) : (
        <Routes>
          <Route index element={<ListPage />} />
          <Route path="repas" element={<MealsPage />} />
          <Route path="profil" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to={BASE} replace />} />
        </Routes>
      )}
    </div>
  );
}
