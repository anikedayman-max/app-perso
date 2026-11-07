import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router';
import { AddPage } from './AddPage';
import { FoodPage } from './FoodPage';
import { NewFoodPage } from './NewFoodPage';
import { PhotoPage } from './PhotoPage';
import { ProfilePage } from './ProfilePage';
import { ScannerPage } from './ScannerPage';
import { TodayPage } from './TodayPage';
import { BASE } from './ui';
import { WeightPage } from './WeightPage';

// Chemins absolus : sous une route "nutrition/*", un lien relatif se résout
// depuis l'URL courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Journal', icon: '🥗', end: true },
  { to: `${BASE}/poids`, label: 'Poids', icon: '⚖️' },
  { to: `${BASE}/profil`, label: 'Objectifs', icon: '🎯' },
];

/**
 * Module Nutrition : journal alimentaire, catalogue Ciqual + aliments perso,
 * objectifs (Mifflin-St Jeor), suivi du poids, scan de code-barres (worker
 * nutrition + Open Food Facts) et photo du repas (worker nutrition + Claude).
 */
export default function NutritionModule() {
  const { pathname } = useLocation();
  // Onglets sur les 3 écrans principaux ; masqués pendant un ajout (Ajouter, Fiche, Nouvel aliment).
  const showTabs = tabs.some((t) => pathname === t.to || pathname === `${t.to}/`);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {showTabs && (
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
      <Routes>
        <Route index element={<TodayPage />} />
        <Route path="ajouter" element={<AddPage />} />
        <Route path="aliment/:id" element={<FoodPage />} />
        <Route path="nouvel-aliment" element={<NewFoodPage />} />
        <Route path="scanner" element={<ScannerPage />} />
        <Route path="photo" element={<PhotoPage />} />
        <Route path="poids" element={<WeightPage />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to={BASE} replace />} />
      </Routes>
    </div>
  );
}
