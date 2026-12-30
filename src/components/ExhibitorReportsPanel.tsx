import { useAuth } from '../firebase/authContext';
import { getTenantProfile, tenantSlug } from '../tenant/tenantProfile';
import type { ExportFormat } from '../utils/exportNotification';
import { AmountInput } from '@/components/AmountInput';
import { CountUp } from '@/components/motion/CountUp';
import { Button as UiButton } from '@/components/ui/button';
import { dashboardDesign } from '../design-system/rollout';
import './exhibitor-reports.css';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Lock,
  Printer,
  QrCode,
} from 'lucide-react';
import { appendAuditLog, type ExhibitorWorkspace } from '../firebase/kaptService';
import {
  ExhibitionBranding,
  WorkspaceDocument,
  WorkspaceExpense,
} from '../firebase/phase2Service';
import {
  Appointment,
  EngagementStat,
  subscribeEngagementStatsForWorkspace,
  WorkspaceLead,
} from '../firebase/phase4Service';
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
  EmptyState,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  PulseActivityChart,
  PulseBreakdownCard,
} from '../design-system/components/DataViz';
import { formatMoney, formatNumber, formatPercent, formatPlural } from '../utils/format';
import { exportViewAsCsv, exportViewAsPdf, useExportSource, ViewExportPayload } from '../utils/viewExport';
import { notify } from '../design-system/components/Feedback';
import { slotInstant, venueZone } from '../utils/venueTime';
import { useDraft } from './useDraft';

export function ExhibitorReportsPanel({
  workspace,
  exhibition,
  plannedBudget,
  expenses,
  leads,
  appointments,
  documents,
  onNavigateTab,
}: {
  workspace: ExhibitorWorkspace;
  exhibition: ExhibitionBranding | null;
  plannedBudget: number;
  expenses: WorkspaceExpense[];
  leads: WorkspaceLead[];
  appointments: Appointment[];
  documents: WorkspaceDocument[];
  onNavigateTab?: (tab: 'overview' | 'tasks' | 'budget' | 'orders' | 'exclusives' | 'builders' | 'leads' | 'reports' | 'team' | 'documents' | 'announcements') => void;
}) {
  const { user, isSuperAdmin } = useAuth();
  const [profitTouched, setProfitTouched] = useState(false);
  const profitDraft = useDraft(`roi-profit.${user?.uid || 'anon'}.${workspace.id}`, { amount: '' });
  const [grossProfitInput, setGrossProfitInput] = profitDraft.field('amount');
  const [confirmClearProfit, setConfirmClearProfit] = useState(false);
  const [engagementStat, setEngagementStat] = useState<EngagementStat | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid || !workspace.id) return;
    return subscribeEngagementStatsForWorkspace({
      workspaceId: workspace.id,
      onData: setEngagementStat,
    });
  }, [user?.uid, workspace.id]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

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

  const slaWatch = useMemo(() => {
    const tz = venueZone(exhibition);
    const todayIso = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(nowMs));

    const overdueFollowUps = leads.filter(
      (l) => Boolean(l.followUpDate && l.followUpDate < todayIso)
    ).length;
    const unscheduledHotLeads = leads.filter(
      (l) => l.rating === 'Hot' && (!l.followUpDate || !l.assignedTo?.trim())
    ).length;

    let overdueMeetings = 0;
    for (const apt of appointments) {
      if (apt.status === 'Completed' || apt.status === 'Cancelled') continue;
      let startMs: number | null = apt.startsAt ? Date.parse(apt.startsAt) : NaN;
      if (!Number.isFinite(startMs)) {
        const zone = apt.timeZone || tz;
        const instant = zone ? slotInstant(apt.slotDate, apt.slotTime, zone) : null;
        startMs = instant ? instant.getTime() : Date.parse(`${apt.slotDate}T${apt.slotTime.padStart(5, '0')}:00`);
      }
      if (!Number.isFinite(startMs)) continue;
      const durationMs = Math.max(15, apt.durationMinutes || 30) * 60_000;
      if (apt.status === 'Checked in') {
        if (nowMs > startMs + durationMs + 15 * 60_000) overdueMeetings += 1;
      } else if (nowMs > startMs + 10 * 60_000) {
        overdueMeetings += 1;
      }
    }

    const pendingActuals = expenses.filter(
      (e) => e.committedAmount > 0 && e.actualAmount === 0
    ).length;
    const pendingDocuments = documents.filter(
      (d) => d.approvalStatus !== 'Approved'
    ).length;
    const missingProfitInput = leads.length > 0 && attributedGrossProfit === null;
    const overdueCount = overdueFollowUps + overdueMeetings;
    const pendingCount = unscheduledHotLeads + pendingActuals + pendingDocuments + (missingProfitInput ? 1 : 0);

    return {
      overdueFollowUps,
      unscheduledHotLeads,
      overdueMeetings,
      pendingActuals,
      pendingDocuments,
      missingProfitInput,
      overdueCount,
      pendingCount,
      totalItems: overdueCount + pendingCount,
    };
  }, [leads, appointments, expenses, documents, exhibition, attributedGrossProfit, nowMs]);

  const dailyPoints = metrics.dailySeries.map(d => ({ label: d.day.slice(5), count: d.count }));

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
    filename: `${tenantSlug()}-roi-report-${slug}`,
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
          e.source === 'kapt_order' ? `${getTenantProfile().name} synced` : 'Manual',
        ]),
      },
    ],
  });

  useExportSource(buildReportExportPayload, 3);

  const current = dashboardDesign === 'current';
  const [view, setView] = useState<'Performance' | 'ROI' | 'Downloads'>('Performance');
  const reportStatus = (
    <>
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
                {windowInfo.phase === 'reporting' && windowInfo.daysRemainingToExpire <= 2 && (
                  <SemanticStatus
                    tone="danger"
                    label={`Urgent · ${formatPlural(Math.max(0, windowInfo.daysRemainingToExpire), 'day')} to archive lock`}
                  />
                )}
    </>
  );
  const checks = (
    <>
            {engagementStat && engagementStat.qrScansCount > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm shrink-0">
                <QrCode className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                <span className="text-muted-foreground">Scan-to-lead rate:</span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatPercent(Math.min(100, (metrics.totalLeads / engagementStat.qrScansCount) * 100), 1)}
                </span>
              </div>
            )}
          {slaWatch.totalItems > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {slaWatch.overdueFollowUps > 0 && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => onNavigateTab?.('leads')}
                >
                  Overdue lead follow-ups ({slaWatch.overdueFollowUps})
                </Button>
              )}
              {slaWatch.overdueMeetings > 0 && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => onNavigateTab?.('leads')}
                >
                  Unclosed stand meetings ({slaWatch.overdueMeetings})
                </Button>
              )}
              {slaWatch.unscheduledHotLeads > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateTab?.('leads')}
                >
                  Hot leads missing owner/date ({slaWatch.unscheduledHotLeads})
                </Button>
              )}
              {slaWatch.pendingActuals > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateTab?.('budget')}
                >
                  Expenses awaiting actuals ({slaWatch.pendingActuals})
                </Button>
              )}
              {slaWatch.pendingDocuments > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigateTab?.('documents')}
                >
                  Documents pending approval ({slaWatch.pendingDocuments})
                </Button>
              )}
              {slaWatch.missingProfitInput && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (current) setView('ROI');
                    requestAnimationFrame(() => document.getElementById('rep-gross-profit')?.focus());
                  }}
                >
                  Enter attributed gross profit
                </Button>
              )}
            </div>
          )}
    </>
  );
  return (
    <div className={current ? 'report-board' : 'space-y-6'} data-view={view}>
      {current && (
        <>
          <div className="report-toolbar">
            <div role="group" aria-label="Report view">
              {(['Performance', 'ROI', 'Downloads'] as const).map(name => (
                <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)}>
                  {name}
                </button>
              ))}
            </div>
            {reportStatus}
          </div>
          {(windowInfo.isReadOnly || windowInfo.phase === 'reporting') && <p>{windowInfo.detail}</p>}
        </>
      )}
      <SurfaceCard padding="p-4" className="report-actions">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {current ? <h2>Exhibition report</h2> : (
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
                {reportStatus}
                {slaWatch.overdueCount > 0 && (
                  <SemanticStatus tone="danger" label={`${slaWatch.overdueCount} overdue SLA`} />
                )}
                {slaWatch.pendingCount > 0 && (
                  <SemanticStatus tone="warning" label={`${slaWatch.pendingCount} pending reconciliation`} />
                )}
              </div>
              <p className="text-sm text-muted-foreground">{windowInfo.detail}</p>
            </div>
          </div>
          )}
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

      {/* Report Readiness, QR Funnel & Operational SLA Watch */}
      {current ? (
        <details className="report-checks">
          <summary>
            Report checks
            <span>{slaWatch.totalItems ? `${slaWatch.totalItems} open` : 'Ready'}</span>
            {slaWatch.overdueCount > 0 && <SemanticStatus tone="danger" label={`${slaWatch.overdueCount} overdue`} />}
            {engagementStat && <small>{formatNumber(engagementStat.qrScansCount)} QR scans · {formatNumber(engagementStat.uniqueVisitorsCount)} visitors</small>}
          </summary>
          <div className="space-y-4">
            <p>{windowInfo.detail}</p>
            {checks}
          </div>
        </details>
      ) : (
        <>
      {(slaWatch.totalItems > 0 || engagementStat) && (
        <SurfaceCard padding="p-4" className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-2">
              {slaWatch.overdueCount > 0 ? (
                <AlertTriangle className="w-5 h-5 text-danger mt-1 shrink-0" aria-hidden="true" />
              ) : slaWatch.totalItems > 0 ? (
                <Clock className="w-5 h-5 text-warning mt-1 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-success mt-1 shrink-0" aria-hidden="true" />
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Report readiness &amp; live operational SLA watch
                  </h3>
                  {slaWatch.overdueCount > 0 ? (
                    <SemanticStatus tone="danger" label={`${slaWatch.overdueCount} overdue`} />
                  ) : slaWatch.totalItems > 0 ? (
                    <SemanticStatus tone="warning" label={`${slaWatch.totalItems} open before export`} />
                  ) : (
                    <SemanticStatus tone="success" label="Ready for final export" />
                  )}
                  {engagementStat && (
                    <SemanticStatus
                      tone="info"
                      label={`${formatNumber(engagementStat.qrScansCount)} QR scans · ${formatNumber(engagementStat.uniqueVisitorsCount)} visitors`}
                    />
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {slaWatch.totalItems > 0
                    ? 'Resolve overdue follow-ups, unclosed stand meetings, or pending invoice actuals so your final ROI figures stay accurate.'
                    : 'All follow-ups, stand meetings, and expenditure actuals are reconciled for final reporting.'}
                </p>
              </div>
            </div>

          </div>
          {checks}
        </SurfaceCard>
      )}
        </>
      )}

      <div className={current ? 'report-stats' : 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4'}>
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

        <SurfaceCard className="report-cost" padding="p-4">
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

        <SurfaceCard className="report-cost" padding="p-4">
          <div className="text-sm text-muted-foreground">Cost per lead</div>
          <div className="font-display text-xl font-semibold tabular-nums text-foreground mt-2 break-words">
            <CountUp>{formatMoney(metrics.costPerLead)}</CountUp>
          </div>
          <div className="text-sm text-subtle mt-1 tabular-nums">
            Spend ÷ {formatPlural(metrics.totalLeads, 'lead')}
          </div>
        </SurfaceCard>
      </div>
      <div className={current ? 'report-trends' : 'contents'}>
      {/* Charts Row: Daily Lead Generation & Lead Qualification (§16.2) */}
      {metrics.totalLeads === 0 ? (
        <SurfaceCard padding="p-6">
          <EmptyState
            icon={<QrCode aria-hidden="true" />}
            title="No stand leads recorded yet"
            description="Daily lead capture and qualification breakdowns will populate automatically as visitors scan your stand QR plaque, book meetings, or get logged on site."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {onNavigateTab && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigateTab('leads')}
                  >
                    Open Connect &amp; Leads
                  </Button>
                )}
                {onNavigateTab && expenses.length === 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onNavigateTab('budget')}
                  >
                    Record stand budget
                  </Button>
                )}
              </div>
            }
          />
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6">
            <PulseActivityChart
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
              columns={dailyPoints}
            />
          </div>

          <div className="lg:col-span-6">
            <PulseBreakdownCard
              title="Lead qualification breakdown"
              heroAmount={formatPercent(metrics.qualificationRate)}
              deltaLabel={`${formatNumber(metrics.qualifiedLeads)} of ${formatNumber(metrics.totalLeads)} qualified`}
              rows={[
                {
                  label: 'Hot leads',
                  amountLabel: `${formatNumber(metrics.hotLeads)}`,
                  percent: metrics.totalLeads ? (metrics.hotLeads / metrics.totalLeads) * 100 : 0,
                },
                {
                  label: 'Warm leads',
                  amountLabel: `${formatNumber(metrics.warmLeads)}`,
                  percent: metrics.totalLeads ? (metrics.warmLeads / metrics.totalLeads) * 100 : 0,
                },
                {
                  label: 'Cold leads',
                  amountLabel: `${formatNumber(metrics.coldLeads)}`,
                  percent: metrics.totalLeads ? (metrics.coldLeads / metrics.totalLeads) * 100 : 0,
                },
              ]}
            />
          </div>
        </div>
      )}
      </div>
      <div className={current ? 'report-bottom' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'}>
        <SurfaceCard className="report-roi lg:col-span-7 space-y-4">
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
            {grossProfitInput && !confirmClearProfit && (
              <Button variant="ghost" size="sm" onClick={() => setConfirmClearProfit(true)}>
                Clear
              </Button>
            )}
          </div>

          {confirmClearProfit && grossProfitInput && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning-soft p-4"
            >
              <span className="text-sm font-medium text-warning">
                Clear the entered attributed gross profit ({formatMoney(attributedGrossProfit ?? 0)})? Realised ROI will revert to pending.
              </span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmClearProfit(false)}
                >
                  Keep figure
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setGrossProfitInput('');
                    setProfitTouched(false);
                    setConfirmClearProfit(false);
                  }}
                >
                  Confirm clear
                </Button>
              </div>
            </div>
          )}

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

        <SurfaceCard className="report-files lg:col-span-5 space-y-4">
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
                const filename = `${tenantSlug()}-report-${slug}.html`;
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
                const filename = `${tenantSlug()}-leads-${slug}.csv`;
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
                const filename = `${tenantSlug()}-appointments-${slug}.csv`;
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
                const filename = `${tenantSlug()}-expenses-${slug}.csv`;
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
              className="w-full p-4 rounded-lg border border-transparent kapt-main-action text-primary-foreground hover:brightness-105 transition-colors flex items-center justify-between text-left cursor-pointer"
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
