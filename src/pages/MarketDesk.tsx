import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchChart, fetchQuotes, fetchSparklines, getIntervalForRange } from '../api';
import { useApp } from '../context';
import { DeskView } from '../desk/DeskView';
import { asMode, benchmarks, instrument, visibleRows } from '../desk/model';
import type { Bar, Selection } from '../desk/model';
import type { QuoteData } from '../types';

const VIEW_KEY = 'stockanalyzer_desk_view';
function initialSelection(): Selection {
  let saved: string | null = null;
  try { saved = localStorage.getItem(VIEW_KEY); } catch { /* session only */ }
  return { mode: asMode(saved), group: 'all', order: 'default', symbol: '', query: '', range: '1d' };
}

export default function MarketDesk() {
  const { watchlist, locale, flapSpeed, setFlapSpeed } = useApp();
  const navigate = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState(initialSelection);
  const [refresh, setRefresh] = useState(0);
  const [quotes, setQuotes] = useState<Map<string, QuoteData>>(new Map());
  const [sparks, setSparks] = useState<Record<string, number[]>>({});
  const [lastRead, setLastRead] = useState<Date | null>(null);
  const [busy, setBusy] = useState(true);
  const [incomplete, setIncomplete] = useState(false);
  const [rangeData, setRangeData] = useState<{ key: string; bars: Bar[]; stale?: boolean } | null>(null);
  const [rangeFailed, setRangeFailed] = useState(false);

  const watched = useMemo(() => new Set(watchlist.map(w => w.symbol)), [watchlist]);
  const symbols = useMemo(() => [...new Set([...watched, ...Object.keys(benchmarks)])], [watched]);
  const groups = useMemo(() => {
    const batches: string[][] = [];
    // The existing server caps sparklines and fallback quotes at 60 symbols.
    for (let i = 0; i < symbols.length; i += 60) batches.push(symbols.slice(i, i + 60));
    return batches;
  }, [symbols]);

  useEffect(() => {
    try { localStorage.setItem(VIEW_KEY, selection.mode); } catch { /* private browsing */ }
  }, [selection.mode]);

  useEffect(() => {
    let closed = false;
    let timer: number | undefined;
    async function read() {
      if (closed) return;
      setBusy(true);
      const pages = await Promise.allSettled(groups.map(group => fetchQuotes(group)));
      if (closed) return;
      const next = new Map<string, QuoteData>();
      for (const page of pages) {
        if (page.status !== 'fulfilled' || !Array.isArray(page.value)) continue;
        for (const quote of page.value) if (quote?.symbol) next.set(quote.symbol, quote);
      }
      if (next.size) {
        setQuotes(next);
        setLastRead([...next.values()].every(item => item.stale) ? null : new Date());
      }
      setIncomplete(symbols.some(symbol => !Number.isFinite(next.get(symbol)?.regularMarketPrice)));
      setBusy(false);
      timer = window.setTimeout(read, 30_000);
    }
    void read();
    return () => { closed = true; window.clearTimeout(timer); };
  }, [groups, symbols, refresh]);

  useEffect(() => {
    let closed = false;
    let timer: number | undefined;
    async function loadSparks() {
      const pages = await Promise.allSettled(groups.map(group => fetchSparklines(group)));
      if (closed) return;
      const next: Record<string, number[]> = {};
      for (const page of pages) if (page.status === 'fulfilled') Object.assign(next, page.value);
      setSparks(next);
      timer = window.setTimeout(loadSparks, 300_000);
    }
    void loadSparks();
    return () => { closed = true; window.clearTimeout(timer); };
  }, [groups, refresh]);

  const rows = useMemo(() => symbols.flatMap(symbol => {
    const q = quotes.get(symbol);
    return q ? [instrument(q, watched.has(symbol), Array.isArray(sparks[symbol]) ? sparks[symbol] : [])] : [];
  }), [symbols, quotes, watched, sparks]);
  const list = useMemo(() => visibleRows(rows, selection), [rows, selection]);
  const current = list.find(r => r.symbol === selection.symbol) ?? list[0];
  const ticker = current?.symbol;
  const { range } = selection;
  const unit = ticker ? quotes.get(ticker)?.currency : undefined;
  const chartKey = JSON.stringify([ticker, range, unit]);

  useEffect(() => {
    setRangeFailed(false);
    if (!ticker) return;
    let closed = false;
    let timer: number | undefined;
    const divisor = unit === 'GBp' || unit === 'GBX' ? 100 : 1;
    async function readChart(symbol: string) {
      try {
        const response = await fetchChart(symbol, range, getIntervalForRange(range));
        if (closed) return;
        const bars = response.quotes
          .filter(bar => Number.isFinite(bar.close))
          .map(({ date, open, high, low, close, volume }) => ({
            date, close: close / divisor, volume,
            open: open == null ? undefined : open / divisor,
            high: high == null ? undefined : high / divisor,
            low: low == null ? undefined : low / divisor,
          }));
        setRangeData({ key: chartKey, bars, stale: response.stale });
        setRangeFailed(false);
      } catch {
        if (!closed) {
          setRangeFailed(true);
          setRangeData({ key: chartKey, bars: [] });
        }
      } finally {
        if (!closed) timer = window.setTimeout(() => readChart(symbol), 60_000);
      }
    }
    void readChart(ticker);
    return () => { closed = true; window.clearTimeout(timer); };
  }, [ticker, range, chartKey, unit, refresh]);

  function update(patch: Partial<Selection>) {
    setSelection(previous => ({ ...previous, ...patch }));
    const host = root.current;
    if (patch.symbol && host && host.clientWidth <= 865) {
      requestAnimationFrame(() => host.querySelector('.md-feature')?.scrollIntoView({ block: 'nearest' }));
    }
  }

  const de = locale === 'de';
  const stored = symbols.some(symbol => quotes.get(symbol)?.stale);
  const oldChart = rangeData?.key === chartKey && rangeData.stale;
  const warning = [
    incomplete && (de ? 'Kurse fehlen oder sind veraltet. Erneuter Abruf in 30 Sekunden.' : 'Missing or stale quotes. Retrying in 30 seconds.'),
    stored && (de ? 'Die Tafel enthält zwischengespeicherte Kurse.' : 'The board includes cached quotes.'),
    oldChart && (de ? 'Der Chart zeigt einen gespeicherten Stand.' : 'The chart is showing cached data.'),
    rangeFailed && (de ? 'Der Chart ist vorübergehend nicht verfügbar.' : 'Chart temporarily unavailable.'),
  ].filter(Boolean).join(' ');

  return (
    <div ref={root} className="market-desk-page">
      <DeskView rows={rows} list={list} current={current} selection={selection} locale={locale}
        speed={flapSpeed} onSpeed={setFlapSpeed}
        time={lastRead?.toLocaleTimeString(de ? 'de-DE' : 'en-GB') ?? ''}
        history={rangeData?.key === chartKey ? rangeData.bars : null}
        busy={busy} warning={warning} update={update} refresh={() => setRefresh(n => n + 1)}
        open={symbol => navigate('/stock/' + encodeURIComponent(symbol))} />
    </div>
  );
}
