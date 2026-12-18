import { isOtherAsset, type WealthAccount, type WealthEntity, type WealthScanAccount } from '@perso/shared';
import { parseAmount } from './ui';

export const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');

export type Proposal = {
  id: string;
  source: string;
  capture: boolean;
  entity: WealthEntity | null;
  name: string;
  amount: string;
  currency: string;
  target: string;
  category: 'cash' | 'cto';
};

export function candidates(accounts: WealthAccount[], row: Proposal) {
  return accounts.filter((a) => a.source === 'manual' && !a.archived &&
    (!row.entity || row.entity === a.entity) && a.currency === row.currency &&
    (!row.capture || (a.zone === 'ma' && !isOtherAsset(a))));
}

export function propose(accounts: WealthAccount[], item: WealthScanAccount, entity: WealthEntity | null, source: string, capture: boolean): Proposal {
  const row: Proposal = {
    id: crypto.randomUUID(), entity, name: item.name, source, capture, target: '',
    category: item.kind === 'titres' ? 'cto' : 'cash',
    amount: item.balance === null ? '' : String(item.balance).replace('.', ','),
    currency: item.currency ?? 'MAD',
  };
  if (capture && row.currency !== 'MAD') return { ...row, target: 'skip' };
  const found = candidates(accounts, row).filter((a) => normalize(a.name) === normalize(row.name));
  return { ...row, target: found.length === 1 && item.currency ? found[0]!.id : '' };
}

// Un CSV de soldes, avec en-tête obligatoire pour éviter de lire un journal d'opérations.
function fields(line: string, separator: string) {
  const values: string[] = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === separator && !quoted) {
      values.push(value.trim());
      value = '';
    } else value += ch;
  }
  if (quoted) throw new Error('Guillemets non fermés dans le fichier.');
  values.push(value.trim());
  return values;
}

export async function readBalances(file: File, accounts: WealthAccount[], entity: WealthEntity | null) {
  if (file.size > 256000) throw new Error('Fichier trop volumineux (256 Ko max).');
  const lines = (await file.text()).trim().split(/\r?\n/).filter((line) => line.trim());
  const head = lines.shift() ?? '';
  const sep = head.includes(';') ? ';' : ',';
  const columns = fields(head, sep).map(normalize);
  const nameIndex = columns.indexOf('compte');
  const valueIndex = columns.indexOf('solde');
  const currencyIndex = columns.indexOf('devise');
  if (Math.min(nameIndex, valueIndex, currencyIndex) < 0 || !lines.length || lines.length > 100)
    throw new Error('CSV attendu avec les colonnes compte, solde et devise et 1 à 100 lignes.');
  return lines.map((line, i) => {
    const parts = fields(line, sep);
    const name = parts[nameIndex];
    const balance = parseAmount(parts[valueIndex] ?? '');
    const currency = parts[currencyIndex]?.toUpperCase();
    if (parts.length !== columns.length || !name || balance === null || !currency || !/^[A-Z]{3}$/.test(currency))
      throw new Error(`Ligne ${i + 2} invalide. Vérifie le nom, le solde et la devise.`);
    return propose(accounts, { name, balance, currency, kind: 'autre' }, entity, `CSV · ligne ${i + 2}`, false);
  });
}
