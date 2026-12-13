import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatDate,
  formatDateRange,
  formatDateTime,
  formatMoney,
  formatMoneyCode,
  formatMonthBadge,
  formatMonthName,
  formatNumber,
  formatPercent,
  formatPlural,
  formatRelative,
  toIsoDate,
  toIsoTimestamp,
  toMonthKey,
  toTimestampMillis,
} from '../src/utils/format';

test('money is rendered with its currency and no false zeroes', () => {
  assert.equal(formatMoney(5000), '$5,000');
  assert.equal(formatMoney(5000.5), '$5,000.50');
  assert.equal(formatMoney(0), '$0');
  assert.equal(formatMoney(-250), '-$250');
  assert.equal(formatMoney(null), '—');
  assert.equal(formatMoney(undefined), '—');
  assert.equal(formatMoneyCode(5000), 'USD 5,000');
  assert.equal(formatMoneyCode(1500, 'KES'), 'KES 1,500');
  assert.equal(formatMoneyCode(null), '—');
});

test('numbers and percentages are grouped and rounded consistently', () => {
  assert.equal(formatNumber(12400), '12,400');
  assert.equal(formatNumber(null), '—');
  assert.equal(formatPercent(18.25), '18%');
  assert.equal(formatPercent(18.25, 1), '18.3%');
  assert.equal(formatPercent(null), '—');
  assert.equal(formatPlural(1, 'licence'), '1 licence');
  assert.equal(formatPlural(24, 'licence'), '24 licences');
  assert.equal(formatPlural(0, 'licence'), '0 licences');
  assert.equal(formatPlural(null, 'licence'), '—');
});

test('dates render in one display format regardless of the source shape', () => {
  assert.equal(formatDate('2027-08-18'), '18 Aug 2027');
  assert.equal(formatDate('2027-08-18T00:00:00.000Z'), '18 Aug 2027');
  assert.equal(formatDate(new Date(2027, 7, 18)), '18 Aug 2027');
  assert.equal(formatDate('not-a-date'), '—');
  assert.equal(formatDate(null), '—');
  // Timestamps render in the reader's own timezone.
  const local = new Date(2027, 7, 18, 9, 30);
  assert.equal(formatDateTime(local), '18 Aug 2027, 09:30');
});

test('date ranges collapse a shared month', () => {
  assert.equal(formatDateRange('2027-08-18', '2027-08-20'), '18–20 Aug 2027');
  assert.equal(formatDateRange('2027-08-18', '2027-08-18'), '18 Aug 2027');
  assert.equal(formatDateRange('2027-08-18', '2027-09-02'), '18 Aug 2027 – 2 Sept 2027');
  assert.equal(formatDateRange('', '2027-09-02'), '—');
});

test('calendar badges and month headings agree with the detail view', () => {
  const badge = formatMonthBadge('2027-08-18');
  assert.equal(badge.month, 'AUG');
  assert.equal(badge.day, '18');
  assert.equal(badge.full, '18 AUG 2027');
  assert.equal(formatMonthBadge('nonsense').month, 'TBD');
  assert.equal(formatMonthName('2027-08'), 'August 2027');
  assert.equal(formatMonthName('2027-13'), '2027-13');
});

test('ISO helpers use local time, not UTC', () => {
  const local = new Date(2027, 0, 31, 23, 30);
  assert.equal(toIsoDate(local), '2027-01-31');
  assert.equal(toMonthKey(local), '2027-01');
});

test('timestamp-ish values normalise to epoch millis', () => {
  assert.equal(toTimestampMillis('2027-08-18T00:00:00.000Z'), Date.parse('2027-08-18T00:00:00.000Z'));
  assert.equal(toTimestampMillis(new Date(5)), 5);
  assert.equal(toTimestampMillis({ seconds: 3 }), 3000);
  assert.equal(toTimestampMillis({ toDate: () => new Date(7) }), 7);
  assert.equal(toTimestampMillis('nope'), null);
  assert.equal(toTimestampMillis(null), null);
  assert.equal(toIsoTimestamp(0), '1970-01-01T00:00:00.000Z');
  assert.equal(toIsoTimestamp('nope'), null);
});

test('relative time reads naturally', () => {
  const inTwoHours = new Date(Date.now() + 2 * 60 * 60 * 1000);
  assert.match(formatRelative(inTwoHours), /hour/);
  assert.equal(formatRelative('nope'), '—');
});
