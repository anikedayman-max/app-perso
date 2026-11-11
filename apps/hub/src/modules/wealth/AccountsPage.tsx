import { Link } from 'react-router';
import { WEALTH_CATEGORIES, WEALTH_CATEGORY_LABELS, WEALTH_SOURCE_LABELS, inScope, latestByAccount } from '@perso/shared';
import { useAccounts, useSnapshots } from './api';
import { BASE, CATEGORY_STYLE, EntityPill, ErrorBanner, Skeleton, ZONE_STYLE, card, fmtDay, fmtEur, primaryBtn, useScope } from './ui';

/** Comptes groupés par catégorie, avec leur dernière valeur. */
export function AccountsPage() {
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const { scope } = useScope();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;

  const latest = latestByAccount(snapshots.data);
  const active = accounts.data.filter((a) => !a.archived && inScope(a, scope));
  const archived = accounts.data.filter((a) => a.archived && inScope(a, scope));

  return (
    <div className="space-y-4">
      <Link to={`${BASE}/comptes/nouveau`} className={`${primaryBtn} w-full`}>
        + Nouveau compte
      </Link>
      {WEALTH_CATEGORIES.map((c) => {
        const list = active.filter((a) => a.category === c);
        if (!list.length) return null;
        const sum = list.reduce((s, a) => s + (latest.get(a.id)?.value_eur ?? 0), 0);
        return (
          <section key={c} className={`${card} overflow-hidden`}>
            <header className="flex items-center justify-between px-5 pt-4 pb-2">
              <h2 className="text-sm font-semibold">
                {CATEGORY_STYLE[c].icon} {WEALTH_CATEGORY_LABELS[c]}
              </h2>
              <span className="text-sm font-medium tabular-nums">{fmtEur(sum)}</span>
            </header>
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {list.map((a) => {
                const l = latest.get(a.id);
                return (
                  <li key={a.id}>
                    <Link to={`${BASE}/comptes/${a.id}`} className="flex items-center gap-3 px-5 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-sm font-medium">
                          <span className="truncate">{a.name}</span>
                          {scope === 'all' && <EntityPill entity={a.entity} />}
                        </span>
                        <span className="block truncate text-xs text-neutral-500">
                          {ZONE_STYLE[a.zone].icon} {a.institution ?? WEALTH_SOURCE_LABELS[a.source]}
                          {l && ` · ${fmtDay(l.as_of)}`}
                        </span>
                      </span>
                      <span className="text-sm tabular-nums">{l ? fmtEur(l.value_eur) : '—'}</span>
                      <span className="text-neutral-300">›</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {archived.length > 0 && (
        <details className={`${card} px-5 py-3 text-sm`}>
          <summary className="cursor-pointer text-neutral-500">Comptes archivés ({archived.length})</summary>
          <ul className="mt-2 space-y-1">
            {archived.map((a) => (
              <li key={a.id}>
                <Link to={`${BASE}/comptes/${a.id}`} className="text-indigo-600 dark:text-indigo-400">
                  {a.name}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
