/** Capture de portefeuille : quantités détenues, et non ordres à exécuter. */
export type StockLine = { symbol: string; quantity: string; cost: string; price: string };
export const blankStock = (): StockLine => ({ symbol: '', quantity: '', cost: '', price: '' });

export function stockNumber(text: string) {
  const raw = text.replace(/[\s\u00a0\u202f]/g, '');
  if (!/^\d+(?:[.,]\d{1,6})?$/.test(raw)) return null;
  const n = Number(raw.replace(',', '.'));
  return n > 0 && n < 1e12 ? n : null;
}

export function parsePortfolio(text: string) {
  const rows: StockLine[] = [];
  let priceFirst = false;
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim().replace(/\b(MAD|DHS?)\b/gi, '').replace(/[|;]/g, ' ').trim();
    const normalized = clean.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    if (/\b(pru|pmp|cmp|prix de revient)\b/.test(normalized) && /\bcours\b/.test(normalized)) {
      priceFirst = /cours.*(pru|pmp|cmp|prix de revient)/.test(normalized);
      continue;
    }
    if (/^(?:total|solde|especes|liquidites|portefeuille|valorisation|montant|sous.total|disponible)\b/.test(normalized)) continue;
    const m = clean.match(/^([\p{L}][\p{L}.&'’ -]{0,39}?)\s+(\d+)\s+(.+)$/u);
    if (!m) continue;
    const numbers = m[3]!.trim().split(/\s+/);
    const symbol = m[1]!.trim().toUpperCase();
    const row = { ...blankStock(), symbol, quantity: m[2]! };
    // Pas de colonne déduite quand les séparateurs de milliers rendent la lecture ambiguë.
    if (numbers.length >= 2 && stockNumber(numbers[0]!) && stockNumber(numbers[1]!) &&
        !numbers.some((n,i) => i > 0 && /^\d{3}[.,]\d+$/.test(n) && /^\d{1,3}$/.test(numbers[i-1]!))) {
      row.cost = numbers[priceFirst ? 1 : 0]!;
      row.price = numbers[priceFirst ? 0 : 1]!;
    }
    rows.push(row);
  }
  return rows;
}

export function reviewPortfolio(rows: StockLine[]) {
  const seen = new Set<string>();
  let total = 0;
  const lines = [];
  for (const [i,row] of rows.entries()) {
    const symbol = row.symbol.toUpperCase().trim().replace(/\s+/g,' ');
    const quantity = stockNumber(row.quantity);
    const price = stockNumber(row.price);
    const avg_cost = stockNumber(row.cost);
    if (!symbol || symbol.length > 40 || !quantity || !price || (row.cost.trim() && !avg_cost))
      return { error: `Ligne ${i+1} à compléter. Vérifie le titre, la quantité et les prix.` };
    if (seen.has(symbol)) return { error: `${symbol} apparaît plusieurs fois. Regroupe les quantités ou retire le doublon.` };
    seen.add(symbol);
    const value = Math.round(price * quantity * 100);
    total += value;
    if (!Number.isSafeInteger(total) || total >= 1e14 || !value) return { error: 'Montant hors limites.' };
    lines.push({ symbol, quantity, avg_cost, price, value: value / 100 });
  }
  if (!lines.length || lines.length > 100) return { error: 'Ajoute entre 1 et 100 lignes de titres.' };
  return { lines, total: total / 100 };
}
