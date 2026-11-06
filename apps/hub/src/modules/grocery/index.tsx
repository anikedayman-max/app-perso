import { NavLink, Navigate, Route, Routes } from 'react-router';
import { ListPage } from './ListPage';
import { MealsPage } from './MealsPage';
import { ProfilePage } from './ProfilePage';

const tabs = [
  { to: '', label: 'Liste', end: true },
  { to: 'repas', label: 'Repas' },
  { to: 'profil', label: 'Profil' },
];

export default function GroceryModule() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <nav className="flex rounded-xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `flex-1 rounded-lg py-1.5 text-center ${isActive ? 'bg-white font-medium shadow-sm dark:bg-neutral-900' : 'text-neutral-500'}`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      <Routes>
        <Route index element={<ListPage />} />
        <Route path="repas" element={<MealsPage />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="" replace />} />
      </Routes>
    </div>
  );
}
