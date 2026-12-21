import { GlassPopover, GlassPopoverTrigger, GlassPopoverContent, GlassPopoverTitle, GlassPopoverDescription } from '../../vendor/liquid-glass/glass-popover'
import { GlassActionButton } from '../../vendor/liquid-glass/glass-action-button'
import { useGlass } from '@/design-system/Glass'
import React, { useState } from 'react';
import { Download, FileJson, FileSpreadsheet, FileText } from 'lucide-react';
import { Button as UiButton } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  countExportRows,
  exportViewAsCsv,
  exportViewAsJson,
  exportViewAsPdf,
  getCurrentViewExport,
  useHasCurrentViewExport,
  ViewExportPayload,
} from '../utils/viewExport';
import { formatPlural } from '../utils/format';

export function ViewExportMenu() {
  const glass = useGlass()
  const hasExport = useHasCurrentViewExport();
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<ViewExportPayload | null>(null);

  if (!hasExport) return null;

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setSnapshot(getCurrentViewExport());
    }
    setOpen(nextOpen);
  };

  const activePayload = snapshot ?? getCurrentViewExport();
  if (!activePayload) return null;

  const rowCount = countExportRows(activePayload);
  const summaryCount = activePayload.summary?.length ?? 0;

  const handleExportCsv = () => {
    const payload = getCurrentViewExport();
    if (!payload) throw new Error('Export unavailable');
    exportViewAsCsv(payload);
    if (!glass) setOpen(false);
  };

  const handleExportPdf = () => {
    const payload = getCurrentViewExport();
    if (!payload) throw new Error('Export unavailable');
    exportViewAsPdf(payload);
    if (!glass) setOpen(false);
  };

  const handleExportJson = () => {
    const payload = getCurrentViewExport();
    if (!payload) throw new Error('Export unavailable');
    exportViewAsJson(payload);
    if (!glass) setOpen(false);
  };

  if (glass) return (
    <GlassPopover open={open} onOpenChange={handleOpenChange}>
      <GlassPopoverTrigger aria-label="Export current view">
        <Download size={18} aria-hidden="true" /><span className="hidden sm:inline">Export</span>
      </GlassPopoverTrigger>
      <GlassPopoverContent over="edge" className="max-w-[92vw]">
        <GlassPopoverTitle>{activePayload.title}</GlassPopoverTitle>
        <GlassPopoverDescription>
          {formatPlural(rowCount, 'row')}
          {summaryCount > 0 ? ` · ${formatPlural(summaryCount, 'metric')}` : ''}
          {activePayload.subtitle ? ` · ${activePayload.subtitle}` : ''}
        </GlassPopoverDescription>
        <div className="flex flex-col items-start gap-2 pt-2">
          <GlassActionButton icon={<FileSpreadsheet size={16}/>} onAction={handleExportCsv}
            pendingLabel="Preparing CSV" successLabel="CSV exported" errorLabel="Retry CSV" resetAfter={1600}>Export as CSV</GlassActionButton>
          {activePayload.jsonRecords && (
            <GlassActionButton icon={<FileJson size={16}/>} onAction={handleExportJson}
              pendingLabel="Preparing JSON" successLabel="JSON exported" errorLabel="Retry JSON" resetAfter={1600}>Export as JSON</GlassActionButton>
          )}
          <GlassActionButton icon={<FileText size={16}/>} onAction={handleExportPdf}
            pendingLabel="Preparing PDF" successLabel="PDF prepared" errorLabel="Retry PDF" resetAfter={1600}>Export PDF report</GlassActionButton>
        </div>
      </GlassPopoverContent>
    </GlassPopover>
  )

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <UiButton
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Export current view"
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Download size={18} aria-hidden="true" />
          <span className="hidden sm:inline">Export</span>
        </UiButton>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,300px)] rounded-xl border border-border bg-card p-3 space-y-2">
        <div className="px-2 py-1 border-b border-border/60 space-y-1">
          <div className="text-sm font-semibold text-foreground truncate">
            {activePayload.title}
          </div>
          <div className="text-xs text-muted-foreground">
            {formatPlural(rowCount, 'row')}
            {summaryCount > 0 ? ` · ${formatPlural(summaryCount, 'metric')}` : ''}
            {activePayload.subtitle ? ` · ${activePayload.subtitle}` : ''}
          </div>
        </div>

        <div className="space-y-1">
          <UiButton
            type="button"
            variant="ghost"
            onClick={handleExportCsv}
            className="w-full min-h-11 justify-start gap-2 rounded-lg px-3 text-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileSpreadsheet className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
            <span className="flex-1 text-left">Export as CSV</span>
            <span className="text-xs font-mono text-subtle">.csv</span>
          </UiButton>

          {activePayload.jsonRecords && (
            <UiButton
              type="button"
              variant="ghost"
              onClick={handleExportJson}
              className="w-full min-h-11 justify-start gap-2 rounded-lg px-3 text-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <FileJson className="h-4 w-4 text-foreground shrink-0" aria-hidden="true" />
              <span className="flex-1 text-left">Export as JSON</span>
              <span className="text-xs font-mono text-subtle">.json</span>
            </UiButton>
          )}

          <UiButton
            type="button"
            variant="ghost"
            onClick={handleExportPdf}
            className="w-full min-h-11 justify-start gap-2 rounded-lg px-3 text-sm font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileText className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
            <span className="flex-1 text-left">Export PDF report</span>
            <span className="text-xs font-mono text-subtle">.pdf</span>
          </UiButton>
        </div>
      </PopoverContent>
    </Popover>
  );
}
