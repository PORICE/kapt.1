import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CURRENCY } from './format';

export interface CurrencyOption {
  code: string;
  name: string;
  symbol: string;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyOption[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KES' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'ZAR' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: 'NGN' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
] as const;

export type FxRateStatus = 'loading' | 'live' | 'offline';

interface CachedFxPayload {
  fetchedAt: number;
  providerUpdatedAt: string;
  rates: Record<string, number>;
}

export interface FxRateState {
  rates: Record<string, number>;
  status: FxRateStatus;
  lastUpdated: string | null;
  error: string | null;
  refreshing: boolean;
}

const CURRENCY_PREF_KEY = 'kapt_display_currency';
const FX_CACHE_KEY = 'kapt_fx_rates_v1';
const FX_CACHE_TTL_MS = 15 * 60 * 1000;
const CURRENCY_EVENT = 'kapt:currency-change';
const FX_EVENT = 'kapt:fx-update';
const CONVERSION_ACTIVITY_EVENT = 'kapt:conversion-activity';

export interface ConversionActivityDetail {
  source: 'currency' | 'amount' | 'rates';
  label?: string;
}

export function notifyCurrencyConversionUpdate(
  detail: ConversionActivityDetail = { source: 'amount' }
): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ConversionActivityDetail>(CONVERSION_ACTIVITY_EVENT, { detail }));
  }
}

export function subscribeCurrencyConversionActivity(
  listener: (detail: ConversionActivityDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<ConversionActivityDetail>).detail ?? { source: 'amount' };
    listener(detail);
  };
  window.addEventListener(CONVERSION_ACTIVITY_EVENT, handler);
  return () => window.removeEventListener(CONVERSION_ACTIVITY_EVENT, handler);
}

// Fallback rates per 1 USD used only when live FX providers are unreachable.
export const FALLBACK_USD_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.96,
  GBP: 0.79,
  KES: 129.25,
  AED: 3.6725,
  ZAR: 18.45,
  NGN: 1550,
  INR: 85.2,
  CNY: 7.3,
  JPY: 157.1,
  CAD: 1.44,
  AUD: 1.6,
  CHF: 0.9,
};

let sharedFxState: FxRateState = {
  rates: { ...FALLBACK_USD_RATES },
  status: 'loading',
  lastUpdated: null,
  error: null,
  refreshing: false,
};

let inflightFetch: Promise<void> | null = null;

function readStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy-mode failures.
  }
}

export function getSavedDisplayCurrency(): string {
  const saved = readStorage(CURRENCY_PREF_KEY)?.trim().toUpperCase();
  if (saved && SUPPORTED_CURRENCIES.some((c) => c.code === saved)) {
    return saved;
  }
  return DEFAULT_CURRENCY;
}

export function saveDisplayCurrency(currency: string): string {
  const normalized = currency.trim().toUpperCase();
  const valid = SUPPORTED_CURRENCIES.some((c) => c.code === normalized)
    ? normalized
    : DEFAULT_CURRENCY;
  writeStorage(CURRENCY_PREF_KEY, valid);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CURRENCY_EVENT, { detail: valid }));
    notifyCurrencyConversionUpdate({ source: 'currency', label: `Converted to ${valid}` });
  }
  return valid;
}

function loadCachedRates(): CachedFxPayload | null {
  const raw = readStorage(FX_CACHE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CachedFxPayload;
    if (
      parsed &&
      typeof parsed.fetchedAt === 'number' &&
      parsed.rates &&
      typeof parsed.rates.USD === 'number'
    ) {
      return parsed;
    }
  } catch {
    // Ignore corrupt cache.
  }
  return null;
}

function broadcastFxState(next: FxRateState): void {
  sharedFxState = next;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(FX_EVENT, { detail: next }));
  }
}

async function fetchLiveUsdRates(): Promise<{ rates: Record<string, number>; updatedAt: string }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 7000) : null;

  try {
    // Primary: Open Exchange Rates (free CORS endpoint with global & African currencies including KES/NGN/ZAR/AED).
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: controller?.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          result?: string;
          time_last_update_utc?: string;
          rates?: Record<string, number>;
        };
        if (data.result === 'success' && data.rates && typeof data.rates.EUR === 'number') {
          const normalized: Record<string, number> = { ...FALLBACK_USD_RATES, USD: 1 };
          for (const [code, rate] of Object.entries(data.rates)) {
            if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
              normalized[code.toUpperCase()] = rate;
            }
          }
          const parsedTime = data.time_last_update_utc
            ? new Date(data.time_last_update_utc).toISOString()
            : new Date().toISOString();
          return { rates: normalized, updatedAt: parsedTime };
        }
      }
    } catch {
      // Fall through to secondary live endpoint.
    }

    // Secondary: jsDelivr currency-api mirror.
    const fallbackRes = await fetch(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
      { signal: controller?.signal }
    );
    if (!fallbackRes.ok) {
      throw new Error(`FX feed returned HTTP ${fallbackRes.status}`);
    }
    const fallbackData = (await fallbackRes.json()) as {
      date?: string;
      usd?: Record<string, number>;
    };
    if (!fallbackData.usd || typeof fallbackData.usd.eur !== 'number') {
      throw new Error('Unexpected FX response payload');
    }
    const normalized: Record<string, number> = { ...FALLBACK_USD_RATES, USD: 1 };
    for (const [code, rate] of Object.entries(fallbackData.usd)) {
      if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
        normalized[code.toUpperCase()] = rate;
      }
    }
    return {
      rates: normalized,
      updatedAt: fallbackData.date ? new Date(fallbackData.date).toISOString() : new Date().toISOString(),
    };
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export async function refreshLiveFxRates(force = false): Promise<void> {
  if (!force) {
    const cached = loadCachedRates();
    if (cached && Date.now() - cached.fetchedAt < FX_CACHE_TTL_MS) {
      broadcastFxState({
        rates: cached.rates,
        status: 'live',
        lastUpdated: cached.providerUpdatedAt,
        error: null,
        refreshing: false,
      });
      return;
    }
  }

  if (inflightFetch) return inflightFetch;

  broadcastFxState({
    ...sharedFxState,
    refreshing: true,
    error: null,
  });

  inflightFetch = (async () => {
    try {
      const { rates, updatedAt } = await fetchLiveUsdRates();
      const payload: CachedFxPayload = {
        fetchedAt: Date.now(),
        providerUpdatedAt: updatedAt,
        rates,
      };
      writeStorage(FX_CACHE_KEY, JSON.stringify(payload));
      broadcastFxState({
        rates,
        status: 'live',
        lastUpdated: updatedAt,
        error: null,
        refreshing: false,
      });
    } catch {
      const cached = loadCachedRates();
      if (cached) {
        broadcastFxState({
          rates: cached.rates,
          status: 'offline',
          lastUpdated: cached.providerUpdatedAt,
          error: 'Could not reach live FX feed; showing last saved rates.',
          refreshing: false,
        });
      } else {
        broadcastFxState({
          rates: { ...FALLBACK_USD_RATES },
          status: 'offline',
          lastUpdated: null,
          error: 'Offline reference rates active (live FX feed unreachable).',
          refreshing: false,
        });
      }
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
}

export function normalizeCurrencyCode(code: string | null | undefined): string {
  const clean = (code || DEFAULT_CURRENCY).trim().toUpperCase();
  return clean || DEFAULT_CURRENCY;
}

export function convertAmount(
  amount: number | null | undefined,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): number | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return null;
  const from = normalizeCurrencyCode(fromCurrency);
  const to = normalizeCurrencyCode(toCurrency);
  if (from === to) return amount;

  const fromRate = rates[from] ?? FALLBACK_USD_RATES[from];
  const toRate = rates[to] ?? FALLBACK_USD_RATES[to];
  if (!fromRate || !toRate || fromRate <= 0 || toRate <= 0) return null;

  return (amount / fromRate) * toRate;
}

export function formatConvertedValue(
  amount: number,
  currency: string
): string {
  const code = normalizeCurrencyCode(currency);
  const zeroDecimal = code === 'JPY' || code === 'KES' || code === 'NGN';
  const maximumFractionDigits = zeroDecimal && Math.abs(amount) >= 100 ? 0 : Math.abs(amount) >= 1000 ? 0 : 2;
  return `${code} ${new Intl.NumberFormat('en-US', {
    maximumFractionDigits,
  }).format(amount)}`;
}

export function formatConvertedEquivalent(
  amount: number | null | undefined,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): string | null {
  const from = normalizeCurrencyCode(fromCurrency);
  const to = normalizeCurrencyCode(toCurrency);
  if (from === to) return null;
  const converted = convertAmount(amount, from, to, rates);
  if (converted === null) return null;
  return `≈ ${formatConvertedValue(converted, to)}`;
}

function detectCurrencyInText(text: string, fallback: string): string {
  const upper = text.toUpperCase();
  for (const c of SUPPORTED_CURRENCIES) {
    if (new RegExp(`\\b${c.code}\\b`).test(upper)) return c.code;
  }
  if (text.includes('€')) return 'EUR';
  if (text.includes('£')) return 'GBP';
  if (text.includes('$')) return 'USD';
  return normalizeCurrencyCode(fallback);
}

export function convertBudgetRangeText(
  rangeText: string,
  fallbackCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): string | null {
  const trimmed = rangeText.trim();
  if (!trimmed) return null;

  const sourceCurrency = detectCurrencyInText(trimmed, fallbackCurrency);
  const target = normalizeCurrencyCode(toCurrency);
  if (sourceCurrency === target) return null;

  const matches = trimmed.match(/\d[\d,]*(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;

  const numbers = matches
    .map((m) => Number(m.replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (numbers.length === 0) return null;

  const first = convertAmount(numbers[0], sourceCurrency, target, rates);
  if (first === null) return null;

  if (numbers.length === 1) {
    return `≈ ${formatConvertedValue(first, target)}`;
  }

  const second = convertAmount(numbers[1], sourceCurrency, target, rates);
  if (second === null) return null;

  const secondNum = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: target === 'JPY' || target === 'KES' || target === 'NGN' || Math.abs(second) >= 1000 ? 0 : 2,
  }).format(second);

  return `≈ ${formatConvertedValue(first, target)} – ${secondNum}`;
}

export function formatFxRatePreview(
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number>
): string | null {
  const from = normalizeCurrencyCode(fromCurrency);
  const to = normalizeCurrencyCode(toCurrency);
  if (from === to) return `1 ${from} = 1 ${to}`;
  const oneUnit = convertAmount(1, from, to, rates);
  if (oneUnit === null) return null;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: oneUnit < 10 ? 4 : 2,
    maximumFractionDigits: oneUnit < 10 ? 4 : 2,
  }).format(oneUnit);
  return `1 ${from} = ${formatted} ${to}`;
}

export function useCurrencyConverter() {
  const [displayCurrency, setDisplayCurrencyState] = useState<string>(getSavedDisplayCurrency);
  const [fxState, setFxState] = useState<FxRateState>(() => {
    const cached = loadCachedRates();
    if (cached && Date.now() - cached.fetchedAt < FX_CACHE_TTL_MS) {
      return {
        rates: cached.rates,
        status: 'live',
        lastUpdated: cached.providerUpdatedAt,
        error: null,
        refreshing: false,
      };
    }
    return sharedFxState;
  });

  useEffect(() => {
    const onCurrencyChange = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail) setDisplayCurrencyState(detail);
    };
    const onFxUpdate = (event: Event) => {
      const detail = (event as CustomEvent<FxRateState>).detail;
      if (detail) setFxState(detail);
    };
    window.addEventListener(CURRENCY_EVENT, onCurrencyChange);
    window.addEventListener(FX_EVENT, onFxUpdate);

    void refreshLiveFxRates(false);

    return () => {
      window.removeEventListener(CURRENCY_EVENT, onCurrencyChange);
      window.removeEventListener(FX_EVENT, onFxUpdate);
    };
  }, []);

  const setDisplayCurrency = useCallback((nextCurrency: string) => {
    const saved = saveDisplayCurrency(nextCurrency);
    setDisplayCurrencyState(saved);
  }, []);

  const refresh = useCallback(() => refreshLiveFxRates(true), []);

  const convert = useCallback(
    (amount: number | null | undefined, fromCurrency: string = DEFAULT_CURRENCY, toCurrency: string = displayCurrency) =>
      convertAmount(amount, fromCurrency, toCurrency, fxState.rates),
    [displayCurrency, fxState.rates]
  );

  const formatConverted = useCallback(
    (amount: number | null | undefined, fromCurrency: string = DEFAULT_CURRENCY, toCurrency: string = displayCurrency) =>
      formatConvertedEquivalent(amount, fromCurrency, toCurrency, fxState.rates),
    [displayCurrency, fxState.rates]
  );

  const convertRange = useCallback(
    (rangeText: string, fallbackCurrency: string = DEFAULT_CURRENCY, toCurrency: string = displayCurrency) =>
      convertBudgetRangeText(rangeText, fallbackCurrency, toCurrency, fxState.rates),
    [displayCurrency, fxState.rates]
  );

  return {
    displayCurrency,
    setDisplayCurrency,
    rates: fxState.rates,
    status: fxState.status,
    lastUpdated: fxState.lastUpdated,
    error: fxState.error,
    refreshing: fxState.refreshing,
    refresh,
    convert,
    formatConverted,
    convertRange,
    rateLine: formatFxRatePreview(DEFAULT_CURRENCY, displayCurrency, fxState.rates),
  };
}
