import { useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router';
import { AnalysisPage } from './AnalysisPage';
import { AccountPage } from './AccountPage';
import { AccountsPage } from './AccountsPage';
import { CapturePage } from './CapturePage';
import { GoalsPage } from './GoalsPage';
import { NewAccountPage } from './NewAccountPage';
import { OverviewPage } from './OverviewPage';
import { PositionsPage } from './PositionsPage';
import { StockPage } from './StockPage';
import { ViewPage } from './ViewPage';
import { BASE, ScopeProvider, ScopeSwitch } from './ui';

// Chemins absolus : sous une route "patrimoine/*", un lien relatif se résout
// depuis l'URL courante (splat) et l'onglet actif serait faux.
const tabs = [
  { to: BASE, label: 'Synthèse' },
  { to: `${BASE}/comptes`, label: 'Comptes' },
  { to: `${BASE}/positions`, label: 'Positions' },
  { to: `${BASE}/analyses`, label: 'Analyses' },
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
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem('wealth:private') === '1'; } catch { return false; }
  });
  function toggle() {
    try { localStorage.setItem('wealth:private', hidden ? '0' : '1'); } catch { /* en mémoire */ }
    setHidden(!hidden);
  }
  const showTabs = tabs.some((t) => pathname === t.to || pathname === `${t.to}/`);

  return (
    <ScopeProvider>
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="flex min-h-11 items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300" onClick={toggle}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
              <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
              {hidden && <path d="M3 3L21 21"/>}
            </svg>
            {hidden ? 'Afficher' : 'Masquer'} les montants
          </button>
          {showTabs && !hidden && <NavLink className="rounded-xl bg-[#243967] px-4 py-3 text-sm font-semibold text-white" to={`${BASE}/actualiser`}>Mettre à jour</NavLink>}
        </div>
        {hidden && <div className="rounded-3xl bg-[#142443] p-8 text-center text-white">
          <p>Patrimoine confidentiel</p><p className="mt-4 text-3xl tracking-widest">••• •••</p>
        </div>}
        <div hidden={hidden} className="space-y-4">
          {showTabs && (
            <div className="space-y-2">
              <ScopeSwitch goals={pathname.replace(/\/$/, '') === `${BASE}/objectifs`} />
              <nav aria-label="Patrimoine" className="flex gap-1 overflow-x-auto border-b border-neutral-200 dark:border-neutral-800">
                {tabs.map((t) => (
                  <NavLink
                    key={t.to}
                    to={t.to}
                    end
                    className={({ isActive }) =>
                      `flex flex-1 items-center justify-center border-b-2 px-1 py-3 text-xs font-medium transition sm:text-sm ${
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
            <Route path="titres" element={<StockPage />} />
            <Route path="positions" element={<PositionsPage />} />
            <Route path="analyses" element={<AnalysisPage />} />
            <Route path="objectifs" element={<GoalsPage />} />
            <Route path="comptes" element={<AccountsPage />} />
            <Route path="comptes/nouveau" element={<NewAccountPage />} />
            <Route path="actualiser" element={<CapturePage />} />
            <Route path="comptes/capture" element={<CapturePage />} />
            <Route path="comptes/:id" element={<AccountPage />} />
            <Route path="*" element={<Navigate to={BASE} replace />} />
          </Routes>
        </div>
      </div>
    </ScopeProvider>
  );
}
