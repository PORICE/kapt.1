import React, { useMemo, useState } from 'react';
import { tenantSlug } from '../tenant/tenantProfile';
import { AnimatePresence, m as motion } from 'motion/react';
import {
  Cell,
  Funnel,
  FunnelChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { ArrowRight, ChevronDown, ChevronUp, Download, Filter } from 'lucide-react';
import {
  Appointment,
  normalizeLeadPriorityTag,
  WorkspaceLead,
} from '../firebase/phase4Service';
import { formatNumber } from '../utils/format';
import { useMotionPreference } from './motion/useMotionPreference';
import {
  Button,
  CardHeader,
  SurfaceCard,
} from '../design-system/components/Primitives';
import { notify } from '../design-system/components/Feedback';

interface FunnelStageDatum {
  key: 'captured' | 'qualified' | 'highIntent' | 'followUp' | 'meeting';
  name: string;
  count: number;
  plotValue: number;
  overallRate: number;
  stepRate: number;
  detail: string;
  fill: string;
}

const FUNNEL_COLORS = [
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-1)',
  'var(--ds-accent)',
  'var(--ds-success)',
] as const;

function FunnelTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: FunnelStageDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="kapt-badge-in rounded-xl border border-border bg-card p-4 shadow-lg text-xs space-y-2">
      <div className="font-semibold text-foreground">{item.name}</div>
      <div className="grid grid-cols-2 gap-2 tabular-nums">
        <span className="text-muted-foreground">Count</span>
        <span className="text-right font-semibold text-foreground">{formatNumber(item.count)}</span>
        <span className="text-muted-foreground">Step conversion</span>
        <span className="text-right font-semibold text-foreground">{item.stepRate}%</span>
        <span className="text-muted-foreground">Of initial scans</span>
        <span className="text-right font-semibold text-foreground">{item.overallRate}%</span>
      </div>
      <div className="text-muted-foreground pt-2 border-t border-border/60">
        {item.detail}
      </div>
    </div>
  );
}

export function LeadConversionFunnelWidget({
  leads,
  appointments = [],
  companyName = 'exhibitor',
  onSelectStage,
}: {
  leads: WorkspaceLead[];
  appointments?: Appointment[];
  companyName?: string;
  onSelectStage?: (stageKey: FunnelStageDatum['key']) => void;
}) {
  const reduced = useMotionPreference();
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredStageKey, setHoveredStageKey] = useState<FunnelStageDatum['key'] | null>(null);

  const funnel = useMemo(() => {
    const capturedCount = leads.length;
    const qrCount = leads.filter(
      (l) => l.source === 'Stand QR code' || l.source === 'Public exhibitor page'
    ).length;
    const qualifiedCount = leads.filter(
      (l) => l.rating === 'Warm' || l.rating === 'Hot'
    ).length;
    const highIntentCount = leads.filter(
      (l) =>
        l.rating === 'Hot' || normalizeLeadPriorityTag(l.priorityTag) === 'VIP'
    ).length;
    const followUpCount = leads.filter((l) => Boolean(l.followUpDate)).length;
    const confirmedAppointments = appointments.filter(
      (apt) => apt.status !== 'Cancelled'
    );
    const completedMeetings = confirmedAppointments.filter(
      (apt) => apt.status === 'Completed' || apt.status === 'Checked in'
    ).length;
    const bookedLeadFallback = leads.filter(
      (l) => l.source === 'Appointment booking'
    ).length;
    const meetingCount =
      confirmedAppointments.length > 0
        ? confirmedAppointments.length
        : bookedLeadFallback;

    const base = Math.max(capturedCount, meetingCount, 1);
    const rawStages: Omit<FunnelStageDatum, 'plotValue' | 'overallRate' | 'stepRate' | 'fill'>[] = [
      {
        key: 'captured',
        name: 'Initial scans & leads',
        count: capturedCount,
        detail: `${formatNumber(qrCount)} QR/public scans · ${formatNumber(Math.max(0, capturedCount - qrCount))} manual/other`,
      },
      {
        key: 'qualified',
        name: 'Qualified (Warm/Hot)',
        count: qualifiedCount,
        detail: 'Moved beyond initial Cold scan status',
      },
      {
        key: 'highIntent',
        name: 'High intent (Hot/VIP)',
        count: highIntentCount,
        detail: 'Flagged as Hot priority or VIP visitor',
      },
      {
        key: 'followUp',
        name: 'Follow-up scheduled',
        count: followUpCount,
        detail: 'Has an assigned reminder or callback date',
      },
      {
        key: 'meeting',
        name: 'Confirmed meetings',
        count: meetingCount,
        detail:
          confirmedAppointments.length > 0
            ? `${formatNumber(completedMeetings)} checked in or completed`
            : 'From appointment booking source leads',
      },
    ];

    const data: FunnelStageDatum[] = rawStages.map((stage, index) => {
      const prevCount = index === 0 ? base : Math.max(rawStages[index - 1].count, 1);
      const plotValue = stage.count === 0 ? Math.max(0.5, base * 0.04) : stage.count;
      return {
        ...stage,
        plotValue,
        overallRate: capturedCount > 0 ? Math.round((stage.count / capturedCount) * 100) : 0,
        stepRate:
          index === 0
            ? 100
            : rawStages[index - 1].count > 0
            ? Math.round((stage.count / prevCount) * 100)
            : 0,
        fill: FUNNEL_COLORS[index % FUNNEL_COLORS.length],
      };
    });

    const scanToMeetingRate =
      capturedCount > 0 ? Math.round((meetingCount / capturedCount) * 100) : 0;

    return {
      data,
      capturedCount,
      meetingCount,
      scanToMeetingRate,
    };
  }, [leads, appointments]);

  const hoveredStage = useMemo(
    () =>
      hoveredStageKey
        ? funnel.data.find((stage) => stage.key === hoveredStageKey) ?? null
        : null,
    [funnel.data, hoveredStageKey]
  );

  const handleExportFunnelCsv = () => {
    const headers = ['Stage Key', 'Conversion Stage', 'Visitor Count', 'Step Conversion Rate (%)', 'Overall Conversion Rate (%)', 'Description'];
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '').replace(/\r?\n/g, ' ');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const rows = funnel.data.map((stage) =>
      [
        stage.key,
        stage.name,
        stage.count,
        stage.stepRate,
        stage.overallRate,
        stage.detail,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'exhibitor';
    const filename = `${tenantSlug()}-conversion-funnel-${slug}.csv`;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify.success('Funnel CSV downloaded', `${filename} · ${funnel.data.length} conversion stages exported.`);
  };

  if (leads.length === 0 && appointments.length === 0) return null;

  return (
    <SurfaceCard padding="p-4" className="space-y-4">
      <CardHeader
        title="Conversion funnel"
        subtitle={`${formatNumber(funnel.capturedCount)} scans & leads → ${formatNumber(funnel.meetingCount)} confirmed meeting${funnel.meetingCount === 1 ? '' : 's'} (${funnel.scanToMeetingRate}% end-to-end).`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-label="Export visitor conversion stage counts as CSV"
              onClick={handleExportFunnelCsv}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((prev) => !prev)}
            >
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              {collapsed ? 'Show funnel' : 'Hide'}
              {collapsed ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </Button>
          </div>
        }
      />

      {!collapsed && (
        <div className="kapt-filter-panel-in space-y-4">
          <div
            className="h-56 w-full min-w-0"
            onMouseLeave={() => setHoveredStageKey(null)}
          >
            <ResponsiveContainer width="100%" height="100%">
              <FunnelChart margin={{ top: 8, right: 120, bottom: 8, left: 12 }}>
                <Tooltip content={<FunnelTooltipContent />} />
                <Funnel
                  dataKey="plotValue"
                  data={funnel.data}
                  isAnimationActive={!reduced}
                  animationDuration={120}
                  onMouseEnter={(entry) => {
                    const payload = entry?.payload as FunnelStageDatum | undefined;
                    if (payload) setHoveredStageKey(payload.key);
                  }}
                  onMouseLeave={() => setHoveredStageKey(null)}
                  onClick={(entry) => {
                    const payload = entry?.payload as FunnelStageDatum | undefined;
                    if (payload && onSelectStage) {
                      onSelectStage(payload.key);
                    }
                  }}
                >
                  {funnel.data.map((stage) => {
                    const isHovered = hoveredStageKey === stage.key;
                    const hasHover = hoveredStageKey !== null;
                    return (
                      <Cell
                        key={stage.key}
                        fill={stage.fill}
                        fillOpacity={
                          isHovered
                            ? 1
                            : hasHover
                            ? 0.34
                            : stage.count === 0
                            ? 0.25
                            : 0.92
                        }
                        stroke={isHovered ? 'var(--ds-ink)' : 'var(--ds-surface)'}
                        strokeWidth={isHovered ? 2.5 : 2}
                        data-active={isHovered ? 'true' : undefined}
                        className={`kapt-funnel-cell ${onSelectStage ? 'cursor-pointer' : ''}`}
                      />
                    );
                  })}
                  <LabelList
                    position="right"
                    dataKey="name"
                    fill="var(--ds-ink)"
                    fontSize={12}
                    stroke="none"
                  />
                  <LabelList
                    position="center"
                    dataKey="count"
                    fill="#ffffff"
                    fontSize={12}
                    fontWeight={600}
                    stroke="none"
                    formatter={(value: unknown) => {
                      const num = typeof value === 'number' ? value : Number(value);
                      return Number.isFinite(num) && num >= 1 ? formatNumber(num) : '0';
                    }}
                  />
                </Funnel>
              </FunnelChart>
            </ResponsiveContainer>
          </div>

          <motion.div
            layout={!reduced}
            transition={{
              layout: reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 },
            }}
            className={`rounded-xl border px-4 py-2 min-h-11 flex items-center justify-between gap-2 transition-colors duration-150 ${
              hoveredStage
                ? 'border-foreground/40 bg-secondary'
                : 'border-border bg-secondary/40'
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              {hoveredStage ? (
                <motion.div
                  key={hoveredStage.key}
                  initial={reduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap items-center justify-between gap-2 w-full text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-semibold text-foreground">{hoveredStage.name}</span>
                    <span className="text-muted-foreground">{hoveredStage.detail}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 tabular-nums shrink-0">
                    <span className="font-semibold text-foreground">
                      {formatNumber(hoveredStage.count)}
                    </span>
                    <span className="text-muted-foreground">
                      {hoveredStage.stepRate}% step · {hoveredStage.overallRate}% total
                    </span>
                    {onSelectStage && (
                      <ArrowRight className="w-3.5 h-3.5 text-foreground" aria-hidden="true" />
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.p
                  key="idle"
                  initial={reduced ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="text-xs text-muted-foreground"
                >
                  Hover any funnel stage or chip below to highlight conversion drop-off and filter your pipeline.
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>

          <div
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60"
            role="group"
            aria-label="Conversion funnel stages"
            onMouseLeave={() => setHoveredStageKey(null)}
          >
            {funnel.data.map((stage) => {
              const isHighlighted = hoveredStageKey === stage.key;
              return (
                <button
                  key={stage.key}
                  type="button"
                  data-highlighted={isHighlighted ? 'true' : undefined}
                  onMouseEnter={() => setHoveredStageKey(stage.key)}
                  onFocus={() => setHoveredStageKey(stage.key)}
                  onBlur={() => setHoveredStageKey((prev) => (prev === stage.key ? null : prev))}
                  onClick={() => onSelectStage?.(stage.key)}
                  className={`kapt-chip-transition inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isHighlighted
                      ? 'border-foreground bg-foreground text-background scale-[1.03]'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  <span>{stage.name}</span>
                  <span className={isHighlighted ? 'font-semibold text-background' : 'font-semibold text-foreground'}>
                    {formatNumber(stage.count)} ({stage.overallRate}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </SurfaceCard>
  );
}
