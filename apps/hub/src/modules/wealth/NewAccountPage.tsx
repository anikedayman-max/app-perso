import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { WEALTH_CATEGORIES, WEALTH_CATEGORY_LABELS, type WealthCategory } from '@perso/shared';
import { today, useCreateAccount } from './api';
import { BASE, CATEGORY_STYLE, ErrorBanner, card, field, ghostBtn, parseAmount, primaryBtn } from './ui';

/** Compte saisi à la main (euros) avec sa valeur du jour. */
export function NewAccountPage() {
  const navigate = useNavigate();
  const create = useCreateAccount();
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [category, setCategory] = useState<WealthCategory>('livret');
  const [amount, setAmount] = useState('');
  const value = parseAmount(amount);
  const valid = name.trim().length > 0 && value !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    create.mutate(
      { name: name.trim(), institution: institution.trim() || null, category, value: value!, as_of: today() },
      { onSuccess: (id) => navigate(`${BASE}/comptes/${id}`, { replace: true }) },
    );
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-4 p-5`}>
      <h1 className="text-lg font-semibold">Nouveau compte</h1>
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-500">Nom</span>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Livret A" maxLength={80} autoFocus />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-500">Établissement (facultatif)</span>
        <input className={field} value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="Ma banque" maxLength={80} />
      </label>
      <fieldset className="space-y-1 text-sm">
        <legend className="text-neutral-500">Catégorie</legend>
        <div className="grid grid-cols-2 gap-2 pt-1">
          {WEALTH_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={`rounded-2xl px-3 py-2 text-left ${category === c ? 'bg-indigo-600 text-white dark:bg-indigo-400 dark:text-indigo-950' : 'bg-neutral-100 dark:bg-neutral-800'}`}
            >
              {CATEGORY_STYLE[c].icon} {WEALTH_CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1 text-sm">
        <span className="text-neutral-500">Valeur aujourd’hui (€)</span>
        <input className={`${field} text-lg tabular-nums`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="12 500" />
        {amount && value === null && <span className="text-xs text-red-600 dark:text-red-400">Montant invalide (2 décimales max)</span>}
      </label>
      <ErrorBanner error={create.error} />
      <div className="flex gap-2">
        <button type="button" className={ghostBtn} onClick={() => navigate(-1)}>
          Annuler
        </button>
        <button type="submit" className={`${primaryBtn} flex-1`} disabled={!valid || create.isPending}>
          Créer le compte
        </button>
      </div>
    </form>
  );
}
