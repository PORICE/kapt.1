import { useSlide } from '@/components/motion/useSlide'
import { CountUp } from '@/components/motion/CountUp'
import { Button as UiButton } from '@/components/ui/button'
import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SurfaceCard } from './Primitives';
import { formatNumber, formatPercent } from '../../utils/format';

/**
 * Accessible chart primitives.
 *
 * Accessibility contract for every chart in this file:
 * - No detail is available only on hover. Pointer and keyboard users get the
 *   same information.
 * - Every chart exposes a text summary and a real data table (visually hidden
 *   until the reader asks for it, then visible) so screen-reader and
 *   low-vision users can read exact values.
 * - Interactive marks are real buttons: keyboard focusable, with a visible
 *   focus ring and an accessible name.
 */

export interface ChartDataTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
}

export interface ChartDataTableRow {
  [key: string]: string | number;
}

export function ChartDataTable({
  id,
  caption,
  columns,
  rows,
}: {
  id: string;
  caption: string;
  columns: ChartDataTableColumn[];
  rows: ChartDataTableRow[];
}) {
  const [expanded, setExpanded] = useState(false);
  const tableId = `${id}-data-table`;

  return (
    <div className="mt-3">
      <UiButton variant="outline" size="sm"
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        aria-controls={tableId}
      >
        {expanded ? 'Hide data table' : 'Show data table'}
        <span className="sr-only"> for {caption}</span>
      </UiButton>

      <div id={tableId} className={expanded ? 'mt-2 overflow-x-auto' : 'sr-only'}>
        <table className="w-full border-collapse text-left text-[13px]">
          <caption className="pb-2 text-left text-[13px] font-medium text-[#525866]">{caption}</caption>
          <thead>
            <tr className="border-b border-[#E5E7EB] text-[#525866]">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`py-2 pr-3 font-medium ${column.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-[#F2F4F7] last:border-0">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`py-2 pr-3 text-[#111315] tabular-nums ${
                      column.align === 'right' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export interface FunnelStage {
  id: string;
  label: string;
  valueLabel: string;
  percentHeight: number; // 18 - 92
  metricDetail: string;
  conversionLabel: string;
  deltaLabel: string;
}

export function HatchedFunnelChart({
  title,
  stages,
  initialActiveId,
  onStageSelect,
  headerAction,
  detailPanel,
}: {
  title: string;
  stages: FunnelStage[];
  initialActiveId?: string;
  onStageSelect?: (id: string) => void;
  headerAction?: React.ReactNode;
  detailPanel?: React.ReactNode;
}) {
  const [activeId, setActiveId] = useState<string>(initialActiveId ?? stages[2]?.id ?? stages[0]?.id);
  const activeStage = stages.find((s) => s.id === activeId) ?? stages[0];
  const headingId = useId();
  const detailId = `${headingId}-detail`;

  const stageSummary = (stage: FunnelStage) =>
    `${stage.label}: ${stage.valueLabel}. ${stage.metricDetail}. ${stage.conversionLabel}. ${stage.deltaLabel}.`;

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <h3 id={headingId} className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
            {title}
          </h3>
          {headerAction ?? (
            <span className="text-[13px] text-[#5B6270] tabular-nums">
              {activeStage.conversionLabel}
            </span>
          )}
        </div>

        <div role="group" aria-labelledby={headingId}>
          {/* Top stage metrics */}
          <div className="grid grid-cols-5 gap-2 mb-4">
            {stages.map((stage) => {
              const isActive = stage.id === activeStage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => {
                    setActiveId(stage.id);
                    onStageSelect?.(stage.id);
                  }}
                  aria-pressed={isActive}
                  aria-label={stageSummary(stage)}
                  aria-describedby={detailId}
                  className="group text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 rounded-[8px] pb-2"
                >
                  <span
                    className={`block text-[11px] sm:text-[13px] leading-snug transition-colors duration-150 ${
                      isActive ? 'text-[#1D4ED8] font-medium' : 'text-[#5B6270] group-hover:text-[#111315]'
                    }`}
                  >
                    {stage.label}
                  </span>
                  <span
                    className={`mt-1 block font-display text-[18px] sm:text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none transition-colors duration-150 ${
                      isActive ? 'text-[#111315]' : 'text-[#64748B] group-hover:text-[#111315]'
                    }`}
                  >
                    <CountUp>{stage.valueLabel}</CountUp>
                  </span>
                  <span
                    className={`mt-2 block h-[2px] w-6 rounded-full transition-all duration-150 ${
                      isActive ? 'bg-[#2563EB]' : 'bg-transparent group-hover:bg-[#CBD5E1]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Continuous shared plot grid & bars */}
          <div className="relative h-[184px] sm:h-[212px] border-b border-[#E5E7EB]">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
              {[0, 1, 2].map((line) => (
                <div key={line} className="w-full border-t border-dashed border-[#EEF2F6]" />
              ))}
              <div className="w-full" />
            </div>

            <div className="relative h-full grid grid-cols-5 gap-2 items-end">
              {stages.map((stage) => {
                const isActive = stage.id === activeStage.id;
                const isZero = stage.percentHeight <= 0;
                const barHeight = isZero ? 0 : Math.min(100, Math.max(8, stage.percentHeight));

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => {
                      setActiveId(stage.id);
                      onStageSelect?.(stage.id);
                    }}
                    aria-label={stageSummary(stage)}
                    aria-describedby={detailId}
                    className="relative h-full flex items-end group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 rounded-t-[8px]"
                  >
                    {isActive && (
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 bottom-0 bg-gradient-to-b from-[#EFF6FF]/75 to-transparent rounded-t-[8px]"
                        aria-hidden="true"
                      />
                    )}

                    {isZero ? (
                      <div
                        className={`relative h-[3px] w-full rounded-t-[4px] transition-colors duration-150 ${
                          isActive ? 'bg-[#2563EB]' : 'bg-[#CBD5E1] group-hover:bg-[#94A3B8]'
                        }`}
                        aria-hidden="true"
                      />
                    ) : (
                      <div
                        style={{ height: `${barHeight}%` }}
                        className={`relative w-full rounded-t-[8px] transition-all duration-200 ${
                          isActive
                            ? 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] shadow-[0_8px_20px_rgba(37,99,235,0.20)]'
                            : 'kapt-hatch-cobalt opacity-80 group-hover:opacity-100'
                        }`}
                        aria-hidden="true"
                      >
                        <div
                          className={`h-[3px] w-full rounded-t-[8px] ${
                            isActive ? 'bg-[#1E40AF]' : 'bg-[#2563EB]'
                          }`}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Clean borderless readout line */}
        <p id={detailId} aria-live="polite" className="mt-4 flex flex-wrap items-center gap-2 text-[13px] text-[#525866]">
          <span className="inline-block w-2 h-2 rounded-full bg-[#2563EB] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[#111315]">{activeStage.label}</span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="tabular-nums">{activeStage.metricDetail}</span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="tabular-nums">{activeStage.conversionLabel}</span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <span className="font-medium text-[#111315] tabular-nums">{activeStage.deltaLabel}</span>
        </p>

        {detailPanel && (
          <div className="mt-3 pt-3 border-t border-[#F2F4F7]">
            {detailPanel}
          </div>
        )}
      </div>

      <ChartDataTable
        id={headingId}
        caption={`${title} — stage values`}
        columns={[
          { key: 'stage', label: 'Stage' },
          { key: 'value', label: 'Value', align: 'right' },
          { key: 'metric', label: 'Metric detail' },
          { key: 'conversion', label: 'Conversion' },
          { key: 'delta', label: 'Change' },
        ]}
        rows={stages.map((stage) => ({
          stage: stage.label,
          value: stage.valueLabel,
          metric: stage.metricDetail,
          conversion: stage.conversionLabel,
          delta: stage.deltaLabel,
        }))}
      />
    </SurfaceCard>
  );
}

export interface BreakdownRow {
  label: string;
  amountLabel: string;
  percent: number;
  hatchClass: 'kapt-hatch-emerald' | 'kapt-hatch-cobalt' | 'kapt-hatch-rose' | 'kapt-hatch-amber';
}

export function HatchedBreakdownCard({
  action,
  title,
  heroAmount,
  deltaLabel,
  rows,
  footer,
}: {
  title: string;
  heroAmount: string;
  deltaLabel: string;
  action?: React.ReactNode;
  rows: BreakdownRow[];
  footer?: React.ReactNode;
}) {
  const headingId = useId();

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 id={headingId} className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
            {title}
          </h3>
          {action}
        </div>

        <div className="flex items-baseline gap-2 mb-6">
          <span className="font-display text-[clamp(1.5rem,4vw,2.25rem)] break-words font-semibold tracking-[-0.03em] text-[#111315] tabular-nums leading-none">
            <CountUp>{heroAmount}</CountUp>
          </span>
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#15803D] tabular-nums">
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            {deltaLabel}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.label} className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="text-[#525866]">{row.label}</span>
              <span className="flex items-center gap-2 font-medium text-[#111315] tabular-nums">
                {row.amountLabel}
                <span className="text-[13px] font-normal text-[#5B6270] tabular-nums">
                  {formatPercent(row.percent)}
                </span>
              </span>
            </div>
            <div
              className="h-[10px] w-full bg-[#F2F4F7] rounded-[6px] overflow-hidden"
              role="img"
              aria-label={`${row.label}: ${row.amountLabel}, ${formatPercent(row.percent)} of total`}
            >
              <div
                style={{ width: `${Math.min(100, Math.max(6, row.percent))}%` }}
                className={`h-full rounded-[6px] ${row.hatchClass} transition-all duration-200`}
                aria-hidden="true"
              />
            </div>
          </div>
        ))}
      </div>

      <ChartDataTable
        id={headingId}
        caption={`${title} — breakdown`}
        columns={[
          { key: 'label', label: 'Category' },
          { key: 'amount', label: 'Amount', align: 'right' },
          { key: 'percent', label: 'Share', align: 'right' },
        ]}
        rows={rows.map((row) => ({
          label: row.label,
          amount: row.amountLabel,
          percent: formatPercent(row.percent),
        }))}
      />

      {footer && (
        <div className="mt-4 pt-4 border-t border-[#F2F4F7]">{footer}</div>
      )}
    </SurfaceCard>
  );
}

export interface DotColumn {
  label: string;
  count: number;
  dots: number; // 1..6
  isPeak?: boolean;
}

export function DotMatrixActivityChart({
  title,
  heroValue,
  comparisonText,
  peakLabel,
  columns,
  accent = 'emerald',
  formatValue = formatNumber,
}: {
  title: string;
  heroValue: string;
  comparisonText: string;
  peakLabel: string;
  columns: DotColumn[];
  accent?: 'emerald' | 'cobalt';
  formatValue?: (value: number) => string;
}) {
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const maxDots = 6;
  const activeColor = accent === 'emerald' ? 'bg-[#16A34A]' : 'bg-[#2563EB]';
  const softColor = accent === 'emerald' ? 'bg-[#BBF7D0]' : 'bg-[#BFDBFE]';
  const midColor = accent === 'emerald' ? 'bg-[#86EFAC]' : 'bg-[#93C5FD]';

  const activeColumn = columns.find((c) => c.label === activeLabel);
  const headingId = useId();
  const summaryId = `${headingId}-summary`;

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-2">
        <h3 id={headingId} className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        <span className="text-[13px] font-medium text-[#525866] tabular-nums">
          {activeColumn ? `${activeColumn.label}: ${formatValue(activeColumn.count)}` : peakLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 mt-2">
        <div>
          <div className="font-display text-[32px] font-semibold tracking-[-0.03em] text-[#111315] tabular-nums leading-none">
            <CountUp>{heroValue}</CountUp>
          </div>
          <div className="text-[13px] text-[#525866] mt-2 tabular-nums">{comparisonText}</div>
        </div>

        <div className="flex min-w-0 max-w-full items-end gap-2 overflow-x-auto pt-2 sm:gap-2" role="group" aria-labelledby={headingId}>
          {columns.map((col) => {
            const isHighlighted = activeLabel ? activeLabel === col.label : col.isPeak;
            return (
              <button
                key={col.label}
                type="button"
                onMouseEnter={() => setActiveLabel(col.label)}
                onMouseLeave={() => setActiveLabel(null)}
                onFocus={() => setActiveLabel(col.label)}
                onBlur={() => setActiveLabel(null)}
                aria-label={`${col.label}: ${col.count}`}
                aria-describedby={summaryId}
                className="flex flex-col items-center gap-2 cursor-pointer rounded-[8px] px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
              >
                {Array.from({ length: maxDots }).map((_, idx) => {
                  const rowFromBottom = maxDots - idx;
                  const filled = rowFromBottom <= col.dots;
                  if (!filled) {
                    return <span key={idx} className="w-[8px] h-[8px] rounded-full bg-transparent" aria-hidden="true" />;
                  }
                  const dotClass = isHighlighted
                    ? activeColor
                    : col.dots >= 4
                    ? midColor
                    : softColor;
                  return (
                    <span
                      key={idx}
                      className={`w-[8px] h-[8px] rounded-full transition-colors duration-150 ${dotClass}`}
                      aria-hidden="true"
                    />
                  );
                })}
                <span className="text-[13px] text-[#5B6270] mt-1">{col.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p id={summaryId} aria-live="polite" className="mt-3 text-[13px] text-[#525866]">
        <span className="font-medium text-[#111315]">{title}</span>: {heroValue}. {comparisonText}.{' '}
        {activeColumn
          ? `Selected ${activeColumn.label}: ${formatValue(activeColumn.count)}.`
          : `Peak ${peakLabel}.`}
      </p>

      <ChartDataTable
        id={headingId}
        caption={`${title} — activity by period`}
        columns={[
          { key: 'period', label: 'Period' },
          { key: 'count', label: 'Count', align: 'right' },
        ]}
        rows={columns.map((col) => ({ period: col.label, count: formatValue(col.count) }))}
      />
    </SurfaceCard>
  );
}

export function SteppedAreaChart({
  title,
  highlightValue,
  points,
  formatValue = formatNumber,
}: {
  title: string;
  highlightValue: string;
  points: { label: string; value: number }[];
  formatValue?: (value: number) => string;
}) {
  const width = 260;
  const height = 128;
  const maxVal = Math.max(...points.map((p) => p.value), 100);
  const stepX = width / Math.max(points.length - 1, 1);
  const headingId = useId();

  // Build crisp SVG step path
  const coords = points.map((p, i) => ({
    x: i * stepX,
    y: height - (p.value / maxVal) * (height - 24) - 8,
  }));

  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i++) {
    const midX = (coords[i - 1].x + coords[i].x) / 2;
    linePath += ` L ${midX} ${coords[i - 1].y} L ${midX} ${coords[i].y} L ${coords[i].x} ${coords[i].y}`;
  }

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;
  const peakIndex = points.reduce(
    (best, point, index) => (point.value > points[best].value ? index : best),
    0
  );
  const peakPoint = coords[peakIndex];
  const peak = points[peakIndex];

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 id={headingId} className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        <span className="text-[13px] font-semibold text-[#111315] tabular-nums">{highlightValue}</span>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[140px] overflow-visible"
          role="img"
          aria-labelledby={`${headingId}-chart-label`}
        >
          <title id={`${headingId}-chart-label`}>
            {title}. {points.map((point) => `${point.label}: ${formatValue(point.value)}`).join('. ')}. Peak{' '}
            {peak.label} at {formatValue(peak.value)}.
          </title>
          <defs>
            <pattern id="kapt-rose-stripes" width="6" height="6" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="6" stroke="#EC4899" strokeOpacity="0.18" strokeWidth="1.5" />
            </pattern>
          </defs>
          <path d={areaPath} fill="url(#kapt-rose-stripes)" aria-hidden="true" />
          <path d={linePath} fill="none" stroke="#DB2777" strokeWidth="2" strokeLinejoin="round" aria-hidden="true" />
          <circle cx={peakPoint.x} cy={peakPoint.y} r="4" fill="#DB2777" stroke="#FFFFFF" strokeWidth="2" aria-hidden="true" />
        </svg>

        <div className="flex items-center justify-between text-[13px] text-[#5B6270] mt-1 px-1" aria-hidden="true">
          {points.map((p) => (
            <span key={p.label}>{p.label}</span>
          ))}
        </div>
      </div>

      <p aria-live="polite" className="mt-2 text-[13px] text-[#525866]">
        <span className="font-medium text-[#111315]">{title}</span>: {highlightValue}. Peak {peak.label} at{' '}
        {formatValue(peak.value)}.
      </p>

      <ChartDataTable
        id={headingId}
        caption={`${title} — values by period`}
        columns={[
          { key: 'period', label: 'Period' },
          { key: 'value', label: 'Value', align: 'right' },
        ]}
        rows={points.map((point) => ({ period: point.label, value: formatValue(point.value) }))}
      />
    </SurfaceCard>
  );
}

export interface InsightSlide {
  action?: React.ReactNode;
  kicker: string;
  metric: string;
  headline: string;
  detail: string;
}

export function AtmosphericInsightCard({
  slides,
  autoAdvanceMs,
}: {
  slides: InsightSlide[];
  autoAdvanceMs?: number;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const headingId = useId();
  const current = slides[index] ?? slides[0];
  const direction = useRef(1)
  const slide = useSlide<HTMLDivElement>(index, direction)
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!autoAdvanceMs || paused || slides.length < 2) return;
    timerRef.current = window.setTimeout(() => {
      direction.current = 1
      setIndex((value) => (value + 1) % slides.length);
    }, autoAdvanceMs);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [autoAdvanceMs, paused, index, slides.length]);

  if (!current) return null;

  const goTo = (next: number) => {
    direction.current = Math.sign(next - index)
    setIndex((next + slides.length) % slides.length)
  }

  return (
    <div className="relative rounded-[20px] overflow-hidden kapt-insight-surface p-6 text-white flex flex-col justify-between min-h-[220px] shadow-[0_2px_10px_rgba(17,19,21,0.08)]" data-spotlight="">
      {/* Subtle geometric architectural beam matching screenshot bottom-right */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-full w-3/4 opacity-25"
        viewBox="0 0 300 220"
        fill="none"
      >
        <path
          d="M170 -10 L310 90 L270 230 L110 120 Z"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.5"
          fill="rgba(255,255,255,0.08)"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[13px] font-medium text-white/90 tracking-tight">{current.kicker}</span>
        <div className="flex items-center gap-2 text-[13px] text-white/75 tabular-nums">
          {index + 1} / {slides.length}
          {current.action}
        </div>
      </div>

      <div ref={slide} className="relative z-10 my-4">
        <div className="font-display text-[40px] font-semibold tracking-[-0.03em] leading-none tabular-nums">
          <CountUp>{current.metric}</CountUp>
        </div>
        <p className="font-display text-[15px] font-medium text-white mt-3 leading-snug">{current.headline}</p>
        <p className="text-[13px] text-white/80 mt-2 leading-relaxed">{current.detail}</p>
        <p aria-live="polite" className="sr-only">
          Insight {index + 1} of {slides.length}: {current.headline}. {current.detail}
        </p>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          <UiButton variant="plain" size="custom"
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label="Previous insight"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/35 text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            <span aria-hidden="true">←</span>
          </UiButton>
          <UiButton variant="plain" size="custom"
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label="Next insight"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-white/35 text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            <span aria-hidden="true">→</span>
          </UiButton>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2" role="group" aria-label={`${slides.length} insights`}>
          {slides.map((s, idx) => (
            <UiButton variant="plain" size="custom"
              key={s.headline}
              type="button"
              aria-label={`View insight ${idx + 1} of ${slides.length}: ${s.headline}`}
              aria-current={idx === index ? 'true' : undefined}
              onClick={() => goTo(idx)}
              className="inline-flex min-h-[44px] items-center px-2 cursor-pointer rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
            >
              <span
                aria-hidden="true"
                className={`block h-[2px] w-full rounded-full transition-colors ${
                  idx === index ? 'bg-white' : 'bg-white/30 hover:bg-white/55'
                }`}
              />
            </UiButton>
          ))}
        </div>

        {autoAdvanceMs ? (
          <UiButton variant="plain" size="custom"
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-pressed={paused}
            className="inline-flex min-h-[44px] items-center rounded-[10px] border border-white/35 px-3 text-[13px] font-medium text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            {paused ? 'Resume rotation' : 'Pause rotation'}
          </UiButton>
        ) : null}
      </div>
    </div>
  );
}
