import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DeskView } from './DeskView';
import type { Selection } from './model';
import { asMode, axisDate, breadth, candleGeometry, dayPosition, deskModes, instrument, lineGeometry, nearestBar, visibleRows } from './model';
import type { QuoteData } from '../types';

const selection: Selection = { mode: 'parkett', group: 'all', order: 'default', symbol: 'ABC', query: '', range: '1d' };
const base: QuoteData = {
  symbol: 'ABC', shortName: 'ABC AG', currency: 'EUR', regularMarketPrice: 124.5, regularMarketChange: 1.5,
  regularMarketChangePercent: 1.22, regularMarketVolume: 42000, regularMarketDayHigh: 126,
  regularMarketDayLow: 123, regularMarketOpen: 124, regularMarketPreviousClose: 123,
  fiftyTwoWeekHigh: 200, fiftyTwoWeekLow: 95,
};
const abc = instrument(base, true, [122, 125, 124.5]);
const dax = instrument({ ...base, symbol: '^GDAXI', regularMarketChangePercent: -1 }, false);
const flat = instrument({ ...base, symbol: 'F', shortName: 'Flat plc', regularMarketChangePercent: 0 }, true);
const missing = instrument({ ...base, symbol: 'N', shortName: 'No data', regularMarketChangePercent: NaN }, true);
const rows = [abc, missing, dax, flat];

describe('market desk', () => {
  it('keeps index points separate from the quote currency and converts pence exactly once', () => {
    expect(dax.points).toBe(true);
    expect(dax.unit).toBe('');
    expect(dax.last).toBe(124.5);
    const stock = instrument({ ...base, currency: 'GBp' }, true, [123, 124.5]);
    expect(stock.unit).toBe('GBP');
    expect(stock.last).toBeCloseTo(1.245);
    expect(stock.previous).toBe(1.23);
    expect(stock.change).toBe(.015);
    expect(stock.spark).toEqual([1.23, 1.245]);
    expect(stock.pct).toBe(abc.pct);
  });

  it('matches venue, name and ticker, including an empty result and an empty watchlist', () => {
    expect(visibleRows(rows, { ...selection, query: 'FrankFurt ' })).toEqual([dax]);
    expect(visibleRows(rows, { ...selection, group: 'index', query: '^gda' })).toEqual([dax]);
    expect(visibleRows(rows, { ...selection, query: 'ABC ag' })).toEqual([abc]);
    expect(visibleRows(rows, { ...selection, query: 'absent' })).toEqual([]);
    expect(visibleRows([dax], { ...selection, group: 'watch' })).toEqual([]);
  });

  it('sorts without mutating watchlist order, always keeping unknown performance last', () => {
    expect(visibleRows(rows, { ...selection, order: 'gainers' })).toEqual([abc, flat, dax, missing]);
    expect(visibleRows(rows, { ...selection, order: 'losers' })).toEqual([dax, flat, abc, missing]);
    expect(rows[1]).toBe(missing);
    expect(breadth(rows)).toEqual({ rising: 1, falling: 1, flat: 1, total: 3 });
  });

  it('uses stable bounds for flat prices and rejects incomplete or impossible scales', () => {
    expect(dayPosition(abc)).toBe(50);
    expect(dayPosition({ ...abc, high: 122 })).toBeNull();
    expect(dayPosition({ ...abc, high: 123 })).toBe(50);
    expect(dayPosition({ ...abc, last: 160 })).toBe(100);
    expect(lineGeometry([])).toBeNull();
    expect(lineGeometry([23])).toBeNull();
    expect(lineGeometry([23, NaN])).toBeNull();
    expect(lineGeometry([0, 0])?.points).toEqual([{ x: 0, y: 50 }, { x: 100, y: 50 }]);
    expect(lineGeometry([-20, 1, 25])?.path).not.toContain('NaN');
    expect(axisDate('invalid', '1d', 'de')).toBe('—');
    expect(asMode('obsolete')).toBe('parkett');
  });

  it('matches pointer positions to candle intervals or line samples and clamps the edges', () => {
    expect(nearestBar(.2, 4, true)).toBe(0);
    expect(nearestBar(.2, 4, false)).toBe(1);
    expect(nearestBar(.25, 4, true)).toBe(1);
    expect(nearestBar(.8, 4, true)).toBe(3);
    expect(nearestBar(1, 4, true)).toBe(3);
    expect(nearestBar(-1, 4, true)).toBe(0);
    expect(nearestBar(1.02, 4, false)).toBe(3);
  });

  it('plots high and low wicks and falls back to a line for partial OHLC data', () => {
    const bars = [
      { date: 1, open: 100, close: 110, low: 90, high: 115, volume: 420 },
      { date: 2, open: 110, close: 101, low: 75, high: 220, volume: 440 },
    ];
    const shape = candleGeometry(bars)!;
    expect(shape.top).toBeGreaterThan(220);
    expect(shape.bottom).toBeLessThan(75);
    expect(shape.points.map(p => p.direction)).toEqual([1, -1]);
    expect(shape.points[1].wickTop).toBeLessThan(shape.points[1].start);
    expect(shape.points[1].wickBottom).toBeGreaterThan(shape.points[1].y);
    expect(candleGeometry([bars[0], { ...bars[1], high: undefined }])).toBeNull();
    expect(candleGeometry([bars[0], { ...bars[1], low: 102 }])).toBeNull();
    expect(candleGeometry([bars[0]])).toBeNull();
  });

  for (const mode of deskModes) {
    for (const locale of ['de', 'en'] as const) {
      it('renders ' + mode + ' in ' + locale + ' with accessible prices and a usable chart', () => {
        const html = renderToStaticMarkup(
          <DeskView rows={rows} list={rows} current={abc} selection={{ ...selection, mode }}
            history={[{ date: 1, open: 123, high: 126, low: 122, close: 124, volume: 420 }, { date: 2, open: 124, high: 125, low: 123, close: 124.5, volume: 440 }]}
            busy={false} time="13:02" locale={locale} warning="" speed="fast" onSpeed={() => {}}
            refresh={() => {}} open={() => {}} update={() => {}} />
        );
        expect(html).toContain('role="slider"');
        expect(html).toContain(locale === 'de' ? '124,50' : '124.50');
        expect(html.includes('md-motion')).toBe(mode === 'parkett');
        expect(html).toContain('data-flap-speed="fast"');
        expect(html.includes('split-flap-tone-accent')).toBe(mode === 'parkett');
        expect(html.includes('md-balance')).toBe(mode === 'journal');
        expect(html.includes('md-volume')).toBe(mode === 'fokus');
        expect(html.includes('md-candle')).toBe(mode === 'fokus');
        expect(html).not.toMatch(/NaN|Infinity|undefined/);
      });
    }
  }
});
