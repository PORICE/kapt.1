/**
 * Shared formatting helpers.
 *
 * The product mixes `$5,000`, `USD 5,000`, ISO dates and long-form dates.
 * Everything that renders money, dates or relative time should go through
 * this module so the presentation stays consistent.
 */

const DEFAULT_CURRENCY = 'USD';

export function formatMoney(
  amount: number,
  currency: string = DEFAULT_CURRENCY,
  options: Intl.NumberFormatOptions = {}
): string {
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
  amount: number,
  currency: string = DEFAULT_CURRENCY
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: Number.isInteger(safe) ? 0 : 2,
  }).format(safe)}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(
    Number.isFinite(value) ? value : 0
  );
}

export function formatPercent(value: number, fractionDigits = 0): string {
  return `${(Number.isFinite(value) ? value : 0).toFixed(fractionDigits)}%`;
}

/** Parse an ISO date (`2027-08-18`) without the UTC-midnight off-by-one. */
function toDate(value: string | number | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (!value) return null;
  const isoDay = /^\d{4}-\d{2}-\d{2}$/;
  const date = isoDay.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(
  value: string | number | Date,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
): string {
  const date = toDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}

export function formatDateShort(value: string | number | Date): string {
  return formatDate(value, { day: 'numeric', month: 'short' });
}

export function formatDateRange(start: string, end: string): string {
  const from = toDate(start);
  const to = toDate(end);
  if (!from) return '—';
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

export function formatDateTime(value: string | number | Date): string {
  const date = toDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 1000 * 60 * 60 * 24 * 365],
  ['month', 1000 * 60 * 60 * 24 * 30],
  ['day', 1000 * 60 * 60 * 24],
  ['hour', 1000 * 60 * 60],
  ['minute', 1000 * 60],
];

export function formatRelative(value: string | number | Date): string {
  const date = toDate(value);
  if (!date) return '—';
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
