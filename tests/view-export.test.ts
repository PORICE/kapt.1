import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildViewCsvContent,
  buildViewPdfDocument,
  countExportRows,
  escapeCsvCell,
  getCurrentViewExport,
  normalizeExportSections,
  sanitizePdfText,
  slugifyExportName,
  ViewExportPayload,
} from '../src/utils/viewExport';
import {
  emitReportExportToast,
  formatExportToastMeta,
  formatProgressPercent,
  registerReportExportHandler,
  ReportExportToastPayload,
} from '../src/utils/exportNotification';

test('escapeCsvCell handles quoting and neutralizes CSV formula injection', () => {
  assert.equal(escapeCsvCell('Plain text'), 'Plain text');
  assert.equal(escapeCsvCell('Acme, Inc.'), '"Acme, Inc."');
  assert.equal(escapeCsvCell('Line "quoted"'), '"Line ""quoted"""');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+1-555-0100'), "'+1-555-0100");
  assert.equal(escapeCsvCell('-100'), "'-100");
  assert.equal(escapeCsvCell('@evil'), "'@evil");
  assert.equal(escapeCsvCell(null), '');
});

test('sanitizePdfText normalizes typography for PDF fonts', () => {
  assert.equal(sanitizePdfText('18–20 Aug · Hall 1 → Stand A1 — “Main”'), '18-20 Aug | Hall 1 -> Stand A1 -- "Main"');
  assert.equal(sanitizePdfText('  Multiple   spaces… '), 'Multiple spaces...');
});

test('slugifyExportName builds clean download filenames', () => {
  assert.equal(slugifyExportName('Public Exhibition Calendar — 2027!'), 'public-exhibition-calendar-2027');
  assert.equal(slugifyExportName('   '), 'kapt-report');
});

test('buildViewCsvContent formats single flat table cleanly without extra headers', () => {
  const payload: ViewExportPayload = {
    title: 'Exhibitions',
    filename: 'exhibitions',
    columns: ['Name', 'City'],
    rows: [
      ['Nairobi Expo', 'Nairobi'],
      ['Dubai Summit, 2027', 'Dubai'],
    ],
  };

  const csv = buildViewCsvContent(payload);
  assert.equal(csv, 'Name,City\nNairobi Expo,Nairobi\n"Dubai Summit, 2027",Dubai');
  assert.equal(countExportRows(payload), 2);
});

test('buildViewCsvContent includes KPI summary and multiple sections', () => {
  const payload: ViewExportPayload = {
    title: 'Exhibitor Overview',
    subtitle: 'Acme Corp · Stand B12',
    filename: 'overview',
    summary: [
      { label: 'Readiness', value: '80%' },
      { label: 'Committed', value: '$12,000' },
    ],
    sections: [
      {
        title: 'Tasks',
        columns: ['Task', 'Status'],
        rows: [['Confirm floorplan', 'Completed']],
      },
      {
        title: 'Expenses',
        columns: ['Item', 'Amount'],
        rows: [['Exhibition space', 8000]],
      },
    ],
  };

  const csv = buildViewCsvContent(payload);
  assert.match(csv, /^Report,Exhibitor Overview/m);
  assert.match(csv, /^Scope,Acme Corp · Stand B12/m);
  assert.match(csv, /^Readiness,80%/m);
  assert.match(csv, /^Tasks$/m);
  assert.match(csv, /^Confirm floorplan,Completed/m);
  assert.match(csv, /^Expenses$/m);
  assert.equal(normalizeExportSections(payload).length, 2);
  assert.equal(countExportRows(payload), 2);
});

test('buildViewPdfDocument generates valid PDF binary with landscape orientation for wide tables', () => {
  const widePayload: ViewExportPayload = {
    title: 'Public Exhibition Calendar',
    subtitle: 'Kenya · Sorted by date',
    filename: 'public-calendar',
    summary: [
      { label: 'Matching exhibitions', value: '2' },
      { label: 'Verified partners', value: '1' },
    ],
    columns: ['Exhibition', 'Industry', 'Start', 'End', 'City', 'Country', 'Status'],
    rows: [
      ['KAPT Africa Tech Expo', 'Technology', '2027-04-14', '2027-04-16', 'Nairobi', 'Kenya', 'Live'],
      ['East Africa Build Show', 'Construction', '2027-06-01', '2027-06-03', 'Mombasa', 'Kenya', 'Upcoming'],
    ],
  };

  const built = buildViewPdfDocument(widePayload);
  assert.equal(built.filename, 'public-calendar.pdf');
  assert.equal(built.rowCount, 2);
  assert.ok(built.pageCount >= 1);

  const bytes = new Uint8Array(built.doc.output('arraybuffer'));
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');

  const size = built.doc.internal.pageSize;
  assert.ok(size.getWidth() > size.getHeight(), 'Wide 7-column report should auto-select landscape orientation');
});

test('formatExportToastMeta formats report progress and metadata across CSV, PDF, and ZIP', () => {
  const pdfMeta = formatExportToastMeta({
    format: 'pdf',
    title: 'PDF report downloaded',
    filename: 'public-calendar.pdf',
    pageCount: 2,
    rowCount: 14,
  });
  assert.equal(pdfMeta.formatLabel, 'PDF');
  assert.equal(pdfMeta.summaryText, 'PDF · 2 pages · 14 records');
  assert.equal(pdfMeta.progress, 100);
  assert.equal(formatProgressPercent(pdfMeta.progress), '100%');

  const zipMeta = formatExportToastMeta({
    format: 'zip',
    title: 'Exhibition ZIP archive downloaded',
    filename: 'kapt-export.zip',
    fileCount: 6,
    progress: 140,
  });
  assert.equal(zipMeta.summaryText, 'ZIP · 6 files');
  assert.equal(zipMeta.progress, 100);

  const csvMeta = formatExportToastMeta({
    format: 'csv',
    title: 'CSV report downloaded',
    filename: 'exhibitions.csv',
    rowCount: 1,
    progress: -10,
  });
  assert.equal(csvMeta.summaryText, 'CSV · 1 record');
  assert.equal(csvMeta.progress, 0);
});

test('emitReportExportToast forwards payloads to the registered Sonner toast handler', () => {
  const received: ReportExportToastPayload[] = [];
  registerReportExportHandler((payload) => received.push(payload));

  try {
    emitReportExportToast({
      format: 'pdf',
      title: 'PDF report downloaded',
      filename: 'roi-report.pdf',
      pageCount: 3,
      rowCount: 18,
    });
    assert.equal(received.length, 1);
    assert.equal(received[0].filename, 'roi-report.pdf');
    assert.equal(received[0].pageCount, 3);
  } finally {
    registerReportExportHandler(null);
  }

  emitReportExportToast({
    format: 'csv',
    title: 'CSV report downloaded',
    filename: 'ignored.csv',
  });
  assert.equal(received.length, 1);
});

test('getCurrentViewExport returns null when the active view has not opted into export', () => {
  assert.equal(getCurrentViewExport(), null);
});
