import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Globe,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { useApp } from '../context';
import { QuoteSparkline } from '../components/QuoteSparkline';
import { fetchGlobalMarkets, fetchSparklines } from '../api';
import type { GlobalMarketIndex } from '../api';
import { formatLevel, formatQuotePercent } from '../formatters';
import { Price } from '../components/Price';

// ─── Market Hours per Index Symbol ───

interface MarketHours {
  timezone: string;
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
}

const MARKET_HOURS: Record<string, MarketHours> = {
  // Americas
  '^DJI':    { timezone: 'America/New_York', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  '^GSPC':   { timezone: 'America/New_York', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  '^IXIC':   { timezone: 'America/New_York', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  '^RUT':    { timezone: 'America/New_York', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  '^GSPTSE': { timezone: 'America/Toronto', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  // Europe
  '^GDAXI':    { timezone: 'Europe/Berlin', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30 },
  '^FTSE':     { timezone: 'Europe/London', openHour: 8, openMinute: 0, closeHour: 16, closeMinute: 30 },
  '^FCHI':     { timezone: 'Europe/Paris', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30 },
  '^STOXX50E': { timezone: 'Europe/Berlin', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30 },
  '^AEX':      { timezone: 'Europe/Amsterdam', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30 },
  '^IBEX':     { timezone: 'Europe/Madrid', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30 },
  '^SSMI':     { timezone: 'Europe/Zurich', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30 },
  // Asia-Pacific
  '^N225':     { timezone: 'Asia/Tokyo', openHour: 9, openMinute: 0, closeHour: 15, closeMinute: 0 },
  '^HSI':      { timezone: 'Asia/Hong_Kong', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  '000001.SS': { timezone: 'Asia/Shanghai', openHour: 9, openMinute: 30, closeHour: 15, closeMinute: 0 },
  '^AORD':     { timezone: 'Australia/Sydney', openHour: 10, openMinute: 0, closeHour: 16, closeMinute: 0 },
  '^KS11':     { timezone: 'Asia/Seoul', openHour: 9, openMinute: 0, closeHour: 15, closeMinute: 30 },
  '^BSESN':    { timezone: 'Asia/Kolkata', openHour: 9, openMinute: 15, closeHour: 15, closeMinute: 30 },
  '^STI':      { timezone: 'Asia/Singapore', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 0 },
  // Latin America
  '^BVSP': { timezone: 'America/Sao_Paulo', openHour: 10, openMinute: 0, closeHour: 17, closeMinute: 0 },
  '^MXX':  { timezone: 'America/Mexico_City', openHour: 8, openMinute: 30, closeHour: 15, closeMinute: 0 },
};

function formatTime(hour: number, minute: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hour)}:${pad(minute)}`;
}

function convertTimeTo(hour: number, minute: number, fromTZ: string, toTZ: string): string {
  if (fromTZ === toTZ) return formatTime(hour, minute);

  const ref = new Date();
  const mins = (tz: string) => {
    const p = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour: 'numeric', minute: 'numeric', hour12: false,
    }).formatToParts(ref);
    return parseInt(p.find((x) => x.type === 'hour')?.value || '0') * 60
      + parseInt(p.find((x) => x.type === 'minute')?.value || '0');
  };

  const offset = mins(toTZ) - mins(fromTZ);
  const target = (((hour * 60 + minute + offset) % 1440) + 1440) % 1440;
  return formatTime(Math.floor(target / 60), target % 60);
}

function getTimezoneAbbr(timezone: string, locale: 'de' | 'en' = 'en'): string {
  try {
    const loc = locale === 'de' ? 'de-DE' : 'en-US';
    const parts = new Intl.DateTimeFormat(loc, {
      timeZone: timezone,
      timeZoneName: 'short',
    }).formatToParts(new Date());
    return parts.find((p) => p.type === 'timeZoneName')?.value || '';
  } catch {
    return '';
  }
}

const DE_TIMEZONE = 'Europe/Berlin';

/**
 * Trading session a market is in, derived from Yahoo's `marketState`.
 * Crucially `PRE`/`POST` are NOT the regular session — at 00:00 Berlin time the
 * US market is in `POST` (after-hours, 16:00–20:00 ET), so it must not be shown
 * as "open" with a "closes 22:00" label (the regular session already ended).
 */
type MarketStatus = 'open' | 'pre' | 'post' | 'closed';

function getMarketStatus(marketState?: string): MarketStatus {
  switch (marketState) {
    case 'REGULAR':
      return 'open';
    case 'PRE':
    case 'PREPRE':
      return 'pre';
    case 'POST':
    case 'POSTPOST':
      return 'post';
    default:
      // CLOSED, undefined, or anything unexpected → treat as closed.
      return 'closed';
  }
}

function getMarketTimeLabel(
  symbol: string,
  status: MarketStatus,
  locale: 'de' | 'en'
): string | null {
  const hours = MARKET_HOURS[symbol];
  if (!hours) return null;

  const isDe = locale === 'de';
  const displayTZ = isDe ? DE_TIMEZONE : hours.timezone;
  const tzLabel = getTimezoneAbbr(displayTZ, locale);

  // Pre-/after-hours: the regular session isn't running, so show the session
  // name rather than a misleading open/close time.
  if (status === 'pre') return isDe ? 'Vorbörslich' : 'Pre-market';
  if (status === 'post') return isDe ? 'Nachbörslich' : 'After-hours';

  // Open → next event is the close; closed → next event is the open.
  const open = status === 'open';
  const h = open ? hours.closeHour : hours.openHour;
  const m = open ? hours.closeMinute : hours.openMinute;
  const time = isDe
    ? convertTimeTo(h, m, hours.timezone, DE_TIMEZONE)
    : formatTime(h, m);

  const label = open
    ? (isDe ? 'Schließt' : 'Closes')
    : (isDe ? 'Öffnet' : 'Opens');

  return `${label} ${time} ${tzLabel}`;
}

// ─── Region config ───

const REGIONS = [
  { key: 'americas', emoji: '\u{1F1FA}\u{1F1F8}', i18nKey: 'globalMarkets.americas' },
  { key: 'europe', emoji: '\u{1F1EA}\u{1F1FA}', i18nKey: 'globalMarkets.europe' },
  { key: 'asiaPacific', emoji: '\u{1F1EF}\u{1F1F5}', i18nKey: 'globalMarkets.asiaPacific' },
  { key: 'latinAmerica', emoji: '\u{1F30E}', i18nKey: 'globalMarkets.latinAmerica' },
];

// ─── GlobalMarkets Page ───

export default function GlobalMarkets() {
  const navigate = useNavigate();
  const { locale, t } = useApp();

  const [data, setData] = useState<Record<string, GlobalMarketIndex[]>>({});
  const [sparklines, setSparklines] = useState<Record<string, number[]>>({});
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [outdated, setOutdated] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let pending = false;
    async function load() {
      if (pending || cancelled) return;
      pending = true;
      try {
        const marketsData = await fetchGlobalMarkets();
        if (cancelled) return;
        const indices = Object.values(marketsData).flat();
        if (!indices.length) { setOutdated(true); return; }
        const cached = indices.some(idx => idx.stale);
        setData(marketsData);
        setOutdated(cached);
        setLastUpdated(cached ? null : new Date());
        setLoading(false);

        // Keep the index list available even when only the chart source fails.
        try {
          const sparks = await fetchSparklines(indices.map(idx => idx.symbol));
          if (!cancelled) setSparklines(sparks);
        } catch {
          if (!cancelled) setSparklines({});
        }
      } catch {
        if (!cancelled) setOutdated(true);
      } finally {
        pending = false;
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    const iv = setInterval(load, 60_000);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [attempt]);

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="h-8 w-48 rounded-lg skeleton-shimmer" />
        {Array.from({ length: 2 }).map((_, r) => (
          <div key={r} className="space-y-3">
            <div className="h-6 w-40 rounded-lg skeleton-shimmer" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-28 rounded-2xl skeleton-shimmer" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-accent/10">
            <Globe className="w-5 h-5 text-accent" />
          </div>
          <h1 className="section-title text-xl">{t('globalMarkets.title')}</h1>
        </div>
        {lastUpdated && (
          <div className="flex items-center gap-1.5 text-xs text-txt-muted bg-dark-700/40 px-2.5 py-1 rounded-full">
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">
              {lastUpdated.toLocaleTimeString(locale === 'de' ? 'de-DE' : 'en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
        )}
      </div>

      {outdated && (
        <div role="status" className="card flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <span>{locale === 'de' ? 'Aktuelle Indexstände sind nicht verfügbar.' : 'Current index levels are unavailable.'}</span>
          <button type="button" className="btn-ghost px-3 py-1" onClick={() => setAttempt(n => n + 1)}>
            {locale === 'de' ? 'Erneut laden' : 'Retry'}
          </button>
        </div>
      )}

      {/* Region sections */}
      {REGIONS.map((region) => {
        const indices = data[region.key];
        if (!indices || indices.length === 0) return null;

        return (
          <div key={region.key}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg">{region.emoji}</span>
              <h2 className="section-title text-lg">{t(region.i18nKey)}</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 stagger-children">
              {indices.map((idx) => {
                const neutral = !Number.isFinite(idx.change) || idx.change === 0;
                const isPositive = (idx.change ?? 0) > 0;
                const sparkData = sparklines[idx.symbol] || [];
                const status = getMarketStatus(idx.marketState);
                const isOpen = status === 'open';
                const isExtended = status === 'pre' || status === 'post';

                return (
                  <button
                    type="button"
                    key={idx.symbol}
                    className="card p-4 cursor-pointer group text-left"
                    onClick={() => navigate('/stock/' + encodeURIComponent(idx.symbol))}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-txt-primary truncate">
                          {idx.shortName}
                        </span>
                        {!outdated && idx.marketState && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isOpen
                                ? 'bg-success animate-pulse'
                                : isExtended
                                  ? 'bg-warning animate-pulse'
                                  : 'bg-txt-muted'
                            }`}
                            title={
                              status === 'open'
                                ? t('globalMarkets.open')
                                : status === 'pre'
                                  ? t('globalMarkets.preMarket')
                                  : status === 'post'
                                    ? t('globalMarkets.afterHours')
                                    : t('globalMarkets.closed')
                            }
                          />
                        )}
                      </div>
                      <div className={`flex items-center justify-center w-6 h-6 rounded-lg shrink-0 transition-colors duration-200 ${neutral ? 'bg-dark-600/30' : isPositive ? 'bg-success/10 group-hover:bg-success/20' : 'bg-danger/10 group-hover:bg-danger/20'}`}>
                        {neutral ? <Minus className="w-3.5 h-3.5 text-txt-secondary" /> : isPositive ? (
                          <ArrowUpRight className="w-3.5 h-3.5 text-success" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 text-danger" />
                        )}
                      </div>
                    </div>

                    <div className="text-lg font-bold font-mono tabular-nums text-txt-primary tracking-tight">
                      <Price value={idx.price} points size={16} />
                    </div>

                    <div className="flex items-center justify-between mt-1">
                      <div className="flex items-center gap-2">
                        {neutral ? null : isPositive ? (
                          <TrendingUp className="w-3.5 h-3.5 text-success" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5 text-danger" />
                        )}
                        <span
                          className={`text-sm font-mono tabular-nums font-medium ${
                            neutral ? 'text-txt-secondary' : isPositive ? 'text-success' : 'text-danger'
                          }`}
                        >
                          {!neutral && isPositive ? '+' : ''}
                          {formatLevel(idx.change, locale)} ({formatQuotePercent(idx.changePercent, locale)})
                        </span>
                      </div>
                      <QuoteSparkline data={sparkData} />
                    </div>

                    <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-border/15">
                      {idx.exchange && (
                        <span className="text-[11px] text-txt-muted">{idx.exchange}</span>
                      )}
                      {(() => {
                        const timeLabel = getMarketTimeLabel(idx.symbol, status, locale);
                        if (!timeLabel) return null;
                        return (
                          <span className={`text-[11px] flex items-center gap-1 ${
                            isOpen ? 'text-success/80' : isExtended ? 'text-warning/80' : 'text-txt-muted'
                          }`}>
                            <Clock className="w-3 h-3" />
                            {timeLabel}
                          </span>
                        );
                      })()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
