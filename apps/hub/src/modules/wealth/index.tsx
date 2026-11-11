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
  { to: BASE, label: 'Vue', icon: '💰', end: true },
  { to: `${BASE}/positions`, label: 'Positions', icon: '📊', end: true },
  { to: `${BASE}/comptes`, label: 'Comptes', icon: '🏦', end: true },
  { to: `${BASE}/objectifs`, label: 'Objectifs', icon: '🎯', end: true },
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
          <nav className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-[5] -mx-4 space-y-2 bg-neutral-50/90 px-4 py-2 backdrop-blur dark:bg-neutral-950/90">
            {pathname.replace(/\/$/, '') !== BASE && <ScopeSwitch />}
            <div className="flex rounded-2xl bg-neutral-200/60 p-1 text-sm dark:bg-neutral-800/60">
              {tabs.map((t) => (
                <NavLink
                  key={t.to}
                  to={t.to}
                  end={t.end}
                  className={({ isActive }) =>
                    `flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-xs sm:text-sm transition ${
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
