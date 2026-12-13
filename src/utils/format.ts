/**
 * Shared formatting helpers.
 *
 * The product mixes `$5,000`, `USD 5,000`, ISO dates and long-form dates.
 * Everything that renders money, dates or relative time should go through
 * this module so the presentation stays consistent.
 */

export const DEFAULT_CURRENCY = 'USD';

/** Shared place for "no value" so every panel renders missing data the same way. */
export const EMPTY_VALUE = '—';

/**
 * Money with its currency, e.g. `$5,000`. Use for tables, cards and totals.
 * Null/undefined render as an em dash rather than a misleading `$0`.
 */
export function formatMoney(
  amount: number | null | undefined,
  currency: string = DEFAULT_CURRENCY,
  options: Intl.NumberFormatOptions = {}
): string {
  if (amount === null || amount === undefined) return EMPTY_VALUE;
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: Number.isInteger(safe) ? 0 : 2,
    ...options,
  }).format(safe);
}

/** Currency code before the amount, e.g. "USD 5,000" for invoices and contracts. */
export function formatMoneyCode(
  amount: number | null | undefined,
  currency: string = DEFAULT_CURRENCY
): string {
  if (amount === null || amount === undefined) return EMPTY_VALUE;
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: Number.isInteger(safe) ? 0 : 2,
  }).format(safe)}`;
}

/** Grouped number without a currency symbol, e.g. `12,400`. */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return EMPTY_VALUE;
  return new Intl.NumberFormat('en-US').format(
    Number.isFinite(value) ? value : 0
  );
}

export function formatPercent(
  value: number | null | undefined,
  fractionDigits = 0
): string {
  if (value === null || value === undefined) return EMPTY_VALUE;
  return `${(Number.isFinite(value) ? value : 0).toFixed(fractionDigits)}%`;
}

/**
 * Local-time ISO day (`YYYY-MM-DD`). `toISOString().slice(0, 10)` returns the
 * UTC day, which is a day behind/ahead for most of the world.
 */
export function toIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Local-time month key (`YYYY-MM`) used by the calendar views. */
export function toMonthKey(date: Date = new Date()): string {
  return toIsoDate(date).slice(0, 7);
}

/**
 * Month heading for a `YYYY-MM` key, e.g. "August 2027". The key is parsed as
 * UTC so the heading never shifts a day across month boundaries.
 */
export function formatMonthName(key: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(key.trim());
  if (!match) return key;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!year || month < 1 || month > 12) return key;
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** `1 licence` / `24 licences` — pluralisation without the `event(s)` style. */
export function formatPlural(
  count: number | null | undefined,
  singular: string,
  plural = `${singular}s`
): string {
  if (count === null || count === undefined) return EMPTY_VALUE;
  const safe = Number.isFinite(count) ? count : 0;
  return `${formatNumber(safe)} ${Math.abs(safe) === 1 ? singular : plural}`;
}

/** Parse an ISO date (`2027-08-18`) without the UTC-midnight off-by-one. */
function toDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === 'string') {
    if (!value) return null;
    const isoDay = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const date = isoDay ? new Date(`${value}T00:00:00`) : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  // Firestore `Timestamp` (and anything else timestamp-shaped).
  const millis = toTimestampMillis(value);
  return millis === null ? null : new Date(millis);
}

export function formatDate(
  value: unknown,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
): string {
  const date = toDate(value);
  if (!date) return EMPTY_VALUE;
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}

export function formatDateShort(value: unknown): string {
  return formatDate(value, { day: 'numeric', month: 'short' });
}

export function formatDateRange(start: string, end: string): string {
  const from = toDate(start);
  const to = toDate(end);
  if (!from) return EMPTY_VALUE;
  if (!to || start === end) return formatDate(from);
  const sameMonth =
    from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
  if (sameMonth) {
    return `${formatDate(from, { day: 'numeric' })}–${formatDate(to, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}`;
  }
  return `${formatDate(from)} – ${formatDate(to)}`;
}

export function formatDateTime(value: unknown): string {
  const date = toDate(value);
  if (!date) return EMPTY_VALUE;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

const MONTH_ABBREVIATIONS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

/**
 * Calendar-tile pieces: an uppercase month badge, the day number and a full
 * label. Used by the exhibition calendar cards so the tile and the detail view
 * never disagree about the same date.
 */
export function formatMonthBadge(value: unknown): {
  month: string;
  day: string;
  full: string;
} {
  const date = toDate(value);
  if (!date) return { month: 'TBD', day: '--', full: EMPTY_VALUE };
  const month = MONTH_ABBREVIATIONS[date.getMonth()];
  return {
    month,
    day: String(date.getDate()),
    full: `${date.getDate()} ${month} ${date.getFullYear()}`,
  };
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 1000 * 60 * 60 * 24 * 365],
  ['month', 1000 * 60 * 60 * 24 * 30],
  ['day', 1000 * 60 * 60 * 24],
  ['hour', 1000 * 60 * 60],
  ['minute', 1000 * 60],
];

export function formatRelative(value: unknown): string {
  const date = toDate(value);
  if (!date) return EMPTY_VALUE;
  const delta = date.getTime() - Date.now();
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, ms] of RELATIVE_UNITS) {
    if (Math.abs(delta) >= ms || unit === 'minute') {
      return formatter.format(Math.round(delta / ms), unit);
    }
  }
  return 'just now';
}

/**
 * Convert an unknown timestamp-ish value (ISO string, epoch millis, `Date`,
 * Firestore `Timestamp`) to epoch milliseconds. Returns null when the value
 * cannot be interpreted.
 */
export function toTimestampMillis(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.getTime();
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === 'object') {
    const candidate = value as { toDate?: () => Date; seconds?: number };
    if (typeof candidate.toDate === 'function') {
      try {
        const date = candidate.toDate();
        return date instanceof Date && !Number.isNaN(date.getTime()) ? date.getTime() : null;
      } catch {
        return null;
      }
    }
    if (typeof candidate.seconds === 'number') return candidate.seconds * 1000;
  }
  return null;
}

/** Format any timestamp-ish value for display, including Firestore timestamps. */
export function formatTimestamp(value: unknown, fallback = '—'): string {
  const millis = toTimestampMillis(value);
  if (millis === null) return fallback;
  return formatDateTime(new Date(millis));
}

/**
 * Machine-readable ISO 8601 value for `<time dateTime="…">` attributes and
 * exports. Returns null when the value cannot be interpreted.
 */
export function toIsoTimestamp(value: unknown): string | null {
  const millis = toTimestampMillis(value);
  return millis === null ? null : new Date(millis).toISOString();
}

/** Normalise a website value to an https URL, or return null when invalid. */
export function normaliseUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    );
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}
