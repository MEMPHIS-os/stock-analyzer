import { memo, useState, type CSSProperties } from 'react';
import { flapParts } from './flapParts';
import './split-flap.css';

interface SplitFlapProps {
  value: string;
  minLength?: number;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
  /** Tile height in pixels. */
  size?: number;
  flipDurationMs?: number;
  className?: string;
  ariaLabel?: string;
}

const Digit = memo(function Digit({ digit }: { digit: string }) {
  // The face always contains the latest price. Only the decorative leaves
  // remember a previous digit. A reversal can never strand a half-turned tile.
  const [turn, setTurn] = useState({ from: digit, to: digit });
  if (turn.to !== digit) setTurn({ from: turn.to, to: digit });

  return (
    <span className="sf-cell" aria-hidden="true">
      <span className="sf-face">{digit}</span>
      {turn.from !== digit && (
        <span key={digit} className="sf-turn" data-from={turn.from} data-to={digit}>
          <span className="sf-under">{turn.from}</span>
        </span>
      )}
    </span>
  );
});

export const SplitFlap = memo(function SplitFlap({
  value, minLength = 0, tone = 'neutral', size = 18, flipDurationMs = 320,
  className = '', ariaLabel,
}: SplitFlapProps) {
  const parts = flapParts(value.padStart(minLength));
  const style = {
    '--flap-h': Math.max(12, size) + 'px',
    // Conservative width in em for fitting long quotes in narrow containers.
    '--face-width': .4 + parts.reduce((w, p) => w + (p.digit ? .76 : .4 * p.text.length + .08), 0),
    '--flip-time': Math.max(0, flipDurationMs) + 'ms',
  } as CSSProperties;

  return (
    <span className={`split-flap split-flap-tone-${tone} ${className}`}
      style={style} role="img" aria-label={ariaLabel ?? value}>
      {parts.map(({ key, text, digit }) => digit
        ? <Digit key={key} digit={text} />
        : <span key={key} aria-hidden="true" className="sf-print">{text}</span>
      )}
    </span>
  );
});
