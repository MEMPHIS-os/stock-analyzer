import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QuoteSparkline } from './QuoteSparkline';

describe('five-day chart', () => {
  it('uses the whole visible period and ignores unpriced points', () => {
    const html = renderToStaticMarkup(<QuoteSparkline data={[16, 22, NaN, 20]} />);
    expect(html).toContain('quote-positive');
    expect(html).not.toContain('NaN');
    expect(renderToStaticMarkup(<QuoteSparkline data={[20, 15, 16]} />)).toContain('quote-negative');
    expect(renderToStaticMarkup(<QuoteSparkline data={[1, NaN]} />)).toBe('');
  });

  it('centres unchanged values, with separate gradient references for each symbol', () => {
    const html = renderToStaticMarkup(<div>
      <QuoteSparkline data={[12, 12]} size="compact" />
      <QuoteSparkline data={[12, 12]} size="backdrop" />
    </div>);
    expect(html).toContain('M0 50 L100 50');
    expect(html).not.toContain('quote-negative');
    expect(html).not.toContain('quote-positive');
    const ids = Array.from(html.matchAll(/id="(quote-fill-[^"]+)"/g), match => match[1]);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain('url(#' + id + ')');
  });
});
