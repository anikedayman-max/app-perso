import { useState } from 'react';
import { Link } from 'react-router';
import { WEALTH_ENTITY_LABELS, type WealthAccount, type WealthEntity, type WealthHolding } from '@perso/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useOnline } from '../../lib/useOnline';
import { today, useAccounts, useSaveBalances, useSnapshots } from './api';
import { blankStock, parsePortfolio, reviewPortfolio, stockNumber, type StockLine } from './securities';
import { saveStocks } from './localStocks';
import { useRate } from './rate';
import { latestValues } from './valuation';
import { BASE, ErrorBanner, Skeleton, card, field, fmtMoney, ghostBtn, primaryBtn, round2, useScope } from './ui';

export function StockPage() {
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-64"/>;
  if (accounts.error || snapshots.error) return <ErrorBanner error={accounts.error ?? snapshots.error}/>;
  const available = accounts.data.filter((a) => !a.archived && a.source === 'manual' && a.zone === 'ma' &&
    a.currency === 'MAD' && a.category === 'cto');
  const latest = latestValues(snapshots.data);
  return <StockEditor accounts={available} current={(id) => latest.get(id)?.value}/>;
}

function StockEditor({ accounts, current }: { accounts: WealthAccount[]; current: (id: string) => number | undefined }) {
  const { scope, setScope } = useScope();
  const [entity, setEntity] = useState<WealthEntity>(scope.entity ?? 'perso');
  const [target, setTarget] = useState('');
  const [newId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState('Wafabourse');
  const [rows, setRows] = useState<StockLine[]>([]);
  const [message, setMessage] = useState('');
  const [progress, setProgress] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [saved, setSaved] = useState<{ id: string; local: boolean; total: number }>();
  const rate = useRate('MAD');
  const save = useSaveBalances();
  const qc = useQueryClient();
  const online = useOnline();
  const options = accounts.filter((a) => a.entity === entity);
  const account = options.find((a) => a.id === target);
  const duplicate = options.some((a) => a.name.toLowerCase().trim() === name.trim().toLowerCase());
  const creating = target === 'new';
  const validTarget = creating ? name.trim() && !duplicate : account;
  const review = reviewPortfolio(rows);
  const busy = !!progress || save.isPending;
  const valid = !busy && validTarget && review.lines && confirmed && rate.value && rate.value <= 1000000 && online;
  const mad = (v: number) => fmtMoney(v, 'MAD');

  function change(lines: StockLine[]) {
    setRows(lines);
    setConfirmed(false);
    save.reset();
  }
  async function read(files: File[]) {
    if (!files.length || busy) return;
    if (files.length > 5 || files.some((f) => f.size > 12000000)) {
      setMessage('Choisis jusqu’à 5 images de 12 Mo maximum chacune.');
      return;
    }
    setProgress('Préparation…');
    setMessage('');
    try {
      const { readPortfolio } = await import('./ocr');
      const text = await readPortfolio(files, setProgress);
      const added = parsePortfolio(text);
      change([...rows, ...added]);
      setMessage(added.length ? `${added.length} ligne(s) détectée(s). Compare les quantités, PRU et cours avec la capture.`
        : 'Aucune ligne exploitable. Recadre la capture sur le tableau ou ajoute une ligne manuellement.');
    } catch {
      setMessage('Lecture impossible. Réessaie avec une capture plus nette ou saisis les titres.');
    } finally { setProgress(''); }
  }
  async function submit() {
    if (!valid || !review.lines || !rate.value) return;
    const { total, lines } = review;
    const id = account?.id ?? newId;
    const day = today();
    const fx = rate.value;
    try {
      await save.mutateAsync([{ account_id: id, as_of: day, amount: total, entity, zone: 'ma', currency: 'MAD',
      input_currency: 'MAD', input_rate: fx, account_rate: fx, value: total, value_eur: round2(total / fx),
      ...(creating ? { create_name: name.trim(), category: 'cto' as const } : {}),
      }]);
    } catch { return; }
    const owner = account?.user_id ?? qc.getQueryData<WealthAccount[]>(['wealth','accounts'])?.find((a) => a.id === id)?.user_id;
    let local = false;
    if (owner) {
      const holdings: WealthHolding[] = lines.map((l) => ({
        id: crypto.randomUUID(), user_id: owner, account_id: id, as_of: day, created_at: new Date().toISOString(),
        symbol: l.symbol, name: null, quantity: l.quantity, avg_cost: l.avg_cost, price: l.price, currency: 'MAD',
        asset_class: 'action', value_eur: round2(l.value / fx),
      }));
      try { saveStocks(owner, id, total, holdings); local = true; } catch { /* Le solde est déjà confirmé. */ }
    }
    setSaved({ id, local, total });
    setScope({ country: 'ma', entity });
    await qc.invalidateQueries({ queryKey: ['wealth','positions'] });
    window.scrollTo(0,0);
  }
  if (saved) return <section className={`${card} space-y-4 p-5`}>
    <h2 role="status" className="font-semibold">Portefeuille enregistré · {mad(saved.total)}</h2>
    <p className="text-sm">{saved.local ? 'Le détail des titres est conservé dans ce navigateur.' : 'Le solde est synchronisé. Le détail n’a pas pu être conservé sur cet appareil.'}</p>
    <Link className={primaryBtn} to={`${BASE}/positions`}>Voir les positions</Link>
    <Link className={ghostBtn} to={`${BASE}/comptes/${saved.id}`}>Voir le compte</Link>
  </section>;
  return <div className="space-y-4">
    <Link to={`${BASE}/positions`} className={ghostBtn}>‹ Positions</Link>
    <fieldset disabled={busy} onChange={() => setConfirmed(false)} className="min-w-0 space-y-4 text-sm">
      <section className={`${card} space-y-3 p-4`}>
        <h2 className="text-lg font-semibold">Actions au Maroc · MAD</h2>
        <p>Importe une capture du portefeuille complet, par exemple Wafabourse. Affiche les colonnes valeur, quantité, prix de revient et cours. La lecture reste sur cet appareil.</p>
        <select className={field} aria-label="Titulaire" value={entity} onChange={(e) => {setEntity(e.target.value as WealthEntity);setTarget('');}}>
          {(['perso','pro'] as const).map((e) => <option key={e} value={e}>{WEALTH_ENTITY_LABELS[e]}</option>)}
        </select>
        <select className={field} aria-label="Compte-titres" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Choisir un compte-titres MAD</option>
          {options.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.institution}</option>)}
          <option value="new">+ Créer un compte-titres</option>
        </select>
        {creating && <input className={field} aria-label="Nom du compte" value={name} maxLength={80} onChange={(e) => setName(e.target.value)}/>}
        {creating && duplicate && <p role="alert">Ce compte existe déjà. Sélectionne-le dans la liste.</p>}
        <input className={field} type="file" aria-label="Captures du portefeuille" accept="image/*" multiple onChange={(e) => {void read(Array.from(e.target.files ?? []));e.target.value='';}}/>
        {(progress || message) && <p role="status">{progress || message}</p>}
      </section>
      {rows.map((row,i) => <article key={i} className={`${card} space-y-2 p-4`}>
        <div className="flex items-center justify-between"><strong>Action {i+1}</strong>
          <button className={ghostBtn} onClick={() => change(rows.filter((_,j) => j!==i))}>Retirer</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['symbol','quantity','cost','price'] as const).map((k) => <label key={k} className="min-w-0 text-xs">
            {{symbol:'Titre ou symbole', quantity:'Quantité', cost:'PRU · facultatif', price:'Cours en MAD'}[k]}
            <input className={field} inputMode={k === 'symbol' ? 'text' : 'decimal'} value={row[k]}
              onChange={(e) => change(rows.map((r,j) => j===i ? {...r,[k]:e.target.value}:r))}/>
          </label>)}
        </div>
        {stockNumber(row.quantity) && stockNumber(row.price) && <p className="text-right text-sm font-semibold tabular-nums">
          {mad(round2(stockNumber(row.quantity)! * stockNumber(row.price)!))}
        </p>}
      </article>)}
      <button className={`${ghostBtn} w-full`} onClick={() => change([...rows,blankStock()])}>+ Ajouter une action</button>
      {rows.length > 0 && <section className={`${card} space-y-3 p-4`}>
        {review.error && <p role="alert">{review.error}</p>}
        {review.total != null && <>
          {account && current(account.id) != null && <p>Ancien solde · {mad(current(account.id)!)}</p>}
          <p className="text-xl font-semibold">Total · {mad(review.total)}</p>
          <label className="block">Taux de change · MAD pour 1 EUR<input className={field} value={rate.text} inputMode="decimal" onChange={(e) => rate.setManual(e.target.value)}/></label>
          {rate.hint}
          <p>Seul le total est synchronisé. Le détail remplace les lignes de ce compte dans ce navigateur et disparaît si ses données sont effacées.</p>
        </>}
      </section>}
    </fieldset>
    {review.lines && <label className="flex gap-3 text-sm"><input className="size-5 shrink-0" type="checkbox" disabled={busy || !validTarget} checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}/>
      Je confirme le portefeuille complet. Ce total remplace le solde du jour, sans s’ajouter au précédent.</label>}
    {!online && <p>Reconnecte-toi pour enregistrer.</p>}
    <ErrorBanner error={save.error}/>
    <button className={`${primaryBtn} w-full`} disabled={!valid} onClick={() => void submit()}>{save.isPending ? 'Enregistrement…' : 'Enregistrer le portefeuille'}</button>
  </div>;
}
