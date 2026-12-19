import type { WealthAccount, WealthHolding, WealthSnapshot } from '@perso/shared';
import { useQuotes } from './api';
import { fmtMoney, parseRate, round2, useScope } from './ui';

export const cashCategory = (account: WealthAccount, value?: number): WealthAccount =>
  value !== undefined && value < 0 && account.category !== 'cash' ? { ...account, category: 'cash' } : account;

export function displayUnit(mad: boolean, rate: number | null) {
  const code = mad ? 'MAD' : 'EUR';
  const money = (n: number | null) => n === null ? '—' : fmtMoney(n, code);
  function value(currency: string, s: Pick<WealthSnapshot,'value'|'value_eur'>) {
    if (!mad) return s.value_eur;
    if (currency === 'MAD') return s.value;
    return rate ? round2(s.value_eur * rate) : null;
  }
  function holding(h: Pick<WealthHolding, 'currency'|'price'|'quantity'|'value_eur'>) {
    return value(h.currency, { value: round2(h.price * h.quantity), value_eur: h.value_eur });
  }
  function project(accounts: WealthAccount[], rows: WealthSnapshot[]) {
    const byId = new Map(accounts.map((a) => [a.id, a]));
    return rows.flatMap((s) => {
      const a = byId.get(s.account_id);
      if (!a) return [];
      const amount = value(a.currency, s);
      return amount === null ? [] : [{ ...s, amount }];
    });
  }
  return { code, money, mad, rate, value, holding, project };
}

export function useDisplay(morocco?: boolean) {
  const { scope } = useScope();
  const mad = morocco ?? scope.country === 'ma';
  const [quote] = useQuotes(mad ? ['MAD'] : []);
  return { ...displayUnit(mad, mad ? parseRate(quote?.data?.rate ?? '') : 1), date: quote?.data?.date };
}
