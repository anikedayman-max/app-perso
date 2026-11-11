import { Link, Navigate, useParams } from 'react-router';
import { WEALTH_CATEGORY_LABELS, WEALTH_SOURCE_LABELS, WEALTH_VIEW_LABELS, accountKind, latestByAccount, netWorthSeries, viewOf, viewParts, wealthView, type WealthAccount } from '@perso/shared';
import { useAccounts, useSnapshots } from './api';
import { Chart } from './OverviewPage';
import { BASE, CATEGORY_STYLE, EmptyState, ErrorBanner, Skeleton, VIEW_STYLE, card, fmtDay, fmtEur, ghostBtn, primaryBtn } from './ui';

const SECTIONS = [
  { kind: 'courant', title: 'Comptes courants' },
  { kind: 'titres', title: 'Comptes titres' },
] as const;

/** Détail d'une des 4 vues : total, courbe, comptes courants et comptes titres. */
export function ViewPage() {
  const parsed = wealthView.safeParse(useParams().view);
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  if (!parsed.success) return <Navigate to={BASE} replace />;
  const view = parsed.data;
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;

  const mine = accounts.data.filter((a) => !a.archived && viewOf(a) === view);
  const ids = new Set(mine.map((a) => a.id));
  const snaps = snapshots.data.filter((s) => ids.has(s.account_id));
  const latest = latestByAccount(snaps);
  const total = [...latest.values()].reduce((s, v) => s + v.value_eur, 0);
  const { country } = viewParts(view);

  return (
    <div className="space-y-4">
      <Link to={BASE} className={ghostBtn}>
        ‹ Vue
      </Link>
      <section className={`${card} p-5`}>
        <p className="text-sm text-neutral-500">
          {VIEW_STYLE[view].flag} {WEALTH_VIEW_LABELS[view]}
        </p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{fmtEur(total)}</p>
        <Chart series={netWorthSeries(snaps)} />
      </section>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {country === 'ma' && (
          <Link to={`${BASE}/comptes/capture?view=${view}`} className={primaryBtn}>
            📷 Importer une capture
          </Link>
        )}
        <Link to={`${BASE}/comptes/nouveau?view=${view}`} className={country === 'ma' ? ghostBtn : primaryBtn}>
          + Nouveau compte
        </Link>
      </div>

      {mine.length === 0 && (
        <EmptyState icon={VIEW_STYLE[view].flag} title="Aucun compte dans cette vue">
          {country === 'ma' ? 'Importe une capture de tes soldes ou ajoute un compte à la main.' : 'Ajoute un compte à la main ; Qonto et Interactive Brokers arrivent avec les relevés automatiques.'}
        </EmptyState>
      )}

      {SECTIONS.map(({ kind, title }) => {
        const list = mine.filter((a) => accountKind(a.category) === kind);
        if (list.length === 0) return null;
        return <Section key={kind} title={title} list={list} latest={latest} />;
      })}
    </div>
  );
}

function Section({ title, list, latest }: { title: string; list: WealthAccount[]; latest: ReturnType<typeof latestByAccount> }) {
  const sum = list.reduce((s, a) => s + (latest.get(a.id)?.value_eur ?? 0), 0);
  return (
    <section className={`${card} overflow-hidden`}>
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="text-sm font-medium tabular-nums">{fmtEur(sum)}</span>
      </header>
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {list.map((a) => {
          const l = latest.get(a.id);
          return (
            <li key={a.id}>
              <Link to={`${BASE}/comptes/${a.id}`} className="flex items-center gap-3 px-5 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{a.name}</span>
                  <span className="block truncate text-xs text-neutral-500">
                    {CATEGORY_STYLE[a.category].icon} {WEALTH_CATEGORY_LABELS[a.category]} · {a.institution ?? WEALTH_SOURCE_LABELS[a.source]}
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
}
