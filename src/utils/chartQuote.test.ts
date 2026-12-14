import { describe, expect, it } from 'vitest';
import { chartQuote } from './chartQuote';

const meta = { symbol: 'ABC', regularMarketPrice: 125 };

describe('daily chart fallback', () => {
  it('uses the secondary previous close for both change figures', () => {
    const quote = chartQuote({ meta: { ...meta, chartPreviousClose: null, previousClose: 100 } });
    expect(quote?.regularMarketPreviousClose).toBe(100);
    expect(quote?.regularMarketChange).toBe(25);
    expect(quote?.regularMarketChangePercent).toBe(25);
  });

  it('does not present an unknown result as a flat market or assume a currency', () => {
    const quote = chartQuote({ meta });
    expect(quote?.regularMarketChange).toBeUndefined();
    expect(quote?.regularMarketChangePercent).toBeUndefined();
    expect(quote?.currency).toBe('');
    expect(chartQuote({ meta: { ...meta, chartPreviousClose: 0 } })?.regularMarketChangePercent).toBeUndefined();
  });

  it('retains the available daily bar and valid zero values', () => {
    const quote = chartQuote({
      meta: { ...meta, chartPreviousClose: 125, currency: 'GBp', regularMarketVolume: 0 },
      indicators: { quote: [{ open: [120], high: [126], low: [119], volume: [4] }] },
    });
    expect(quote?.regularMarketChangePercent).toBe(0);
    expect(quote?.regularMarketVolume).toBe(0);
    expect(quote?.regularMarketDayLow).toBe(119);
    expect(quote?.regularMarketDayHigh).toBe(126);
    expect(quote?.regularMarketOpen).toBe(120);
    expect(quote?.currency).toBe('GBp');
  });

  it('rejects unusable results so the server can fall back to a stored quote', () => {
    expect(chartQuote(undefined)).toBeNull();
    expect(chartQuote({ meta: { ...meta, regularMarketPrice: NaN } })).toBeNull();
    expect(chartQuote({ meta: { ...meta, regularMarketPrice: null } })).toBeNull();
    expect(chartQuote({ meta: { regularMarketPrice: 10 } })).toBeNull();
  });
});
