import { NavLink, Outlet, useLocation } from 'react-router';
import { modules } from './modules';
import { signOut } from '../lib/auth';
import { useOnline } from '../lib/useOnline';

export function Layout() {
  const { pathname } = useLocation();
  const online = useOnline();
  const current = modules.find((m) => pathname === `/${m.path}` || pathname.startsWith(`/${m.path}/`));

  return (
    <div className="flex min-h-dvh flex-col">
      {/* pt = hauteur de la barre d'état iOS (status-bar black-translucent) */}
      <header className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50/80 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/80">
        <div className="flex h-12 items-center justify-between px-4">
          <h1 className="text-lg font-semibold">{current?.label ?? 'Hub'}</h1>
          <button onClick={() => void signOut()} className="text-sm text-neutral-500">
            Déconnexion
          </button>
        </div>
        {!online && (
          <div className="bg-amber-100 px-4 py-1 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Hors ligne -- données du dernier chargement
          </div>
        )}
      </header>

      <main className="flex-1 px-4 py-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      {modules.length > 0 && (
        <nav className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-neutral-50/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90">
          <ul className="flex">
            <NavItem to="/" icon="⌂" label="Accueil" end />
            {modules.map((m) => (
              <NavItem key={m.id} to={`/${m.path}`} icon={m.icon} label={m.label} />
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

function NavItem({ to, icon, label, end }: { to: string; icon: string; label: string; end?: boolean }) {
  return (
    <li className="min-w-0 flex-1">
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          `flex h-14 flex-col items-center justify-center text-xs ${
            isActive ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-400'
          }`
        }
      >
        <span className="text-lg leading-none">{icon}</span>
        {/* 10 entrées sur un iPhone : libellé court, jamais sur deux lignes */}
        <span className="mt-1 w-full truncate text-center text-[9px] leading-tight">{label}</span>
      </NavLink>
    </li>
  );
}
