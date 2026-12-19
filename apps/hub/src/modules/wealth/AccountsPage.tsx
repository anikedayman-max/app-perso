import { cashCategory, useDisplay } from './display';
import { Link } from 'react-router';
import {
  WEALTH_CATEGORY_LABELS, WEALTH_ENTITIES, WEALTH_ENTITY_LABELS, WEALTH_SOURCE_LABELS, WEALTH_ZONE_LABELS,
  accountKind, isOtherAsset, type WealthAccount,
} from '@perso/shared';
import { useAccounts, useSnapshots } from './api';
import {
  AccountActions, BASE, COUNTRIES, EmptyState, EntityPill, ErrorBanner, Skeleton, ZONE_STYLE,
  card, fmtSavedAt, fmtDay, fmtMoney, matchesScope, scopeLabel, useScope,
} from './ui';

import { amountOf, latestValues, needsUpdate, type Latest } from './valuation';

export function AccountsPage() {
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const { scope } = useScope();
  const unit = useDisplay();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;

  const latest = latestValues(unit.project(accounts.data, snapshots.data));
  const selected = accounts.data.filter((a) => matchesScope(a, scope));
  const active = selected.filter((a) => !a.archived).map((a) => cashCategory(a, latest.get(a.id)?.value));
  const archived = selected.filter((a) => a.archived);

  return (
    <div className="space-y-4">
      <AccountActions />
      {unit.mad && active.some((a) => a.currency !== 'MAD') && <p className="text-xs">{unit.date ? `Devises converties en MAD au cours du ${fmtDay(unit.date)}.` : 'Taux indisponible. Les montants hors MAD sont exclus des totaux.'}</p>}
      {!active.length && <EmptyState icon="🏦" title="Aucun compte actif">{scopeLabel(scope)}</EmptyState>}
      {WEALTH_ENTITIES.map((entity) => {
        const list = active.filter((a) => a.entity === entity);
        if (!list.length) return null;
        return (
          <section key={entity} className="space-y-3">
            <h2 className="flex items-center justify-between px-1 text-lg font-semibold">
              {WEALTH_ENTITY_LABELS[entity]}
              <span className="tabular-nums">{subtotal(list, latest, unit.code)}</span>
            </h2>
            {scope.country ? <AccountBreakdown accounts={list} latest={latest} /> : (
              <>
                {COUNTRIES.map((country) => (
                  <AccountGroup key={country} title={`${ZONE_STYLE[country].icon} ${WEALTH_ZONE_LABELS[country]}`}
                    accounts={list.filter((a) => matchesScope(a, { entity, country }))} latest={latest} />
                ))}
              </>
            )}
          </section>
        );
      })}
      {archived.length > 0 && (
        <details className={`${card} px-5 py-3 text-sm`}>
          <summary className="cursor-pointer text-neutral-500">Comptes archivés ({archived.length})</summary>
          <ul className="mt-2 space-y-1">
            {archived.map((a) => (
              <li key={a.id}>
                <Link to={`${BASE}/comptes/${a.id}`} className="flex items-center gap-2 py-2">
                  <EntityPill entity={a.entity} /> {ZONE_STYLE[a.zone].icon} {a.name}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function subtotal(accounts: WealthAccount[], latest: Latest, code: string) {
  if (!accounts.some((a) => latest.has(a.id))) return '—';
  return fmtMoney(amountOf(accounts, latest), code);
}

export function AccountBreakdown({ accounts, latest }: { accounts: WealthAccount[]; latest: Latest }) {
  return (
    <>
      <AccountGroup title="Comptes courants et livrets" accounts={accounts.filter((a) => accountKind(a.category) === 'courant')} latest={latest} />
      <AccountGroup title="Titres et assurance-vie" accounts={accounts.filter((a) => accountKind(a.category) === 'titres')} latest={latest} />
      <AccountGroup title="Autres biens et placements" accounts={accounts.filter(isOtherAsset)} latest={latest} />
    </>
  );
}

export function AccountGroup({ title, accounts, latest }: { title: string; accounts: WealthAccount[]; latest: Latest }) {
  const unit = useDisplay();
  if (!accounts.length) return null;
  return (
    <section className="space-y-2">
      <header className="flex items-center justify-between gap-2 px-1 pt-2 text-sm font-semibold">
        <h3>{title}</h3>
        <span className="tabular-nums">{subtotal(accounts, latest, unit.code)}</span>
      </header>
      <ul className="space-y-2">
        {accounts.map((a) => {
          const last = latest.get(a.id);
          return (
            <li key={a.id} className={`${card} overflow-hidden`}>
              <Link to={`${BASE}/comptes/${a.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block text-sm font-semibold">{a.name}</span>
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400">
                    {WEALTH_ENTITY_LABELS[a.entity]} · {WEALTH_ZONE_LABELS[a.zone]} ·{' '}
                    {last && last.value < 0 ? 'Compte courant · dette' : WEALTH_CATEGORY_LABELS[a.category]} · {a.institution ?? WEALTH_SOURCE_LABELS[a.source]}
                  </span>
                </span>
                <span className="text-right text-sm font-semibold tabular-nums">
                  {last ? unit.money(last.amount ?? last.value_eur) : '—'}
                  {last && !unit.mad && a.currency !== 'EUR' && <span className="block text-xs">{fmtMoney(last.value, a.currency)}</span>}
                  <span className={`block text-xs ${needsUpdate(a, last) ? 'text-amber-700 dark:text-amber-400' : 'text-neutral-500 dark:text-neutral-400'}`}>
                    {last && needsUpdate(a, last) && 'À revoir · '}{last ? fmtDay(last.as_of) : 'Sans relevé'}</span>
                </span>
                <span className="col-span-2 flex flex-wrap items-center justify-between gap-1 border-t border-neutral-100 pt-2 text-xs dark:border-neutral-800">
                  {last && <span className="text-emerald-700 dark:text-emerald-300">Enregistré le {fmtSavedAt(last.updated_at)}</span>}
                  <span className="ml-auto font-medium text-indigo-700 dark:text-indigo-300">Voir le compte →</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
