import React from 'react';
import { Archive, CheckCircle2, FileJson, FileSpreadsheet, FileText, X } from 'lucide-react';
import {
  ExportFormat,
  formatExportToastMeta,
  formatProgressPercent,
  ReportExportToastPayload,
} from '../utils/exportNotification';

function ExportFormatIcon({ format }: { format: ExportFormat }) {
  if (format === 'csv') {
    return <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />;
  }
  if (format === 'json') {
    return <FileJson className="h-4 w-4" aria-hidden="true" />;
  }
  if (format === 'zip') {
    return <Archive className="h-4 w-4" aria-hidden="true" />;
  }
  return <FileText className="h-4 w-4" aria-hidden="true" />;
}

export function ExportToast({
  payload,
  onDismiss,
}: {
  payload: ReportExportToastPayload;
  onDismiss: () => void;
}) {
  const meta = formatExportToastMeta(payload);
  const progressLabel = formatProgressPercent(meta.progress);

  return (
    <div
      role="status"
      aria-live="polite"
      className="group relative w-full overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-lg"
    >
      <div className="p-3 space-y-2">
        <div className="flex items-start gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-soft text-success">
            <ExportFormatIcon format={payload.format} />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-sm font-semibold leading-snug text-foreground truncate">
              {payload.title}
            </div>
            <div className="text-xs text-muted-foreground tabular-nums truncate">
              {payload.filename}
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss export notification"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
            <span className="text-subtle truncate">{meta.summaryText}</span>
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {progressLabel}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={`${payload.title} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={meta.progress}
            className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
          >
            <div className="kapt-export-progress h-full w-full rounded-full bg-success" />
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="kapt-toast-timer h-0.5 w-full bg-primary/35"
      />
    </div>
  );
}
