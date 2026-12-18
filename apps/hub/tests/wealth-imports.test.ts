import { describe, expect, it } from 'vitest';
import type { WealthAccount, WealthImportLink, WealthScanAccount } from '@perso/shared';
import { ambiguousLabels, candidates, captureProposal, linkKey } from '../src/modules/wealth/imports';

const item: WealthScanAccount = { name: 'Courant', balance: 100, currency: 'MAD', kind: 'courant' };
const account = (id: string, fields: Partial<WealthAccount> = {}): WealthAccount => ({
  id, created_at: '', updated_at: '', user_id: 'owner', entity: 'perso', zone: 'ma',
  name: item.name, currency: 'MAD', archived: false, source: 'manual', institution: null,
  external_ref: null, category: 'cash', ...fields,
});
const link: WealthImportLink = {
  id: 'link', created_at: '', user_id: 'owner', origin: 'capture', account_id: 'a',
  entity: 'perso', label: 'courant', zone: 'intl', currency: 'MAD',
};
const scan = (accounts: WealthAccount[], links: WealthImportLink[] = [], fields: Partial<WealthScanAccount> = {}) =>
  captureProposal({ ...item, ...fields }, 'perso', '', 'Capture 1', accounts, links);

describe('Comptes lus sur une capture', () => {
  it('propose un identifiant distinct par nouveau compte sans écriture immédiate', () => {
    const a = scan([]);
    const b = scan([], [], { name: 'Livret', balance: 0, currency: 'EUR' });
    expect(a.id).not.toBe(b.id);
    expect(a).toMatchObject({ zone: 'ma', target: 'new', amount: '100' });
    expect(b).toMatchObject({ zone: 'fr', target: 'new', amount: '0' });
  });

  it('retrouve un compte renommé même si la devise ne correspond pas à sa zone', () => {
    const a = account('a', { name: 'Banque', zone: 'intl' });
    expect(scan([a], [link], { name: ' COURANT ' })).toMatchObject({ target: 'a', zone: 'intl' });
    expect(captureProposal(item, 'perso', 'ma', 'test', [a], [link]).target).not.toBe('a');
  });

  it('ne propose pas de remplacer un compte autonome, archivé, professionnel ou un bien', () => {
    const list = [account('1', { source: 'qonto' }), account('2', { archived: true }),
      account('3', { entity: 'pro' }), account('4', { category: 'or' })];
    const row = scan(list);
    expect(candidates(list, row)).toEqual([]);
    expect(row.target).toBe('');
  });

  it('demande une destination pour un homonyme ou une devise illisible', () => {
    expect(scan([account('a'), account('b')]).target).toBe('');
    expect(scan([account('a'), account('b', { zone: 'fr' })]).target).toBe('');
    expect(scan([account('a')], [], { currency: null }).target).toBe('');
    expect(scan([account('a')], [], { balance: null }).amount).toBe('');
  });

  it('ne mémorise pas un libellé en double dans un même périmètre', () => {
    const a = scan([]);
    const b = scan([], [], { name: ' courant ' });
    expect(ambiguousLabels([a,b]).has(linkKey(a))).toBe(true);
    expect(ambiguousLabels([a, { ...b, target: 'skip' }]).size).toBe(0);
    expect(ambiguousLabels([a, { ...b, entity: 'pro' }]).size).toBe(0);
  });
});
