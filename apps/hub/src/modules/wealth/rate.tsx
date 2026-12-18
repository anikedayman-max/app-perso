import { useState } from 'react';
import { useMadRate } from './api';
import { fmtDay } from './ui';

export function useRate(enabled: boolean, fallback = '') {
  const quote = useMadRate(enabled);
  const [manual, setManual] = useState<string | null>(null);
  const text = manual ?? (enabled ? quote.data?.rate ?? '' : fallback);
  const hint = enabled && (
    <span className="block text-xs text-neutral-500 dark:text-neutral-400">
      {manual !== null ? 'Taux saisi manuellement' : quote.data ? `Frankfurter · ${fmtDay(quote.data.date)}`
        : quote.isLoading ? 'Recherche du taux…' : 'Taux indisponible. Saisis le taux EUR/MAD.'}
      {manual !== null && quote.data && <button type="button" className="ml-2 underline" onClick={() => setManual(null)}>Reprendre le taux du {fmtDay(quote.data.date)}</button>}
    </span>
  );
  return { text, setManual, hint };
}
