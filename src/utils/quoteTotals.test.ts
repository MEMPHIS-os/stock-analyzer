import { describe, it, expect } from 'vitest';
import { quoteTotals } from './quoteTotals';
import { normalizeCurrency } from '../formatters';

const positions = [
  { symbol: 'A', shares: 2, avgPrice: 40 },
  { symbol: 'B', shares: 1, avgPrice: 100 },
];
const quotes = {
  A: { price: 50, change: 1, currency: 'USD' },
  B: { price: 120, change: -1, currency: 'EUR' },
};

describe('portfolio amounts shown on the board', () => {
  it('does not label a mixed sum as USD while FX is unavailable', () => {
    const result = quoteTotals(positions, quotes, normalizeCurrency);
    expect(result.combined).toBeNull();
    expect(result.groups.map(g => [g.currency, g.totalValue])).toEqual([['USD', 100], ['EUR', 120]]);
  });
  it('combines market value, cost and daily movements after conversion', () => {
    const result = quoteTotals(positions, quotes, (n, ccy) => ({ value: n * (ccy === 'USD' ? .8 : 1), currency: 'EUR' }));
    expect(result.combined).toMatchObject({ currency: 'EUR', totalValue: 200, investedValue: 164, count: 2 });
    expect(result.combined?.dayChange).toBeCloseTo(.6);
  });
  it('keeps unavailable quotes separate instead of using the purchase price as a live quote', () => {
    const result = quoteTotals(positions, { A: quotes.A }, normalizeCurrency);
    expect(result.missing).toEqual(['B']);
    expect(result.combined).toBeNull();
    expect(result.groups[0].totalValue).toBe(100);
  });
  it('normalizes pence in both the current value and purchase cost', () => {
    const result = quoteTotals(positions, {
      A: { ...quotes.A, currency: 'GBp' },
      B: { ...quotes.B, currency: 'GBP' },
    }, normalizeCurrency);
    expect(result.combined?.totalValue).toBe(121);
    expect(result.combined?.investedValue).toBeCloseTo(100.8);
  });
  it('distinguishes a missing daily change from a genuine zero', () => {
    const unknown = quoteTotals(positions.slice(0, 1), { A: { ...quotes.A, change: null } }, normalizeCurrency);
    expect(Number.isNaN(unknown.combined?.dayChange)).toBe(true);
    expect(quoteTotals(positions.slice(0, 1), { A: { ...quotes.A, change: 0 } }, normalizeCurrency).combined?.dayChange).toBe(0);
  });
});
