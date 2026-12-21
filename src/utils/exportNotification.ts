import { formatNumber, formatPlural } from './format';

export type ExportFormat = 'csv' | 'json' | 'pdf' | 'html' | 'zip';

export interface ReportExportToastPayload {
  title: string;
  filename: string;
  format: ExportFormat;
  rowCount?: number;
  pageCount?: number;
  fileCount?: number;
  progress?: number;
  duration?: number;
}

export interface FormattedExportToastMeta {
  formatLabel: string;
  summaryText: string;
  progress: number;
}

export function formatExportToastMeta(
  payload: ReportExportToastPayload
): FormattedExportToastMeta {
  const formatLabel = payload.format.toUpperCase();
  const parts: string[] = [formatLabel];

  if (typeof payload.fileCount === 'number' && payload.fileCount > 0) {
    parts.push(formatPlural(payload.fileCount, 'file'));
  }

  if (payload.format === 'pdf' && typeof payload.pageCount === 'number' && payload.pageCount > 0) {
    parts.push(formatPlural(payload.pageCount, 'page'));
  }

  if (typeof payload.rowCount === 'number' && payload.rowCount >= 0) {
    parts.push(formatPlural(payload.rowCount, 'record'));
  }

  const rawProgress = payload.progress ?? 100;
  const clamped = Number.isFinite(rawProgress)
    ? Math.max(0, Math.min(100, Math.round(rawProgress)))
    : 100;

  return {
    formatLabel,
    summaryText: parts.join(' · '),
    progress: clamped,
  };
}

export function formatProgressPercent(progress: number): string {
  return `${formatNumber(Math.max(0, Math.min(100, Math.round(progress))))}%`;
}

type ReportExportHandler = (payload: ReportExportToastPayload) => void;

let registeredHandler: ReportExportHandler | null = null;

export function registerReportExportHandler(handler: ReportExportHandler | null): void {
  registeredHandler = handler;
}

type ExportAuditTarget = { targetType: 'exhibition' | 'workspace'; targetId: string };
type ExportActivity = {
  format: ExportFormat | 'ics';
  rowCount?: number;
  target?: ExportAuditTarget;
};

let exportAuditHandler: ((activity: ExportActivity) => void) | null = null;

export function registerExportAuditHandler(handler: ((activity: ExportActivity) => void) | null): void {
  exportAuditHandler = handler;
}

export function emitExportActivity(activity: ExportActivity): void {
  exportAuditHandler?.(activity);
}

export function emitReportExportToast(payload: ReportExportToastPayload, target?: ExportAuditTarget): void {
  registeredHandler?.(payload);
  emitExportActivity({ format: payload.format, rowCount: payload.rowCount, target });
}
