import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  WEALTH_CATEGORIES, WEALTH_CATEGORY_LABELS, WEALTH_ENTITIES, WEALTH_ZONES, WEALTH_ENTITY_LABELS, WEALTH_SOURCE_LABELS, WEALTH_ZONE_LABELS, isOtherAsset, viewParts, wealthView,
  type WealthAccount, type WealthEntity, type WealthCategory, type WealthZone,
} from '@perso/shared';
import { useDisplay } from './display';
import { useOnline } from '../../lib/useOnline';
import { today, useAccounts, useImportLinks, useSaveBalances, useScanCapture, useSnapshots, type Balance } from './api';
import { toJpegBase64 } from './image';
import { ambiguousLabels, captureProposal, linkKey, candidates, match, normalize, propose, readBalances, type Proposal } from './imports';
import { ImportReceipt, type ReceiptLine } from './ImportReceipt';
import { useRates } from './rate';
import { amountOf, latestValues, needsUpdate, type Latest } from './valuation';
import {
  BASE, EntityPill, ErrorBanner, Skeleton, card, field, fmtDay, fmtMoney, ghostBtn, matchesScope, MANUAL_CURRENCIES,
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
  if (!accounts.data) return <ErrorBanner error={accounts.error} />;
  if (!snapshots.data) return <ErrorBanner error={snapshots.error} />;
  const active = accounts.data.filter((a) => !a.archived && matchesScope(a, selected));
  return <>
    {(accounts.error || snapshots.error) && <p role="alert">Actualisation impossible. Les dernières données disponibles restent affichées.</p>}
    <Editor accounts={active} latest={latestValues(snapshots.data)} scope={selected}
      refresh={() => { void accounts.refetch(); void snapshots.refetch(); }} />
  </>;
}

function Editor({ accounts, latest, scope, refresh }: { accounts: WealthAccount[]; latest: Latest; scope: Scope; refresh: () => void }) {
  const { setScope } = useScope();
  const unit = useDisplay(scope.country === 'ma');
  const projected = latestValues(unit.project(accounts, [...latest.values()]));
  const [entered, setEntered] = useState<Record<string, string>>({});
  const [inputCodes, setInputCodes] = useState<Record<string, string>>({});
  const [imports, setImports] = useState<Proposal[]>([]);
  const [owner, setOwner] = useState<WealthEntity>(scope.entity ?? 'perso');
  const [pickedZone, setZone] = useState<WealthZone | ''>(scope.country ?? '');
  const zone = pickedZone || 'fr';
  const [progress, setProgress] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  const [saved, setSaved] = useState<ReceiptLine[]>([]);
  const result = useRef<HTMLDivElement>(null);
  const review = useRef<HTMLElement>(null);
  const validation = useRef<HTMLElement>(null);
  const repeated = ambiguousLabels(imports);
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
    const associations = links.data;
    if (!files.length || busy || !associations) return;
    if (files.length > 10) { setMessages(['Sélectionne 10 captures au maximum par envoi.']); return; }
    const notes: string[] = [];
    setSaved([]);
    save.reset();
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
          added = result.accounts.map((a) => captureProposal(a, owner, pickedZone, source, accounts, associations));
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
    if (!notes.length) requestAnimationFrame(() => review.current?.scrollIntoView({ block: 'start' }));
  }

  function patch(id: string, change: Partial<Proposal>) {
    save.reset();
    setImports((prev) => prev.map((r) => {
      if (r.id !== id) return r;
      const next = { ...r, ...change };
      if (change.currency || change.entity || change.zone) {
        if (r.target === 'skip') return next;
        if (change.currency) next.accountCurrency = change.currency;
        return match(accounts, links.data ?? [], next);
      }
      return change.target !== undefined ? { ...next, reason: 'Choix manuel' } : next;
    }));
  }

  const balances: Balance[] = [];
  const issues = new Set<string>();
  if (staleSelection) issues.add('La sélection de comptes a changé. Rouvre la mise à jour avant de valider.');
  const warnings: string[] = [];
  const used = new Set<string>();
  const receipts: ReceiptLine[] = [];
  const changes: { label: string; before?: number | null; after: number | null; native: string }[] = [];
  type Destination = Pick<WealthAccount, 'id' | 'name' | 'entity' | 'zone' | 'currency'>;
  const created: Destination[] = [];
  function add(a: Destination, input: string, text: string, row?: Proposal) {
    const { id, entity, zone, currency } = a;
    const label = [WEALTH_ENTITY_LABELS[entity], WEALTH_ZONE_LABELS[zone], a.name].join(' · ');
    if (used.has(id)) { issues.add(`${label} apparaît plusieurs fois. Choisis un autre compte ou retire le doublon.`); return; }
    used.add(id);
    const amount = parseAmount(text);
    const src = rates.forCode(input).value;
    const dst = rates.forCode(currency).value;
    if (amount === null || Math.abs(amount) >= 1e12) { issues.add(`Solde à corriger pour ${label}.`); return; }
    if (!src || !dst || Math.min(src, dst) < 0.000001 || Math.max(src, dst) > 1000000) { issues.add(`Vérifie les taux pour ${label}.`); return; }
    const eur = round2(amount / src);
    const value = input === currency ? amount : round2(amount * dst / src);
    if (Math.max(Math.abs(eur), Math.abs(value)) >= 1e12) { issues.add(`Montant converti trop élevé pour ${label}.`); return; }
    const last = latest.get(id);
    if (last?.as_of === date) warnings.push(`${label} · Remplace la valeur du jour.`);
    if (last && last.value !== value && Math.abs(value - last.value) > Math.abs(last.value) * .25)
      warnings.push(`${label} · Variation supérieure à 25 % ou passage depuis zéro.`);
    const native = input !== currency ? `${fmtMoney(amount,input)} → ${fmtMoney(value,currency)}` : fmtMoney(value,currency);
    changes.push({ label, before: last && unit.value(currency,last), after: unit.value(currency,{ value, value_eur: eur }), native });
    receipts.push({ account_id: id, name: a.name, currency, entity, zone, as_of: date, value, value_eur: eur });
    balances.push({
      account_id:id, as_of:date, value, value_eur:eur, amount, entity, zone, currency,
      input_currency:input, input_rate:src, account_rate:dst,
      ...(row?.target === 'new' ? { create_name:a.name, category:value < 0 ? 'cash' : row.category } : {}),
      ...(row?.remember && row.label && !repeated.has(linkKey(row)) ? { origin:row.origin, label:normalize(row.label) } : {}),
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
  const converted = projected.size === latest.size && !changes.some((c) => c.after === null);
  const impact = round2(changes.reduce((s,c) => s + (c.after ?? 0) - (c.before ?? 0), 0));
  const pending = imports.filter((r) => r.target !== 'skip').length;
  const valid = !busy && online && !issues.size && balances.length > 0;
  function addMissing() {
    const region = pickedZone || imports.at(-1)?.zone || 'fr';
    const row = propose({ name: '', kind: 'courant', balance: null, currency: null }, owner, region, 'Ajout manuel', 'capture');
    setSaved([]);
    save.reset();
    setImports((old) => [...old, { ...row, target: 'new', remember: false, reason: 'Complète le solde et choisis le compte.' }]);
  }

  function submit() {
    if (!valid) return;
    save.mutate(balances, { onSuccess: () => {
      setScope(scope);
      setSaved(receipts);
      setImports([]);
      setEntered({});
      setMessages([]);
      requestAnimationFrame(() => {
        result.current?.focus({ preventScroll: true });
        result.current?.scrollIntoView({ block: 'start' });
      });
    } });
  }

  return (
    <div className="space-y-4">
      <Link to={BASE} className={ghostBtn}>‹ Synthèse</Link>
      <section className="rounded-3xl bg-[#142443] p-5 text-white">
        <h2 className="text-xl font-semibold">Mettre à jour</h2>
        <p className="mt-1 text-sm text-blue-100">{scopeLabel(scope)} · {fmtDay(date)}</p>
        <p className="mt-3 text-sm">Vérifie chaque compte, puis appuie sur « Enregistrer ». La lecture seule ne modifie aucun solde.</p>
      </section>
      {scope.country !== 'fr' && <Link to={`${BASE}/titres`} className={`${card} block p-4 text-sm font-semibold text-indigo-700 dark:text-indigo-300`}>
        Importer des actions Wafabourse · Maroc →
      </Link>}
      {saved.length > 0 && <div ref={result} tabIndex={-1} className="scroll-mt-24 outline-none">
        <ImportReceipt unit={unit} saved={saved} accounts={accounts} latest={latest} refresh={refresh}/>
      </div>}
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Importer des soldes</h2>
          {!online && <p role="status">Reconnecte-toi pour importer une capture.</p>}
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Vérifie le titulaire et la zone de chaque compte avant de confirmer.</p>
          <ImportScope scope={scope} owner={owner} zone={zone} pickOwner={setOwner} pickZone={setZone} automatic={!scope.country && !pickedZone} onAuto={!scope.country ? () => setZone('') : undefined}/>
          {!pickedZone && <p className="text-xs">Un compte reconnu garde sa zone. Pour un nouveau compte, le MAD suggère le Maroc et les autres devises la France.</p>}
          {!links.data && links.isPending && <p role="status">Chargement des associations…</p>}
          {links.error && <p role="alert">Associations indisponibles. <button type="button" className="underline" onClick={() => void links.refetch()}>Réessayer</button></p>}
          <label className="block">
            <span className="mb-1 block">Captures de soldes · {WEALTH_ENTITY_LABELS[owner]} · {pickedZone ? WEALTH_ZONE_LABELS[pickedZone] : 'Zone automatique'}</span>
            <input type="file" multiple accept="image/*" disabled={!online || !links.data || links.isFetching || !!links.error} className={field}
              onChange={(e) => { void load(Array.from(e.target.files ?? []), true); e.target.value = ''; }} />
          </label>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Jusqu’à 10 images du même titulaire par envoi. Vérifie les soldes lus par IA.</p>
          <label className="block">
            <span className="mb-1 block">Fichier CSV de soldes du jour</span>
            <input type="file" accept=".csv,text/csv" disabled={!links.data || links.isFetching || !!links.error} className={field}
              onChange={(e) => { void load(Array.from(e.target.files ?? []), false); e.target.value = ''; }} />
          </label>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Colonnes <code>compte;solde;devise</code>, puis <code>titulaire;zone</code> en option · <a className="underline" download="soldes.csv" href="data:text/csv;charset=utf-8,compte%3Bsolde%3Bdevise%3Btitulaire%3Bzone%0ALivret%3B1250%2C50%3BEUR%3Bperso%3Bfr%0A">Modèle CSV</a></p>
          {progress && <p role="status">{progress}</p>}
          {messages.map((m,i) => <p role="alert" key={i} className="break-words text-amber-700 dark:text-amber-300">{m}</p>)}
        </section>
        {imports.length > 0 && <section ref={review} className="scroll-mt-24 space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{pending} compte{pending > 1 && 's'} à vérifier</h2>
            <button type="button" className={ghostBtn} onClick={() => validation.current?.scrollIntoView({ block: 'start' })}>
              Voir la validation ↓
            </button>
          </div>
          {imports.map((r,i) => (
            <article key={r.id} aria-label={`Compte ${i+1} · ${r.label || r.name}`} className={`${card} space-y-2 p-4`}>
              <div className="flex justify-between text-xs font-medium">
                <span>Compte {i + 1} sur {imports.length}</span>
                <span className="text-amber-700 dark:text-amber-300">{r.target === 'skip' ? 'Ignoré' : 'Non enregistré'}</span>
              </div>
              <p className="break-words text-xs text-neutral-500 dark:text-neutral-400">{r.source}</p>
              <div className="flex items-center justify-between gap-2">
                <strong className="min-w-0 break-words">{r.label || 'Compte à compléter'}</strong>
                <button className={ghostBtn} onClick={() => { save.reset(); setImports((old) => old.filter((x) => x.id !== r.id)); }}>Retirer</button>
              </div>
              <ImportScope scope={scope} owner={r.entity} zone={r.zone}
                pickOwner={(entity) => patch(r.id,{ entity })} pickZone={(zone) => patch(r.id,{ zone })}/>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                <input className={field} inputMode="decimal" aria-label={`Solde de ${r.label}`}
                  value={r.amount} placeholder="Solde à compléter" onChange={(e) => patch(r.id, { amount:e.target.value })} />
                <CurrencySelect label="Devise du relevé" code={r.currency} onPick={(currency) => patch(r.id,{currency})}/>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-5 accent-indigo-600" checked={(parseAmount(r.amount) ?? 0) < 0}
                  disabled={!parseAmount(r.amount)} onChange={(e) => patch(r.id, { amount: (e.target.checked ? '-' : '') + r.amount.replace(/^-/,'') })}/>
                Dette · compte courant
              </label>
              <p className="text-xs text-indigo-700 dark:text-indigo-300">{r.reason}</p>
              <span className="block font-medium">Compte de destination</span>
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
                  <select className={field} aria-label="Catégorie" disabled={(parseAmount(r.amount) ?? 0) < 0} value={(parseAmount(r.amount) ?? 0) < 0 ? 'cash' : r.category} onChange={(e) => patch(r.id,{ category:e.target.value as WealthCategory })}>
                    {WEALTH_CATEGORIES.filter((category) => r.origin === 'csv' || !isOtherAsset({ category })).map((c) => <option key={c} value={c}>{WEALTH_CATEGORY_LABELS[c]}</option>)}
                  </select>
                  <CurrencySelect label="Devise du compte créé" code={r.accountCurrency} onPick={(accountCurrency) => patch(r.id,{accountCurrency})}/>
                </div>
              </>}
              {r.target !== 'skip' && repeated.has(linkKey(r)) && <p className="text-xs text-amber-700 dark:text-amber-300">
                Même libellé sur plusieurs lignes. Choisis des comptes distincts ou retire le doublon. Cette association ne sera pas mémorisée.
              </p>}
              {r.label && !repeated.has(linkKey(r)) && r.target && r.target !== 'skip' && <label className="flex items-center gap-2 py-2 text-sm">
                <input type="checkbox" className="size-5 accent-indigo-600" checked={r.remember} onChange={(e) => patch(r.id,{ remember:e.target.checked })}/>
                Mémoriser cette association
              </label>}
            </article>
          ))}
        </section>}
        {(imports.length > 0 || messages.length > 0) && <button type="button" className={`${ghostBtn} w-full border border-dashed border-neutral-300`} onClick={addMissing}>
          + Ajouter un compte non détecté
        </button>}
        {manual.length > 0 && <details open={!imports.length || Object.values(entered).some((v) => v.trim())} className={`${card} space-y-3 p-4 text-sm`}>
          <summary className="cursor-pointer font-semibold">Saisie manuelle des soldes</summary>
          {manual.map((a) => {
            const last = latest.get(a.id);
            return (
              <div key={a.id} className="flex items-center justify-between gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-700">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">{a.name} <EntityPill entity={a.entity}/></span>
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400">{WEALTH_ZONE_LABELS[a.zone]} · {last ? fmtDay(last.as_of) : 'Sans relevé'}</span>
                  {last && <span className="block text-xs tabular-nums">{unit.money(unit.value(a.currency,last))}</span>}
                  {needsUpdate(a,last) && <span className="block text-xs text-amber-700 dark:text-amber-300">À actualiser</span>}
                </span>
                <span className="w-2/5 space-y-1">
                  <CurrencySelect label={`Devise saisie pour ${a.name}`} code={inputCodes[a.id] ?? a.currency}
                    onPick={(code) => setInputCodes({ ...inputCodes, [a.id]:code })}/>
                  <input inputMode="decimal" placeholder="Solde" aria-label={`Solde de ${a.name}`} className={field} value={entered[a.id] ?? ''}
                    onChange={(e) => { setSaved([]); save.reset(); setEntered({ ...entered, [a.id]: e.target.value }); }}/>
                </span>
              </div>
            );
          })}
        </details>}
        {rates.codes.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
          <h2 className="font-semibold">Taux de change</h2>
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
        {(imports.length > 0 || used.size > 0 || issues.size > 0) && <section ref={validation} className={`${card} scroll-mt-24 space-y-3 p-4 text-sm`}>
          {!pending && imports.length > 0 && <p role="status">Toutes les lignes importées sont ignorées. Choisis une destination pour les enregistrer.</p>}
          <h2 className="font-semibold">Avant validation · {fmtDay(date)}</h2>
          {changes.map((c,i) => <div key={i}>
            <p className="break-words">{c.label}</p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">{unit.mad ? null : c.native}</p>
            <p className="tabular-nums">{c.before == null ? 'Sans relevé' : unit.money(c.before)} → <strong>{unit.money(c.after)}</strong></p>
          </div>)}
          {[...issues, ...warnings].map((m,i) => <p key={i} className="text-amber-800 dark:text-amber-300">{m}</p>)}
          {!issues.size && balances.length > 0 && <div className="rounded-2xl bg-[#142443] p-4 text-white">
            <p>Valeur de la sélection après validation</p>
            {accounts.some((a) => !latest.has(a.id) && !used.has(a.id)) && <p className="text-xs text-amber-200">Total partiel, certains comptes restent sans valeur.</p>}
            <p className="text-2xl font-semibold tabular-nums">{unit.money(converted ? amountOf(accounts,projected)+impact : null)}</p>
            <p>{impact > 0 && '+'}{unit.money(converted ? impact : null)} · {balances.length} relevé{balances.length > 1 && 's'}</p>
          </div>}
          {!converted && <p>Taux indisponible pour le total en MAD.</p>}
          {!online && <p>Reconnecte-toi pour enregistrer.</p>}
          {save.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
            Enregistrement non confirmé. {save.error.message} Les saisies sont conservées.
          </p>}
          <button type="button" className={`${primaryBtn} w-full`} onClick={submit} disabled={!valid}>
            {save.isPending ? 'Enregistrement…' : !balances.length ? 'Enregistrer' : balances.length > 1 ? `Enregistrer les ${balances.length} relevés` : 'Enregistrer le relevé'}
          </button>
        </section>}
      </fieldset>
      {auto.length > 0 && <section className={`${card} space-y-3 p-4 text-sm`}>
        <h2 className="font-semibold">Relevés automatiques</h2>
        {auto.map((a) => {
          const last = latest.get(a.id);
          return <Link key={a.id} to={`${BASE}/comptes/${a.id}`} className="block border-t border-neutral-200 pt-3 dark:border-neutral-700">
            <strong>{a.name}</strong> <EntityPill entity={a.entity}/>
            <span className="block text-xs">{WEALTH_SOURCE_LABELS[a.source]} · {last ? unit.money(unit.value(a.currency,last)) : 'Sans relevé'}</span>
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

function ImportScope({ scope, owner, zone, pickOwner, pickZone, automatic, onAuto }: {
  automatic?: boolean;
  onAuto?: () => void;
  scope: Scope; owner: WealthEntity; zone: WealthZone;
  pickOwner: (e: WealthEntity) => void; pickZone: (z: WealthZone) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <select className={field} aria-label="Titulaire" value={owner} disabled={!!scope.entity}
        onChange={(e) => pickOwner(e.target.value as WealthEntity)}>
        {WEALTH_ENTITIES.map((e) => <option key={e} value={e}>{WEALTH_ENTITY_LABELS[e]}</option>)}
      </select>
      <select className={field} aria-label="Zone" value={automatic ? '' : zone} disabled={scope.country === 'ma'}
        onChange={(e) => e.target.value ? pickZone(e.target.value as WealthZone) : onAuto?.()}>
        {onAuto && <option value="">Automatique</option>}
        {WEALTH_ZONES.filter((z) => !scope.country || (scope.country === 'ma') === (z === 'ma')).map((z) => (
          <option key={z} value={z}>{WEALTH_ZONE_LABELS[z]}</option>
        ))}
      </select>
    </div>
  );
}
