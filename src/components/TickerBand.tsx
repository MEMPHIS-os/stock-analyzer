import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useApp } from '../context';
import { usePrice } from '../hooks/usePrice';
import { formatQuotePercent } from '../formatters';
import { SplitFlap } from './SplitFlap';

export interface TickerItem {
  symbol: string;
  price: number;
  changePercent?: number | null;
  currency?: string;
  stale?: boolean;
}

interface TickerBandProps {
  items: TickerItem[];
  hidden?: boolean;
}

/** One copy of each price. Move by a full quote and leave time to read it.
 * No per-frame layout reads, cloned buttons or catch-up after a hidden tab. */
function advance(lane: HTMLDivElement, forward: boolean, smooth: boolean) {
  const end = lane.scrollWidth - lane.clientWidth;
  if (end < 2) return;
  const x = lane.scrollLeft;
  const stops = Array.from(lane.children, node => (node as HTMLElement).offsetLeft);
  const target = forward
    ? x >= end - 1 ? 0 : stops.find(left => left > x + 1) ?? end
    : x < 1 ? end : stops.reverse().find(left => left < x - 1) ?? 0;
  lane.scrollTo({ left: target, behavior: smooth && Math.abs(target - x) <= lane.clientWidth ? 'smooth' : 'auto' });
}

export default function TickerBand({ items, hidden = false }: TickerBandProps) {
  const { fp } = usePrice();
  const { splitFlapEnabled, locale } = useApp();
  const navigate = useNavigate();
  const lane = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [overflow, setOverflow] = useState(false);
  const de = locale === 'de';

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const el = lane.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      // Compare with the whole strip, not the space left by the controls.
      setOverflow(el.scrollWidth > el.parentElement!.clientWidth + 1);
    });
    observer.observe(el.parentElement!);
    for (const child of el.children) observer.observe(child);
    return () => observer.disconnect();
  }, [items, splitFlapEnabled, locale]);

  useEffect(() => {
    if (!overflow || paused || reduced || hidden) return;
    const id = window.setInterval(() => {
      const el = lane.current;
      if (!el || document.hidden || el.matches(':hover, :focus-within')) return;
      advance(el, true, true);
    }, 5000);
    return () => window.clearInterval(id);
  }, [overflow, paused, reduced, hidden]);

  if (!items.length) return null;
  const toggleLabel = paused
    ? de ? 'Ticker starten' : 'Play ticker'
    : de ? 'Ticker anhalten' : 'Pause ticker';

  function step(next: boolean) {
    if (lane.current) advance(lane.current, next, !reduced);
  }

  return (
    <div className="quote-strip" role="region" aria-label={de ? 'Kursticker' : 'Price ticker'}>
      <div className="quote-lane" ref={lane} onTouchStart={() => setPaused(true)}>
        {items.map(item => {
          const price = fp(item.price, item.currency);
          const pct = item.changePercent;
          const tone = pct == null || !Number.isFinite(pct) || pct === 0
            ? 'neutral' : pct > 0 ? 'positive' : 'negative';
          return (
            <button key={item.symbol} type="button" className="quote-item"
              onClick={() => navigate('/stock/' + encodeURIComponent(item.symbol))}>
              <b>{item.symbol}</b>
              {item.stale && <span className="text-xs text-txt-secondary">{de ? 'Gespeichert' : 'Cached'}</span>}
              {splitFlapEnabled && price !== '—'
                ? <SplitFlap value={price} size={19} />
                : <span>{price}</span>}
              {splitFlapEnabled && Number.isFinite(pct)
                ? <SplitFlap value={formatQuotePercent(pct, locale)} size={17} tone={tone} />
                : <span className={'quote-' + tone}>{formatQuotePercent(pct, locale)}</span>}
            </button>
          );
        })}
      </div>
      {overflow && (
        <div className="quote-controls">
          <button type="button" onClick={() => step(false)} aria-label={de ? 'Zurück' : 'Previous'}>
            <ChevronLeft size={15} />
          </button>
          {!reduced && (
            <button type="button" aria-label={toggleLabel} title={toggleLabel} onClick={() => setPaused(p => !p)}>
              {paused ? <Play size={13} /> : <Pause size={13} />}
            </button>
          )}
          <button type="button" onClick={() => step(true)} aria-label={de ? 'Weiter' : 'Next'}>
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
