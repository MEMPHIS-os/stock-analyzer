import {
  TrendingUp,
  TrendingDown,
  Minus,
  Star,
  StarOff,
  GitCompareArrows,
  ArrowUp,
  ArrowDown,
  BarChart3,
  Clock,
  Building2,
  Activity,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { formatLevel, formatQuotePercent, formatLargeNumber, formatVolume } from '../formatters';
import { usePrice } from '../hooks/usePrice';
import { useApp } from '../context';
import { useContextMenu } from '../hooks/useContextMenu';
import StockContextMenu from './ContextMenu';
import { Price } from './Price';
import { useNavigate } from 'react-router-dom';
import type { QuoteData } from '../types';

interface StockOverviewProps {
  quote: QuoteData;
}

export default function StockOverview({ quote }: StockOverviewProps) {
  const { isInWatchlist, addToWatchlist, removeFromWatchlist, addCompareSymbol, showToast, t, locale } =
    useApp();
  const navigate = useNavigate();
  const { contextMenu, openContextMenu, closeContextMenu } = useContextMenu();
  const inWatchlist = isInWatchlist(quote.symbol);
  const { fp } = usePrice();
  const de = locale === 'de';
  const cur = quote.currency || '';
  const points = quote.quoteType === 'INDEX' || quote.symbol.startsWith('^');
  const change = quote.regularMarketChange;
  const delta = points ? formatLevel(change, locale) : fp(change, cur);
  const direction = Number.isFinite(change) && delta !== '—' ? Math.sign(change) : 0;
  const Direction = direction > 0 ? TrendingUp : direction < 0 ? TrendingDown : Minus;
  const tone = direction > 0 ? 'quote-positive' : direction < 0 ? 'quote-negative' : 'quote-neutral';

  const sf = (v: number | undefined | null): ReactNode => (
    <Price value={v} currency={cur} size={13} points={points} />
  );
  const stats: { label: string; value: ReactNode; icon: typeof TrendingUp }[] = [
    { label: de ? 'Eröffnung' : 'Open', value: sf(quote.regularMarketOpen), icon: Activity },
    { label: de ? 'Tageshoch' : 'Day high', value: sf(quote.regularMarketDayHigh), icon: ArrowUp },
    { label: de ? 'Tagestief' : 'Day low', value: sf(quote.regularMarketDayLow), icon: ArrowDown },
    { label: de ? 'Volumen' : 'Volume', value: formatVolume(quote.regularMarketVolume), icon: BarChart3 },
    { label: de ? 'Vortag' : 'Prev. close', value: sf(quote.regularMarketPreviousClose), icon: Clock },
    { label: de ? '52W Hoch' : '52W high', value: sf(quote.fiftyTwoWeekHigh), icon: TrendingUp },
    { label: de ? '52W Tief' : '52W low', value: sf(quote.fiftyTwoWeekLow), icon: TrendingDown },
    { label: de ? 'Marktkapit.' : 'Market cap', value: formatLargeNumber(quote.marketCap), icon: Building2 },
  ];

  return (
    <div className="card-glow p-4 sm:p-6 animate-fade-in stock-summary" onContextMenu={(e) => openContextMenu(e, quote.symbol, quote.shortName || quote.longName)}>
      {/* Header */}
      <div className="stock-heading">
        <div className="min-w-0 stock-identity">
          <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-txt-primary break-all">{quote.symbol}</h1>
            {quote.exchange && (
              <span className="text-[10px] uppercase tracking-wider font-semibold bg-dark-600/60 text-txt-secondary px-2 py-0.5 rounded-md">
                {quote.exchange}
              </span>
            )}
          </div>
          {quote.stale && <div role="status" className="text-xs text-txt-secondary mt-1">
            {de ? 'Letzter gespeicherter Kurs' : 'Last saved quote'}
          </div>}
          {!points && !cur && <div role="status" className="text-xs text-txt-secondary mt-1">
            {de ? 'Währungsangabe fehlt' : 'Currency unavailable'}
          </div>}
          <p className="text-sm text-txt-secondary truncate mb-3.5">
            {quote.shortName || quote.longName}
          </p>
        </div>

        <div className="stock-quote">
          <div className="stock-level">
            <Price value={quote.regularMarketPrice} currency={cur} points={points}
              size={42} board flapClassName="stock-level-flaps"
              className="text-3xl sm:text-4xl font-bold font-mono text-txt-primary tabular-nums tracking-tight" />
            {points && <span className="stock-points">{de ? 'Punkte' : 'points'}</span>}
          </div>
          <div className={`stock-delta ${tone}`}>
            <Direction size={17} aria-hidden="true" />
            <span>{direction > 0 ? '+' : ''}{delta}</span>
            <span>{formatQuotePercent(quote.regularMarketChangePercent, locale)}</span>
          </div>
        </div>

        <div className="flex gap-1 shrink-0 stock-actions">
          <button
            onClick={() => {
              if (inWatchlist) {
                removeFromWatchlist(quote.symbol);
                showToast(`${quote.symbol} ${t('toast.removedFromWatchlist')}`, 'info');
              } else {
                addToWatchlist(quote.symbol, quote.shortName || quote.longName || quote.symbol);
                showToast(`${quote.symbol} ${t('toast.addedToWatchlist')}`, 'success');
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200 active:scale-[0.97] ${
              inWatchlist
                ? 'bg-warning/10 text-warning ring-1 ring-warning/20'
                : 'text-txt-secondary hover:text-txt-primary hover:bg-dark-600/40'
            }`}
            title={inWatchlist ? de ? 'Von Watchlist entfernen' : 'Remove from watchlist' : de ? 'Zur Watchlist hinzufügen' : 'Add to watchlist'}
          >
            {inWatchlist ? <StarOff className="w-4 h-4" /> : <Star className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {inWatchlist ? de ? 'Entfernen' : 'Remove' : 'Watchlist'}
            </span>
          </button>
          <button
            onClick={() => {
              addCompareSymbol(quote.symbol);
              navigate('/compare');
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-txt-secondary hover:text-txt-primary hover:bg-dark-600/40 transition-all duration-200 active:scale-[0.97]"
            title={de ? 'Zum Vergleich hinzufügen' : 'Add to comparison'}
          >
            <GitCompareArrows className="w-4 h-4" />
            <span className="hidden sm:inline">{de ? 'Vergleich' : 'Compare'}</span>
          </button>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="stock-stats gap-2 mt-5 pt-5 border-t border-border/10 stagger-children">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-dark-700/40 rounded-xl px-3 py-2 flex items-center gap-2.5 ring-1 ring-border/5 hover:bg-dark-700/60 transition-colors duration-200"
            >
              <div className="p-1.5 rounded-lg bg-accent/[0.07] shrink-0">
                <Icon className="w-3.5 h-3.5 text-accent/70" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-txt-muted font-semibold truncate">{stat.label}</div>
                <div className="text-sm font-semibold text-txt-primary font-mono tabular-nums break-words">{stat.value}</div>
              </div>
            </div>
          );
        })}
      </div>
      {contextMenu && <StockContextMenu {...contextMenu} onClose={closeContextMenu} />}
    </div>
  );
}
