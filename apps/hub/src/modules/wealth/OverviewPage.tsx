import {
  WEALTH_CATEGORY_LABELS, WEALTH_ENTITIES, WEALTH_ENTITY_LABELS, WEALTH_ZONE_LABELS,
  addDays, latestByAccount, netWorthSeries, wealthAllocation,
  type WealthAccount, type WealthEntity,
} from '@perso/shared';
import { today, useAccounts, useSnapshots } from './api';
import { AccountBreakdown, subtotal } from './AccountsPage';
import {
  AccountActions, CATEGORY_STYLE, COUNTRIES, Delta, ENTITY_STYLE, EmptyState, ErrorBanner, Skeleton, ZONE_STYLE,
  card, fmtDay, fmtEur, fmtPct, matchesScope, scopeLabel, useScope,
  type Scope,
} from './ui';

type Latest = ReturnType<typeof latestByAccount>;

export function OverviewPage() {
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const { scope } = useScope();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;

  const active = accounts.data.filter((a) => !a.archived && matchesScope(a, scope));
  if (!active.length) {
    return (
      <EmptyState icon="🏦" title="Aucun compte actif" action={<AccountActions />}>
        {scopeLabel(scope)}
      </EmptyState>
    );
  }

  const ids = new Set(active.map((a) => a.id));
  const snaps = snapshots.data.filter((s) => ids.has(s.account_id));
  const latest = latestByAccount(snaps);
  const series = netWorthSeries(snaps);
  const last = series.at(-1);
  const missing = active.length - latest.size;
  const detail = scope.entity !== null && scope.country !== null;
  const now = today();

  return (
    <div className="space-y-4">
      <section className={`${card} p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-1">
          <h2 className="text-sm font-medium">Patrimoine net</h2>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">{scopeLabel(scope)}</span>
        </div>
        <p className="mt-1 text-[clamp(1.25rem,7vw,2.25rem)] font-bold tracking-tight tabular-nums [overflow-wrap:anywhere]">{last ? fmtEur(last.total, true) : '—'}</p>
        {last && (
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {[30, 365].map((days) => {
              const date = addDays(now, -days);
              const base = series.filter((point) => point.day <= date).at(-1);
              return (
                <span key={days}>
                  <span className="text-neutral-500">{days === 30 ? '1 mois' : '1 an'} </span>
                  {base ? <Delta value={last.total - base.total} base={base.total} /> : '—'}
                </span>
              );
            })}
          </div>
        )}
        {missing > 0 && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{missing} sans relevé sur {active.length} · total incomplet</p>}
      </section>

      {detail ? (
        <>
          <AccountActions />
          <AccountBreakdown accounts={active} latest={latest} />
        </>
      ) : (
        <>
          <div className={scope.entity ? '' : 'grid gap-3 sm:grid-cols-2'}>
            {WEALTH_ENTITIES.filter((e) => !scope.entity || e === scope.entity).map((entity) => (
              <OwnerSummary key={entity} entity={entity} accounts={active.filter((a) => a.entity === entity)} latest={latest} />
            ))}
          </div>
          <AccountActions />
        </>
      )}

      {last && (
        <>
          <section className={`${card} p-5`}>
            <header className="flex flex-wrap items-baseline justify-between gap-1">
              <h2 className="text-sm font-semibold">Évolution</h2>
              <span className="text-xs text-neutral-500">Dernier relevé le {fmtDay(last.day)}</span>
            </header>
            <Chart series={series} />
          </section>
          <Allocation accounts={active} latest={latest} />
        </>
      )}
    </div>
  );
}

function OwnerSummary({ entity, accounts, latest }: { entity: WealthEntity; accounts: WealthAccount[]; latest: Latest }) {
  const { scope, setScope } = useScope();
  const label = WEALTH_ENTITY_LABELS[entity];
  function show(country: Scope['country']) {
    setScope({ entity, country });
    window.scrollTo(0, 0);
  }
  const header = (
    <>
      <span className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${ENTITY_STYLE[entity].bar}`} />
        {label}
      </span>
      <span className="tabular-nums">{subtotal(accounts, latest)} {scope.entity === null && <span aria-hidden>›</span>}</span>
    </>
  );
  return (
    <section className={`${card} min-w-0 overflow-hidden`}>
      {scope.entity === null ? (
        <button type="button" onClick={() => show(scope.country)}
          className={`flex w-full items-center justify-between p-4 font-semibold ${ENTITY_STYLE[entity].pill}`}>
          {header}
        </button>
      ) : (
        <h2 className="px-4 pt-4 text-sm font-semibold">Par zone</h2>
      )}
      {!scope.country && (
        <div className="divide-y divide-neutral-100 px-4 dark:divide-neutral-800">
          {COUNTRIES.map((country) => {
            const list = accounts.filter((a) => matchesScope(a, { entity, country }));
            const intl = list.some((a) => a.zone === 'intl');
            return (
              <button key={country} type="button" onClick={() => show(country)}
                className="flex w-full items-center justify-between gap-2 py-3 text-left text-sm">
                <span>
                  <span className="sr-only">{label} </span>
                  {ZONE_STYLE[country].icon} {WEALTH_ZONE_LABELS[country]}
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400">
                    {list.length ? `${list.length} élément${list.length > 1 ? 's' : ''}` : 'Aucun élément'}
                    {intl && ' · International inclus'}
                  </span>
                </span>
                <span className="font-medium tabular-nums">{subtotal(list, latest)} <span aria-hidden className="text-neutral-400">›</span></span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Courbe SVG inline (pas de dépendance de graphes, CLAUDE.md §11). */
function Chart({ series }: { series: { day: string; total: number }[] }) {
  if (series.length < 2) return <p className="mt-4 text-xs text-neutral-400">La courbe apparaîtra dès la deuxième date de relevé.</p>;
  const W = 320;
  const H = 120;
  const t0 = Date.parse(series[0]!.day);
  const t1 = Date.parse(series.at(-1)!.day);
  const vals = series.map((p) => p.total);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = (hi - lo) * 0.1 || Math.abs(hi) * 0.05 || 1;
  const x = (d: string) => ((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * W;
  const y = (v: number) => H - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * H;
  // Marches d'escalier : une valeur reste vraie jusqu'au relevé suivant.
  let path = `M${x(series[0]!.day).toFixed(1)},${y(series[0]!.total).toFixed(1)}`;
  for (let i = 1; i < series.length; i++) {
    const p = series[i]!;
    path += ` H${x(p.day).toFixed(1)} V${y(p.total).toFixed(1)}`;
  }
  const area = `${path} V${H} H0 Z`;
  return (
    <figure className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full overflow-visible text-indigo-600 dark:text-indigo-400" preserveAspectRatio="none" role="img" aria-label="Évolution du patrimoine net">
        <path d={area} className="fill-current opacity-10" />
        <path d={path} className="fill-none stroke-current" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-1 flex flex-wrap justify-between gap-1 text-xs text-neutral-400 tabular-nums">
        <span>{fmtDay(series[0]!.day)}</span>
        <span>
          min {fmtEur(lo)} · max {fmtEur(hi)}
        </span>
        <span>{fmtDay(series.at(-1)!.day)}</span>
      </figcaption>
    </figure>
  );
}

function Allocation({ accounts, latest }: { accounts: Parameters<typeof wealthAllocation>[0]; latest: ReturnType<typeof latestByAccount> }) {
  const rows = wealthAllocation(accounts, latest);
  const positive = rows.filter((r) => r.value > 0);
  return (
    <section className={`${card} space-y-4 p-5`}>
      <h2 className="text-sm font-semibold">Répartition par catégorie</h2>
      <div className="flex h-3 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800" aria-hidden>
        {positive.map((r) => (
          <span key={r.category} className={CATEGORY_STYLE[r.category].bar} style={{ width: `${r.pct * 100}%` }} />
        ))}
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.category} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY_STYLE[r.category].bar}`} />
            <span className="flex-1">
              {CATEGORY_STYLE[r.category].icon} {WEALTH_CATEGORY_LABELS[r.category]}
            </span>
            <span className="text-right text-neutral-500 tabular-nums">{r.pct ? fmtPct(r.pct) : ''}</span>
            <span className="ml-auto text-right font-medium tabular-nums">{fmtEur(r.value, true)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
