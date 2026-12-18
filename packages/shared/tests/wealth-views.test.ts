import { describe, expect, it } from 'vitest';
import {
  accountKind,
  matchesScope,
  inScope,
  parseScope,
  scopeEntity,
  viewOf,
  viewParts,
  viewSummary,
  wealthScanResponse,
  type WealthAccount,
} from '../src/wealth';

type Acc = Pick<WealthAccount, 'entity' | 'zone' | 'category'>;
const acc = (entity: Acc['entity'], zone: Acc['zone'], category: Acc['category']): Acc => ({ entity, zone, category });

describe('viewOf', () => {
  it('range un IBKR pro en zone intl dans France Pro', () => {
    expect(viewOf(acc('pro', 'intl', 'cto'))).toBe('fr-pro');
  });
  it('range un PEA perso français dans France Perso', () => {
    expect(viewOf(acc('perso', 'fr', 'pea'))).toBe('fr-perso');
  });
  it('range un compte courant marocain perso dans Maroc Perso', () => {
    expect(viewOf(acc('perso', 'ma', 'cash'))).toBe('ma-perso');
  });
  it('range un compte titres marocain pro dans Maroc Pro', () => {
    expect(viewOf(acc('pro', 'ma', 'cto'))).toBe('ma-pro');
  });
  it('laisse un bien immobilier marocain hors des vues', () => {
    expect(viewOf(acc('perso', 'ma', 'immobilier'))).toBeNull();
  });
  it('laisse la crypto et la catégorie autre hors des vues', () => {
    expect(viewOf(acc('perso', 'intl', 'crypto'))).toBeNull();
    expect(viewOf(acc('perso', 'fr', 'autre'))).toBeNull();
  });
});

describe('viewParts', () => {
  it('décompose une vue en entité et pays', () => {
    expect(viewParts('ma-pro')).toEqual({ entity: 'pro', country: 'ma' });
    expect(viewParts('fr-perso')).toEqual({ entity: 'perso', country: 'fr' });
  });
});

describe('accountKind', () => {
  it('distingue courant, titres et autre', () => {
    expect(accountKind('livret')).toBe('courant');
    expect(accountKind('cash')).toBe('courant');
    expect(accountKind('pea')).toBe('titres');
    expect(accountKind('assurance_vie')).toBe('titres');
    expect(accountKind('or')).toBe('autre');
  });
});

describe('viewSummary', () => {
  const accounts = [
    { id: 'a', ...acc('perso', 'fr', 'cash') },
    { id: 'b', ...acc('perso', 'intl', 'cto') },
    { id: 'c', ...acc('perso', 'ma', 'cash') },
    { id: 'd', ...acc('perso', 'fr', 'immobilier') },
  ];
  const latest = new Map([
    ['a', { as_of: '2026-11-01', value_eur: 100 }],
    ['b', { as_of: '2026-11-05', value_eur: 50 }],
    ['c', { as_of: '2026-10-30', value_eur: 200 }],
    ['d', { as_of: '2026-11-02', value_eur: 999 }],
  ]);
  const s = viewSummary(accounts, latest);

  it('additionne par vue avec le nombre de comptes et la dernière date', () => {
    expect(s['fr-perso']).toEqual({ value: 150, count: 2, lastAsOf: '2026-11-05' });
    expect(s['ma-perso']).toEqual({ value: 200, count: 1, lastAsOf: '2026-10-30' });
  });
  it('renvoie des vues vides à zéro', () => {
    expect(s['fr-pro']).toEqual({ value: 0, count: 0, lastAsOf: null });
    expect(s['ma-pro']).toEqual({ value: 0, count: 0, lastAsOf: null });
  });
  it("n'inclut pas les autres patrimoines", () => {
    const total = Object.values(s).reduce((t, v) => t + v.value, 0);
    expect(total).toBe(350);
  });
});

describe('parseScope', () => {
  it('retombe sur all pour les anciennes valeurs et les valeurs inconnues', () => {
    expect(parseScope('perso')).toBe('all');
    expect(parseScope('pro')).toBe('all');
    expect(parseScope(null)).toBe('all');
    expect(parseScope('zzz')).toBe('all');
  });
  it('accepte une vue valide', () => {
    expect(parseScope('fr-pro')).toBe('fr-pro');
    expect(parseScope('all')).toBe('all');
  });
});

describe('inScope', () => {
  it('un IBKR pro intl est dans fr-pro, pas dans ma-pro', () => {
    expect(inScope(acc('pro', 'intl', 'cto'), 'fr-pro')).toBe(true);
    expect(inScope(acc('pro', 'intl', 'cto'), 'ma-pro')).toBe(false);
  });
  it("un immobilier n'est visible que sous all", () => {
    expect(inScope(acc('perso', 'fr', 'immobilier'), 'fr-perso')).toBe(false);
    expect(inScope(acc('perso', 'fr', 'immobilier'), 'all')).toBe(true);
  });
});

describe('scopeEntity', () => {
  it("donne l'entité d'une vue, null pour all", () => {
    expect(scopeEntity('ma-pro')).toBe('pro');
    expect(scopeEntity('fr-perso')).toBe('perso');
    expect(scopeEntity('all')).toBeNull();
  });
});

describe('wealthScanResponse', () => {
  const ok = { name: 'Compte courant', kind: 'courant', balance: 1200.5, currency: 'MAD' };
  it('accepte un solde illisible (null)', () => {
    expect(wealthScanResponse.parse({ accounts: [{ ...ok, balance: null }], note: null }).accounts[0]!.balance).toBeNull();
  });
  it('rejette un solde sous forme de chaîne', () => {
    expect(wealthScanResponse.safeParse({ accounts: [{ ...ok, balance: '1200' }], note: null }).success).toBe(false);
  });
  it('rejette plus de 20 comptes', () => {
    expect(wealthScanResponse.safeParse({ accounts: Array.from({ length: 21 }, () => ok), note: null }).success).toBe(false);
  });
});

describe('Filtres de synthèse', () => {
  const titres = acc('perso', 'intl', 'cto');
  const maison = acc('perso', 'ma', 'immobilier');
  const or = acc('pro', 'fr', 'or');
  const actifs = [titres, maison, or];

  it('inclut les biens et rattache les titres internationaux à la France', () => {
    expect(actifs.filter(a => matchesScope(a, { entity: null, country: 'fr' }))).toEqual([titres, or]);
    expect(actifs.filter(a => matchesScope(a, { entity: null, country: 'ma' }))).toEqual([maison]);
  });

  it('combine titulaire et pays indépendamment', () => {
    expect(actifs.filter(a => matchesScope(a, { entity: 'perso', country: null }))).toEqual([titres, maison]);
    expect(actifs.filter(a => matchesScope(a, { entity: 'pro', country: 'ma' }))).toEqual([]);
    expect(actifs.filter(a => matchesScope(a, { entity: 'perso', country: 'fr' }))).toEqual([titres]);
  });
});
