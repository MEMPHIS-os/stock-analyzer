import { useId } from 'react';
import { lineGeometry } from '../desk/model';

type SparkProps = { data: number[]; size?: 'compact' | 'normal' | 'backdrop' };

/** A five-day sparkline can rise during a down day. Use its own endpoints
 * for the direction and leave the daily figure to its separate badge. */
export function QuoteSparkline({ data, size = 'normal' }: SparkProps) {
  const gradient = 'quote-fill-' + useId();
  const values = data.filter(Number.isFinite);
  const shape = lineGeometry(values);
  if (!shape) return null;
  const delta = values[values.length - 1] - values[0];
  const tone = delta > 0 ? 'quote-positive' : delta < 0 ? 'quote-negative' : 'text-txt-secondary';
  const compact = size === 'compact';
  const wide = size === 'backdrop';
  const position = wide ? 'absolute inset-x-0 bottom-0 w-full h-12 pointer-events-none opacity-75'
    : compact ? 'shrink-0' : 'mt-1 shrink-0';
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"
      width={wide ? '100%' : compact ? 60 : 80} height={wide ? 48 : compact ? 24 : 32}
      className={position + ' ' + tone}>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={shape.path + ' L100 100 L0 100 Z'} fill={'url(#' + gradient + ')'} />
      <path d={shape.path} stroke="currentColor" fill="none" strokeWidth="1.5"
        strokeOpacity={wide ? .6 : 1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
