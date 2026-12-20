import { useAuth } from '../firebase/authContext';
import type { ExportFormat } from '../utils/exportNotification';
import {AmountInput} from '@/components/AmountInput'
import { CountUp } from '@/components/motion/CountUp'
import { Button as UiButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input';
import React, { useMemo, useState } from 'react';
import {
  Archive,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Lock,
  Printer,
} from 'lucide-react';
import { appendAuditLog, type ExhibitorWorkspace } from '../firebase/kaptService';
import {
  ExhibitionBranding,
  WorkspaceDocument,
  WorkspaceExpense,
} from '../firebase/phase2Service';
import { Appointment, WorkspaceLead } from '../firebase/phase4Service';
import {
  buildAppointmentsCsvString,
  buildExhibitorHtmlReport,
  buildExpensesCsvString,
  buildLeadsCsvString,
  computePostExhibitionWindow,
  computeWorkspaceRoiReport,
  downloadConsolidatedExhibitionZip,
  downloadTextFile,
} from '../firebase/phase5Service';
import {
  Button,
  CardHeader,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  DotMatrixActivityChart,
  HatchedBreakdownCard,
} from '../design-system/components/DataViz';
import { formatMoney, formatNumber, formatPercent, formatPlural } from '../utils/format';
import { exportViewAsCsv, exportViewAsPdf, useExportSource, ViewExportPayload } from '../utils/viewExport';
import { notify } from '../design-system/components/Feedback';

export function ExhibitorReportsPanel({
  workspace,
  exhibition,
  plannedBudget,
  expenses,
  leads,
  appointments,
  documents,
}: {
  workspace: ExhibitorWorkspace;
  exhibition: ExhibitionBranding | null;
  plannedBudget: number;
  expenses: WorkspaceExpense[];
  leads: WorkspaceLead[];
  appointments: Appointment[];
  documents: WorkspaceDocument[];
}) {
  const { user, isSuperAdmin } = useAuth();
  const [profitTouched,setProfitTouched]=useState(false)
  const [grossProfitInput, setGrossProfitInput] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const attributedGrossProfit = useMemo(() => {
    const cleaned = grossProfitInput.trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }, [grossProfitInput]);

  const metrics = useMemo(
    () =>
      computeWorkspaceRoiReport({
        plannedBudget,
        expenses,
        leads,
        appointments,
        attributedGrossProfit,
      }),
    [plannedBudget, expenses, leads, appointments, attributedGrossProfit]
  );

  const windowInfo = useMemo(
    () =>
      computePostExhibitionWindow({
        startDate: exhibition?.startDate,
        endDate: exhibition?.endDate,
        exhibitionStatus: exhibition?.status,
        licenceStatus: workspace.licenceStatus,
      }),
    [exhibition?.startDate, exhibition?.endDate, exhibition?.status, workspace.licenceStatus]
  );

  const dotColumns = useMemo(() => {
    if (metrics.dailySeries.length === 0) {
      return [
        { label: 'Day 1', count: 0, dots: 1 },
        { label: 'Day 2', count: 0, dots: 1 },
        { label: 'Day 3', count: 0, dots: 1 },
      ];
    }
    const maxCount = Math.max(...metrics.dailySeries.map((d) => d.count), 1);
    return metrics.dailySeries.map((d, idx) => ({
      label: d.day.slice(5),
      count: d.count,
      dots: Math.max(1, Math.min(6, Math.round((d.count / maxCount) * 6))),
      isPeak: d.count === maxCount && (idx === 0 || metrics.dailySeries.length > 0),
    }));
  }, [metrics.dailySeries]);

  const slug = `${workspace.companyName}-${workspace.exhibitionName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 48);

  const notifyExport = (label: string) => {
    setExportNotice(label);
    setTimeout(() => setExportNotice(null), 3500);
  };

  function recordExport(report: string, format: ExportFormat | 'print', rowCount?: number) {
    if (!user || (user.uid !== workspace.ownerUid && !isSuperAdmin)) return;
    const details = ['Reports', report, format.toUpperCase()];
    if (rowCount !== undefined) details.push(formatPlural(rowCount, 'record'));
    void appendAuditLog({
      actorUid: user.uid,
      actorName: user.displayName || 'Workspace member',
      action: format === 'print' ? 'Report print requested' : 'Report export initiated',
      targetType: 'workspace',
      targetId: workspace.id,
      details: details.join(' · '),
    }).catch(() => notify.error(format === 'print'
      ? 'The print request could not be logged.'
      : 'Download started, but the audit entry could not be saved.'));
  }

  const buildReportExportPayload = (): ViewExportPayload => ({
    onDownload: (format, count) => recordExport('Performance and ROI', format, count),
    title: `Exhibition Performance & ROI — ${workspace.companyName}`,
    subtitle: `${workspace.exhibitionName} · Stand ${workspace.standNumber} · ${windowInfo.label}`,
    filename: `kapt-roi-report-${slug}`,
    summary: [
      { label: 'Total leads', value: formatNumber(metrics.totalLeads) },
      { label: 'Qualified leads', value: `${formatNumber(metrics.qualifiedLeads)} (${formatPercent(metrics.qualificationRate, 1)})` },
      { label: 'Appointments', value: `${formatNumber(metrics.totalAppointments)} (${formatNumber(metrics.completedMeetings)} completed)` },
      { label: 'Expenditure', value: formatMoney(metrics.exhibitionExpenditure) },
      { label: 'Estimated pipeline', value: formatMoney(metrics.pipelineValue) },
      { label: 'Realised ROI', value: metrics.realisedRoiPct === null ? 'Pending profit input' : formatPercent(metrics.realisedRoiPct, 1) },
    ],
    sections: [
      {
        title: 'Standard ROI metrics',
        columns: ['Metric', 'Value'],
        rows: [
          ['Total leads', metrics.totalLeads],
          ['Hot / Warm / Cold leads', `${metrics.hotLeads} / ${metrics.warmLeads} / ${metrics.coldLeads}`],
          ['Qualification rate', formatPercent(metrics.qualificationRate, 1)],
          ['Cost per lead', formatMoney(metrics.costPerLead)],
          ['Cost per qualified lead', formatMoney(metrics.costPerQualifiedLead)],
          ['Cost per completed meeting', formatMoney(metrics.costPerMeeting)],
          ['Planned budget cap', formatMoney(metrics.plannedBudget)],
          ['Actual expenditure', formatMoney(metrics.actualExpenditure)],
          ['Budget utilisation', formatPercent(metrics.budgetUtilisation, 1)],
          ['Attributed gross profit', attributedGrossProfit === null ? 'Not entered' : formatMoney(attributedGrossProfit)],
          ['Realised ROI', metrics.realisedRoiPct === null ? 'Awaiting sales profit' : formatPercent(metrics.realisedRoiPct, 1)],
        ],
      },
      {
        title: 'Expenditure ledger',
        columns: ['Item', 'Category', 'Estimated', 'Committed', 'Actual', 'Source'],
        rows: expenses.map((e) => [
          e.title,
          e.category,
          e.estimatedAmount,
          e.committedAmount,
          e.actualAmount,
          e.source === 'kapt_order' ? 'KAPT synced' : 'Manual',
        ]),
      },
    ],
  });

  useExportSource(buildReportExportPayload, 3);

  return (
    <div className="space-y-6">
      {/* Post-Exhibition Five-Day Reporting & Archive Banner (§16.5) */}
      <SurfaceCard padding="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-2">
            {windowInfo.isReadOnly ? (
              <Lock className="w-5 h-5 text-danger mt-1 shrink-0" />
            ) : (
              <Clock className="w-5 h-5 text-brand mt-1 shrink-0" />
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-semibold text-foreground">
                  Exhibition performance & ROI report
                </h2>
                <SemanticStatus
                  tone={
                    windowInfo.phase === 'expired'
                      ? 'danger'
                      : windowInfo.phase === 'reporting'
                      ? 'warning'
                      : windowInfo.phase === 'live'
                      ? 'success'
                      : 'info'
                  }
                  label={windowInfo.label}
                />
              </div>
              <p className="text-sm text-muted-foreground">{windowInfo.detail}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const res = exportViewAsCsv(buildReportExportPayload());
                notifyExport(`Downloaded ${res.filename} (CSV report).`);
              }}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                const res = exportViewAsPdf(buildReportExportPayload());
                notifyExport(`Downloaded ${res.filename} (${formatPlural(res.pageCount, 'page')}).`);
              }}
            >
              <FileText className="w-3.5 h-3.5" />
              Download PDF
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                recordExport('Performance and ROI', 'print');
                window.print();
              }}
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </Button>
          </div>
        </div>

        {exportNotice && (
          <div className="mt-4 text-sm font-medium text-success">{exportNotice}</div>
        )}
      </SurfaceCard>

      {/* Primary Performance KPI Strip (§16.2) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <SurfaceCard padding="p-4">
          <div className="text-sm text-muted-foreground">Total leads</div>
          <div className="font-display text-xl font-semibold tabular-nums text-foreground mt-2 break-words">
            <CountUp>{metrics.totalLeads}</CountUp>
          </div>
          <div className="text-sm text-subtle mt-1 tabular-nums">
            {metrics.hotLeads} Hot · {metrics.warmLeads} Warm
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-sm text-muted-foreground">Qualified leads</div>
          <div className="font-display text-xl font-semibold tabular-nums text-foreground mt-2 break-words">
            <CountUp>{formatNumber(metrics.qualifiedLeads)}</CountUp>
          </div>
          <div className="text-sm text-success font-medium mt-1 tabular-nums">
            {formatPercent(metrics.qualificationRate, 1)} qualification rate
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-sm text-muted-foreground">Appointments</div>
          <div className="font-display text-xl font-semibold tabular-nums text-foreground mt-2 break-words">
            <CountUp>{formatNumber(metrics.totalAppointments)}</CountUp>
          </div>
          <div className="text-sm text-subtle mt-1 tabular-nums">
            {formatNumber(metrics.completedMeetings)} checked in / done
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-sm text-muted-foreground">Expenditure</div>
          <div className="font-display text-xl font-semibold tabular-nums text-foreground mt-2 break-words">
            <CountUp>{formatMoney(metrics.exhibitionExpenditure)}</CountUp>
          </div>
          <div className="text-sm text-subtle mt-1 tabular-nums">
            Actual paid {formatMoney(metrics.actualExpenditure)}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-sm text-muted-foreground">Estimated pipeline</div>
          <div className="font-display text-xl font-semibold tabular-nums text-foreground mt-2 break-words">
            <CountUp>{formatMoney(metrics.pipelineValue)}</CountUp>
          </div>
          <div className="text-sm text-warning mt-1">
            Projected opportunity only
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-sm text-muted-foreground">Cost per lead</div>
          <div className="font-display text-xl font-semibold tabular-nums text-foreground mt-2 break-words">
            <CountUp>{formatMoney(metrics.costPerLead)}</CountUp>
          </div>
          <div className="text-sm text-subtle mt-1 tabular-nums">
            Spend ÷ {formatPlural(metrics.totalLeads, 'lead')}
          </div>
        </SurfaceCard>
      </div>

      {/* Charts Row: Daily Lead Generation & Lead Qualification (§16.2) */}
      {metrics.totalLeads === 0 ? (
        <SurfaceCard padding="p-6" className="text-center space-y-2">
          <div className="text-sm font-semibold text-foreground">
            Lead activity & qualification charts
          </div>
          <p className="text-sm text-muted-foreground">
            Daily capture and qualification breakdowns will appear here once your stand records its first lead.
          </p>
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6">
            <DotMatrixActivityChart
              title="Daily lead generation"
              heroValue={`${formatNumber(metrics.totalLeads)}`}
              comparisonText={`${formatPlural(metrics.dailySeries.length, 'active capture day')}`}
              peakLabel={
                metrics.dailySeries.length > 0
                  ? `Peak: ${
                      [...metrics.dailySeries].sort((a, b) => b.count - a.count)[0].day.slice(5)
                    }`
                  : 'No leads yet'
              }
              accent="emerald"
              columns={dotColumns}
            />
          </div>

          <div className="lg:col-span-6">
            <HatchedBreakdownCard
              title="Lead qualification breakdown"
              heroAmount={formatPercent(metrics.qualificationRate)}
              deltaLabel={`${formatNumber(metrics.qualifiedLeads)} of ${formatNumber(metrics.totalLeads)} qualified`}
              rows={[
                {
                  label: 'Hot leads',
                  amountLabel: `${formatNumber(metrics.hotLeads)}`,
                  percent: metrics.totalLeads ? (metrics.hotLeads / metrics.totalLeads) * 100 : 0,
                  hatchClass: 'kapt-hatch-emerald',
                },
                {
                  label: 'Warm leads',
                  amountLabel: `${formatNumber(metrics.warmLeads)}`,
                  percent: metrics.totalLeads ? (metrics.warmLeads / metrics.totalLeads) * 100 : 0,
                  hatchClass: 'kapt-hatch-amber',
                },
                {
                  label: 'Cold leads',
                  amountLabel: `${formatNumber(metrics.coldLeads)}`,
                  percent: metrics.totalLeads ? (metrics.coldLeads / metrics.totalLeads) * 100 : 0,
                  hatchClass: 'kapt-hatch-cobalt',
                },
              ]}
            />
          </div>
        </div>
      )}

      {/* Standard ROI Calculations & Individual CSV Downloads (§16.3 & §16.4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SurfaceCard className="lg:col-span-7 space-y-4">
          <CardHeader
            title="Standard exhibition ROI metrics"
            subtitle="Calculated from recorded expenditure, lead ratings, and checked-in/completed stand meetings."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 kapt-panel">
              <div className="text-muted-foreground">Cost per qualified lead</div>
              <div className="font-display text-xl font-semibold text-foreground tabular-nums mt-1">
                <CountUp>{formatMoney(metrics.costPerQualifiedLead)}</CountUp>
              </div>
              <div className="text-sm text-subtle mt-1">
                Expenditure ÷ {formatPlural(metrics.qualifiedLeads, 'qualified lead')}
              </div>
            </div>

            <div className="p-4 kapt-panel">
              <div className="text-muted-foreground">Cost per completed meeting</div>
              <div className="font-display text-xl font-semibold text-foreground tabular-nums mt-1">
                <CountUp>{formatMoney(metrics.costPerMeeting)}</CountUp>
              </div>
              <div className="text-sm text-subtle mt-1">
                Expenditure ÷ {formatPlural(metrics.completedMeetings, 'completed meeting')}
              </div>
            </div>

            <div className="p-4 kapt-panel">
              <div className="text-muted-foreground">Budget utilisation</div>
              <div className="font-display text-xl font-semibold text-foreground tabular-nums mt-1">
                <CountUp>{formatPercent(metrics.budgetUtilisation, 1)}</CountUp>
              </div>
              <div className="text-sm text-subtle mt-1">
                Actual {formatMoney(metrics.actualExpenditure)} ÷ {formatMoney(metrics.plannedBudget)} cap
              </div>
            </div>

            <div className="p-4 kapt-panel">
              <div className="text-muted-foreground">Realised ROI</div>
              <div
                className={`font-display text-xl font-semibold tabular-nums mt-1 ${
                  metrics.realisedRoiPct === null
                    ? 'text-subtle roi-pending'
                    : metrics.realisedRoiPct >= 0
                    ? 'text-success'
                    : 'text-danger'
                }`}
              >
                {metrics.realisedRoiPct === null
                  ? 'Awaiting sales profit'
                  : `${metrics.realisedRoiPct >= 0 ? '+' : ''}${formatPercent(metrics.realisedRoiPct, 1)}`}
              </div>
              <div className="text-sm text-subtle mt-1">
                (Gross profit − spend) ÷ spend × 100
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-secondary flex flex-col sm:flex-row sm:items-end gap-2">
            <div className="flex-1">
              <label
                htmlFor="rep-gross-profit"
                className="block text-sm font-medium text-muted-foreground mb-1"
              >
                Attributed gross profit from confirmed deals (USD)
              </label>
              <AmountInput
                id="rep-gross-profit"
                type="number"
                min={0}
                step="any"
                onBlur={()=>setProfitTouched(true)}
                aria-invalid={profitTouched && !!grossProfitInput && attributedGrossProfit===null}
                aria-describedby={profitTouched && grossProfitInput && attributedGrossProfit===null ? 'profit-error':undefined}
                value={grossProfitInput}
                onChange={(e) => setGrossProfitInput(e.target.value)}
                placeholder="Enter confirmed gross profit to compute Realised ROI"
                className="w-full h-9 px-4 rounded-lg border border-border bg-background font-mono text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {profitTouched && grossProfitInput && attributedGrossProfit===null && (
                <p id="profit-error" role="alert" className="mt-1 text-sm text-danger">Enter zero or a positive amount in USD.</p>
              )}
            </div>
            {grossProfitInput && (
              <Button variant="ghost" size="sm" onClick={() => setGrossProfitInput('')}>
                Clear
              </Button>
            )}
          </div>

          <div className="p-4 kapt-panel flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="w-4 h-4 text-foreground mt-1 shrink-0" />
            <span>
              <strong className="text-foreground">ROI disclosure:</strong> Estimated sales pipeline (
              {formatMoney(metrics.pipelineValue)}) reflects prospect opportunity estimates and is not
              realised revenue. Realised ROI is calculated only when confirmed attributed gross
              profit is entered above.
            </span>
          </div>
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-5 space-y-4">
          <CardHeader
            title="Exports & downloads"
            subtitle="Download the branded HTML report, individual CSV tables, or the consolidated ZIP archive."
          />

          <div className="space-y-2">
            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                const html = buildExhibitorHtmlReport({
                  workspace,
                  exhibition,
                  metrics,
                  expenses,
                  attributedGrossProfit,
                });
                const filename = `kapt-report-${slug}.html`;
                downloadTextFile(filename, html, 'text/html;charset=utf-8;');
                recordExport('Branded performance report', 'html', expenses.length);
                notify.reportExport({
                  format: 'html',
                  title: 'HTML performance report downloaded',
                  filename,
                  rowCount: expenses.length,
                });
                notifyExport('Downloaded branded HTML exhibition performance report.');
              }}
              className="w-full p-4 rounded-lg border border-border bg-card hover:bg-background transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-foreground" />
                <div>
                  <div className="text-sm font-medium text-foreground">Branded performance report (HTML)</div>
                  <div className="text-sm text-subtle">
                    Formatted ROI summary & expenditure overview
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-muted-foreground" />
            </UiButton>
            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                const filename = `kapt-leads-${slug}.csv`;
                downloadTextFile(filename, buildLeadsCsvString(leads));
                recordExport('Leads register', 'csv', leads.length);
                notify.reportExport({
                  format: 'csv',
                  title: 'Leads register CSV downloaded',
                  filename,
                  rowCount: leads.length,
                });
                notifyExport(`Exported ${formatPlural(leads.length, 'lead record')} to CSV.`);
              }}
              className="w-full p-4 rounded-lg border border-border bg-card hover:bg-background transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-success" />
                <div>
                  <div className="text-sm font-medium text-foreground">Leads register (CSV)</div>
                  <div className="text-sm text-subtle">
                    {formatPlural(leads.length, 'record')} with qualification & consent status
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-muted-foreground" />
            </UiButton>

            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                const filename = `kapt-appointments-${slug}.csv`;
                downloadTextFile(filename, buildAppointmentsCsvString(appointments));
                recordExport('Appointment history', 'csv', appointments.length);
                notify.reportExport({
                  format: 'csv',
                  title: 'Appointment history CSV downloaded',
                  filename,
                  rowCount: appointments.length,
                });
                notifyExport(`Exported ${formatPlural(appointments.length, 'appointment')} to CSV.`);
              }}
              className="w-full p-4 rounded-lg border border-border bg-card hover:bg-background transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-brand" />
                <div>
                  <div className="text-sm font-medium text-foreground">
                    Appointment history (CSV)
                  </div>
                  <div className="text-sm text-subtle">
                    {formatPlural(appointments.length, 'scheduled, checked-in & completed meeting')}
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-muted-foreground" />
            </UiButton>

            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                const filename = `kapt-expenses-${slug}.csv`;
                downloadTextFile(filename, buildExpensesCsvString(expenses));
                recordExport('Expense ledger', 'csv', expenses.length);
                notify.reportExport({
                  format: 'csv',
                  title: 'Expense ledger CSV downloaded',
                  filename,
                  rowCount: expenses.length,
                });
                notifyExport(`Exported ${formatPlural(expenses.length, 'expense item')} to CSV.`);
              }}
              className="w-full p-4 rounded-lg border border-border bg-card hover:bg-background transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-warning" />
                <div>
                  <div className="text-sm font-medium text-foreground">
                    Expense ledger (CSV)
                  </div>
                  <div className="text-sm text-subtle">
                    {formatPlural(expenses.length, 'line item')} across Exclusives, build & manual costs
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-muted-foreground" />
            </UiButton>

            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                downloadConsolidatedExhibitionZip({
                  workspace,
                  exhibition,
                  metrics,
                  leads,
                  appointments,
                  expenses,
                  documents,
                  attributedGrossProfit,
                });
                recordExport('Consolidated exhibition archive', 'zip');
                notifyExport('Generated consolidated exhibition ZIP archive.');
              }}
              className="w-full p-4 rounded-lg border border-primary bg-primary text-primary-foreground hover:brightness-105 transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-inverse" />
                <div>
                  <div className="text-sm font-medium">Full consolidated ZIP bundle</div>
                  <div className="text-sm text-inverse">
                    HTML report + Leads CSV + Appointments CSV + Expenses CSV + Manifest
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-inverse" />
            </UiButton>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
