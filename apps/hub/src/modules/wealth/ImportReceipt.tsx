import { Link } from 'react-router';
import { WEALTH_ENTITY_LABELS, WEALTH_ZONE_LABELS, type WealthAccount } from '@perso/shared';
import type { useDisplay } from './display';
import type { Balance } from './api';
import type { Latest } from './valuation';
import { BASE, card, fmtDay, fmtEur, fmtMoney, fmtSavedAt, ghostBtn } from './ui';

export type ReceiptLine = Pick<Balance, 'account_id' | 'as_of' | 'value' | 'value_eur' | 'currency' | 'entity' | 'zone'> & {
  name: string;
};

/** Affiche uniquement les relevés acceptés par le serveur. Une relecture lente ne doit pas provoquer un second envoi. */
export function ImportReceipt({ unit, saved, accounts, latest, refresh }: {
  unit: ReturnType<typeof useDisplay>;
  saved: ReceiptLine[];
  accounts: WealthAccount[];
  latest: Latest;
  refresh: () => void;
}) {
  const rows = saved.map((row) => {
    const account = accounts.find((a) => a.id === row.account_id);
    const last = latest.get(row.account_id);
    const confirmed = account && last?.as_of === row.as_of && last.value === row.value &&
      Math.abs(last.value_eur - row.value_eur) < 0.011;
    return { row, account, snapshot: confirmed ? last : null };
  });
  return (
    <section className={`${card} space-y-3 p-4 text-sm`} aria-label="Résultat de l’enregistrement">
      <h2 role="status" className="font-semibold text-emerald-700 dark:text-emerald-300">
        ✓ {saved.length === 1 ? '1 relevé enregistré' : `${saved.length} relevés enregistrés`} le {fmtDay(saved[0]!.as_of)}
      </h2>
      {rows.map(({ row, account, snapshot }) => (
        <div key={row.account_id} className="border-t border-neutral-200 pt-3 dark:border-neutral-700">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <strong className="min-w-0 break-words">{account?.name ?? row.name}</strong>
            <span className="font-semibold tabular-nums">{unit.mad ? unit.money(unit.value(row.currency, snapshot ?? row)) : fmtMoney(snapshot?.value ?? row.value, row.currency)}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-1 text-xs text-neutral-500 dark:text-neutral-400">
            <span>{WEALTH_ENTITY_LABELS[row.entity]} · {WEALTH_ZONE_LABELS[row.zone]}</span>
            {!unit.mad && row.currency !== 'EUR' && <span>{fmtEur(snapshot?.value_eur ?? row.value_eur, true)}</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
            {snapshot ? <span className="text-xs text-emerald-700 dark:text-emerald-300">Enregistré le {fmtSavedAt(snapshot.updated_at)}</span>
              : <span className="text-xs text-amber-700 dark:text-amber-300">Affichage à actualiser</span>}
            {account && <Link className="py-2 font-medium text-indigo-700 dark:text-indigo-300" to={`${BASE}/comptes/${account.id}`}
              aria-label={`Voir le compte ${account.name}`}>Voir le compte →</Link>}
          </div>
        </div>
      ))}
      {rows.some((r) => !r.snapshot) && <div>
        <p>Le serveur a accepté les relevés. Actualise les comptes pour vérifier les derniers soldes avant tout nouvel envoi.</p>
        <button type="button" className={ghostBtn} onClick={refresh}>Actualiser les comptes</button>
      </div>}
      <div className="flex flex-wrap justify-between gap-2">
        <Link to={`${BASE}/comptes`} className="py-2 underline">Tous les comptes</Link>
        <Link to={BASE} className="py-2 underline">Voir la synthèse</Link>
      </div>
    </section>
  );
}
