import type { KeyboardEvent, PointerEvent } from 'react';
import { SplitFlap } from '../components/SplitFlap';
import type { FlapSpeed } from '../context';
import { formatLevel, formatQuotePercent } from '../formatters';
import { axisDate, breadth, candleGeometry, dayPosition, deskModes, lineGeometry, nearestBar } from './model';
import type { Bar, DeskRange, Instrument, Locale, Selection } from './model';
import './desk.css';

export interface DeskProps {
  rows: Instrument[];
  list: Instrument[];
  current?: Instrument;
  history: Bar[] | null;
  locale: Locale;
  selection: Selection;
  time: string;
  busy: boolean;
  warning: string;
  demo?: boolean;
  paused?: boolean;
  speed?: FlapSpeed;
  onSpeed?: (speed: FlapSpeed) => void;
  update: (next: Partial<Selection>) => void;
  refresh: () => void;
  open: (symbol: string) => void;
  pause?: () => void;
}

const marks = {
  parkett: 'M3 5h18v14H3z M9 5v14M15 5v14M3 12h18',
  fokus: 'M3 4v16h18 M6 15l4-5 4 3 6-8',
  journal: 'M4 4h16v16H4z M8 8h8 M8 12h3 M8 16h3 M15 12h1v4h-1z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M15 15l6 6',
  refresh: 'M20 6v5h-5 M20 11a8 8 0 1 0-2 6',
  open: 'M5 19 19 5 M6 5h13v13',
  play: 'M7 4v16l13-8z',
  pause: 'M8 5v14M16 5v14',
  sort: 'M7 4v16l-4-4 M17 20V4l4 4',
  line: 'M3 16l5-7 5 5 8-10',
  candles: 'M6 4v4M4 8h4v8H4zM6 16v4M13 3v2M11 5h4v7h-4zM13 12v4M20 8v3M18 11h4v8h-4zM20 19v2',
};

function Icon({ name }: { name: keyof typeof marks }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" width="17" height="17" aria-hidden="true">
      <path d={marks[name]} />
    </svg>
  );
}

function tone(value: number) {
  return !Number.isFinite(value) || value === 0 ? 'even' : value > 0 ? 'up' : 'down';
}

function signed(value: number, locale: Locale) {
  return (value > 0 && Number.isFinite(value) ? '+' : '') + formatLevel(value, locale);
}

function unit(row: Instrument, de: boolean) {
  return row.points ? (de ? 'Pkt.' : 'pts') : row.unit;
}

function MiniLine({ row }: { row: Instrument }) {
  const shape = lineGeometry(row.spark);
  if (!shape) return <span className="md-no-line" aria-hidden="true">—</span>;
  return (
    <svg className={'md-mini ' + tone(row.spark[row.spark.length - 1] - row.spark[0])}
      viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={shape.path + ' L100 100 L0 100 Z'} fill="currentColor" opacity=".07" />
      <path d={shape.path} stroke="currentColor" strokeWidth="1.55" fill="none"
        vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function DeskHeader({ p }: { p: DeskProps }) {
  const de = p.locale === 'de';
  const pauseText = p.paused ? de ? 'Animation starten' : 'Resume demo' : de ? 'Animation anhalten' : 'Pause demo';
  const refreshText = p.demo ? de ? 'Nächster Beispielkurs' : 'Next sample' : de ? 'Kurse aktualisieren' : 'Refresh prices';
  return (
    <header className="md-mast">
      <div className="md-brand">
        <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
          <rect x="0" y="0" width="36" height="36" rx="9" fill="currentColor" />
          <path d="M7 24V15L13 11V24ZM15 27V12L21 8V23ZM23 24V15L29 11V20Z" fill="var(--stamp)" />
        </svg>
        {p.demo ? <span>StockAnalyzer<sup>PRO</sup></span> : <span>{de ? 'Kurstafel' : 'Price board'}</span>}
      </div>
      <div className="md-tabs" role="group" aria-label={de ? 'Ansicht' : 'View'}>
        {deskModes.map(mode => (
          <button type="button" key={mode} data-view={mode} aria-pressed={p.selection.mode === mode}
            onClick={() => p.update({ mode })}>
            <Icon name={mode} />
            <span>{mode === 'parkett' ? de ? 'Parkett' : 'Floor' : mode === 'fokus' ? de ? 'Fokus' : 'Focus' : 'Journal'}</span>
          </button>
        ))}
      </div>
      <div className="md-status">
        <div className="md-asof">
          <span>{p.demo ? de ? 'Beispieldaten' : 'Sample data' : de ? 'Abruf' : 'Fetched'}</span>
          <time>{p.time || '– – : – –'}</time>
        </div>
        {p.pause && <button type="button" className="md-icon" aria-label={pauseText} title={pauseText}
          onClick={p.pause}><Icon name={p.paused ? 'play' : 'pause'} /></button>}
        <button type="button" className="md-icon" onClick={p.refresh} aria-label={refreshText}
          title={refreshText} disabled={p.busy}><Icon name="refresh" /></button>
      </div>
    </header>
  );
}

function MotionPicker({ p }: { p: DeskProps }) {
  const de = p.locale === 'de';
  const label = de ? 'Ziffernwechsel' : 'Digit motion';
  return (
    <div className="md-motion">
      <label>
        <span>{label}</span>
        <select value={p.speed ?? 'classic'} aria-label={label}
          onChange={event => p.onSpeed?.(event.currentTarget.value as FlapSpeed)}>
          <option value="classic">{de ? 'Klassisch' : 'Classic'}</option>
          <option value="fast">{de ? 'Schnell' : 'Fast'}</option>
          <option value="still">{de ? 'Statisch' : 'Still'}</option>
        </select>
      </label>
      <span>{de ? 'Bewegung reduziert' : 'Reduced motion'}</span>
    </div>
  );
}

function IndexStrip({ p }: { p: DeskProps }) {
  const indices = p.rows.filter(r => r.points).slice(0, 4);
  if (!indices.length) return null;
  return (
    <div className="md-indices">
      {indices.map(row => (
        <button type="button" key={row.symbol} className="md-index"
          aria-pressed={p.current?.symbol === row.symbol}
          onClick={() => p.update({ group: 'all', query: '', symbol: row.symbol })}>
          <span className="md-index-name">{row.ticker}</span>
          <span className={'md-num md-index-pct ' + tone(row.pct)}>{formatQuotePercent(row.pct, p.locale)}</span>
          <strong className="md-num">{formatLevel(row.last, p.locale)}</strong>
          <MiniLine row={row} />
        </button>
      ))}
    </div>
  );
}

function Tools({ p }: { p: DeskProps }) {
  const de = p.locale === 'de';
  const hint = de ? 'Wert suchen' : 'Find symbol';
  const choices = [
    { id: 'all', label: de ? 'Alle' : 'All' },
    { id: 'watch', label: 'Watchlist' },
    { id: 'index', label: de ? 'Indizes' : 'Indices' },
  ] as const;
  return (
    <div className="md-tools">
      <div role="group" className="md-filters" aria-label={de ? 'Wertpapiere' : 'Instruments'}>
        {choices.map(c => (
          <button key={c.id} type="button" aria-pressed={p.selection.group === c.id}
            onClick={() => p.update({ group: c.id })}>{c.label}</button>
        ))}
      </div>
      <div className="md-find">
        <Icon name="search" />
        <input type="search" placeholder={hint} aria-label={hint} value={p.selection.query}
          onChange={event => p.update({ query: event.currentTarget.value })} />
      </div>
      <label className="md-sort" title={de ? 'Sortieren' : 'Sort'}>
        <Icon name="sort" />
        <select aria-label={de ? 'Sortieren' : 'Sort'} value={p.selection.order}
          onChange={event => p.update({ order: event.currentTarget.value as Selection['order'] })}>
          <option value="default">{de ? 'Reihenfolge' : 'Default order'}</option>
          <option value="gainers">{de ? 'Gewinner zuerst' : 'Gainers first'}</option>
          <option value="losers">{de ? 'Verlierer zuerst' : 'Losers first'}</option>
          <option value="name">A – Z</option>
        </select>
      </label>
    </div>
  );
}

function PriceList({ p }: { p: DeskProps }) {
  const { mode } = p.selection;
  const de = p.locale === 'de';
  const floor = mode === 'parkett';
  return (
    <section className="md-list md-box" aria-label={de ? 'Kursliste' : 'Quote list'}>
      <div className="md-list-top">
        <h2>{floor ? de ? 'Kurstafel' : 'Price board' : mode === 'journal' ? de ? 'Kursliste' : 'Quotes' : de ? 'Werte' : 'Symbols'}</h2>
        <span className="md-counter md-num">{String(p.list.length).padStart(2, '0')}</span>
        {p.selection.order !== 'default' && <button type="button" className="md-reset" onClick={() => p.update({ order: 'default' })}>
          {de ? 'Sortierung zurücksetzen' : 'Reset sort'}</button>}
      </div>
      <Tools p={p} />
      {p.list.length > 0 && (
        <div className="md-columns md-line">
          <span className="md-no">#</span>
          <span>{de ? 'Wert' : 'Asset'}</span>
          <span className="md-listed">{de ? 'Handelsplatz' : 'Exchange'}</span>
          <span className="md-right">{de ? 'Kurs' : 'Last'}</span>
          <span className="md-right">{de ? 'Heute' : 'Today'}</span>
          <span className="md-line-mini">{de ? '5 Tage' : '5 days'}</span>
        </div>
      )}
      <div className="md-scroll">
        {p.list.map((row, i) => (
          <button type="button" key={row.symbol} className="md-row md-line" data-symbol={row.symbol}
            aria-pressed={row.symbol === p.current?.symbol} onClick={() => p.update({ symbol: row.symbol })}>
            <span className="md-no md-num">{String(i + 1).padStart(2, '0')}</span>
            <span className="md-ticker"><strong>{row.ticker}</strong><small>{row.name}</small></span>
            <span className="md-listed">{row.venue || '—'}</span>
            <span className="md-listed-price md-num">
              {floor && Number.isFinite(row.last)
                ? <SplitFlap value={formatLevel(row.last, p.locale)} size={25} />
                : <strong>{formatLevel(row.last, p.locale)}</strong>}
              <small>{unit(row, de)}</small>
            </span>
            <span className={'md-listed-move md-num ' + tone(row.pct)}>{formatQuotePercent(row.pct, p.locale)}</span>
            <span className="md-line-mini"><MiniLine row={row} /></span>
          </button>
        ))}
        {!p.list.length && <div className="md-empty" role="status">
          <strong>{p.busy ? de ? 'Lade Kurse …' : 'Loading quotes …' : de ? 'Keine passenden Werte' : 'No matches'}</strong>
          {p.rows.length ? <button type="button" onClick={() => p.update({ query: '', group: 'all' })}>
            {de ? 'Alle Werte anzeigen' : 'Show all symbols'}</button> : null}
        </div>}
      </div>
    </section>
  );
}

function Plot({ p, candles }: { p: DeskProps; candles: ReturnType<typeof candleGeometry> }) {
  const de = p.locale === 'de';
  const range = p.selection.range;
  const bars = p.history;
  const geometry = bars && lineGeometry(bars.map(b => b.close));
  if (!bars || !geometry) {
    return <div className="md-plot md-empty" role="status">{!bars
      ? de ? 'Verlauf wird geladen …' : 'Loading chart …'
      : de ? 'Kein Verlauf für diesen Zeitraum' : 'No data for this interval'}</div>;
  }
  const { top, bottom, points } = candles ?? geometry;
  const { path } = geometry;
  const count = bars.length;
  const volumeMax = Math.max(0, ...bars.map(b => b.volume || 0));
  const when = (i: number) => {
    const bar = bars[i];
    const date = axisDate(bar.date, range, p.locale, true);
    if (!candles) return date + ' · ' + formatLevel(bar.close, p.locale);
    const labels = de ? ['E', 'H', 'T', 'S'] : ['O', 'H', 'L', 'C'];
    const values = [bar.open, bar.high, bar.low, bar.close];
    return date + ' · ' + values.map((value, j) => labels[j] + ' ' + formatLevel(value, p.locale)).join('  ');
  };
  const ticks = Array.from({ length: Math.min(4, count) }, (_, i) => Math.round(i * (count - 1) / Math.min(3, count - 1)));

  // Keep the crosshair local to this plot. Pointer movement must not trigger
  // a rerender of hundreds of mechanical digits.
  function showCursor(el: HTMLDivElement, value: number) {
    const i = Math.max(0, Math.min(count - 1, value));
    el.style.setProperty('--pos', points[i].x + '%');
    el.style.setProperty('--level', points[i].y + '%');
    el.style.setProperty('--shift', -points[i].x + '%');
    el.setAttribute('aria-valuenow', String(i));
    el.setAttribute('aria-valuetext', when(i));
    const label = el.querySelector('.md-readout');
    if (label) label.textContent = when(i);
    el.classList.add('md-reading');
  }
  function pointer(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width) showCursor(event.currentTarget, nearestBar((event.clientX - rect.left) / rect.width, count, !!candles));
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    const i = Number(el.getAttribute('aria-valuenow'));
    if (event.key === 'Escape') { el.classList.remove('md-reading'); return; }
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? i - 1
      : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? i + 1 : null;
    if (next != null) { event.preventDefault(); showCursor(el, next); }
  }
  return (
    <div className="md-chart">
      <div className="md-plot" key={p.current?.symbol + '-' + range + '-' + count + '-' + !!candles}
        role="slider" aria-label={de ? 'Kursverlauf' : 'Price history'} tabIndex={0}
        aria-valuemin={0} aria-valuemax={count - 1} aria-valuenow={count - 1} aria-valuetext={when(count - 1)}
        onPointerMove={pointer} onPointerDown={pointer}
        onPointerLeave={e => e.currentTarget.classList.remove('md-reading')}
        onKeyDown={keys} onBlur={e => e.currentTarget.classList.remove('md-reading')}
        onFocus={e => showCursor(e.currentTarget, Number(e.currentTarget.getAttribute('aria-valuenow')))}>
        <svg className="md-graph" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="desk-ink" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity=".32" />
              <stop offset="100%" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {candles ? candles.points.map((c, i) => (
            <g key={i} className={'md-candle ' + tone(c.direction)}>
              <line x1={c.x} x2={c.x} y1={c.wickTop} y2={c.wickBottom}
                stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <rect x={c.x - candles.width / 2} width={candles.width} y={Math.min(c.start, c.y)}
                height={Math.max(.45, Math.abs(c.start - c.y))} fill="currentColor" />
            </g>
          )) : (
            <g>
              <path fill="url(#desk-ink)" d={path + ' L100 100 L0 100 Z'} />
              <path fill="none" d={path} stroke="currentColor" strokeWidth="2.1"
                vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          )}
        </svg>
        {!candles && <span className="md-last" style={{ top: points[count - 1].y + '%' }} />}
        <span className="md-yaxis" aria-hidden="true">
          {[top, (top + bottom) / 2, bottom].map((v, i) => <span key={i}>{formatLevel(v, p.locale)}</span>)}
        </span>
        <span className="md-cross" aria-hidden="true" />
        <span className="md-readout" aria-hidden="true" />
      </div>
      {p.selection.mode === 'fokus' && volumeMax > 0 && (
        <div className="md-volume" title={de ? 'Handelsvolumen' : 'Trading volume'}>
          {bars.map((bar, i) => (
            <span key={i} style={{ height: Math.max(0, (bar.volume || 0) * 100 / volumeMax) + '%' }}
              className={tone(candles?.points[i].direction ?? (bar.close - bars[Math.max(0, i - 1)].close))} />
          ))}
        </div>
      )}
      <div className="md-xaxis" aria-hidden="true">
        {ticks.map(i => <span key={i}>{axisDate(bars[i].date, range, p.locale)}</span>)}
      </div>
    </div>
  );
}

function FocusQuote({ p, row }: { p: DeskProps; row: Instrument }) {
  const de = p.locale === 'de';
  const floor = p.selection.mode === 'parkett';
  const position = dayPosition(row);
  const available = p.selection.mode === 'fokus' && p.history ? candleGeometry(p.history) : null;
  const candles = p.selection.chart === 'line' ? null : available;
  const ranges: DeskRange[] = ['1d', '5d', '1mo', '1y'];
  const labels = de ? ['1T', '5T', '1M', '1J'] : ['1D', '5D', '1M', '1Y'];
  const title = p.demo ? de ? 'Wert im Detail' : 'Inspect sample' : de ? 'Detailseite öffnen' : 'Open stock details';
  const stats = [
    { label: de ? 'Eröffnung' : 'Open', val: formatLevel(row.open, p.locale) },
    { label: de ? 'Vortag' : 'Prev. close', val: formatLevel(row.previous, p.locale) },
    { label: de ? 'Volumen' : 'Volume', val: Number.isFinite(row.volume)
      ? row.volume.toLocaleString(de ? 'de-DE' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }) : '—' },
  ];
  return (
    <section className="md-feature md-box" aria-label={row.name}>
      <div className="md-focus-head">
        <div className="md-company">
          <div className="md-kicker">{row.ticker} {row.venue && <span> / {row.venue}</span>}</div>
          <h2>{row.name}</h2>
        </div>
        <button type="button" className="md-icon" aria-label={title} title={title} onClick={() => p.open(row.symbol)}>
          <Icon name="open" />
        </button>
      </div>
      <div className="md-numbers">
        <div className="md-price md-num">
          {floor && Number.isFinite(row.last)
            ? <SplitFlap key={row.symbol} value={formatLevel(row.last, p.locale)} size={45} tone="accent" />
            : <strong>{formatLevel(row.last, p.locale)}</strong>}
          <span>{unit(row, de)}</span>
        </div>
        <div className={'md-return md-num ' + tone(row.pct)}>
          <b>{formatQuotePercent(row.pct, p.locale)}</b>
          <span>{signed(row.change, p.locale)}</span>
          <small>{de ? 'heute' : 'today'}</small>
        </div>
      </div>
      <div className="md-range">
        {available ? (
          <div className="md-chart-style" role="group" aria-label={de ? 'Charttyp' : 'Chart type'}>
            <button type="button" aria-label={de ? 'Kerzenchart' : 'Candlesticks'}
              title={de ? 'Kerzenchart' : 'Candlesticks'} aria-pressed={!!candles}
              onClick={() => p.update({ chart: 'candles' })}><Icon name="candles" /></button>
            <button type="button" aria-label={de ? 'Linienchart' : 'Line chart'}
              title={de ? 'Linienchart' : 'Line chart'} aria-pressed={!candles}
              onClick={() => p.update({ chart: 'line' })}><Icon name="line" /></button>
          </div>
        ) : <span className="md-kicker">{de ? 'Kursverlauf' : 'History'}</span>}
        <div role="group" aria-label={de ? 'Zeitraum' : 'Period'}>
          {ranges.map((range, i) => (
            <button type="button" key={range} data-range={range} aria-pressed={p.selection.range === range}
              onClick={() => p.update({ range })}>{labels[i]}</button>
          ))}
        </div>
      </div>
      <Plot p={p} candles={candles} />
      <div className="md-day">
        <div>
          <span>{de ? 'Tagestief' : 'Day low'}</span>
          <b className="md-num">{formatLevel(row.low, p.locale)}</b>
        </div>
        <div className="md-gauge" aria-hidden="true">
          {position != null && <span style={{ left: position + '%' }} />}
        </div>
        <div className="md-right">
          <span>{de ? 'Tageshoch' : 'Day high'}</span>
          <b className="md-num">{formatLevel(row.high, p.locale)}</b>
        </div>
      </div>
      <dl className="md-stats">
        {stats.map(s => (
          <div key={s.label}><dt>{s.label}</dt><dd className="md-num">{s.val}</dd></div>
        ))}
      </dl>
    </section>
  );
}

function Balance({ p }: { p: DeskProps }) {
  const de = p.locale === 'de';
  const tally = breadth(p.list);
  const byMove = p.list.filter(r => Number.isFinite(r.pct)).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 5);
  const scale = Math.abs(byMove[0]?.pct) || 1;
  return (
    <aside className="md-balance md-box">
      <h2>{de ? 'Tagesbilanz' : 'At a glance'}</h2>
      <div className="md-bar" aria-hidden="true">
        <span className="up" style={{ flexGrow: tally.rising }} />
        <span className="even" style={{ flexGrow: tally.flat }} />
        <span className="down" style={{ flexGrow: tally.falling }} />
      </div>
      <div className="md-totals">
        <span className="up">{tally.rising} {de ? 'gestiegen' : 'up'}</span>
        <span>{tally.flat} {de ? 'gleich' : 'flat'}</span>
        <span className="down">{tally.falling} {de ? 'gefallen' : 'down'}</span>
      </div>
      <h3 className="md-kicker">{de ? 'Größte Bewegungen' : 'Largest moves'}</h3>
      {byMove.map(row => (
        <button type="button" className="md-ranking" key={row.symbol} aria-pressed={p.current?.symbol === row.symbol}
          onClick={() => p.update({ symbol: row.symbol })}>
          <b>{row.ticker}</b>
          <span className="md-rule">
            <span className={tone(row.pct)} style={{ width: Math.abs(row.pct) / scale * 100 + '%' }} />
          </span>
          <strong className={'md-num ' + tone(row.pct)}>{formatQuotePercent(row.pct, p.locale)}</strong>
        </button>
      ))}
    </aside>
  );
}

export function DeskView(p: DeskProps) {
  const de = p.locale === 'de';
  const { mode } = p.selection;
  const journal = mode === 'journal';
  const floor = mode === 'parkett';
  const date = new Date().toLocaleDateString(de ? 'de-DE' : 'en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  const title = floor ? de ? 'Klassische Anzeigetafel' : 'Classic departure board'
    : journal ? de ? 'Marktjournal' : 'Market journal' : de ? 'Kursanalyse' : 'Price analysis';
  return (
    <div className={'md-desk md-' + mode} data-mode={mode} data-flap-speed={p.speed}>
      <DeskHeader p={p} />
      {p.warning && <div className="md-warning" role="status">{p.warning}</div>}
      <div className="md-body">
        <div className="md-edition">
          <h1>{title}</h1>
          {floor && p.onSpeed && <MotionPicker p={p} />}
          <span>{date}</span>
        </div>
        {mode !== 'fokus' && <IndexStrip p={p} />}
        <div className={'md-grid' + (p.current ? '' : ' md-no-choice')}>
          {floor && <PriceList p={p} />}
          {p.current && <FocusQuote p={p} row={p.current} />}
          {journal && p.current && <Balance p={p} />}
          {!floor && <PriceList p={p} />}
        </div>
        {mode === 'fokus' && <IndexStrip p={p} />}
        <footer className="md-foot">
          <span>{p.demo ? de ? 'Simulation mit Beispieldaten' : 'Simulated quotes'
            : de ? 'Kurse in Handelswährung · Daten ggf. verzögert' : 'Native currencies · Quotes may be delayed'}</span>
          <span>{de ? 'Indizes in Punkten' : 'Indices in points'}</span>
        </footer>
      </div>
    </div>
  );
}
