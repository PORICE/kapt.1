import React, { useMemo, useState } from 'react';
import {
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bar3D } from '@/components/ui/chart';
import { BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import { LEAD_SECTOR_TAG_PRESETS, WorkspaceLead } from '../firebase/phase4Service';
import { formatMoney, formatNumber } from '../utils/format';
import {
  Button,
  CardHeader,
  SegmentedTabs,
  SurfaceCard,
} from '../design-system/components/Primitives';

interface SectorDatum {
  sector: string;
  count: number;
  captureRate: number;
  hotCount: number;
  hotRate: number;
  pipelineValue: number;
  isUntagged: boolean;
  fill: string;
}

type MetricMode = 'share' | 'hotRate';

const SECTOR_LABEL_MAP = new Map(
  LEAD_SECTOR_TAG_PRESETS.map((preset) => [preset.label.toLowerCase(), preset.label])
);

const CHART_SERIES_COLORS = [
  'var(--chart-1)',
  'var(--ds-accent)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-2)',
  'var(--chart-5)',
];

function SectorTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: SectorDatum }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-lg text-xs space-y-2">
      <div className="font-semibold text-foreground">{item.sector}</div>
      <div className="grid grid-cols-2 gap-2 tabular-nums">
        <span className="text-muted-foreground">Captured visitors</span>
        <span className="text-right font-semibold text-foreground">{formatNumber(item.count)}</span>
        <span className="text-muted-foreground">Capture share</span>
        <span className="text-right font-semibold text-foreground">{item.captureRate}%</span>
        <span className="text-muted-foreground">Hot leads</span>
        <span className="text-right font-semibold text-foreground">
          {formatNumber(item.hotCount)} ({item.hotRate}%)
        </span>
        <span className="text-muted-foreground">Pipeline value</span>
        <span className="text-right font-semibold text-foreground">
          {formatMoney(item.pipelineValue)}
        </span>
      </div>
    </div>
  );
}

export function LeadSectorAnalyticsWidget({
  leads,
  selectedTagFilters,
  onToggleSectorFilter,
}: {
  leads: WorkspaceLead[];
  selectedTagFilters: string[];
  onToggleSectorFilter: (sectorLabel: string) => void;
}) {
  const [metricMode, setMetricMode] = useState<MetricMode>('share');
  const [collapsed, setCollapsed] = useState(false);

  const analytics = useMemo(() => {
    const total = leads.length;
    if (total === 0) {
      return {
        data: [] as SectorDatum[],
        taggedLeadCount: 0,
        taggedRate: 0,
        taggedSectorCount: 0,
      };
    }

    const buckets = new Map<
      string,
      { count: number; hotCount: number; pipelineValue: number; isUntagged: boolean }
    >();
    let taggedLeadCount = 0;

    for (const lead of leads) {
      const matchedSectors = new Set<string>();
      for (const tag of lead.tags ?? []) {
        const canonical = SECTOR_LABEL_MAP.get(tag.label.toLowerCase());
        if (canonical) matchedSectors.add(canonical);
      }

      if (matchedSectors.size > 0) {
        taggedLeadCount += 1;
        for (const sector of matchedSectors) {
          const prev = buckets.get(sector) ?? {
            count: 0,
            hotCount: 0,
            pipelineValue: 0,
            isUntagged: false,
          };
          prev.count += 1;
          if (lead.rating === 'Hot') prev.hotCount += 1;
          prev.pipelineValue += lead.estimatedValue || 0;
          buckets.set(sector, prev);
        }
      } else {
        const key = 'Untagged / Other';
        const prev = buckets.get(key) ?? {
          count: 0,
          hotCount: 0,
          pipelineValue: 0,
          isUntagged: true,
        };
        prev.count += 1;
        if (lead.rating === 'Hot') prev.hotCount += 1;
        prev.pipelineValue += lead.estimatedValue || 0;
        buckets.set(key, prev);
      }
    }

    const sortedEntries = Array.from(buckets.entries()).sort((a, b) => {
      if (a[1].isUntagged !== b[1].isUntagged) return a[1].isUntagged ? 1 : -1;
      return b[1].count - a[1].count || a[0].localeCompare(b[0]);
    });

    const data: SectorDatum[] = sortedEntries.map(([sector, stats], index) => ({
      sector,
      count: stats.count,
      captureRate: Math.round((stats.count / total) * 100),
      hotCount: stats.hotCount,
      hotRate: stats.count > 0 ? Math.round((stats.hotCount / stats.count) * 100) : 0,
      pipelineValue: stats.pipelineValue,
      isUntagged: stats.isUntagged,
      fill: stats.isUntagged
        ? 'var(--chart-2)'
        : CHART_SERIES_COLORS[index % CHART_SERIES_COLORS.length],
    }));

    return {
      data,
      taggedLeadCount,
      taggedRate: Math.round((taggedLeadCount / total) * 100),
      taggedSectorCount: data.filter((d) => !d.isUntagged).length,
    };
  }, [leads]);

  if (leads.length === 0 || analytics.data.length === 0) return null;

  const activeDataKey = metricMode === 'share' ? 'captureRate' : 'hotRate';
  const topSector = analytics.data.find((d) => !d.isUntagged) ?? analytics.data[0];

  return (
    <SurfaceCard padding="p-4" className="space-y-4">
      <CardHeader
        title="Capture rate by industry sector"
        subtitle={
          analytics.taggedSectorCount > 0
            ? `${formatNumber(analytics.taggedLeadCount)} of ${formatNumber(leads.length)} leads tagged (${analytics.taggedRate}%) across ${formatNumber(analytics.taggedSectorCount)} sector${analytics.taggedSectorCount === 1 ? '' : 's'} · top: ${topSector.sector} (${topSector.captureRate}%).`
            : 'Tag leads with industry sectors to track visitor capture share by vertical.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {!collapsed && (
              <SegmentedTabs
                value={metricMode}
                onChange={(next) => setMetricMode(next as MetricMode)}
                options={[
                  { value: 'share', label: 'Capture share' },
                  { value: 'hotRate', label: 'Hot rate' },
                ]}
              />
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((prev) => !prev)}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              {collapsed ? 'Show chart' : 'Hide'}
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
          <div className="h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.data}
                layout="vertical"
                margin={{ top: 4, right: 20, bottom: 4, left: 8 }}
                barCategoryGap="24%"
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="var(--ds-line)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(value: number) => `${value}%`}
                  tick={{ fill: 'var(--ds-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--ds-line)' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="sector"
                  width={136}
                  tick={{ fill: 'var(--ds-ink)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--ds-panel)', opacity: 0.65 }}
                  content={<SectorTooltipContent />}
                />
                <Bar3D
                  dataKey={activeDataKey}
                  radius={[0, 6, 6, 0]}
                  maxBarSize={26}
                  isAnimationActive={true}
                  animationDuration={280}
                  onClick={(entry) => {
                    const payload = entry?.payload as SectorDatum | undefined;
                    if (payload && !payload.isUntagged) {
                      onToggleSectorFilter(payload.sector);
                    }
                  }}
                >
                  {analytics.data.map((datum) => {
                    const isActive =
                      !datum.isUntagged &&
                      selectedTagFilters.some(
                        (f) => f.toLowerCase() === datum.sector.toLowerCase()
                      );
                    const hasSectorSelection = analytics.data.some(
                      (d) =>
                        !d.isUntagged &&
                        selectedTagFilters.some(
                          (f) => f.toLowerCase() === d.sector.toLowerCase()
                        )
                    );
                    return (
                      <Cell
                        key={datum.sector}
                        fill={datum.fill}
                        fillOpacity={hasSectorSelection && !isActive ? 0.35 : 1}
                        className={datum.isUntagged ? undefined : 'cursor-pointer'}
                      />
                    );
                  })}
                </Bar3D>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60"
            role="group"
            aria-label="Filter pipeline by industry sector"
          >
            {analytics.data.map((datum) => {
              const isActive =
                !datum.isUntagged &&
                selectedTagFilters.some(
                  (f) => f.toLowerCase() === datum.sector.toLowerCase()
                );
              const rateValue =
                metricMode === 'share' ? `${datum.captureRate}%` : `${datum.hotRate}% hot`;
              if (datum.isUntagged) {
                return (
                  <span
                    key={datum.sector}
                    className="inline-flex items-center gap-2 px-2 py-1 rounded-md border border-border bg-secondary text-xs text-muted-foreground tabular-nums"
                  >
                    <span>{datum.sector}</span>
                    <span className="font-medium text-foreground">
                      {formatNumber(datum.count)} ({rateValue})
                    </span>
                  </span>
                );
              }
              return (
                <button
                  key={datum.sector}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onToggleSectorFilter(datum.sector)}
                  className={`kapt-chip-transition inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isActive
                      ? 'border-foreground bg-foreground text-background font-medium'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  <span>{datum.sector}</span>
                  <span className="font-medium">
                    {formatNumber(datum.count)} ({rateValue})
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
