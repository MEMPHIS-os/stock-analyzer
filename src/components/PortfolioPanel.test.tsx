import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PortfolioPanel } from './PortfolioPanel';
import { IndexCard, WatchQuote } from './MarketReadouts';

const sample = {
  snapshot: {
    totalValue: 1023.34, dayChange: 0, dayChangePercent: 0,
    totalPnl: 23.34, totalPnlPercent: 2.334, currency: 'EUR',
  },
  series: [1000, 1000, 1040, 1023.34],
  movers: [{ symbol: 'ABC', name: 'ABC AG', pct: -1.35 }],
  locale: 'de' as const, board: false, plotId: 'balance',
  onSelect: () => {}, onPortfolio: () => {},
};

describe('dashboard portfolio and quotes', () => {
  it('uses the normal amount and correct local change signs by default', () => {
    const html = renderToStaticMarkup(<PortfolioPanel {...sample} />);
    expect(html).toContain('1.023,34');
    expect(html).toContain('+2,33');
    expect(html).toContain('-1,35');
    expect(html).not.toContain('sf-cell');
    expect(html).toContain('aria-valuemax="3"');
    expect(html).toContain('role="slider"');
  });

  it('puts the currency in the accessible name of the mechanical total', () => {
    const html = renderToStaticMarkup(<PortfolioPanel {...sample} board />);
    expect(html).toContain('aria-label="1.023,34\u00a0€"');
    expect(html).toContain('sa-board-value');
    expect(html).toContain('sa-currency');
    expect(html).toContain('sf-cell');
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('distinguishes missing data from a flat series and handles an empty mover list', () => {
    const missing = renderToStaticMarkup(<PortfolioPanel {...sample} series={[]} locale="en" movers={[]} />);
    expect(missing).toContain('Waiting for five-day price history.');
    expect(missing).toContain('No daily data');
    expect(missing).not.toContain('role="slider"');
    const flat = renderToStaticMarkup(<PortfolioPanel {...sample} series={[0, 0]} />);
    expect(flat).toContain('M0 50 L100 50');
    expect(flat).not.toMatch(/Infinity|NaN|undefined/);
  });

  it('leaves index quotes in points and shows the five-day direction separately from today', () => {
    const html = renderToStaticMarkup(<IndexCard symbol="^GDAXI" name="DAX" locale="de"
      spark={[100, 103, 105]} price={105} change={-1} pct={-.94} onSelect={() => {}} />);
    expect(html).toContain('DAX · Punkte');
    expect(html).toContain('sa-minus');
    expect(html).toContain('quote-positive');
    expect(html).not.toContain('$');
  });

  it('keeps long watchlist entries accessible and labels older quotes', () => {
    const html = renderToStaticMarkup(<WatchQuote symbol="SAMPLE.DE" name="Sample Partners AG"
      locale="en" price="€10.02" pct={null} stale spark={[]} onSelect={() => {}} />);
    expect(html).toContain('Cached ·');
    expect(html).toContain('sa-flat');
    expect(html).toContain('€10.02');
    expect(html).toContain('SAMPLE.DE');
    expect(html).not.toContain('NaN');
  });
});
