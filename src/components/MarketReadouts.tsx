import { formatLevel, formatQuotePercent } from '../formatters';
import { QuoteSparkline } from './QuoteSparkline';

interface Readout {
  symbol: string;
  name: string;
  locale: 'de' | 'en';
  pct?: number | null;
  spark: number[];
  onSelect: (symbol: string) => void;
}

function Direction({ value }: { value?: number | null }) {
  const sign = value != null && Number.isFinite(value) ? Math.sign(value) : 0;
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      className={sign > 0 ? 'sa-plus' : sign < 0 ? 'sa-minus' : 'sa-flat'}>
      <path d={sign > 0 ? 'M3 13 13 3M5 3h8v8' : sign < 0 ? 'M3 3l10 10M5 13h8V5' : 'M3 8h10'} />
    </svg>
  );
}

export function WatchQuote({ symbol, name, locale, price, pct, spark, stale, onSelect, flash, flashKey }: Readout & {
  price: string;
  stale?: boolean;
  flash?: 'positive' | 'negative';
  flashKey?: number;
}) {
  const tone = pct == null || !Number.isFinite(pct) || !pct ? 'sa-flat' : pct > 0 ? 'sa-plus' : 'sa-minus';
  return (
    <button type="button" className="sa-watch-main" title={name}
      onClick={event => { event.stopPropagation(); onSelect(symbol); }}>
      <span className="sa-watch-name">
        <b>{symbol}</b>
        <small>{stale ? (locale === 'de' ? 'Gespeichert · ' : 'Cached · ') : ''}{name}</small>
      </span>
      <QuoteSparkline data={spark} size="compact" />
      <span key={flash ? flashKey : undefined} className={'sa-watch-quote' + (flash ? ' flash-' + flash : '')}>
        <b>{price}</b>
        <small className={tone}>{formatQuotePercent(pct, locale)}</small>
      </span>
    </button>
  );
}

export function IndexCard({ symbol, name, locale, price, change, pct, spark, onSelect }: Readout & {
  price: number;
  change: number;
}) {
  const tone = !Number.isFinite(pct) || !pct ? 'sa-flat' : pct > 0 ? 'sa-plus' : 'sa-minus';
  return (
    <button type="button" className="sa-index" onClick={() => onSelect(symbol)}
      title={name + (locale === 'de' ? ' · Punkte' : ' · Points')}>
      <span className="sa-index-head"><b>{name}</b><Direction value={pct} /></span>
      <strong className="index-number">{formatLevel(price, locale)}</strong>
      <span className={'sa-index-move ' + tone}>
        <b>{formatQuotePercent(pct, locale)}</b>
        <small>{Number.isFinite(change) && change > 0 ? '+' : ''}{formatLevel(change, locale)}</small>
      </span>
      <QuoteSparkline data={spark} size="backdrop" />
    </button>
  );
}
