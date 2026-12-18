import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  WEALTH_CATEGORIES, WEALTH_CATEGORY_LABELS, WEALTH_ENTITIES, WEALTH_ZONES, WEALTH_ENTITY_LABELS, WEALTH_SOURCE_LABELS, WEALTH_ZONE_LABELS, viewParts, wealthView,
  type WealthAccount, type WealthEntity, type WealthCategory, type WealthZone,
} from '@perso/shared';
import { useOnline } from '../../lib/useOnline';
import { today, useAccounts, useImportLinks, useSaveBalances, useScanCapture, useSnapshots, type Balance } from './api';
import { toJpegBase64 } from './image';
import { candidates, match, normalize, propose, readBalances, type Proposal } from './imports';
import { useRates } from './rate';
import { amountOf, latestValues, needsUpdate, type Latest } from './valuation';
import {
  BASE, EntityPill, ErrorBanner, Skeleton, card, field, fmtDay, fmtEur, fmtMoney, ghostBtn, matchesScope, MANUAL_CURRENCIES,
  parseAmount, primaryBtn, round2, scopeLabel, useScope, type Scope,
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

function Editor({ accounts, latest, scope }: { accounts: WealthAccount[]; latest: Latest; scope: Scope }) {
  const [entered, setEntered] = useState<Record<string, string>>({});
  const [inputCodes, setInputCodes] = useState<Record<string, string>>({});
  const [imports, setImports] = useState<Proposal[]>([]);
  const [owner, setOwner] = useState<WealthEntity>(scope.entity ?? 'perso');
  const [zone, setZone] = useState<WealthZone>(scope.country ?? 'fr');
  const [progress, setProgress] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  const [saved, setSaved] = useState(0);
  const links = useImportLinks();
  const scan = useScanCapture();
  const save = useSaveBalances();
  const online = useOnline();
  const manual = accounts.filter((a) => a.source === 'manual')
    .sort((a,b) => Number(needsUpdate(b,latest.get(b.id))) - Number(needsUpdate(a,latest.get(a.id))));
  const auto = accounts.filter((a) => a.source !== 'manual');
  const busy = Boolean(progress) || save.isPending;
  const date = today();
  const staleSelection = Object.entries(entered).some(([id, value]) => value.trim() && !manual.some((a) => a.id === id));
  const rates = useRates([
    ...manual.filter((a) => entered[a.id]?.trim()).flatMap((a) => [a.currency, inputCodes[a.id] ?? a.currency]),
    ...imports.filter((r) => r.target !== 'skip').flatMap((r) => [r.currency, manual.find((a) => a.id === r.target)?.currency ?? r.accountCurrency]),
  ]);

  async function load(files: File[], capture: boolean) {
    if (!files.length || busy || !links.data) return;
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
          const result = await scan.mutateAsync({ image, entity: owner, currency: zone === 'ma' ? 'MAD' : 'EUR' });
          if (result.note) notes.push(`${source} · ${result.note}`);
          if (!result.accounts.length) notes.push(`${source} · Aucun solde reconnu.`);
          added = result.accounts.map((a) => {
            const row = propose(a, owner, zone, source, 'capture');
            return a.currency ? match(accounts, links.data, row) : { ...row, reason: 'Devise illisible, à confirmer' };
          });
        } else {
          added = (await readBalances(file, owner, zone, scope)).map((row) => match(accounts, links.data, row));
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
    setImports((prev) => prev.map((r) => {
      if (r.id !== id) return r;
      const next = { ...r, ...change };
      if (change.currency || change.entity || change.zone) {
        if (change.currency) next.accountCurrency = change.currency;
        return match(accounts, links.data ?? [], next);
      }
      return change.target ? { ...next, reason: 'Choix manuel' } : next;
    }));
  }

  const balances: Balance[] = [];
  const issues = new Set<string>();
  if (staleSelection) issues.add('La sélection de comptes a changé. Rouvre la mise à jour avant de valider.');
  const warnings: string[] = [];
  const used = new Set<string>();
  const remembered = new Set<string>();
  const changes: { label: string; before?: number; after: number; native: string }[] = [];
  type Destination = Pick<WealthAccount, 'id' | 'name' | 'entity' | 'zone' | 'currency'>;
  const created: Destination[] = [];
  function add(a: Destination, input: string, text: string, row?: Proposal) {
    const { id, entity, zone, currency } = a;
    const label = [WEALTH_ENTITY_LABELS[entity], WEALTH_ZONE_LABELS[zone], a.name].join(' · ');
    if (used.has(id)) issues.add(`${label} apparaît plusieurs fois. Garde une seule ligne.`);
    used.add(id);
    const amount = parseAmount(text);
    const src = rates.forCode(input).value;
    const dst = rates.forCode(currency).value;
    if (amount === null || Math.abs(amount) >= 1e12) { issues.add(`Solde à corriger pour ${label}.`); return; }
    if (!src || !dst || !Number.isFinite(src + dst)) { issues.add(`Vérifie les taux pour ${label}.`); return; }
    const eur = round2(amount / src);
    const value = input === currency ? amount : round2(amount * dst / src);
    if (Math.max(Math.abs(eur), Math.abs(value)) >= 1e12) { issues.add(`Montant converti trop élevé pour ${label}.`); return; }
    const last = latest.get(id);
    if (last?.as_of === date) warnings.push(`${label} · Remplace la valeur du jour.`);
    if (last && last.value !== value && Math.abs(value - last.value) > Math.abs(last.value) * .25)
      warnings.push(`${label} · Variation supérieure à 25 % ou passage depuis zéro.`);
    const native = input !== currency ? `${fmtMoney(amount,input)} → ${fmtMoney(value,currency)}` : fmtMoney(value,currency);
    changes.push({ label, before: last?.value_eur, after: eur, native });
    if (row?.remember) {
      const key = JSON.stringify([row.origin,normalize(row.label),entity,zone,input]);
      if (remembered.has(key)) issues.add(`« ${row.label} » est ambigu. Mémorise au plus une correspondance.`);
      remembered.add(key);
    }
    balances.push({
      account_id:id, as_of:date, value, value_eur:eur, amount, entity, zone, currency,
      input_currency:input, input_rate:src, account_rate:dst,
      ...(row?.target === 'new' ? { create_name:a.name, category:row.category } : {}),
      ...(row?.remember ? { origin:row.origin, label:normalize(row.label) } : {}),
    });
  }
  for (const a of manual) {
    const text = entered[a.id]?.trim();
    if (text) add(a, inputCodes[a.id] ?? a.currency, text);
  }
  for (const row of imports) {
    if (row.target === 'skip') continue;
    if (row.target === 'new') {
      const name = row.name.trim();
      const duplicate = [...accounts, ...created].some((a) => a.id !== row.id && a.zone === row.zone &&
        a.currency === row.accountCurrency && a.entity === row.entity && normalize(a.name) === normalize(name));
      if (!name || name.length > 80 || duplicate) { issues.add(`Nom manquant ou déjà utilisé pour « ${name} ».`); continue; }
      const a = { id:row.id, name, entity:row.entity, zone:row.zone, currency:row.accountCurrency };
      created.push(a);
      add(a,row.currency,row.amount,row);
    } else {
      const a = candidates(manual, row).find((x) => x.id === row.target);
      if (!a) { issues.add(`Associe ou ignore « ${row.label} ».`); continue; }
      add(a,row.currency,row.amount,row);
    }
  }
  const impact = round2(changes.reduce((s,c) => s + c.after - (c.before ?? 0), 0));
  const valid = !busy && online && !issues.size && balances.length > 0;
  function submit() {
    if (!valid) return;
    save.mutate(balances, { onSuccess: () => {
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
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Chaque fichier reprend le titulaire et la zone choisis. Pour mélanger les titulaires ou les pays, sélectionne « Ensemble » et « Toutes zones » dans la synthèse.</p>
          <ImportScope scope={scope} owner={owner} zone={zone} pickOwner={setOwner} pickZone={setZone}/>
          <ErrorBanner error={links.error}/>
          <label className="block">
            <span className="mb-1 block">Captures de soldes · {WEALTH_ENTITY_LABELS[owner]} · {WEALTH_ZONE_LABELS[zone]}</span>
            <input type="file" multiple accept="image/*" disabled={!online || !links.data || links.isFetching} className={field}
              onChange={(e) => { void load(Array.from(e.target.files ?? []), true); e.target.value = ''; }} />
          </label>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Jusqu’à 10 images du même titulaire par envoi. Vérifie les soldes lus par IA.</p>
          <label className="block">
            <span className="mb-1 block">Fichier CSV de soldes du jour</span>
            <input type="file" accept=".csv,text/csv" disabled={!links.data || links.isFetching} className={field}
              onChange={(e) => { void load(Array.from(e.target.files ?? []), false); e.target.value = ''; }} />
          </label>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Colonnes <code>compte;solde;devise</code>, puis <code>titulaire;zone</code> en option · <a className="underline" download="soldes.csv" href="data:text/csv;charset=utf-8,compte%3Bsolde%3Bdevise%3Btitulaire%3Bzone%0ALivret%3B1250%2C50%3BEUR%3Bperso%3Bfr%0A">Modèle CSV</a></p>
          {progress && <p role="status">{progress}</p>}
          {messages.map((m,i) => <p role="alert" key={i} className="break-words text-amber-700 dark:text-amber-300">{m}</p>)}
        </section>
        {imports.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Vérifie les correspondances</h2>
          {imports.map((r) => (
            <div key={r.id} className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-700">
              <p className="break-words text-xs text-neutral-500 dark:text-neutral-400">{r.source}</p>
              <div className="flex items-center justify-between gap-2">
                <strong className="min-w-0 break-words">{r.label}</strong>
                <button className={ghostBtn} onClick={() => setImports((old) => old.filter((x) => x.id !== r.id))}>Retirer</button>
              </div>
              <ImportScope scope={scope} owner={r.entity} zone={r.zone}
                pickOwner={(entity) => patch(r.id,{ entity })} pickZone={(zone) => patch(r.id,{ zone })}/>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                <input className={field} inputMode="decimal" aria-label={`Solde de ${r.label}`}
                  value={r.amount} placeholder="Solde à compléter" onChange={(e) => patch(r.id, { amount:e.target.value })} />
                <CurrencySelect label="Devise du relevé" code={r.currency} onPick={(currency) => patch(r.id,{currency})}/>
              </div>
              <span className="block text-xs text-indigo-700 dark:text-indigo-300">{r.reason}</span>
              <select className={field} aria-label={`Compte pour ${r.label}`} value={r.target} onChange={(e) => patch(r.id, { target:e.target.value })}>
                <option value="">Choisir un compte</option>
                {candidates(manual,r).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency} {a.institution}</option>)}
                <option value="new">+ Créer un compte</option>
                <option value="skip">Ignorer cette ligne</option>
              </select>
              {r.target === 'new' && <>
                <span className="block text-xs">Nom, catégorie et devise du nouveau compte</span>
                <input className={field} maxLength={80} aria-label="Nom à créer" value={r.name} onChange={(e) => patch(r.id,{ name:e.target.value })}/>
                <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                  <select className={field} aria-label="Catégorie" value={r.category} onChange={(e) => patch(r.id,{ category:e.target.value as WealthCategory })}>
                    {WEALTH_CATEGORIES.map((c) => <option key={c} value={c}>{WEALTH_CATEGORY_LABELS[c]}</option>)}
                  </select>
                  <CurrencySelect label="Devise du compte créé" code={r.accountCurrency} onPick={(accountCurrency) => patch(r.id,{accountCurrency})}/>
                </div>
              </>}
              {r.target && r.target !== 'skip' && <label className="flex items-center gap-2 py-2 text-sm">
                <input type="checkbox" className="size-5 accent-indigo-600" checked={r.remember} onChange={(e) => patch(r.id,{ remember:e.target.checked })}/>
                Mémoriser cette association
              </label>}
            </div>
          ))}
        </section>}
        {manual.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Saisie groupée</h2>
          {manual.map((a) => {
            const last = latest.get(a.id);
            return (
              <div key={a.id} className="flex items-center justify-between gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-700">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">{a.name} <EntityPill entity={a.entity}/></span>
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400">{WEALTH_ZONE_LABELS[a.zone]} · {last ? fmtDay(last.as_of) : 'Sans relevé'}</span>
                  {last && <span className="block text-xs tabular-nums">{fmtMoney(last.value, a.currency)}</span>}
                  {needsUpdate(a,last) && <span className="block text-xs text-amber-700 dark:text-amber-300">À actualiser</span>}
                </span>
                <span className="w-2/5 space-y-1">
                  <CurrencySelect label={`Devise saisie pour ${a.name}`} code={inputCodes[a.id] ?? a.currency}
                    onPick={(code) => setInputCodes({ ...inputCodes, [a.id]:code })}/>
                  <input inputMode="decimal" placeholder="Solde" aria-label={`Solde de ${a.name}`} className={field} value={entered[a.id] ?? ''}
                    onChange={(e) => { setSaved(0); setEntered({ ...entered, [a.id]: e.target.value }); }}/>
                </span>
              </div>
            );
          })}
        </section>}
        {rates.codes.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Conversion en euros</h2>
          {rates.codes.map((c) => (
            <div key={c}>
              <label className="flex items-center gap-2">
                <span className="shrink-0">1 EUR =</span>
                <input className={field} inputMode="decimal" aria-label={`Taux EUR/${c}`} value={rates.forCode(c).text}
                  onChange={(e) => rates.forCode(c).setManual(e.target.value)}/>
                {c}
              </label>
              {rates.forCode(c).hint}
            </div>
          ))}
        </section>}
        {(used.size > 0 || issues.size > 0) && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Avant validation · {fmtDay(date)}</h2>
          {changes.map((c,i) => <div key={i}>
            <p className="break-words">{c.label}</p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">{c.native}</p>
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

function CurrencySelect({ code, label, onPick }: { code: string; label: string; onPick: (c: string) => void }) {
  return (
    <select className={field} aria-label={label} value={code} onChange={(e) => onPick(e.target.value)}>
      {[...new Set([...MANUAL_CURRENCIES,code])].map((c) => <option key={c}>{c}</option>)}
    </select>
  );
}

function ImportScope({ scope, owner, zone, pickOwner, pickZone }: {
  scope: Scope; owner: WealthEntity; zone: WealthZone;
  pickOwner: (e: WealthEntity) => void; pickZone: (z: WealthZone) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <select className={field} aria-label="Titulaire" value={owner} disabled={!!scope.entity}
        onChange={(e) => pickOwner(e.target.value as WealthEntity)}>
        {WEALTH_ENTITIES.map((e) => <option key={e} value={e}>{WEALTH_ENTITY_LABELS[e]}</option>)}
      </select>
      <select className={field} aria-label="Zone" value={zone} disabled={scope.country === 'ma'}
        onChange={(e) => pickZone(e.target.value as WealthZone)}>
        {WEALTH_ZONES.filter((z) => !scope.country || (scope.country === 'ma') === (z === 'ma')).map((z) => (
          <option key={z} value={z}>{WEALTH_ZONE_LABELS[z]}</option>
        ))}
      </select>
    </div>
  );
}
