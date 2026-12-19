import { addDays, type WealthAccount, type WealthSnapshot } from '@perso/shared';
import { today } from './api';

export type Latest = Map<string, WealthSnapshot & { amount?: number }>;

export function latestValues(snapshots: WealthSnapshot[]): Latest {
  const values: Latest = new Map();
  for (const s of snapshots) {
    const last = values.get(s.account_id);
    if (!last || s.as_of > last.as_of) values.set(s.account_id, s);
  }
  return values;
}

export function needsUpdate(a: WealthAccount, last?: WealthSnapshot) {
  const limit = a.source !== 'manual' ? 3 : ['immobilier', 'materiel'].includes(a.category) ? 90 : 7;
  return !last || last.as_of <= addDays(today(), -limit);
}

export function amountOf(accounts: WealthAccount[], latest: Latest) {
  return accounts.reduce((sum, a) => sum + Math.round((latest.get(a.id)?.amount ?? latest.get(a.id)?.value_eur ?? 0) * 100), 0) / 100;
}

export function madTotal(accounts: WealthAccount[], latest: Latest) {
  const inMad = accounts.filter((a) => latest.has(a.id) && a.currency === 'MAD');
  return inMad.length ? inMad.reduce((sum, a) => sum + Math.round(latest.get(a.id)!.value * 100), 0) / 100 : null;
}
