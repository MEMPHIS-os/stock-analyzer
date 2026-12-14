// The single-day chart may be the only available source during a quote outage.
// Missing previous prices, market stats and currencies must remain unknown.
type Field = number | null;
interface ChartResult {
  meta?: {
    symbol?: string;
    shortName?: string;
    longName?: string;
    currency?: string;
    exchangeName?: string;
    instrumentType?: string;
    regularMarketPrice?: Field;
    regularMarketVolume?: Field;
    regularMarketDayHigh?: Field;
    regularMarketDayLow?: Field;
    chartPreviousClose?: Field;
    previousClose?: Field;
    fiftyTwoWeekHigh?: Field;
    fiftyTwoWeekLow?: Field;
  };
  indicators?: { quote?: { open?: Field[]; low?: Field[]; high?: Field[]; volume?: Field[] }[] };
}

function finite(value: Field | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function chartQuote(result: ChartResult | undefined) {
  const meta = result?.meta;
  const price = finite(meta?.regularMarketPrice);
  if (!meta?.symbol || price == null) return null;
  const bar = result?.indicators?.quote?.[0];
  const last = (values?: Field[]) => values?.length ? finite(values[values.length - 1]) : undefined;
  const previous = finite(meta.chartPreviousClose) ?? finite(meta.previousClose);
  const change = previous == null ? undefined : price - previous;
  return {
    symbol: meta.symbol,
    shortName: meta.shortName || meta.symbol,
    longName: meta.longName || meta.shortName || meta.symbol,
    quoteType: meta.instrumentType,
    regularMarketPrice: price,
    regularMarketPreviousClose: previous,
    regularMarketChange: change,
    regularMarketChangePercent: previous && change != null ? change / previous * 100 : undefined,
    regularMarketOpen: last(bar?.open),
    regularMarketDayHigh: finite(meta.regularMarketDayHigh) ?? last(bar?.high),
    regularMarketDayLow: finite(meta.regularMarketDayLow) ?? last(bar?.low),
    regularMarketVolume: finite(meta.regularMarketVolume) ?? last(bar?.volume),
    fiftyTwoWeekHigh: finite(meta.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: finite(meta.fiftyTwoWeekLow),
    currency: meta.currency || '',
    exchange: meta.exchangeName,
  };
}
