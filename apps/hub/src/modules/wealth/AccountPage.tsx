import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { WEALTH_CATEGORIES, WEALTH_CATEGORY_LABELS, WEALTH_SOURCE_LABELS, type WealthAccount, type WealthCategory, type WealthSnapshot } from '@perso/shared';
import { today, useAccounts, useDeleteAccount, useDeleteSnapshot, useHoldings, useSaveSnapshot, useSnapshots, useUpdateAccount } from './api';
import { BASE, CATEGORY_STYLE, ErrorBanner, Skeleton, card, dangerBtn, field, fmtDay, fmtEur, fmtMoney, fmtNum, fmtPct, ghostBtn, parseAmount, primaryBtn } from './ui';

/** Détail d'un compte : valeur, historique, lignes (IBKR), saisie (manuel). */
export function AccountPage() {
  const { id = '' } = useParams();
  const accounts = useAccounts();
  const snapshots = useSnapshots();
  if (accounts.isPending || snapshots.isPending) return <Skeleton className="h-96" />;
  if (accounts.error) return <ErrorBanner error={accounts.error} />;
  if (snapshots.error) return <ErrorBanner error={snapshots.error} />;
  const account = accounts.data.find((a) => a.id === id);
  if (!account) return <Navigate to={`${BASE}/comptes`} replace />;
  const history = snapshots.data.filter((s) => s.account_id === id).sort((a, b) => b.as_of.localeCompare(a.as_of));
  const manual = account.source === 'manual';

  return (
    <div className="space-y-4">
      <Link to={`${BASE}/comptes`} className={ghostBtn}>
        ‹ Comptes
      </Link>
      <section className={`${card} p-5`}>
        <p className="text-sm text-neutral-500">
          {CATEGORY_STYLE[account.category].icon} {WEALTH_CATEGORY_LABELS[account.category]} · {account.institution ?? WEALTH_SOURCE_LABELS[account.source]}
        </p>
        <h1 className="mt-1 text-xl font-semibold">{account.name}</h1>
        <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">{history[0] ? fmtEur(history[0].value_eur, true) : '—'}</p>
        {history[0] && (
          <p className="text-xs text-neutral-400">
            au {fmtDay(history[0].as_of)}
            {account.currency !== 'EUR' && ` · ${fmtMoney(history[0].value, account.currency)}`}
          </p>
        )}
        {!manual && <p className="mt-2 text-xs text-neutral-500">Synchronisé par l’agent planifié ({WEALTH_SOURCE_LABELS[account.source]}), lecture seule ici.</p>}
      </section>

      {manual && <SnapshotForm accountId={account.id} history={history} />}
      {!manual && <Holdings accountId={account.id} />}
      <History history={history} editable={manual} />
      <Settings account={account} />
    </div>
  );
}

function SnapshotForm({ accountId, history }: { accountId: string; history: WealthSnapshot[] }) {
  const save = useSaveSnapshot();
  const [day, setDay] = useState(today());
  const [amount, setAmount] = useState('');
  const value = parseAmount(amount);
  const valid = value !== null && /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today();
  const existing = history.find((s) => s.as_of === day);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (valid) save.mutate({ account_id: accountId, as_of: day, value: value! }, { onSuccess: () => setAmount('') });
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-3 p-5`}>
      <h2 className="text-sm font-semibold">Saisir une valeur</h2>
      <div className="flex gap-2">
        <input type="date" className={`${field} w-40`} value={day} max={today()} onChange={(e) => setDay(e.target.value)} aria-label="Date" />
        <input className={`${field} flex-1 tabular-nums`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Montant €" aria-label="Montant en euros" />
      </div>
      {existing && <p className="text-xs text-neutral-500">Remplace la valeur du {fmtDay(day)} ({fmtEur(existing.value_eur, true)}).</p>}
      <ErrorBanner error={save.error} />
      <button type="submit" className={`${primaryBtn} w-full`} disabled={!valid || save.isPending}>
        Enregistrer
      </button>
    </form>
  );
}

function Holdings({ accountId }: { accountId: string }) {
  const holdings = useHoldings(accountId);
  if (holdings.isPending) return <Skeleton className="h-40" />;
  if (holdings.error) return <ErrorBanner error={holdings.error} />;
  if (holdings.data.length === 0) return null;
  const total = holdings.data.reduce((s, h) => s + h.value_eur, 0);
  return (
    <section className={`${card} overflow-hidden`}>
      <h2 className="px-5 pt-4 pb-2 text-sm font-semibold">
        Lignes <span className="font-normal text-neutral-500">· {fmtDay(holdings.data[0]!.as_of)}</span>
      </h2>
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {holdings.data.map((h) => {
          const pnl = h.avg_cost ? h.price / h.avg_cost - 1 : null;
          return (
            <li key={h.id} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{h.symbol}</span>
                <span className="block truncate text-xs text-neutral-500">
                  {fmtNum(h.quantity)} × {fmtMoney(h.price, h.currency)}
                  {h.avg_cost !== null && ` · PRU ${fmtMoney(h.avg_cost, h.currency)}`}
                </span>
              </span>
              <span className="text-right tabular-nums">
                <span className="block">{fmtEur(h.value_eur)}</span>
                <span className="block text-xs text-neutral-500">
                  {total > 0 && fmtPct(h.value_eur / total)}
                  {pnl !== null && (
                    <span className={pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}> {fmtPct(pnl, true)}</span>
                  )}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function History({ history, editable }: { history: WealthSnapshot[]; editable: boolean }) {
  const del = useDeleteSnapshot();
  if (history.length === 0) return null;
  return (
    <section className={`${card} overflow-hidden`}>
      <h2 className="px-5 pt-4 pb-2 text-sm font-semibold">Historique</h2>
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {history.slice(0, 60).map((s, i) => {
          const prev = history[i + 1];
          return (
            <li key={s.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span className="flex-1 text-neutral-500">{fmtDay(s.as_of)}</span>
              {prev && (
                <span className={`text-xs tabular-nums ${s.value_eur >= prev.value_eur ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {s.value_eur - prev.value_eur > 0 ? '+' : ''}
                  {fmtEur(s.value_eur - prev.value_eur)}
                </span>
              )}
              <span className="w-28 text-right tabular-nums">{fmtEur(s.value_eur, true)}</span>
              {editable && (
                <button type="button" className="text-neutral-400" onClick={() => del.mutate(s.id)} aria-label={`Supprimer la valeur du ${fmtDay(s.as_of)}`}>
                  ✕
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <ErrorBanner error={del.error} />
    </section>
  );
}

function Settings({ account }: { account: WealthAccount }) {
  const navigate = useNavigate();
  const update = useUpdateAccount();
  const remove = useDeleteAccount();
  const [confirm, setConfirm] = useState(false);
  const manual = account.source === 'manual';
  return (
    <section className={`${card} flex flex-wrap items-center gap-2 p-4`}>
      <select
        className={`${field} w-auto flex-1`}
        value={account.category}
        onChange={(e) => update.mutate({ id: account.id, category: e.target.value as WealthCategory })}
        disabled={update.isPending}
        aria-label="Catégorie"
      >
        {WEALTH_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {WEALTH_CATEGORY_LABELS[c]}
          </option>
        ))}
      </select>
      <button type="button" className={ghostBtn} onClick={() => update.mutate({ id: account.id, archived: !account.archived })} disabled={update.isPending}>
        {account.archived ? 'Désarchiver' : 'Archiver'}
      </button>
      {!manual ? (
        <p className="w-full text-xs text-neutral-500">Compte clôturé ? Archive-le : il sort du total et de la courbe.</p>
      ) : confirm ? (
        <>
          <span className="text-sm text-neutral-500">Supprimer le compte et tout son historique ?</span>
          <button type="button" className={dangerBtn} onClick={() => remove.mutate(account.id, { onSuccess: () => navigate(`${BASE}/comptes`, { replace: true }) })} disabled={remove.isPending}>
            Oui, supprimer
          </button>
          <button type="button" className={ghostBtn} onClick={() => setConfirm(false)}>
            Non
          </button>
        </>
      ) : (
        <button type="button" className={dangerBtn} onClick={() => setConfirm(true)}>
          Supprimer
        </button>
      )}
      <ErrorBanner error={update.error ?? remove.error} />
    </section>
  );
}
