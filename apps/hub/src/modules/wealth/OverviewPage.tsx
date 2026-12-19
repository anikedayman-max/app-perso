import { cashCategory, useDisplay } from './display';
import { Link } from 'react-router';
import {
  WEALTH_CATEGORY_LABELS, WEALTH_ENTITIES, WEALTH_ENTITY_LABELS, WEALTH_ZONE_LABELS,
  netWorthSeries, wealthAllocation, type WealthAccount, type WealthEntity,
} from '@perso/shared';
import { useAccounts, useSnapshots } from './api';
import { AccountBreakdown, AccountGroup, subtotal } from './AccountsPage';
import { HistoryChart } from './HistoryChart';
import { amountOf, latestValues, madTotal, needsUpdate, type Latest } from './valuation';
import {
  AccountActions, BASE, CATEGORY_STYLE, COUNTRIES, ENTITY_STYLE, EmptyState, ErrorBanner, Skeleton, ZONE_STYLE,
  card, fmtDay, fmtMoney, fmtPct, matchesScope, scopeLabel, useScope, type Scope,
} from './ui';

export function OverviewPage() {
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const { scope } = useScope();
  const unit = useDisplay();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;

  const selected = accounts.data.filter((a) => !a.archived && matchesScope(a, scope));
  if (!selected.length) return <EmptyState icon="🏦" title="Aucun compte actif" action={<AccountActions />}>{scopeLabel(scope)}</EmptyState>;

  const snaps = unit.project(selected, snapshots.data);
  const latest = latestValues(snaps);
  const active = selected.map((a) => cashCategory(a, latest.get(a.id)?.value));
  const missing = active.length - latest.size;
  const due = active.filter((a) => needsUpdate(a, latest.get(a.id))).length;
  const detail = scope.entity && scope.country;
  const total = amountOf(active, latest);
  return (
    <div className="space-y-4">
      <HistoryChart currency={unit.code} key={scopeLabel(scope)} label={scopeLabel(scope)} series={netWorthSeries(snaps)} />
      {unit.mad && active.some((a) => a.currency !== 'MAD') && <p className="text-xs text-neutral-500">{unit.date ? `Comptes en devises convertis au cours du ${fmtDay(unit.date)}, y compris dans l’historique.` : 'Taux indisponible. Total partiel limité aux comptes en MAD.'}</p>}
      <Link to={`${BASE}/actualiser`} className={`flex items-center justify-between gap-2 rounded-2xl p-4 text-sm font-medium ${
        due ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200' : 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200'
      }`}>
        <span>
          {due ? `${due} relevé${due > 1 ? 's' : ''} à vérifier` : 'Relevés récents'}
          {missing > 0 && <span className="block text-xs">Total incomplet · {missing} sans valeur</span>}
        </span>
        <span>Mettre à jour →</span>
      </Link>
      {detail ? <AccountBreakdown accounts={active} latest={latest} /> : (
        <div className={scope.entity ? '' : 'grid gap-3 sm:grid-cols-2'}>
          {WEALTH_ENTITIES.filter((e) => !scope.entity || e === scope.entity).map((entity) => (
            <OwnerSummary key={entity} entity={entity} accounts={active.filter((a) => a.entity === entity)} latest={latest} total={total} />
          ))}
        </div>
      )}
      {!detail && <AccountGroup title="Détail par compte et par bien" accounts={active} latest={latest} />}
      {latest.size > 0 && <Allocation accounts={active} latest={latest} />}
      <AccountActions />
    </div>
  );
}

function OwnerSummary({ entity, accounts, latest, total }: { entity: WealthEntity; accounts: WealthAccount[]; latest: Latest; total: number }) {
  const { scope, setScope } = useScope();
  const unit = useDisplay();
  const label = WEALTH_ENTITY_LABELS[entity];
  function show(country: Scope['country']) {
    setScope({ entity, country });
    window.scrollTo(0, 0);
  }
  const share = total > 0 ? amountOf(accounts, latest) / total : null;
  return (
    <section className={`${card} min-w-0 px-4 py-3`}>
      {!scope.entity ? (
        <>
          <button type="button" onClick={() => show(scope.country)} className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 font-semibold">
            <span className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${ENTITY_STYLE[entity].bar}`} />{label}
            </span>
            <span className="tracking-tight tabular-nums">{subtotal(accounts, latest, unit.code)} ›</span>
          </button>
          {share !== null && share >= 0 && share <= 1 && accounts.some((a) => latest.has(a.id)) && (
            <div className="mb-1 flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                <div className={`h-full rounded-full ${ENTITY_STYLE[entity].bar}`} style={{ width: fmtWidth(share) }} />
              </div>
              {fmtPct(share)}
            </div>
          )}
        </>
      ) : <h2 className="text-sm font-semibold">Par zone</h2>}
      {!scope.country && COUNTRIES.map((country) => {
        const list = accounts.filter((a) => matchesScope(a, { entity, country }));
        const mad = madTotal(list, latest);
        return (
          <button key={country} onClick={() => show(country)} className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-neutral-100 py-3 text-left text-sm last:border-0 dark:border-neutral-800">
            <span>
              <span className="sr-only">{label} </span>{ZONE_STYLE[country].icon} {WEALTH_ZONE_LABELS[country]}
              <span className="block text-xs text-neutral-500 dark:text-neutral-400">
                {list.some((a) => a.zone === 'intl') ? 'International inclus' : list.length ? `${list.length} élément${list.length > 1 ? 's' : ''}` : 'Aucun élément'}
              </span>
            </span>
            <span className="text-right font-medium tabular-nums">{subtotal(list, latest, unit.code)} ›
              {mad !== null && <span className="block text-xs text-neutral-500 dark:text-neutral-400">dont {fmtMoney(mad, 'MAD')}</span>}
            </span>
          </button>
        );
      })}
    </section>
  );
}

const fmtWidth = (n: number) => `${n * 100}%`;

function Allocation({ accounts, latest }: { accounts: WealthAccount[]; latest: Latest }) {
  const unit = useDisplay();
  const rows = wealthAllocation(accounts, latest);
  let offset = 0;
  const buckets = [
    { label: 'Comptes et livrets', categories: ['cash', 'livret'] },
    { label: 'Placements', categories: ['pea', 'cto', 'assurance_vie', 'crypto', 'or'] },
    { label: 'Immobilier et autres biens', categories: ['immobilier', 'materiel', 'autre'] },
  ];
  return (
    <section className={`${card} space-y-4 p-5`}>
      <h2 className="font-semibold">Répartition du patrimoine</h2>
      <div className="flex flex-wrap items-center gap-5">
        {rows.some((r) => r.pct) && (
          <svg viewBox="0 0 100 100" className="mx-auto w-28 -rotate-90" aria-hidden>
            {rows.map((r) => {
              const start = offset;
              offset += r.pct * 100;
              return r.pct > 0 && <circle key={r.category} cx="50" cy="50" r="41" pathLength="100" fill="none"
                stroke="currentColor" strokeWidth="14" className={CATEGORY_STYLE[r.category].tone}
                strokeDasharray={`${r.pct * 100} 100`} strokeDashoffset={-start} />;
            })}
          </svg>
        )}
        <div className="min-w-[12rem] flex-1 space-y-2 text-sm">
          {buckets.map(({ label, categories }) => {
            const items = accounts.filter((a) => categories.includes(a.category));
            return items.length > 0 && <p key={label} className="flex flex-wrap justify-between gap-1">
              <span>{label}</span><strong className="tabular-nums">{subtotal(items, latest, unit.code)}</strong>
            </p>;
          })}
        </div>
      </div>
      <ul className="space-y-2 border-t border-neutral-200 pt-4 dark:border-neutral-700">
        {rows.map((r) => (
          <li key={r.category} className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`h-2.5 w-2.5 rounded-full ${CATEGORY_STYLE[r.category].bar}`} />
            <span>{WEALTH_CATEGORY_LABELS[r.category]}</span>
            <span className="ml-auto text-xs text-neutral-500 dark:text-neutral-400">{r.pct > 0 && fmtPct(r.pct)}</span>
            <span className="font-medium tabular-nums">{unit.money(r.value)}</span>
          </li>
        ))}
      </ul>
      {rows.some((r) => r.value < 0) && <p className="text-xs">Les pourcentages portent sur les catégories positives.</p>}
    </section>
  );
}
