import { useState } from 'react';
import { useQuotes } from './api';
import { fmtDay, parseRate } from './ui';

export function useRates(currencies: string[]) {
  const codes = [...new Set(currencies.filter((c) => c && c !== 'EUR'))].sort();
  const quotes = useQuotes(codes);
  const [manual, setManual] = useState<Record<string, string | null>>({});
  function forCode(code: string, fallback = '') {
    const quote = quotes[codes.indexOf(code)];
    const override = manual[code];
    const reset = (v: string | null) => setManual((prev) => ({ ...prev, [code]: v }));
    const text = override ?? (quote ? quote.data?.rate ?? '' : fallback);
    const hint = quote && (
      <span className="block text-xs text-neutral-500 dark:text-neutral-400">
        {override != null ? 'Taux saisi manuellement' : quote.data ? `Frankfurter · ${fmtDay(quote.data.date)}`
          : quote.isLoading ? 'Recherche du taux…' : `Taux indisponible. Saisis le taux EUR/${code}.`}
        {override != null && quote.data && <button type="button" className="ml-2 underline" onClick={() => reset(null)}>Reprendre le taux du {fmtDay(quote.data.date)}</button>}
      </span>
    );
    return { text, setManual: reset, hint, value: code === 'EUR' ? 1 : parseRate(text) };
  }
  return { codes, forCode };
}

export function useRate(currency: string, current = true) {
  return useRates(current ? [currency] : []).forCode(currency);
}
