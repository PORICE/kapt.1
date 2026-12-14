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
import { ExhibitorWorkspace } from '../firebase/kaptService';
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

  return (
    <div className="space-y-6">
      {/* Post-Exhibition Five-Day Reporting & Archive Banner (§16.5) */}
      <SurfaceCard padding="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-2">
            {windowInfo.isReadOnly ? (
              <Lock className="w-5 h-5 text-[#B42318] mt-1 shrink-0" />
            ) : (
              <Clock className="w-5 h-5 text-[#2563EB] mt-1 shrink-0" />
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-[17px] font-semibold text-[#111315]">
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
              <p className="text-[13px] text-[#525866]">{windowInfo.detail}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                window.print();
              }}
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </Button>
          </div>
        </div>

        {exportNotice && (
          <div className="mt-4 text-[12px] font-medium text-[#15803D]">{exportNotice}</div>
        )}
      </SurfaceCard>

      {/* Primary Performance KPI Strip (§16.2) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Total leads</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{metrics.totalLeads}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1 tabular-nums">
            {metrics.hotLeads} Hot · {metrics.warmLeads} Warm
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Qualified leads</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatNumber(metrics.qualifiedLeads)}</CountUp>
          </div>
          <div className="text-[12px] text-[#15803D] font-medium mt-1 tabular-nums">
            {formatPercent(metrics.qualificationRate, 1)} qualification rate
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Appointments</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatNumber(metrics.totalAppointments)}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1 tabular-nums">
            {formatNumber(metrics.completedMeetings)} checked in / done
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Expenditure</div>
          <div className="font-display text-[24px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatMoney(metrics.exhibitionExpenditure)}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1 tabular-nums">
            Actual paid {formatMoney(metrics.actualExpenditure)}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Estimated pipeline</div>
          <div className="font-display text-[24px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatMoney(metrics.pipelineValue)}</CountUp>
          </div>
          <div className="text-[13px] text-[#B45309] mt-1">
            Projected opportunity only
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Cost per lead</div>
          <div className="font-display text-[24px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatMoney(metrics.costPerLead)}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1 tabular-nums">
            Spend ÷ {formatPlural(metrics.totalLeads, 'lead')}
          </div>
        </SurfaceCard>
      </div>

      {/* Charts Row: Daily Lead Generation & Lead Qualification (§16.2) */}
      {metrics.totalLeads === 0 ? (
        <SurfaceCard padding="p-6" className="text-center space-y-2">
          <div className="text-[14px] font-semibold text-[#111315]">
            Lead activity & qualification charts
          </div>
          <p className="text-[13px] text-[#525866]">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div className="p-4 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/70">
              <div className="text-[#525866]">Cost per qualified lead</div>
              <div className="font-display text-[20px] font-semibold text-[#111315] tabular-nums mt-1">
                <CountUp>{formatMoney(metrics.costPerQualifiedLead)}</CountUp>
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1">
                Expenditure ÷ {formatPlural(metrics.qualifiedLeads, 'qualified lead')}
              </div>
            </div>

            <div className="p-4 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/70">
              <div className="text-[#525866]">Cost per completed meeting</div>
              <div className="font-display text-[20px] font-semibold text-[#111315] tabular-nums mt-1">
                <CountUp>{formatMoney(metrics.costPerMeeting)}</CountUp>
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1">
                Expenditure ÷ {formatPlural(metrics.completedMeetings, 'completed meeting')}
              </div>
            </div>

            <div className="p-4 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/70">
              <div className="text-[#525866]">Budget utilisation</div>
              <div className="font-display text-[20px] font-semibold text-[#111315] tabular-nums mt-1">
                <CountUp>{formatPercent(metrics.budgetUtilisation, 1)}</CountUp>
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1">
                Actual {formatMoney(metrics.actualExpenditure)} ÷ {formatMoney(metrics.plannedBudget)} cap
              </div>
            </div>

            <div className="p-4 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/70">
              <div className="text-[#525866]">Realised ROI</div>
              <div
                className={`font-display text-[20px] font-semibold tabular-nums mt-1 ${
                  metrics.realisedRoiPct === null
                    ? 'text-[#5B6270]'
                    : metrics.realisedRoiPct >= 0
                    ? 'text-[#15803D]'
                    : 'text-[#B42318]'
                }`}
              >
                {metrics.realisedRoiPct === null
                  ? 'Awaiting sales profit'
                  : `${metrics.realisedRoiPct >= 0 ? '+' : ''}${formatPercent(metrics.realisedRoiPct, 1)}`}
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1">
                (Gross profit − spend) ÷ spend × 100
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#F2F4F7] flex flex-col sm:flex-row sm:items-end gap-2">
            <div className="flex-1">
              <label
                htmlFor="rep-gross-profit"
                className="block text-[13px] font-medium text-[#525866] mb-1"
              >
                Attributed gross profit from confirmed deals ($)
              </label>
              <Input
                id="rep-gross-profit"
                type="number"
                min={0}
                step={100}
                value={grossProfitInput}
                onChange={(e) => setGrossProfitInput(e.target.value)}
                placeholder="Enter confirmed gross profit to compute Realised ROI"
                className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
              />
            </div>
            {grossProfitInput && (
              <Button variant="ghost" size="sm" onClick={() => setGrossProfitInput('')}>
                Clear
              </Button>
            )}
          </div>

          <div className="p-4 rounded-[12px] bg-[#F6F7F9] flex items-start gap-2 text-[12px] text-[#525866]">
            <Info className="w-4 h-4 text-[#111315] mt-1 shrink-0" />
            <span>
              <strong className="text-[#111315]">ROI disclosure:</strong> Estimated sales pipeline (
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
                downloadTextFile(`kapt-report-${slug}.html`, html, 'text/html;charset=utf-8;');
                notifyExport('Downloaded branded HTML exhibition performance report.');
              }}
              className="w-full p-4 rounded-[12px] border border-[#E5E7EB] bg-white hover:bg-[#F6F7F9] transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#111315]" />
                <div>
                  <div className="text-[13px] font-medium text-[#111315]">Branded performance report (HTML)</div>
                  <div className="text-[12px] text-[#5B6270]">
                    Formatted ROI summary & expenditure overview
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#525866]" />
            </UiButton>
            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                downloadTextFile(`kapt-leads-${slug}.csv`, buildLeadsCsvString(leads));
                notifyExport(`Exported ${formatPlural(leads.length, 'lead record')} to CSV.`);
              }}
              className="w-full p-4 rounded-[12px] border border-[#E5E7EB] bg-white hover:bg-[#F6F7F9] transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#15803D]" />
                <div>
                  <div className="text-[13px] font-medium text-[#111315]">Leads register (CSV)</div>
                  <div className="text-[12px] text-[#5B6270]">
                    {formatPlural(leads.length, 'record')} with qualification & consent status
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#525866]" />
            </UiButton>

            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                downloadTextFile(
                  `kapt-appointments-${slug}.csv`,
                  buildAppointmentsCsvString(appointments)
                );
                notifyExport(`Exported ${formatPlural(appointments.length, 'appointment')} to CSV.`);
              }}
              className="w-full p-4 rounded-[12px] border border-[#E5E7EB] bg-white hover:bg-[#F6F7F9] transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#2563EB]" />
                <div>
                  <div className="text-[13px] font-medium text-[#111315]">
                    Appointment history (CSV)
                  </div>
                  <div className="text-[12px] text-[#5B6270]">
                    {formatPlural(appointments.length, 'scheduled, checked-in & completed meeting')}
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#525866]" />
            </UiButton>

            <UiButton variant="plain" size="custom"
              type="button"
              onClick={() => {
                downloadTextFile(`kapt-expenses-${slug}.csv`, buildExpensesCsvString(expenses));
                notifyExport(`Exported ${formatPlural(expenses.length, 'expense item')} to CSV.`);
              }}
              className="w-full p-4 rounded-[12px] border border-[#E5E7EB] bg-white hover:bg-[#F6F7F9] transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#C96A09]" />
                <div>
                  <div className="text-[13px] font-medium text-[#111315]">
                    Expense ledger (CSV)
                  </div>
                  <div className="text-[12px] text-[#5B6270]">
                    {formatPlural(expenses.length, 'line item')} across Exclusives, build & manual costs
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#525866]" />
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
                notifyExport('Generated consolidated exhibition ZIP archive.');
              }}
              className="w-full p-4 rounded-[12px] border border-[#111315] bg-[#111315] text-white hover:bg-[#1E2125] transition-colors flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-white" />
                <div>
                  <div className="text-[13px] font-medium">Full consolidated ZIP bundle</div>
                  <div className="text-[12px] text-white/75">
                    HTML report + Leads CSV + Appointments CSV + Expenses CSV + Manifest
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-white" />
            </UiButton>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
