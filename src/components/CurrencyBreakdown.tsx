import { useApp } from '../context';
import { formatPrice } from '../formatters';
import type { QuoteTotals } from '../utils/quoteTotals';

/** Native-currency and partial-FX states shared by dashboard and portfolio. */
export default function CurrencyBreakdown({ totals }: { totals: QuoteTotals }) {
  const { locale, displayCurrency, toggleDisplayCurrency } = useApp();
  const de = locale === 'de';
  const mixed = totals.groups.length > 1;
  return (
    <section className="card p-5 space-y-3">
      <h3 className="font-semibold text-txt-primary">
        {de ? 'Wert nach Währung' : 'Value by currency'}
      </h3>
      {totals.groups.length > 0 && (
        <dl className="flex flex-wrap gap-3">
          {totals.groups.map(group => (
            <div key={group.currency} className="min-w-0 flex-auto rounded-xl bg-dark-700/40 px-4 py-3">
              <dt className="text-xs text-txt-secondary">
                {group.currency} · {group.count} {group.count === 1 ? 'Position' : de ? 'Positionen' : 'positions'}
              </dt>
              <dd className="font-mono font-semibold text-lg text-txt-primary break-words">
                {formatPrice(group.totalValue, group.currency, locale)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!!totals.missing.length && (
        <p className="text-sm text-txt-secondary break-words" role="status">
          {de ? 'Noch ohne Kurs oder Währung für ' : 'Awaiting prices or currencies for '}
          {totals.missing.slice(0, 5).join(', ')}{totals.missing.length > 5 ? ' …' : ''}
        </p>
      )}
      {mixed && <p className="text-sm text-txt-secondary">
        {displayCurrency === 'native'
          ? de ? 'Für Gesamtwert, Gewichtung und Verlauf brauchst du eine gemeinsame Währung.'
            : 'Total value, weights and history require a common currency.'
          : de ? 'Sobald alle Wechselkurse vorliegen, erscheint der Gesamtwert in Euro.'
            : 'The EUR total will appear once all exchange rates are available.'}
      </p>}
      {mixed && displayCurrency === 'native' && (
        <button type="button" className="btn-primary text-sm" onClick={toggleDisplayCurrency}>
          {de ? 'Anzeigewährung auf Euro umstellen' : 'Switch display currency to EUR'}
        </button>
      )}
    </section>
  );
}
