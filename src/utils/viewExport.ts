import { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { emitReportExportToast } from './exportNotification';
import { getTenantProfile, tenantSlug } from '../tenant/tenantProfile';

export interface ViewExportSummaryItem {
  label: string;
  value: string;
}

export interface ViewExportSection {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

export interface ViewExportPayload {
  title: string;
  subtitle?: string;
  filename: string;
  summary?: ViewExportSummaryItem[];
  columns?: string[];
  rows?: (string | number)[][];
  sections?: ViewExportSection[];
  jsonRecords?: Record<string, unknown>[];
  onDownload?: (format: 'csv' | 'json' | 'pdf', rowCount: number) => void;
}

interface ExportSourceEntry {
  id: number;
  priority: number;
  getPayload: () => ViewExportPayload | null;
}

let nextSourceId = 1;
const registeredSources = new Set<ExportSourceEntry>();
const exportSourceListeners = new Set<() => void>();

function notifyExportSourceListeners() {
  for (const listener of exportSourceListeners) {
    listener();
  }
}

/**
 * Registers the currently mounted view's live exportable report or table data.
 * Views that do not call `useExportSource` (or pass `active = false`) are not
 * downloadable from global export controls.
 */
export function useExportSource(
  getPayload: () => ViewExportPayload | null,
  priority = 2,
  active = true
) {
  const getterRef = useRef(getPayload);
  getterRef.current = getPayload;

  useEffect(() => {
    if (!active) {
      notifyExportSourceListeners();
      return;
    }
    const entry: ExportSourceEntry = {
      id: nextSourceId++,
      priority,
      getPayload: () => getterRef.current(),
    };
    registeredSources.add(entry);
    notifyExportSourceListeners();
    return () => {
      registeredSources.delete(entry);
      notifyExportSourceListeners();
    };
  }, [priority, active]);
}

export function slugifyExportName(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `${tenantSlug()}-report`;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function sanitizePdfText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u2022|\u00B7/g, '|')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countExportRows(payload: ViewExportPayload): number {
  const flatCount = payload.rows?.length ?? 0;
  const sectionCount = (payload.sections ?? []).reduce(
    (sum, sec) => sum + sec.rows.length,
    0
  );
  return flatCount + sectionCount;
}

export function normalizeExportSections(payload: ViewExportPayload): ViewExportSection[] {
  const sections: ViewExportSection[] = [];
  if (payload.columns && payload.columns.length > 0 && payload.rows) {
    sections.push({
      title: payload.title,
      columns: payload.columns,
      rows: payload.rows,
    });
  }
  if (payload.sections && payload.sections.length > 0) {
    for (const sec of payload.sections) {
      if (sec.columns.length > 0) sections.push(sec);
    }
  }
  return sections;
}

export function getCurrentViewExport(): ViewExportPayload | null {
  const candidates: { entry: ExportSourceEntry; payload: ViewExportPayload }[] = [];
  for (const entry of registeredSources) {
    try {
      const payload = entry.getPayload();
      if (payload) candidates.push({ entry, payload });
    } catch {
      /* ignore transient unmount reads */
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => {
      if (b.entry.priority !== a.entry.priority) return b.entry.priority - a.entry.priority;
      return b.entry.id - a.entry.id;
    });
    return candidates[0].payload;
  }

  return null;
}

export function useHasCurrentViewExport(): boolean {
  const [hasExport, setHasExport] = useState<boolean>(() => getCurrentViewExport() !== null);

  useEffect(() => {
    const sync = () => {
      const next = getCurrentViewExport() !== null;
      setHasExport((prev) => (prev === next ? prev : next));
    };
    sync();
    exportSourceListeners.add(sync);
    return () => {
      exportSourceListeners.delete(sync);
    };
  }, []);

  return hasExport;
}

export function buildViewCsvContent(payload: ViewExportPayload): string {
  const sections = normalizeExportSections(payload);
  const lines: string[] = [];

  const isSingleFlatTable =
    Boolean(payload.columns && payload.rows) &&
    (!payload.sections || payload.sections.length === 0) &&
    (!payload.summary || payload.summary.length === 0);

  if (isSingleFlatTable && payload.columns && payload.rows) {
    lines.push(payload.columns.map(escapeCsvCell).join(','));
    for (const row of payload.rows) {
      lines.push(row.map(escapeCsvCell).join(','));
    }
    return lines.join('\n');
  }

  lines.push(['Report', payload.title].map(escapeCsvCell).join(','));
  if (payload.subtitle) {
    lines.push(['Scope', payload.subtitle].map(escapeCsvCell).join(','));
  }
  lines.push(['Exported At', new Date().toISOString()].map(escapeCsvCell).join(','));

  if (payload.summary && payload.summary.length > 0) {
    lines.push('');
    lines.push(['Metric', 'Value'].map(escapeCsvCell).join(','));
    for (const item of payload.summary) {
      lines.push([item.label, item.value].map(escapeCsvCell).join(','));
    }
  }

  for (const section of sections) {
    lines.push('');
    if (sections.length > 1 || (payload.summary && payload.summary.length > 0)) {
      lines.push([section.title].map(escapeCsvCell).join(','));
    }
    lines.push(section.columns.map(escapeCsvCell).join(','));
    for (const row of section.rows) {
      lines.push(row.map(escapeCsvCell).join(','));
    }
  }

  return lines.join('\n');
}

function triggerBlobDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportViewAsCsv(payload: ViewExportPayload): {
  filename: string;
  rowCount: number;
} {
  const csv = `\uFEFF${buildViewCsvContent(payload)}`;
  const filename = `${slugifyExportName(payload.filename || payload.title)}.csv`;
  const rowCount = countExportRows(payload);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(filename, blob);
  payload.onDownload?.('csv', rowCount);
  emitReportExportToast({
    format: 'csv',
    title: 'CSV report downloaded',
    filename,
    rowCount,
  });
  return { filename, rowCount };
}

export function exportViewAsJson(payload: ViewExportPayload): {
  filename: string;
  rowCount: number;
} {
  const records: Record<string, unknown>[] =
    payload.jsonRecords ??
    (payload.columns && payload.rows
      ? payload.rows.map((row) =>
          Object.fromEntries(payload.columns!.map((col, idx) => [col, row[idx] ?? null]))
        )
      : []);
  const rowCount = payload.jsonRecords ? payload.jsonRecords.length : countExportRows(payload);
  const archive = {
    title: payload.title,
    ...(payload.subtitle ? { scope: payload.subtitle } : {}),
    exportedAt: new Date().toISOString(),
    ...(payload.summary && payload.summary.length > 0 ? { summary: payload.summary } : {}),
    totalRecords: rowCount,
    records,
  };
  const filename = `${slugifyExportName(payload.filename || payload.title)}.json`;
  const blob = new Blob([JSON.stringify(archive, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerBlobDownload(filename, blob);
  payload.onDownload?.('json', rowCount);
  emitReportExportToast({
    format: 'json',
    title: 'JSON archive downloaded',
    filename,
    rowCount,
  });
  return { filename, rowCount };
}

export function buildViewPdfDocument(payload: ViewExportPayload): {
  doc: jsPDF;
  filename: string;
  rowCount: number;
  pageCount: number;
} {
  const sections = normalizeExportSections(payload);
  const maxCols = Math.max(0, ...sections.map((s) => s.columns.length));
  const orientation = maxCols >= 6 ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation,
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;
  const generatedLabel = sanitizePdfText(
    `Generated ${new Date().toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })}`
  );

  const tenant = getTenantProfile();
  const color = (value: string, fallback: [number, number, number]) => {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
    return match ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)] as [number, number, number] : fallback;
  };
  const [headerR, headerG, headerB] = color(tenant.colors.primary, [18, 18, 18]);
  const [accentR, accentG, accentB] = color(tenant.colors.accent, [36, 85, 238]);

  // Header band uses the tenant primary and accent colors.
  doc.setFillColor(headerR, headerG, headerB);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setFillColor(accentR, accentG, accentB);
  doc.rect(0, 84, pageWidth, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(249, 249, 246);
  doc.text((sanitizePdfText(tenant.name).toUpperCase() + ' REPORT').slice(0, 80), marginX, 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(189, 189, 184);
  doc.text(generatedLabel, pageWidth - marginX, 28, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(250, 249, 246);
  const safeTitle = sanitizePdfText(payload.title);
  doc.text(safeTitle, marginX, 54, { maxWidth: contentWidth });

  if (payload.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(214, 214, 209);
    doc.text(sanitizePdfText(payload.subtitle), marginX, 72, { maxWidth: contentWidth });
  }

  let cursorY = 108;

  // Optional KPI summary strip
  if (payload.summary && payload.summary.length > 0) {
    const items = payload.summary;
    const colsPerRow = Math.min(items.length, orientation === 'landscape' ? 4 : 3);
    const gap = 10;
    const boxWidth = (contentWidth - gap * (colsPerRow - 1)) / colsPerRow;
    const boxHeight = 46;

    for (let i = 0; i < items.length; i += colsPerRow) {
      const rowItems = items.slice(i, i + colsPerRow);
      if (cursorY + boxHeight > pageHeight - 50) {
        doc.addPage();
        cursorY = 44;
      }

      rowItems.forEach((item, colIdx) => {
        const x = marginX + colIdx * (boxWidth + gap);
        doc.setFillColor(246, 246, 246);
        doc.setDrawColor(232, 232, 230);
        doc.roundedRect(x, cursorY, boxWidth, boxHeight, 6, 6, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(96, 96, 93);
        doc.text(sanitizePdfText(item.label), x + 10, cursorY + 16, {
          maxWidth: boxWidth - 20,
        });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(28, 27, 24);
        doc.text(sanitizePdfText(item.value), x + 10, cursorY + 34, {
          maxWidth: boxWidth - 20,
        });
      });

      cursorY += boxHeight + gap;
    }

    cursorY += 8;
  }

  // Data sections
  if (sections.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(96, 96, 93);
    doc.text(
      'No tabular records are present in the current filtered view.',
      marginX,
      cursorY + 12
    );
  } else {
    for (let idx = 0; idx < sections.length; idx++) {
      const section = sections[idx];
      if (cursorY > pageHeight - 90) {
        doc.addPage();
        cursorY = 44;
      }

      if (sections.length > 1 || (payload.summary && payload.summary.length > 0)) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11.5);
        doc.setTextColor(28, 27, 24);
        doc.text(sanitizePdfText(section.title), marginX, cursorY);
        cursorY += 10;
      }

      const bodyRows =
        section.rows.length > 0
          ? section.rows.map((row) => row.map((cell) => sanitizePdfText(cell)))
          : [['No matching records in this view', ...section.columns.slice(1).map(() => '')]];

      autoTable(doc, {
        startY: cursorY,
        margin: { left: marginX, right: marginX, bottom: 48 },
        head: [section.columns.map((c) => sanitizePdfText(c))],
        body: bodyRows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: { top: 6, right: 8, bottom: 6, left: 8 },
          textColor: [28, 27, 24],
          lineColor: [232, 232, 230],
          lineWidth: 0.5,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [246, 246, 246],
          textColor: [28, 27, 24],
          fontStyle: 'bold',
          lineColor: [232, 232, 230],
          lineWidth: 0.75,
        },
        alternateRowStyles: {
          fillColor: [252, 252, 251],
        },
      });

      const finalY =
        (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursorY + 40;
      cursorY = finalY + 22;
    }
  }

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(232, 232, 230);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 115, 112);
    doc.text(sanitizePdfText(`${tenant.wordmark} | ${tenant.tagline}`), marginX, pageHeight - 22);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 22, {
      align: 'right',
    });
  }

  const filename = `${slugifyExportName(payload.filename || payload.title)}.pdf`;
  return {
    doc,
    filename,
    rowCount: countExportRows(payload),
    pageCount: totalPages,
  };
}

export function exportViewAsPdf(payload: ViewExportPayload): {
  filename: string;
  rowCount: number;
  pageCount: number;
} {
  const built = buildViewPdfDocument(payload);
  built.doc.save(built.filename);
  payload.onDownload?.('pdf', built.rowCount);
  emitReportExportToast({
    format: 'pdf',
    title: 'PDF report downloaded',
    filename: built.filename,
    rowCount: built.rowCount,
    pageCount: built.pageCount,
  });
  return {
    filename: built.filename,
    rowCount: built.rowCount,
    pageCount: built.pageCount,
  };
}
