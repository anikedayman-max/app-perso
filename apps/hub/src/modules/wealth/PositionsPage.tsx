import { Link } from 'react-router';
import { useDisplay } from './display';
import { WEALTH_ENTITY_LABELS, WEALTH_ZONE_LABELS, aggregatePositions, wealthCountry } from '@perso/shared';
import { useAccounts, useLatestHoldings, useSnapshots } from './api';
import { EmptyState, ErrorBanner, Skeleton, BASE, card, fmtMoney, fmtNum, fmtPct, matchesScope, scopeLabel, useScope } from './ui';

/** Positions additionnées : un même titre détenu sur plusieurs comptes = une ligne. */
export function PositionsPage() {
  const unit = useDisplay();
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const { scope } = useScope();
  const active = (accounts.data ?? []).filter((a) => !a.archived && matchesScope(a, scope));
  const holdings = useLatestHoldings(
    active.map((a) => a.id),
    snapshots.data,
  );
  if (accounts.isPending || snapshots.isPending || holdings.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;
  if (holdings.error) return <ErrorBanner error={holdings.error} />;

  const projected = holdings.data.flatMap((h) => {
    const amount = unit.holding(h);
    if (amount === null) return [];
    if (!unit.mad) return [h];
    const factor = h.currency === 'MAD' ? 1 : h.price && h.quantity ? amount / (h.price * h.quantity) : null;
    return [{ ...h, amount, currency: 'MAD', price: factor === null ? 0 : h.price * factor,
      avg_cost: factor === null || h.avg_cost === null ? null : h.avg_cost * factor }];
  });
  const positions = aggregatePositions(projected);
  const action = scope.country !== 'fr' && <Link to={`${BASE}/titres`} className="block rounded-2xl bg-indigo-600 px-4 py-3 text-center text-sm font-semibold text-white">
    Importer des actions · Wafabourse
  </Link>;
  const missing = projected.length !== holdings.data.length && <p>Le taux MAD manque pour certaines lignes. Total partiel.</p>;
  if (positions.length === 0) return <div className="space-y-3">{action}{missing}
    <EmptyState icon="📊" title={`Aucune position · ${scopeLabel(scope)}`}>
      Les positions synchronisées et les actions importées sur cet appareil apparaissent ici.
    </EmptyState>
  </div>;
  const accountsById = new Map(active.map((a) => [a.id, a]));
  const total = positions.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-3">{action}{missing}
    <section className={`${card} overflow-hidden`}>
      <header className="flex items-baseline justify-between px-5 pt-4 pb-2">
        <h2 className="text-sm font-semibold">{positions.length} position{positions.length > 1 && 's'}
          <span className="block text-xs font-normal text-neutral-500">{scopeLabel(scope)}</span>
        </h2>
        <span className="text-sm font-medium tabular-nums">{unit.money(total)}</span>
      </header>
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {positions.map((p) => {
          const pnl = p.avg_cost && p.price !== null ? p.price / p.avg_cost - 1 : null;
          return (
            <li key={p.symbol} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {p.symbol}
                  {p.name && <span className="font-normal text-neutral-500"> · {p.name}</span>}
                </span>
                <span className="block truncate text-xs text-neutral-500">
                  {fmtNum(p.quantity)}
                  {p.price !== null && p.currency && ` × ${fmtMoney(p.price, p.currency)}`}
                  {p.avg_cost !== null && p.currency && ` · PRU ${fmtMoney(p.avg_cost, p.currency)}`}
                </span>
                {p.account_ids.map((id) => {
                  const account = accountsById.get(id);
                  if (!account) return null;
                  return (
                    <span key={id} className="block truncate text-xs text-neutral-500 dark:text-neutral-400">
                      {WEALTH_ENTITY_LABELS[account.entity]} · {WEALTH_ZONE_LABELS[wealthCountry(account.zone)]} · {account.name}
                    </span>
                  );
                })}
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <span className="block h-full bg-indigo-500" style={{ width: `${p.weight * 100}%` }} />
                </span>
              </span>
              <span className="text-right tabular-nums">
                <span className="block">{unit.money(p.amount)}</span>
                <span className="block text-xs text-neutral-500">
                  {fmtPct(p.weight)}
                  {pnl !== null && <span className={pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}> {fmtPct(pnl, true)}</span>}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section></div>
  );
}
