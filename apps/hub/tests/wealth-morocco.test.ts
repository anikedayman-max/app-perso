import { describe, expect, it, vi } from 'vitest';
import { netWorthSeries, wealthAllocation, type WealthAccount } from '@perso/shared';
import { cashCategory, displayUnit } from '../src/modules/wealth/display';
import { parsePortfolio, reviewPortfolio } from '../src/modules/wealth/securities';
vi.mock('../src/modules/wealth/api', () => ({ useQuotes: () => [] }));

describe('Valorisation au Maroc', () => {
  it('conserve les centimes du relevé MAD, y compris sans taux', () => {
    const row = { value: 103.49, value_eur: 9.35 };
    expect(displayUnit(true, null).value('MAD', row)).toBe(103.49);
    expect(displayUnit(false, 1).value('MAD', row)).toBe(9.35);
    expect(displayUnit(true, 11).value('USD', row)).toBe(102.85);
    expect(displayUnit(true, null).value('USD', row)).toBeNull();
  });

  it('classe les dettes en cash en gardant leur signe et la catégorie enregistrée', () => {
    const original = {id:'d', category:'autre'} as WealthAccount;
    const cash = cashCategory(original,-100);
    expect(cash.category).toBe('cash');
    expect(original.category).toBe('autre');
    const rows = [{ account_id:'d', as_of:'2026-12-01', value_eur:-9, amount:-100 },
      { account_id:'a', as_of:'2026-12-02', value_eur:90, amount:1000 }];
    expect(netWorthSeries(rows).at(-1)?.total).toBe(900);
    expect(wealthAllocation([cash],new Map([['d',rows[0]!]]))[0]?.value).toBe(-100);
  });
});

describe('Portefeuille Wafabourse', () => {
  it('ne recompte pas la ligne Total et lit les colonnes inversées', () => {
    const result = reviewPortfolio(parsePortfolio('Valeur Quantité Cours PRU Valorisation\nATW 10 525,00 500,00 5250,00\nIAM 50 103,00 90,00 5150,00\nTotal 2 0 10400,00'));
    expect(result.total).toBe(10400);
    expect(result.lines?.[0]?.avg_cost).toBe(500);
  });
  it('demande une correction des nombres ambigus et des doublons', () => {
    expect(reviewPortfolio(parsePortfolio('ATW 10 1 002,50 1200,00')).error).toBeTruthy();
    expect(reviewPortfolio(parsePortfolio('ATW 10 500 525\natw 10 500 525')).error).toContain('plusieurs fois');
    expect(reviewPortfolio(parsePortfolio('ATW 25 9O,OO 100,0')).error).toBeTruthy();
  });
  it('accepte un prix de revient absent sans inventer de gain', () => {
    const item = reviewPortfolio([{ symbol:'IAM', quantity:'7', price:'105,25', cost:'' }]);
    expect(item.total).toBe(736.75);
    expect(item.lines?.[0]?.avg_cost).toBeNull();
  });
});
