import type { QuoteData, OHLCVData } from '../types';

export const deskModes = ['parkett', 'fokus', 'journal'] as const;
export type DeskMode = typeof deskModes[number];
export type DeskRange = '1d' | '5d' | '1mo' | '1y';
export type DeskFilter = 'all' | 'watch' | 'index';
export type DeskOrder = 'default' | 'gainers' | 'losers' | 'name';
export type Locale = 'de' | 'en';
export type Bar = Pick<OHLCVData, 'date' | 'close' | 'volume'> & Partial<Pick<OHLCVData, 'open' | 'high' | 'low'>>;

export interface Instrument {
  symbol: string;
  ticker: string;
  name: string;
  venue: string;
  points: boolean;
  watched: boolean;
  unit: string;
  last: number;
  change: number;
  pct: number;
  open: number;
  low: number;
  high: number;
  previous: number;
  volume: number;
  spark: number[];
}

export interface Selection {
  mode: DeskMode;
  group: DeskFilter;
  order: DeskOrder;
  query: string;
  symbol: string;
  range: DeskRange;
  chart?: 'line' | 'candles';
}

export const benchmarks: Record<string, [string, string, string]> = {
  '^GDAXI': ['DAX', 'DAX 40', 'Frankfurt'],
  '^GSPC': ['S&P 500', 'S&P 500', 'New York'],
  '^IXIC': ['Nasdaq', 'Nasdaq Composite', 'New York'],
  '^N225': ['Nikkei', 'Nikkei 225', 'Tokio'],
};

const level = (value: number) => Number.isFinite(value) ? value : Number.NaN;

export function instrument(q: QuoteData, watched: boolean, series: number[] = []): Instrument {
  const index = benchmarks[q.symbol];
  const points = q.quoteType === 'INDEX' || q.symbol.startsWith('^');
  const pence = !points && (q.currency === 'GBp' || q.currency === 'GBX');
  const divisor = pence ? 100 : 1;
  return {
    symbol: q.symbol,
    ticker: index?.[0] ?? q.symbol,
    name: index?.[1] || q.shortName || q.longName || q.symbol,
    venue: index?.[2] || q.exchange || '',
    points, watched,
    unit: points ? '' : pence ? 'GBP' : q.currency || '',
    last: level(q.regularMarketPrice) / divisor,
    change: level(q.regularMarketChange) / divisor,
    pct: level(q.regularMarketChangePercent),
    open: level(q.regularMarketOpen) / divisor,
    low: level(q.regularMarketDayLow) / divisor,
    high: level(q.regularMarketDayHigh) / divisor,
    previous: level(q.regularMarketPreviousClose) / divisor,
    volume: level(q.regularMarketVolume),
    spark: series.filter(Number.isFinite).map(v => v / divisor),
  };
}

export function asMode(value: string | null): DeskMode {
  return deskModes.find(mode => mode === value) ?? 'parkett';
}

export function visibleRows(rows: Instrument[], selection: Selection) {
  const { query, group, order } = selection;
  const needle = query.trim().toLowerCase();
  const result = rows.filter(row => {
    if (group === 'index' && !row.points) return false;
    if (group === 'watch' && !row.watched) return false;
    return !needle || [row.ticker, row.name, row.symbol, row.venue].some(s => s.toLowerCase().includes(needle));
  });
  if (order === 'name') return result.sort((a, b) => a.ticker.localeCompare(b.ticker));
  if (order === 'default') return result;
  return result.sort((a, b) => {
    if (!Number.isFinite(a.pct)) return Number.isFinite(b.pct) ? 1 : 0;
    if (!Number.isFinite(b.pct)) return -1;
    return order === 'gainers' ? b.pct - a.pct : a.pct - b.pct;
  });
}

/** Prices and chart scales use one native unit per instrument. Missing prices
 * never become zero and a flat series sits at the vertical centre. */
export function lineGeometry(values: number[]) {
  if (values.length < 2 || !values.every(Number.isFinite)) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = (hi - lo) * .1 || Math.max(Math.abs(hi) * .002, .01);
  const bottom = lo - pad;
  const top = hi + pad;
  const points = values.map((value, i) => ({
    x: Math.round(i * 10000 / (values.length - 1)) / 100,
    y: Math.round((top - value) * 10000 / (top - bottom)) / 100,
  }));
  const path = 'M' + points.map(p => p.x + ' ' + p.y).join(' L');
  return { path, points, bottom, top };
}

/** A candle fills one equally sized interval. The line instead connects
 * samples whose first and last points lie on the two chart boundaries. */
export function nearestBar(fraction: number, count: number, candles: boolean) {
  const relative = Math.min(1, Math.max(0, fraction));
  const index = candles ? Math.floor(relative * count) : Math.round(relative * (count - 1));
  return Math.max(0, Math.min(count - 1, index));
}

export function breadth(rows: Instrument[]) {
  const rising = rows.filter(q => q.pct > 0 && Number.isFinite(q.pct)).length;
  const falling = rows.filter(q => q.pct < 0 && Number.isFinite(q.pct)).length;
  const flat = rows.filter(q => q.pct === 0).length;
  return { rising, falling, flat, total: rising + falling + flat };
}

export function dayPosition(row: Instrument) {
  const { last, low, high } = row;
  if (![last, low, high].every(Number.isFinite) || high < low) return null;
  return high === low ? 50 : Math.min(100, Math.max(0, 100 * (last - low) / (high - low)));
}

export function axisDate(date: string | number, range: DeskRange, locale: Locale, full = false) {
  const seconds = typeof date === 'number';
  const instant = seconds ? new Date(date * 1000) : new Date(date + 'T00:00:00');
  if (Number.isNaN(instant.getTime())) return '—';
  const withTime = seconds && (range === '1d' || full);
  const withDate = full || range !== '1d' || !seconds;
  return instant.toLocaleString(locale === 'de' ? 'de-DE' : 'en-GB', {
    day: withDate ? '2-digit' : undefined,
    month: withDate ? 'short' : undefined,
    year: full && range === '1y' ? 'numeric' : undefined,
    hour: withTime ? '2-digit' : undefined,
    minute: withTime ? '2-digit' : undefined,
  });
}

/** A chart with missing OHLC data stays a close-only line. Do not invent
 * candles from the last price. The vertical scale includes every wick. */
export function candleGeometry(bars: Bar[]) {
  if (bars.length < 2) return null;
  const valid = bars.every(b => {
    const { open, high, low, close } = b;
    return open != null && high != null && low != null && [open, high, low, close].every(Number.isFinite)
      && low <= Math.min(open, close) && high >= Math.max(open, close);
  });
  if (!valid) return null;
  const lo = Math.min(...bars.map(b => b.low!));
  const hi = Math.max(...bars.map(b => b.high!));
  const pad = (hi - lo) * .075 || Math.max(Math.abs(hi) * .002, .01);
  const bottom = lo - pad;
  const top = hi + pad;
  const y = (v: number) => 100 * (top - v) / (top - bottom);
  const width = Math.min(3.5, 68 / bars.length);
  const points = bars.map((b, i) => ({
    x: (i + .5) * 100 / bars.length, y: y(b.close), start: y(b.open!),
    wickTop: y(b.high!), wickBottom: y(b.low!), direction: Math.sign(b.close - b.open!),
  }));
  return { top, bottom, points, width };
}
