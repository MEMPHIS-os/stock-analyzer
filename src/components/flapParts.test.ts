import { describe, expect, it } from 'vitest';
import { flapParts } from './flapParts';
import { formatLevel, formatPrice, formatQuotePercent } from '../formatters';

describe('split-flap type setting', () => {
  it.each(['1.234,56\u00a0€', '$1,234.56', '−2,45\u202f%', '  CHF\u00a012,50', '—', ''])(
    'keeps literal text and unique keys for %s', value => {
      const parts = flapParts(value);
      expect(parts.map(p => p.text).join('')).toBe(value);
      expect(new Set(parts.map(p => p.key)).size).toBe(parts.length);
      expect(parts.filter(p => p.digit).every(p => /^\d$/.test(p.text))).toBe(true);
    }
  );

  it('anchors cents and units when the price crosses a power of ten', () => {
    const digits = (value: string) => flapParts(value).filter(p => p.digit).map(p => p.key);
    expect(digits('999,99 €')).toEqual(['d4', 'd3', 'd2', 'd1', 'd0']);
    expect(digits('$1,000.00').slice(1)).toEqual(digits('999,99 €'));
  });

  it('separates points from currencies, and missing values from zero', () => {
    expect(formatLevel(1234.5, 'de')).toBe('1.234,50');
    expect(formatLevel(1234.5, 'en')).toBe('1,234.50');
    expect(formatQuotePercent(-0, 'de')).toBe('0,00\u00a0%');
    expect(formatQuotePercent(-1.3, 'en')).toBe('-1.30\u00a0%');
    expect(formatQuotePercent(2.1, 'de')).toBe('+2,10\u00a0%');
    expect(formatQuotePercent(undefined, 'de')).toBe('—');
    expect(formatLevel(Number.NaN, 'en')).toBe('—');
    expect(formatPrice(Infinity, 'USD')).toBe('—');
    expect(formatPrice(123, '??')).toBe('—');
  });
});
