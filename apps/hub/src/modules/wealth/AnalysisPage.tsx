import { Link } from 'react-router';
import { WEALTH_CATEGORY_LABELS, type WealthHolding } from '@perso/shared';
import { useAccounts, useSnapshots, useLatestHoldings } from './api';
import { useDisplay } from './display';
import { latestValues } from './valuation';
import { BASE, CATEGORY_STYLE, ErrorBanner, Skeleton, card, fmtPct, matchesScope, round2, useScope } from './ui';

export function AnalysisPage() {
  const { scope } = useScope();
  const unit = useDisplay();
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  const active = (accounts.data ?? []).filter((a) => !a.archived && matchesScope(a, scope));
  const holdings = useLatestHoldings(active.map((a) => a.id), snapshots.data);
  if (accounts.error || snapshots.error) return <ErrorBanner error={accounts.error ?? snapshots.error}/>;
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-80"/>;
  const latest = latestValues(unit.project(active, snapshots.data));
  const categories = new Map<typeof active[number]['category'], number>();
  let gross = 0, debt = 0;
  for (const a of active) {
    const amount = latest.get(a.id)?.amount;
    if (!amount) continue;
    if (amount < 0) { debt -= amount; continue; }
    gross += amount;
    categories.set(a.category, (categories.get(a.category) ?? 0) + amount);
  }
  const slices = [...categories].sort((a,b) => b[1] - a[1]);
  function performance(h: WealthHolding) {
    const market = unit.holding(h);
    if (market == null || !h.avg_cost || h.quantity <= 0 || h.price <= 0 || h.asset_class === 'cash') return [];
    const cost = round2(market * h.avg_cost / h.price);
    return [{ symbol: h.symbol, id: h.id, cost, gain: round2(market - cost) }];
  }
  const lines = (holdings.data ?? []).flatMap(performance).sort((a,b) => b.gain - a.gain);
  const basis = lines.reduce((n,p) => n + p.cost,0);
  const gain = lines.reduce((n,p) => n + p.gain,0);
  return (
    <div className="space-y-4">
      <section className="space-y-4 rounded-3xl bg-[#142443] p-5 text-white">
        <h2 className="text-sm text-blue-100">Patrimoine net</h2>
        <p className="break-words text-3xl font-semibold tabular-nums">{latest.size ? unit.money(gross-debt) : '—'}</p>
        <div className="grid grid-cols-2 gap-3 border-t border-white/15 pt-3 text-sm">
          <div>Actifs bruts<strong className="block text-teal-200">{unit.money(gross)}</strong></div>
          <div>Dettes dans le cash<strong className="block text-orange-200">{unit.money(debt ? -debt : 0)}</strong></div>
        </div>
        {latest.size < active.length && <p className="text-xs">Total partiel · relevé ou taux manquant.</p>}
      </section>
      <section className={`${card} space-y-3 p-5 text-sm`}>
        <h2 className="text-base font-semibold">Diversification</h2>
        {slices.length ? <>
          <div className="flex h-4 overflow-hidden rounded-full">
            {slices.map(([k,v]) => <span key={k} className={CATEGORY_STYLE[k].bar} style={{width: `${100*v/gross}%`}}/>)}
          </div>
          {slices.map(([k,v]) => <div key={k} className="flex flex-wrap items-center gap-2">
            <span className={`size-2 rounded-full ${CATEGORY_STYLE[k].bar}`}/>{WEALTH_CATEGORY_LABELS[k]}
            <span className="ml-auto tabular-nums">{unit.money(v)} · {fmtPct(v/gross)}</span>
          </div>)}
          <p className="text-xs text-neutral-500">Part des actifs bruts, avant déduction des soldes négatifs.</p>
        </> : <p>Ajoute un compte valorisé pour voir la répartition.</p>}
      </section>
      <section className={`${card} space-y-3 p-5 text-sm`}>
        <h2 className="text-base font-semibold">Performance des titres</h2>
        {holdings.error ? <ErrorBanner error={holdings.error}/> : holdings.isPending ? <Skeleton className="h-16"/> : lines.length ? <>
          <p className={`text-2xl font-semibold tabular-nums ${gain < 0 ? 'text-rose-600' : 'text-teal-600'}`}>
            {gain > 0 && '+'}{unit.money(gain)} {basis > 0 && <span className="text-sm">{fmtPct(gain/basis,true)}</span>}
          </p>
          <p className="text-xs text-neutral-500">Plus ou moins-value latente sur {lines.length} ligne{lines.length > 1 && 's'} avec prix de revient connu, hors dividendes et frais. Conversion au taux de valorisation.</p>
          {lines.map((p) => <div key={p.id} className="flex justify-between gap-2 border-t border-neutral-200 pt-2 dark:border-neutral-700">
            <span className="break-words">{p.symbol}</span><strong className="tabular-nums">{p.gain>0 && '+'}{unit.money(p.gain)}</strong>
          </div>)}
        </> : <p>Renseigne un prix de revient et un cours pour mesurer tes gains ou pertes latents.</p>}
        <Link className="block py-2 font-medium text-indigo-600 dark:text-indigo-300" to={`${BASE}/positions`}>Voir les positions →</Link>
      </section>
    </div>
  );
}
