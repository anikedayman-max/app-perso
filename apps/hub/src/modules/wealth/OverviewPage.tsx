import { Link } from 'react-router';
import {
  WEALTH_CATEGORY_LABELS,
  WEALTH_ENTITY_LABELS,
  WEALTH_VIEWS,
  WEALTH_VIEW_LABELS,
  WEALTH_ZONE_LABELS,
  addDays,
  isOtherAsset,
  latestByAccount,
  netWorthSeries,
  viewSummary,
  wealthAllocation,
  wealthBreakdown,
  type WealthAccount,
  type WealthCategory,
} from '@perso/shared';
import { today, useAccounts, useSnapshots } from './api';
import { BASE, CATEGORY_STYLE, Delta, ENTITY_STYLE, EmptyState, EntityPill, ErrorBanner, Skeleton, VIEW_STYLE, ZONE_STYLE, card, fmtDay, fmtEur, fmtPct, ghostBtn, primaryBtn } from './ui';

const OTHER_CATEGORIES: WealthCategory[] = ['immobilier', 'crypto', 'or', 'materiel', 'autre'];

/** Accueil : patrimoine net global, Perso / Pro, 4 vues par pays, autres patrimoines, répartition. */
export function OverviewPage() {
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;

  const active = accounts.data.filter((a) => !a.archived);
  if (active.length === 0) {
    return (
      <EmptyState
        icon="💰"
        title="Aucun compte pour l’instant"
        action={
          <Link to={`${BASE}/comptes/nouveau`} className={`${primaryBtn} w-full`}>
            Ajouter un compte
          </Link>
        }
      >
        Ajoute tes comptes, ton immobilier ou ton bitcoin à la main. Les comptes Interactive Brokers et Qonto arrivent tout seuls dès que l’agent planifié tourne.
      </EmptyState>
    );
  }

  const ids = new Set(active.map((a) => a.id));
  const snaps = snapshots.data.filter((s) => ids.has(s.account_id));
  const now = today();
  const totalAt = (d: string) => [...latestByAccount(snaps, d).values()].reduce((s, v) => s + v.value_eur, 0);
  const latest = latestByAccount(snaps);
  const total = [...latest.values()].reduce((s, v) => s + v.value_eur, 0);
  const lastUpdate = [...latest.values()].reduce((m, v) => (v.as_of > m ? v.as_of : m), '');
  const series = netWorthSeries(snaps);
  const first = series[0]?.day;
  const ago = (days: number) => {
    const d = addDays(now, -days);
    return first && first <= d ? totalAt(d) : null;
  };
  const m1 = ago(30);
  const y1 = ago(365);
  const others = active.filter(isOtherAsset);
  const othersByEntity = wealthBreakdown(others, latest, (a) => a.entity);
  const othersOf = (e: string) => othersByEntity.find((r) => r.key === e)?.value ?? 0;

  return (
    <div className="space-y-4">
      <section className={`${card} p-5`}>
        <p className="text-sm text-neutral-500">Patrimoine net</p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{fmtEur(total)}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span>
            <span className="text-neutral-500">1 mois </span>
            {m1 === null ? <span className="text-neutral-400">—</span> : <Delta value={total - m1} base={m1} />}
          </span>
          <span>
            <span className="text-neutral-500">1 an </span>
            {y1 === null ? <span className="text-neutral-400">—</span> : <Delta value={total - y1} base={y1} />}
          </span>
        </div>
        {lastUpdate && <p className="mt-2 text-xs text-neutral-400">Dernière valeur : {fmtDay(lastUpdate)}</p>}
        <Chart series={series} />
      </section>

      <Split
        title="Perso / Pro"
        rows={wealthBreakdown(active, latest, (a) => a.entity).map((r) => ({
          ...r,
          label: `${ENTITY_STYLE[r.key].icon} ${WEALTH_ENTITY_LABELS[r.key]}`,
          bar: ENTITY_STYLE[r.key].bar,
          note: othersOf(r.key) !== 0 ? `dont autres patrimoines ${fmtEur(othersOf(r.key))}` : undefined,
        }))}
      />

      <ViewCards accounts={active} latest={latest} />
      <OtherAssets accounts={others} latest={latest} />

      <Allocation accounts={active} latest={latest} />
      <Split
        title="Par zone"
        rows={wealthBreakdown(active, latest, (a) => a.zone).map((r) => ({ ...r, label: `${ZONE_STYLE[r.key].icon} ${WEALTH_ZONE_LABELS[r.key]}`, bar: ZONE_STYLE[r.key].bar }))}
      />
    </div>
  );
}

type Latest = ReturnType<typeof latestByAccount>;

/** Les 4 vues : un clic ouvre le détail. */
function ViewCards({ accounts, latest }: { accounts: WealthAccount[]; latest: Latest }) {
  const summary = viewSummary(accounts, latest);
  return (
    <section className="grid grid-cols-2 gap-3">
      {WEALTH_VIEWS.map((v) => {
        const s = summary[v];
        return (
          <Link key={v} to={`${BASE}/vue/${v}`} className={`${card} block space-y-1 p-4 active:bg-neutral-50 dark:active:bg-neutral-800/50`}>
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${VIEW_STYLE[v].bar}`} />
              {VIEW_STYLE[v].flag} {WEALTH_VIEW_LABELS[v]}
            </p>
            <p className="text-xl font-bold tracking-tight tabular-nums">{fmtEur(s.value)}</p>
            <p className="text-xs text-neutral-500">
              {s.count === 0 ? 'Aucun compte' : `${s.count} compte${s.count > 1 ? 's' : ''}`}
              {s.lastAsOf && ` · ${fmtDay(s.lastAsOf)}`}
            </p>
          </Link>
        );
      })}
    </section>
  );
}

/** Immobilier, bitcoin, or, matériel, divers : saisis à la main, comptés dans le total mais hors des 4 vues. */
function OtherAssets({ accounts, latest }: { accounts: WealthAccount[]; latest: Latest }) {
  const groups = OTHER_CATEGORIES.map((c) => ({ c, list: accounts.filter((a) => a.category === c) })).filter((g) => g.list.length > 0);
  return (
    <section className={`${card} overflow-hidden`}>
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="text-sm font-semibold">Autres patrimoines</h2>
        <span className="text-sm font-medium tabular-nums">{fmtEur(accounts.reduce((s, a) => s + (latest.get(a.id)?.value_eur ?? 0), 0))}</span>
      </header>
      {groups.length === 0 && <p className="px-5 pb-3 text-sm text-neutral-500">Immobilier, bitcoin, or, matériel : ajoute-les à la main.</p>}
      {groups.map(({ c, list }) => (
        <div key={c}>
          <p className="px-5 pt-2 text-xs font-medium text-neutral-500">
            {CATEGORY_STYLE[c].icon} {c === 'autre' ? 'Divers' : WEALTH_CATEGORY_LABELS[c]}
          </p>
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {list.map((a) => {
              const l = latest.get(a.id);
              return (
                <li key={a.id}>
                  <Link to={`${BASE}/comptes/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                    <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
                      <span className="truncate">{a.name}</span>
                      <EntityPill entity={a.entity} />
                    </span>
                    <span className="text-sm tabular-nums">{l ? fmtEur(l.value_eur) : '—'}</span>
                    <span className="text-neutral-300">›</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="p-3">
        <Link to={`${BASE}/comptes/nouveau`} className={`${ghostBtn} w-full`}>
          + Ajouter un patrimoine
        </Link>
      </div>
    </section>
  );
}

/** Courbe SVG inline (pas de dépendance de graphes, CLAUDE.md §11). */
export function Chart({ series }: { series: { day: string; total: number }[] }) {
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
      <figcaption className="mt-1 flex justify-between text-xs text-neutral-400 tabular-nums">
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
      <h2 className="text-sm font-semibold">Répartition</h2>
      <div className="flex h-3 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800" aria-hidden>
        {positive.map((r) => (
          <span key={r.category} className={CATEGORY_STYLE[r.category].bar} style={{ width: `${r.pct * 100}%` }} />
        ))}
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.category} className="flex items-center gap-3 text-sm">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY_STYLE[r.category].bar}`} />
            <span className="flex-1">
              {CATEGORY_STYLE[r.category].icon} {WEALTH_CATEGORY_LABELS[r.category]}
            </span>
            <span className="w-14 text-right text-neutral-500 tabular-nums">{r.pct ? fmtPct(r.pct) : ''}</span>
            <span className="w-28 text-right font-medium tabular-nums">{fmtEur(r.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Barre empilée + légende pour une ventilation (perso/pro, zone). Masquée s'il n'y a qu'une part. */
function Split({ title, rows }: { title: string; rows: { key: string; label: string; bar: string; value: number; pct: number; note?: string }[] }) {
  if (rows.length < 2) return null;
  return (
    <section className={`${card} space-y-4 p-5`}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="flex h-3 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800" aria-hidden>
        {rows
          .filter((r) => r.value > 0)
          .map((r) => (
            <span key={r.key} className={r.bar} style={{ width: `${r.pct * 100}%` }} />
          ))}
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 text-sm">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${r.bar}`} />
            <span className="flex-1">
              {r.label}
              {r.note && <span className="block text-xs text-neutral-500">{r.note}</span>}
            </span>
            <span className="w-14 text-right text-neutral-500 tabular-nums">{r.pct ? fmtPct(r.pct) : ''}</span>
            <span className="w-28 text-right font-medium tabular-nums">{fmtEur(r.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
