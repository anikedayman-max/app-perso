import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  WEALTH_ENTITY_LABELS, WEALTH_SOURCE_LABELS, WEALTH_ZONE_LABELS, viewParts, wealthView,
  type WealthAccount, type WealthEntity,
} from '@perso/shared';
import { useOnline } from '../../lib/useOnline';
import { today, useAccounts, useSaveBalances, useScanCapture, useSnapshots, type Balance, type NewBank } from './api';
import { toJpegBase64 } from './image';
import { candidates, normalize, propose, readBalances, type Proposal } from './imports';
import { useRate } from './rate';
import { amountOf, latestValues, needsUpdate, type Latest } from './valuation';
import {
  BASE, EntityPill, ErrorBanner, Skeleton, card, field, fmtDay, fmtEur, fmtMoney, ghostBtn, matchesScope,
  parseAmount, parseRate, primaryBtn, round2, scopeLabel, useScope, type Scope,
} from './ui';

export function CapturePage() {
  const { scope } = useScope();
  const [params] = useSearchParams();
  const view = wealthView.safeParse(params.get('view'));
  const selected = view.success ? viewParts(view.data) : scope;
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;
  const active = accounts.data.filter((a) => !a.archived && matchesScope(a, selected));
  return <Editor accounts={active} latest={latestValues(snapshots.data)} scope={selected} />;
}

const accountLabel = (a: WealthAccount) =>
  [WEALTH_ENTITY_LABELS[a.entity], WEALTH_ZONE_LABELS[a.zone], a.name, a.institution].filter(Boolean).join(' · ');

function Editor({ accounts, latest, scope }: { accounts: WealthAccount[]; latest: Latest; scope: Scope }) {
  const [entered, setEntered] = useState<Record<string, string>>({});
  const [rates, setRates] = useState<Record<string, string>>({});
  const [imports, setImports] = useState<Proposal[]>([]);
  const [owner, setOwner] = useState<WealthEntity>(scope.entity ?? 'perso');
  const [progress, setProgress] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  const [saved, setSaved] = useState(0);
  const scan = useScanCapture();
  const save = useSaveBalances();
  const online = useOnline();
  const manual = accounts.filter((a) => a.source === 'manual')
    .sort((a,b) => Number(needsUpdate(b,latest.get(b.id))) - Number(needsUpdate(a,latest.get(a.id))));
  const auto = accounts.filter((a) => a.source !== 'manual');
  const mad = useRate(manual.some((a) => a.currency === 'MAD') || imports.some((r) => r.currency === 'MAD'));
  const busy = Boolean(progress) || save.isPending;
  const date = today();
  const staleSelection = Object.entries(entered).some(([id, value]) => value.trim() && !manual.some((a) => a.id === id));

  async function load(files: File[], capture: boolean) {
    if (!files.length || busy) return;
    if (files.length > 10) { setMessages(['Sélectionne 10 captures au maximum par envoi.']); return; }
    const notes: string[] = [];
    setSaved(0);
    setMessages([]);
    for (const [i, file] of files.entries()) {
      const source = `Capture ${i + 1} · ${file.name}`;
      setProgress(`Lecture ${i+1} / ${files.length}…`);
      try {
        let added: Proposal[];
        if (capture) {
          const image = await toJpegBase64(file);
          const result = await scan.mutateAsync({ image, entity: owner, currency: 'MAD' });
          if (result.note) notes.push(`${source} · ${result.note}`);
          if (!result.accounts.length) notes.push(`${source} · Aucun solde reconnu.`);
          added = result.accounts.map((a) => propose(manual, a, owner, a.currency ? source : source + ' · MAD à confirmer', true));
        } else {
          added = await readBalances(file, manual, scope.entity);
        }
        setImports((old) => [...old, ...added]);
      } catch (e) {
        notes.push(`${file.name} · ${e instanceof Error ? e.message : 'Lecture impossible'}`);
      }
    }
    setMessages(notes);
    setProgress('');
  }

  function patch(id: string, change: Partial<Proposal>) {
    setImports((prev) => prev.map((r) => r.id === id ? { ...r, ...change } : r));
  }

  const create: NewBank[] = [];
  const balances: Balance[] = [];
  const issues = new Set<string>();
  if (staleSelection) issues.add('La sélection de comptes a changé. Rouvre la mise à jour avant de valider.');
  const warnings: string[] = [];
  const used = new Set<string>();
  const currencies = new Set<string>();
  const changes: { label: string; before?: number; after: number }[] = [];
  function add(id: string, label: string, currency: string, text: string) {
    if (used.has(id)) issues.add(`${label} apparaît plusieurs fois. Garde une seule ligne.`);
    used.add(id);
    const value = parseAmount(text);
    if (currency !== 'EUR') currencies.add(currency);
    const fx = currency === 'EUR' ? 1 : parseRate(currency === 'MAD' ? mad.text : rates[currency] ?? '');
    if (value === null || Math.abs(value) >= 1e12) { issues.add(`Solde à compléter ou à corriger pour ${label}.`); return; }
    if (!fx || !Number.isFinite(fx)) { issues.add(`Vérifie le taux EUR/${currency}.`); return; }
    const eur = round2(value / fx);
    if (Math.abs(eur) >= 1e12) { issues.add(`Montant converti trop élevé pour ${label}.`); return; }
    const last = latest.get(id);
    if (last?.as_of === date) warnings.push(`${label} · Remplace la valeur du jour.`);
    if (last && last.value !== value && Math.abs(value - last.value) > Math.abs(last.value) * .25)
      warnings.push(`${label} · Variation supérieure à 25 % ou passage depuis zéro.`);
    changes.push({ label, before: last?.value_eur, after: eur });
    balances.push({ account_id: id, as_of: date, value, value_eur: eur });
  }
  for (const a of manual) {
    const text = entered[a.id]?.trim();
    if (text) add(a.id, accountLabel(a), a.currency, text);
  }
  for (const row of imports) {
    if (row.target === 'skip') continue;
    if (row.target === 'new' && row.capture && row.entity && row.currency === 'MAD') {
      const name = row.name.trim();
      const duplicate = [...manual.filter((a) => a.zone === 'ma' && a.currency === 'MAD'), ...create]
        .some((a) => a.id !== row.id && a.entity === row.entity && normalize(a.name) === normalize(name));
      if (!name || name.length > 80 || duplicate) { issues.add(`Nom manquant ou déjà utilisé pour « ${name} ».`); continue; }
      create.push({ id: row.id, name, category: row.category, entity: row.entity });
      add(row.id, `${WEALTH_ENTITY_LABELS[row.entity]} · Maroc · ${name}`, 'MAD', row.amount);
    } else {
      const a = candidates(manual, row).find((x) => x.id === row.target);
      if (!a) { issues.add(`Associe ou ignore « ${row.name} ».`); continue; }
      add(a.id, accountLabel(a), a.currency, row.amount);
    }
  }
  const impact = round2(changes.reduce((s,c) => s + c.after - (c.before ?? 0), 0));
  const valid = !busy && online && !issues.size && balances.length > 0;
  function submit() {
    if (!valid) return;
    save.mutate({ balances, create }, { onSuccess: () => {
      setSaved(balances.length);
      setImports([]);
      setEntered({});
      setMessages([]);
      window.scrollTo(0,0);
    } });
  }

  return (
    <div className="space-y-4">
      <Link to={BASE} className={ghostBtn}>‹ Synthèse</Link>
      <section className="rounded-3xl bg-[#142443] p-5 text-white">
        <h2 className="text-xl font-semibold">Mettre à jour</h2>
        <p className="mt-1 text-sm text-blue-100">{scopeLabel(scope)} · {fmtDay(date)}</p>
        <p className="mt-3 text-sm">Seules les lignes renseignées seront enregistrées.</p>
      </section>
      {saved > 0 && <p role="status" className={`${card} p-4 text-sm`}>{saved} relevé{saved > 1 ? 's enregistrés' : ' enregistré'}. <Link className="underline" to={BASE}>Voir la synthèse</Link></p>}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Importer des soldes</h2>
          {scope.country !== 'fr' && <>
            {!scope.entity && <div role="group" aria-label="Titulaire des prochaines captures" className="flex gap-2">
              {(['perso','pro'] as const).map((e) => (
                <button key={e} type="button" className={`${ghostBtn} flex-1 border border-neutral-300 aria-pressed:border-indigo-500 aria-pressed:font-bold`}
                  onClick={() => setOwner(e)} aria-pressed={owner === e}>{WEALTH_ENTITY_LABELS[e]}</button>
              ))}
            </div>}
            <label className="block">
              <span className="mb-1 block">Captures Maroc · {WEALTH_ENTITY_LABELS[owner]} · MAD</span>
              <input type="file" multiple accept="image/*" disabled={!online} className={field}
                onChange={(e) => { void load(Array.from(e.target.files ?? []), true); e.target.value = ''; }} />
            </label>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Jusqu’à 10 images du même titulaire par envoi. Lecture par IA, à vérifier avant validation.</p>
          </>}
          <label className="block">
            <span className="mb-1 block">Fichier CSV de soldes du jour</span>
            <input type="file" accept=".csv,text/csv" className={field}
              onChange={(e) => { void load(Array.from(e.target.files ?? []), false); e.target.value = ''; }} />
          </label>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">En-tête attendu <code>compte;solde;devise</code> · <a className="underline" download="soldes.csv" href="data:text/csv;charset=utf-8,compte%3Bsolde%3Bdevise%0ALivret%3B1250%2C50%3BEUR%0A">Modèle CSV</a></p>
          {progress && <p role="status">{progress}</p>}
          {messages.map((m,i) => <p role="alert" key={i} className="break-words text-amber-700 dark:text-amber-300">{m}</p>)}
        </section>
        {imports.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Vérifie les correspondances</h2>
          {imports.map((r) => {
            const foreign = r.capture && r.currency !== 'MAD';
            return (
              <div key={r.id} className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-700">
                <p className="break-words text-xs text-neutral-500 dark:text-neutral-400">{r.entity && <EntityPill entity={r.entity}/>} {r.source}</p>
                <div className="flex items-center justify-between gap-2">
                  <strong className="min-w-0 break-words">{r.name} · {r.currency}</strong>
                  <button className={ghostBtn} onClick={() => setImports((old) => old.filter((x) => x.id !== r.id))}>Retirer</button>
                </div>
                {foreign ? <p>Devise différente du MAD. Ligne ignorée.</p> : <>
                  <select className={field} aria-label={`Compte pour ${r.name}`} value={r.target} onChange={(e) => patch(r.id, { target: e.target.value })}>
                    <option value="">Choisir un compte</option>
                    {candidates(manual,r).map((a) => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
                    {r.capture && r.entity && <option value="new">Créer un compte · {WEALTH_ENTITY_LABELS[r.entity]} Maroc</option>}
                    <option value="skip">Ignorer cette ligne</option>
                  </select>
                  {r.target === 'new' && <>
                    <input className={field} maxLength={80} aria-label="Nom à créer" value={r.name} onChange={(e) => patch(r.id,{ name:e.target.value })}/>
                    <select className={field} aria-label="Catégorie" value={r.category} onChange={(e) => patch(r.id,{ category:e.target.value === 'cto' ? 'cto' : 'cash' })}>
                      <option value="cash">Courant</option><option value="cto">Titres</option>
                    </select>
                  </>}
                  {r.target !== 'skip' && <input className={field} inputMode="decimal" aria-label={`Solde ${r.currency} · ${r.name}`}
                    value={r.amount} placeholder="Solde à compléter" onChange={(e) => patch(r.id, { amount:e.target.value })} />}
                </>}
              </div>
            );
          })}
        </section>}
        {manual.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Saisie groupée</h2>
          {manual.map((a) => {
            const last = latest.get(a.id);
            return (
              <label key={a.id} className="flex items-center justify-between gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-700">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">{a.name} <EntityPill entity={a.entity}/></span>
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400">{WEALTH_ZONE_LABELS[a.zone]} · {last ? fmtDay(last.as_of) : 'Sans relevé'}</span>
                  {last && <span className="block text-xs tabular-nums">{fmtMoney(last.value, a.currency)}</span>}
                  {needsUpdate(a,last) && <span className="block text-xs text-amber-700 dark:text-amber-300">À actualiser</span>}
                </span>
                <span className="w-2/5">
                  <input inputMode="decimal" placeholder={a.currency} className={field} value={entered[a.id] ?? ''}
                    onChange={(e) => { setSaved(0); setEntered({ ...entered, [a.id]: e.target.value }); }}/>
                </span>
              </label>
            );
          })}
        </section>}
        {currencies.size > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Conversion en euros</h2>
          {[...currencies].map((c) => (
            <div key={c}>
              <label className="flex items-center gap-2">
                <span className="shrink-0">1 EUR =</span>
                <input className={field} inputMode="decimal" aria-label={`Taux EUR/${c}`} value={c === 'MAD' ? mad.text : rates[c] ?? ''}
                  onChange={(e) => c === 'MAD' ? mad.setManual(e.target.value) : setRates({ ...rates, [c]: e.target.value })}/>
                {c}
              </label>
              {c === 'MAD' && mad.hint}
            </div>
          ))}
        </section>}
        {(used.size > 0 || issues.size > 0) && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Avant validation · {fmtDay(date)}</h2>
          {changes.map((c,i) => <div key={i}>
            <p className="break-words">{c.label}</p>
            <p className="tabular-nums">{c.before == null ? 'Sans relevé' : fmtEur(c.before,true)} → <strong>{fmtEur(c.after,true)}</strong></p>
          </div>)}
          {[...issues, ...warnings].map((m,i) => <p key={i} className="text-amber-800 dark:text-amber-300">{m}</p>)}
          {!issues.size && <div className="rounded-2xl bg-[#142443] p-4 text-white">
            <p>Valeur de la sélection après validation</p>
            {accounts.some((a) => !latest.has(a.id) && !used.has(a.id)) && <p className="text-xs text-amber-200">Total partiel, certains comptes restent sans valeur.</p>}
            <p className="text-2xl font-semibold tabular-nums">{fmtEur(amountOf(accounts,latest)+impact,true)}</p>
            <p>{impact > 0 && '+'}{fmtEur(impact,true)} · {balances.length} relevé{balances.length > 1 && 's'}</p>
          </div>}
          {!online && <p>Reconnecte-toi pour enregistrer.</p>}
          <ErrorBanner error={save.error}/>
          <button type="button" className={`${primaryBtn} w-full`} onClick={submit} disabled={!valid}>
            {save.isPending ? 'Enregistrement…' : 'Valider les soldes'}
          </button>
        </section>}
      </fieldset>
      {auto.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
        <h2 className="font-semibold">Relevés automatiques</h2>
        {auto.map((a) => {
          const last = latest.get(a.id);
          return <Link key={a.id} to={`${BASE}/comptes/${a.id}`} className="block border-t border-neutral-200 pt-3 dark:border-neutral-700">
            <strong>{a.name}</strong> <EntityPill entity={a.entity}/>
            <span className="block text-xs">{WEALTH_SOURCE_LABELS[a.source]} · {last ? fmtEur(last.value_eur,true) : 'Sans relevé'}</span>
            {last && <span className="block text-xs">Solde du {fmtDay(last.as_of)} · reçu le {new Date(last.updated_at).toLocaleString('fr-FR')}</span>}
            {needsUpdate(a,last) && <span className="text-xs text-amber-700 dark:text-amber-300">Synchronisation à vérifier</span>}
          </Link>;
        })}
      </section>}
      <Link to={`${BASE}/comptes/nouveau`} className={`${ghostBtn} w-full`}>+ Ajouter un compte ou un bien</Link>
    </div>
  );
}
