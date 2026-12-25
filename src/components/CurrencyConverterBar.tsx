import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowLeftRight, Calculator, Globe, RefreshCw } from 'lucide-react';
import { Button, SemanticStatus } from '../design-system/components/Primitives';
import { Input } from './ui/input';
import { Spinner } from './ui/spinner';
import { formatDateTime } from '../utils/format';
import {
  convertAmount,
  formatConvertedValue,
  formatFxRatePreview,
  subscribeCurrencyConversionActivity,
  SUPPORTED_CURRENCIES,
  useCurrencyConverter,
} from '../utils/currencyConverter';

const selectClass =
  'min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground cursor-pointer';

const UPDATE_PULSE_MS = 240;

export function CurrencyConverterBar({
  contextLabel = 'All prices',
  defaultCalcAmount = '5000',
  onUseUsdAmount,
}: {
  contextLabel?: string;
  defaultCalcAmount?: string;
  onUseUsdAmount?: (usdFormatted: string) => void;
}) {
  const {
    displayCurrency,
    setDisplayCurrency,
    rates,
    status,
    lastUpdated,
    error,
    refreshing,
    refresh,
    rateLine,
  } = useCurrencyConverter();

  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calcAmount, setCalcAmount] = useState(defaultCalcAmount);
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [toCurrency, setToCurrency] = useState(() =>
    displayCurrency === 'USD' ? 'EUR' : displayCurrency
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const [highlightNonce, setHighlightNonce] = useState(0);
  const [activityLabel, setActivityLabel] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasRefreshingRef = useRef(false);

  const selectId = useId();
  const amountId = useId();
  const fromId = useId();
  const toId = useId();

  const triggerHighlight = useCallback((label?: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setActivityLabel(label ?? null);
    setIsUpdating(true);
    setHighlightNonce((n) => n + 1);
    timerRef.current = setTimeout(() => {
      setIsUpdating(false);
      setActivityLabel(null);
      timerRef.current = null;
    }, UPDATE_PULSE_MS);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeCurrencyConversionActivity((detail) => {
      triggerHighlight(detail.label);
    });
    return () => {
      unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [triggerHighlight]);

  useEffect(() => {
    if (wasRefreshingRef.current && !refreshing) {
      triggerHighlight('Live FX rates refreshed');
    }
    wasRefreshingRef.current = refreshing;
  }, [refreshing, triggerHighlight]);

  const parsedAmount = Number(calcAmount.replace(/,/g, '').trim());
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : null;
  const convertedCalc =
    validAmount !== null ? convertAmount(validAmount, fromCurrency, toCurrency, rates) : null;
  const calcRateLine = formatFxRatePreview(fromCurrency, toCurrency, rates);
  const usdEquivalent =
    validAmount !== null ? convertAmount(validAmount, fromCurrency, 'USD', rates) : null;

  const showSpinner = isUpdating || refreshing || status === 'loading';

  const handleDisplayChange = (nextCode: string) => {
    setDisplayCurrency(nextCode);
    if (nextCode !== fromCurrency) {
      setToCurrency(nextCode);
    }
  };

  const handleCalcAmountChange = (nextValue: string) => {
    setCalcAmount(nextValue);
    triggerHighlight('Updating calculator conversion');
  };

  const handleFromCurrencyChange = (nextCode: string) => {
    setFromCurrency(nextCode);
    triggerHighlight(`Switched source to ${nextCode}`);
  };

  const handleToCurrencyChange = (nextCode: string) => {
    setToCurrency(nextCode);
    triggerHighlight(`Switched target to ${nextCode}`);
  };

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
    triggerHighlight(`Swapped ${fromCurrency} and ${toCurrency}`);
  };

  return (
    <section
      aria-label="International currency converter"
      aria-busy={showSpinner}
      data-updating={showSpinner ? 'true' : undefined}
      className="relative overflow-hidden rounded-xl border border-border bg-card p-4 space-y-4"
    >
      {highlightNonce > 0 && (
        <span
          key={highlightNonce}
          aria-hidden="true"
          className="kapt-fx-highlight-layer pointer-events-none absolute inset-0 rounded-xl"
        />
      )}

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
            {showSpinner ? (
              <Spinner className="h-4 w-4 text-foreground" aria-label="Updating currency conversion" />
            ) : (
              <Globe className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                International currency converter
              </span>
              <SemanticStatus
                tone={
                  showSpinner
                    ? 'info'
                    : status === 'live'
                    ? 'success'
                    : status === 'offline'
                    ? 'warning'
                    : 'neutral'
                }
                label={
                  isUpdating
                    ? 'Updating…'
                    : status === 'live' && !refreshing
                    ? 'Live FX rates'
                    : status === 'offline' && !refreshing
                    ? 'Offline reference'
                    : 'Fetching rates…'
                }
              />
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {isUpdating && activityLabel
                ? `${activityLabel} — recalculating live equivalents…`
                : displayCurrency === 'USD'
                ? `${contextLabel} shown in USD. Choose your local currency to preview live conversions.`
                : `${contextLabel} converted live (${rateLine ?? ''})${lastUpdated ? ` · Updated ${formatDateTime(lastUpdated)}` : ''}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor={selectId} className="sr-only">
            Display currency
          </label>
          <select
            id={selectId}
            aria-label="Display currency"
            className={selectClass}
            value={displayCurrency}
            onChange={(event) => handleDisplayChange(event.target.value)}
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => {
              void refresh();
            }}
            aria-label="Refresh live exchange rates"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh rates
          </Button>

          <Button
            type="button"
            variant={calculatorOpen ? 'primary' : 'outline'}
            size="sm"
            aria-expanded={calculatorOpen}
            onClick={() => setCalculatorOpen((open) => !open)}
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            {calculatorOpen ? 'Hide calculator' : 'FX calculator'}
          </Button>
        </div>
      </div>

      {error && (
        <p role="status" className="relative text-xs text-warning">
          {error}
        </p>
      )}

      {calculatorOpen && (
        <div className="relative rounded-xl border border-border bg-background/60 p-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-3 space-y-1">
              <label htmlFor={amountId} className="block text-xs font-medium text-muted-foreground">
                Amount
              </label>
              <Input
                id={amountId}
                type="number"
                min="0"
                step="any"
                value={calcAmount}
                onChange={(event) => handleCalcAmountChange(event.target.value)}
                placeholder="5000"
                className="min-h-11 font-mono tabular-nums"
              />
            </div>

            <div className="md:col-span-3 space-y-1">
              <label htmlFor={fromId} className="block text-xs font-medium text-muted-foreground">
                From currency
              </label>
              <select
                id={fromId}
                className={`${selectClass} w-full`}
                value={fromCurrency}
                onChange={(event) => handleFromCurrencyChange(event.target.value)}
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-1 flex justify-start md:justify-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Swap currencies"
                onClick={swapCurrencies}
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="md:col-span-3 space-y-1">
              <label htmlFor={toId} className="block text-xs font-medium text-muted-foreground">
                To currency
              </label>
              <select
                id={toId}
                className={`${selectClass} w-full`}
                value={toCurrency}
                onChange={(event) => handleToCurrencyChange(event.target.value)}
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative overflow-hidden md:col-span-2 rounded-lg border border-border bg-card px-3 py-2">
              {highlightNonce > 0 && (
                <span
                  key={highlightNonce}
                  aria-hidden="true"
                  className="kapt-fx-highlight-layer pointer-events-none absolute inset-0 rounded-lg"
                />
              )}
              <div className="relative flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Converted total</span>
                {showSpinner && (
                  <Spinner className="h-3.5 w-3.5 text-muted-foreground" aria-label="Recalculating converted total" />
                )}
              </div>
              <div className="relative font-mono text-base font-semibold tabular-nums text-foreground">
                {convertedCalc !== null ? formatConvertedValue(convertedCalc, toCurrency) : '—'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {calcRateLine ? `Exchange rate: ${calcRateLine}` : 'Select supported currencies'} ·
              Quotes and final invoices settle in USD or the provider’s quoted currency.
            </span>
            {onUseUsdAmount && usdEquivalent !== null && usdEquivalent > 0 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  const rounded = Math.round(usdEquivalent);
                  onUseUsdAmount(
                    `$${new Intl.NumberFormat('en-US').format(rounded)}`
                  );
                }}
              >
                Apply ${new Intl.NumberFormat('en-US').format(Math.round(usdEquivalent))} USD to brief
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
