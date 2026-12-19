import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  WEALTH_CATEGORIES,
  WEALTH_CATEGORY_LABELS,
  WEALTH_ENTITIES,
  WEALTH_ENTITY_LABELS,
  WEALTH_ZONES,
  WEALTH_ZONE_LABELS,
  wealthCountry,
  viewParts,
  wealthView,
  type WealthCategory,
  type WealthEntity,
  type WealthZone,
} from '@perso/shared';
import { useRate } from './rate';
import { useCreateAccount } from './api';
import { BASE, CATEGORY_STYLE, ENTITY_STYLE, ErrorBanner, MANUAL_CURRENCIES, ZONE_STYLE, card, field, fmtEur, ghostBtn, parseAmount, parseRate, primaryBtn, round2, useScope } from './ui';

const chip = (on: boolean) => `rounded-2xl px-3 py-2 text-left text-sm ${on ? 'bg-indigo-600 text-white dark:bg-indigo-400 dark:text-indigo-950' : 'bg-neutral-100 dark:bg-neutral-800'}`;

/** Compte saisi à la main : perso ou pro, France / Maroc / international, dans sa devise. */
export function NewAccountPage() {
  const navigate = useNavigate();
  const create = useCreateAccount();
  const { scope, setScope } = useScope();
  const [params] = useSearchParams();
  // Vue d'origine (?view=) ou, à défaut, filtre en cours : préremplit perso / pro et la zone.
  const origin = wealthView.safeParse(params.get('view'));
  const from = origin.success ? viewParts(origin.data) : scope;
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [entity, setEntity] = useState<WealthEntity>(from.entity ?? 'perso');
  const [zone, setZone] = useState<WealthZone>(from.country ?? 'fr');
  const [category, setCategory] = useState<WealthCategory>('cash');
  const [currency, setCurrency] = useState<string>(from.country === 'ma' ? 'MAD' : 'EUR');
  const [currencyPicked, setCurrencyPicked] = useState(false);
  const [debt, setDebt] = useState(false);
  const [amount, setAmount] = useState('');
  const { text: rate, setManual: setRate, hint } = useRate(currency);

  const entered = parseAmount(amount);
  const value = debt && entered !== null ? -Math.abs(entered) : entered;
  const cashDebt = debt || (value !== null && value < 0);
  const amountOk = amount.trim() === '' || value !== null;
  const fx = currency === 'EUR' ? 1 : parseRate(rate);
  const needsRate = value !== null && currency !== 'EUR';
  const valueEur = value !== null && fx ? round2(value / fx) : null;
  const valid = name.trim().length > 0 && amountOk && (!needsRate || fx !== null);

  function pickZone(z: WealthZone) {
    setZone(z);
    if (currencyPicked || amount.trim()) return;
    setRate(null);
    // Un compte marocain est en dirhams par défaut, les autres en euros.
    setCurrency(z === 'ma' ? 'MAD' : 'EUR');
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    create.mutate(
      {
        name: name.trim(),
        institution: institution.trim() || null,
        category: cashDebt ? 'cash' : category,
        entity,
        zone,
        currency,
        first: value !== null && valueEur !== null && fx ? { value, value_eur: valueEur, rate: fx } : null,
      },
      {
        onSuccess: (id) => {
          setScope({
            entity: from.entity ? entity : null,
            country: from.country ? wealthCountry(zone) : null,
          });
          navigate(`${BASE}/comptes/${id}`, { replace: true });
        },
      },
    );
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-4 p-5`}>
      <h1 className="text-lg font-semibold">Ajouter un compte ou un bien</h1>
      <Link to={`${BASE}/actualiser`} className="block rounded-2xl bg-indigo-50 p-4 text-sm font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
        Importer automatiquement depuis une capture ou un CSV →
      </Link>
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-500">Nom</span>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Compte courant" maxLength={80} autoFocus />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-500">Établissement (facultatif)</span>
        <input className={field} value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="Ma banque" maxLength={80} />
      </label>

      <fieldset className="space-y-1 text-sm">
        <legend className="text-neutral-500">À qui appartient-il ?</legend>
        <div className="grid grid-cols-2 gap-2 pt-1">
          {WEALTH_ENTITIES.map((x) => (
            <button key={x} type="button" aria-pressed={entity === x} onClick={() => setEntity(x)} className={chip(entity === x)}>
              {ENTITY_STYLE[x].icon} {WEALTH_ENTITY_LABELS[x]}
              <span className="block text-xs opacity-70">{x === 'perso' ? 'Patrimoine privé' : 'La société'}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-1 text-sm">
        <legend className="text-neutral-500">Zone</legend>
        {zone === 'intl' && <p className="text-xs">International est inclus dans la zone France.</p>}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {WEALTH_ZONES.map((z) => (
            <button key={z} type="button" aria-pressed={zone === z} onClick={() => pickZone(z)} className={chip(zone === z)}>
              {ZONE_STYLE[z].icon} {WEALTH_ZONE_LABELS[z]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-1 text-sm">
        <legend className="text-neutral-500">Catégorie</legend>
        <div className="grid grid-cols-2 gap-2 pt-1">
          {WEALTH_CATEGORIES.map((c) => (
            <button key={c} type="button" disabled={cashDebt} aria-pressed={(cashDebt ? 'cash' : category) === c} onClick={() => setCategory(c)} className={chip((cashDebt ? 'cash' : category) === c)}>
              {CATEGORY_STYLE[c].icon} {WEALTH_CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <label className="block space-y-1 text-sm">
          <span className="text-neutral-500">Valeur aujourd’hui (facultatif)</span>
          <input className={`${field} text-lg tabular-nums`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="12 500" />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-neutral-500">Devise</span>
          <select className={`${field} text-lg`} value={currency} onChange={(e) => { setCurrency(e.target.value); setCurrencyPicked(true); setRate(null); }}>
            {MANUAL_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-indigo-600" checked={debt} onChange={(e) => setDebt(e.target.checked)}/>
        Dette ou découvert
      </label>
      {cashDebt && <p className="text-sm text-amber-700 dark:text-amber-300">Compte courant · solde négatif déduit du patrimoine.</p>}
      {!amountOk && <p className="text-xs text-red-600 dark:text-red-400">Montant invalide (2 décimales max)</p>}
      {needsRate && (
        <label className="block space-y-1 text-sm">
          <span className="text-neutral-500">Taux : 1 EUR = combien de {currency} ?</span>
          <input className={`${field} tabular-nums`} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="ex. 10,85" />
          {hint}
          {zone !== 'ma' && valueEur !== null && <span className="text-xs text-neutral-500">soit {fmtEur(valueEur, true)}</span>}
        </label>
      )}
      <p className="text-xs text-neutral-400">Les relevés restent dans la devise du compte. Tu pourras importer des montants dans une autre devise avec conversion.</p>

      <ErrorBanner error={create.error} />
      <div className="flex gap-2">
        <button type="button" className={ghostBtn} onClick={() => navigate(-1)}>
          Annuler
        </button>
        <button type="submit" className={`${primaryBtn} flex-1`} disabled={!valid || create.isPending}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
