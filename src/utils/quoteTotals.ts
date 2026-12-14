interface Holding {
  symbol: string;
  shares: number;
  avgPrice: number;
}
interface Quote {
  currency: string;
  price: number;
  change: number | null;
}
type Converter = (amount: number, currency: string) => { value: number; currency: string };
export interface QuoteTotal {
  currency: string;
  totalValue: number;
  investedValue: number;
  dayChange: number;
  count: number;
}

/** A currency selector can return the original currency while FX is loading.
 * Never add those numbers to amounts already converted into another unit. */
export function quoteTotals(holdings: Holding[], quotes: Record<string, Quote>, convert: Converter) {
  const sums = new Map<string, QuoteTotal>();
  const missing: string[] = [];
  for (const { symbol, shares, avgPrice } of holdings) {
    const quote = quotes[symbol];
    if (!quote || !Number.isFinite(quote.price) || !/^[a-z]{3}$/i.test(quote.currency)) {
      missing.push(symbol);
      continue;
    }
    const market = convert(shares * quote.price, quote.currency);
    const cost = convert(shares * avgPrice, quote.currency);
    const day = quote.change == null ? null : convert(shares * quote.change, quote.currency);
    if (!Number.isFinite(market.value) || !Number.isFinite(cost.value) || market.currency !== cost.currency) {
      missing.push(symbol);
      continue;
    }
    const group = sums.get(market.currency) ?? {
      currency: market.currency, totalValue: 0, investedValue: 0, dayChange: 0, count: 0,
    };
    group.totalValue += market.value;
    group.investedValue += cost.value;
    group.dayChange += day && day.currency === market.currency && Number.isFinite(day.value) ? day.value : NaN;
    group.count++;
    sums.set(group.currency, group);
  }
  const groups = [...sums.values()];
  const combined = !missing.length && groups.length === 1 ? groups[0] : null;
  return { groups, combined, missing };
}

export type QuoteTotals = ReturnType<typeof quoteTotals>;
