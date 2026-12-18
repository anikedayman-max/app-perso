import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router';
import { AccountPage } from './AccountPage';
import { AccountsPage } from './AccountsPage';
import { CapturePage } from './CapturePage';
import { GoalsPage } from './GoalsPage';
import { NewAccountPage } from './NewAccountPage';
import { OverviewPage } from './OverviewPage';
import { PositionsPage } from './PositionsPage';
import { ViewPage } from './ViewPage';
import { BASE, ScopeProvider, ScopeSwitch } from './ui';

// Chemins absolus : sous une route "patrimoine/*", un lien relatif se résout
// depuis l'URL courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Synthèse' },
  { to: `${BASE}/comptes`, label: 'Comptes' },
  { to: `${BASE}/positions`, label: 'Positions' },
  { to: `${BASE}/objectifs`, label: 'Objectifs' },
];

/**
 * Module Patrimoine : patrimoine net, historique, répartition (classe, perso /
 * pro, zone) et détail des lignes. Comptes manuels saisis ici (France, Maroc,
 * toute devise) ; Interactive Brokers perso et Qonto déposés par l'agent
 * planifié, IBKR pro relevé par le worker wealth (Flex) : CLAUDE.md §2.
 */
export default function WealthModule() {
  const { pathname } = useLocation();
  const showTabs = tabs.some((t) => pathname === t.to || pathname === `${t.to}/`);

  return (
    <ScopeProvider>
      <div className="mx-auto max-w-2xl space-y-4">
        {showTabs && (
          <div className="space-y-2">
            <ScopeSwitch goals={pathname.replace(/\/$/, '') === `${BASE}/objectifs`} />
            <nav aria-label="Patrimoine" className="flex border-b border-neutral-200 dark:border-neutral-800">
              {tabs.map((t) => (
                <NavLink
                  key={t.to}
                  to={t.to}
                  end
                  className={({ isActive }) =>
                    `flex flex-1 items-center justify-center border-b-2 py-3 text-xs font-medium transition sm:text-sm ${
                      isActive ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300' : 'border-transparent text-neutral-600 dark:text-neutral-400'
                    }`
                  }
                >
                  {t.label}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
        <Routes>
          <Route index element={<OverviewPage />} />
          <Route path="vue/:view" element={<ViewPage />} />
          <Route path="positions" element={<PositionsPage />} />
          <Route path="objectifs" element={<GoalsPage />} />
          <Route path="comptes" element={<AccountsPage />} />
          <Route path="comptes/nouveau" element={<NewAccountPage />} />
          <Route path="comptes/capture" element={<CapturePage />} />
          <Route path="comptes/:id" element={<AccountPage />} />
          <Route path="*" element={<Navigate to={BASE} replace />} />
        </Routes>
      </div>
    </ScopeProvider>
  );
}
