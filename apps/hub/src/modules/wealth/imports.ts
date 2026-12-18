import { isOtherAsset, type WealthAccount, type WealthCategory, type WealthEntity, type WealthImportLink, type WealthScanAccount, type WealthZone } from '@perso/shared';
import { parseAmount, type Scope } from './ui';

export const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');

export type Proposal = {
  id: string;
  source: string;
  origin: 'capture' | 'csv';
  entity: WealthEntity;
  zone: WealthZone;
  label: string;
  name: string;
  amount: string;
  currency: string;
  accountCurrency: string;
  target: string;
  category: WealthCategory;
  remember: boolean;
  reason: string;
};

export function candidates(accounts: WealthAccount[], row: Proposal) {
  return accounts.filter((a) => a.source === 'manual' && !a.archived && (row.origin !== 'capture' || !isOtherAsset(a)) && row.entity === a.entity && row.zone === a.zone);
}

export function linkKey(row: Proposal) {
  return JSON.stringify([row.origin, normalize(row.label), row.entity, row.zone, row.currency]);
}

/** Un libellé ambigu ne doit pas lier définitivement deux comptes à une même destination. */
export function ambiguousLabels(rows: Proposal[]) {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const row of rows) {
    if (row.target === 'skip' || !row.label) continue;
    const key = linkKey(row);
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  return repeated;
}

export function match(accounts: WealthAccount[], links: WealthImportLink[], row: Proposal): Proposal {
  const available = candidates(accounts, row);
  const known = links.find((l) => l.origin === row.origin && l.entity === row.entity && l.zone === row.zone &&
    l.label === normalize(row.label) && l.currency === row.currency);
  const saved = available.find((a) => a.id === known?.account_id);
  if (saved) return { ...row, target: saved.id, reason: 'Association mémorisée' };
  const names = available.filter((a) => normalize(a.name) === normalize(row.label));
  const exact = names.filter((a) => a.currency === row.currency);
  if (exact.length === 1) return { ...row, target: exact[0]!.id, reason: 'Nom et devise reconnus' };
  const conflict = !!known || accounts.some((a) => normalize(a.name) === normalize(row.label));
  return conflict
    ? { ...row, target: '', reason: 'Vérifie le titulaire, la zone et la devise du compte' }
    : { ...row, target: 'new', reason: 'Création proposée' };
}

export function propose(item: WealthScanAccount, entity: WealthEntity, zone: WealthZone, source: string, origin: Proposal['origin']): Proposal {
  const currency = item.currency ?? (zone === 'ma' ? 'MAD' : 'EUR');
  return {
    id: crypto.randomUUID(), entity, zone, label: item.name, name: item.name.slice(0,80), source, origin, target: '',
    category: item.kind === 'titres' ? 'cto' : 'cash', remember: true, reason: '',
    amount: item.balance === null ? '' : String(item.balance).replace('.', ','),
    currency, accountCurrency: currency,
  };
}

/** En vue globale, une association validée est plus fiable que la devise pour situer le compte. */
export function captureProposal(
  item: WealthScanAccount, owner: WealthEntity, zone: WealthZone | '', source: string,
  accounts: WealthAccount[], links: WealthImportLink[],
): Proposal {
  const row = propose(item, owner, zone || (item.currency === 'MAD' ? 'ma' : 'fr'), source, 'capture');
  if (!item.currency) return { ...row, reason: 'Devise illisible, à confirmer avant de choisir le compte' };
  if (!zone) {
    const known = links.filter((l) => l.origin === 'capture' && l.entity === owner &&
      l.label === normalize(item.name) && l.currency === item.currency);
    const names = accounts.filter((a) => a.entity === owner && normalize(a.name) === normalize(item.name) &&
      a.currency === item.currency && a.source === 'manual' && !a.archived && !isOtherAsset(a));
    const regions = new Set((known.length ? known : names).map((a) => a.zone));
    if (regions.size > 1) return { ...row, reason: 'Plusieurs zones possibles. Choisis la zone et le compte.' };
    row.zone = known[0]?.zone ?? names[0]?.zone ?? row.zone;
  }
  return match(accounts, links, row);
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

export async function readBalances(file: File, entity: WealthEntity, zone: WealthZone, scope: Scope) {
  if (file.size > 256000) throw new Error('Fichier trop volumineux (256 Ko max).');
  const lines = (await file.text()).trim().split(/\r?\n/).filter((line) => line.trim());
  const head = lines.shift() ?? '';
  const sep = head.includes(';') ? ';' : ',';
  const columns = fields(head, sep).map(normalize);
  const ownerIndex = columns.indexOf('titulaire');
  const zoneIndex = columns.indexOf('zone');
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
    if (parts.length !== columns.length || !name || name.length > 160 || balance === null || !currency || !/^[A-Z]{3}$/.test(currency))
      throw new Error(`Ligne ${i + 2} invalide. Vérifie le nom, le solde et la devise.`);
    const owner = normalize(parts[ownerIndex] ?? '') || entity;
    const region = normalize(parts[zoneIndex] ?? '') || zone;
    const country = region === 'france' ? 'fr' : region === 'maroc' ? 'ma' : region === 'international' ? 'intl' : region;
    if ((owner !== 'perso' && owner !== 'pro') || !['fr','ma','intl'].includes(country))
      throw new Error(`Ligne ${i + 2} · Titulaire ou zone non reconnu.`);
    if ((scope.entity && scope.entity !== owner) || (scope.country && (scope.country === 'ma') !== (country === 'ma')))
      throw new Error(`Ligne ${i + 2} hors sélection. Ouvre « Ensemble » et « Toutes zones » pour importer ce fichier.`);
    return propose({ name, balance, currency, kind: 'autre' }, owner, country as WealthZone, `CSV · ligne ${i + 2}`, 'csv');
  });
}
