import type { KeyboardEvent, PointerEvent } from 'react';
import { lineGeometry, nearestBar } from '../desk/model';
import { formatLevel, formatPrice, formatQuotePercent } from '../formatters';
import { SplitFlap } from './SplitFlap';

export interface PortfolioSnapshot {
  totalValue: number;
  dayChange: number;
  dayChangePercent: number;
  totalPnl: number;
  totalPnlPercent: number;
  currency: string;
}

interface PortfolioProps {
  snapshot: PortfolioSnapshot;
  series: number[];
  movers: { symbol: string; name: string; pct: number }[];
  locale: 'de' | 'en';
  board: boolean;
  plotId: string;
  onSelect: (symbol: string) => void;
  onPortfolio: () => void;
}

function pnlTone(value: number) {
  return !Number.isFinite(value) || value === 0 ? 'sa-flat' : value > 0 ? 'sa-plus' : 'sa-minus';
}

function Movement({ value, pct, currency, locale }: {
  value: number; pct: number; currency: string; locale: 'de' | 'en';
}) {
  const valid = Number.isFinite(value);
  return (
    <div className={'sa-movement ' + pnlTone(value)}>
      <b>{valid && value > 0 ? '+' : ''}{formatPrice(value, currency, locale)}</b>
      {valid && Number.isFinite(pct) && <span>{formatQuotePercent(pct, locale)}</span>}
    </div>
  );
}

function PortfolioPlot({ series, locale, snapshot, plotId }: PortfolioProps) {
  const de = locale === 'de';
  const geometry = lineGeometry(series);
  if (!geometry) return (
    <div className="sa-chart-empty" role="status">
      {de ? 'Für den Fünf-Tage-Verlauf fehlen noch Kurse.' : 'Waiting for five-day price history.'}
    </div>
  );
  const { points, path } = geometry;
  const last = series.length - 1;
  const percent = series[0] > 0 ? 100 * (series[last] / series[0] - 1) : NaN;
  const price = (i: number) => formatPrice(series[i], snapshot.currency, locale);
  const position = (i: number) => de ? 'Messpunkt ' + (i + 1) + ' von ' + series.length
    : 'Sample ' + (i + 1) + ' of ' + series.length;
  const readout = (i: number) => position(i) + ' · ' + price(i);
  const id = 'sa-path-' + plotId;

  // Sparkline samples have no timestamps. Read actual values and positions
  // without inventing trading hours or dates. The bars encode level changes.
  const steps = points.slice(1).map((pt, i) => ({
    magnitude: Math.abs(pt.y - points[i].y), value: series[i + 1] - series[i],
  }));
  const peak = Math.max(1, ...steps.map(step => step.magnitude));
  const inspect = (el: HTMLDivElement, value: number) => {
    const i = Math.max(0, Math.min(last, value));
    el.setAttribute('aria-valuenow', String(i));
    el.setAttribute('aria-valuetext', readout(i));
    el.style.setProperty('--probe-x', points[i].x + '%');
    el.style.setProperty('--probe-y', points[i].y + '%');
    el.style.setProperty('--probe-shift', -points[i].x + '%');
    const label = el.querySelector('.sa-probe-label');
    if (label) label.textContent = price(i);
    el.classList.add('sa-inspecting');
  };
  const pointer = (event: PointerEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0) inspect(el, nearestBar((event.clientX - rect.left) / rect.width, series.length, false));
  };
  const hide = (el: HTMLDivElement) => el.classList.remove('sa-inspecting');
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    const i = Number(el.getAttribute('aria-valuenow'));
    if (event.key === 'Escape') { hide(el); return; }
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
      : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? i - 1
      : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? i + 1 : null;
    if (next != null) { event.preventDefault(); inspect(el, next); }
  };

  return (
    <div className="sa-history">
      <div className="sa-history-heading">
        <h3>{de ? '5-Tage-Trend' : '5-day trend'}</h3>
        <span className={pnlTone(percent)}>{formatQuotePercent(percent, locale)}</span>
      </div>
      <div className="sa-plot" role="slider" tabIndex={0}
        aria-label={de ? 'Portfolioverlauf über fünf Tage' : 'Portfolio over five days'}
        aria-valuemin={0} aria-valuemax={last} aria-valuenow={last} aria-valuetext={readout(last)}
        onPointerMove={pointer} onPointerDown={pointer} onPointerLeave={event => hide(event.currentTarget)}
        onKeyDown={keys} onBlur={event => hide(event.currentTarget)}
        onFocus={event => inspect(event.currentTarget, Number(event.currentTarget.getAttribute('aria-valuenow')))}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity=".33" />
              <stop offset="72%" stopColor="currentColor" stopOpacity=".07" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={path + ' L100 100 L0 100 Z'} fill={'url(#' + id + ')'} />
          <line x1="0" x2="100" y1={points[0].y} y2={points[0].y} className="sa-origin"
            vectorEffect="non-scaling-stroke" />
          <path d={path} fill="none" stroke="currentColor" strokeWidth="2.25"
            strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="sa-endpoint" style={{ top: points[last].y + '%' }} aria-hidden="true" />
        <span className="sa-probe" aria-hidden="true" />
        <span className="sa-probe-label" aria-hidden="true" />
      </div>
      <div className="sa-change-bars" aria-hidden="true"
        title={de ? 'Wertänderung zwischen den Messpunkten' : 'Value change between samples'}>
        {steps.map((step, i) => (
          <span key={i} className={pnlTone(step.value)} style={{ height: Math.max(1, 100 * step.magnitude / peak) + '%' }} />
        ))}
      </div>
      <div className="sa-ends"><span>{price(0)}</span><span>{price(last)}</span></div>
    </div>
  );
}

export function PortfolioPanel(props: PortfolioProps) {
  const { snapshot, movers, locale, onSelect, onPortfolio, board } = props;
  const { totalValue, currency, dayChange, dayChangePercent, totalPnl, totalPnlPercent } = snapshot;
  const de = locale === 'de';
  const value = formatPrice(totalValue, currency, locale);
  return (
    <section className="sa-portfolio" aria-label="Portfolio">
      <div className="sa-stats">
        <button type="button" className="sa-main-value" onClick={onPortfolio}
          title={de ? 'Portfolio öffnen' : 'Open portfolio'}>
          <span className="sa-caption">{de ? 'Gesamtwert' : 'Total value'}</span>
          {board && value !== '—' ? (
            <span className="sa-board-value">
              <SplitFlap value={formatLevel(totalValue, locale)} size={33} ariaLabel={value} />
              <span className="sa-currency" aria-hidden="true">{currency}</span>
            </span>
          ) : <strong className="sa-amount">{value}</strong>}
        </button>
        <div className="sa-stat">
          <span className="sa-caption">{de ? 'Heute' : 'Today'}</span>
          <Movement value={dayChange} pct={dayChangePercent} currency={currency} locale={locale} />
        </div>
        <div className="sa-stat">
          <span className="sa-caption">{de ? 'Seit Kauf' : 'Since purchase'}</span>
          <Movement value={totalPnl} pct={totalPnlPercent} currency={currency} locale={locale} />
        </div>
      </div>
      <div className="sa-portfolio-bottom">
        <PortfolioPlot {...props} />
        <div className="sa-leaders">
          <h3>{de ? 'Top-Bewegungen heute' : 'Top movers today'}</h3>
          {movers.map(m => (
            <button type="button" key={m.symbol} onClick={() => onSelect(m.symbol)}>
              <span><b>{m.symbol}</b><small>{m.name}</small></span>
              <strong className={pnlTone(m.pct)}>{formatQuotePercent(m.pct, locale)}</strong>
            </button>
          ))}
          {!movers.length && <span className="sa-no-data">{de ? 'Keine Tagesdaten' : 'No daily data'}</span>}
        </div>
      </div>
    </section>
  );
}
