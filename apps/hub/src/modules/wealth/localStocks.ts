import { wealthHoldings, type WealthHolding, type WealthSnapshot } from '@perso/shared';

const key = (owner: string, account: string) => `wealth:stocks:${owner}:${account}`;

/** Seule la dernière ventilation confirmée est gardée sur cet appareil. Aucune image. */
export function saveStocks(owner: string, account: string, value: number, lines: WealthHolding[]) {
  localStorage.setItem(key(owner, account), JSON.stringify({ value, lines }));
}

export function localStocks(snapshot: WealthSnapshot): WealthHolding[] {
  try {
    const raw = localStorage.getItem(key(snapshot.user_id, snapshot.account_id));
    if (!raw) return [];
    const { value, lines } = JSON.parse(raw);
    const result = wealthHoldings.row.array().safeParse(lines);
    if (!result.success || value !== snapshot.value || !result.data.every((h) =>
      h.as_of === snapshot.as_of && h.account_id === snapshot.account_id && h.user_id === snapshot.user_id)) return [];
    return result.data;
  } catch {
    return [];
  }
}
