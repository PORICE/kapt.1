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
        <table className="w-full border-collapse text-left text-sm">
          <caption className="pb-2 text-left text-sm font-medium text-muted-foreground">{caption}</caption>
          <thead>
            <tr className="border-b border-border text-muted-foreground">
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
              <tr key={index} className="border-b border-secondary last:border-0">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`py-2 pr-3 text-foreground tabular-nums ${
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
  compactLabel: string;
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
          <h3 id={headingId} className="font-display text-base font-semibold tracking-[-0.015em] text-foreground">
            {title}
          </h3>
          {headerAction ?? (
            <span className="text-sm text-subtle tabular-nums">
              {activeStage.conversionLabel}
            </span>
          )}
        </div>

        <div role="group" aria-labelledby={headingId}>
          {/* Top stage metrics */}
          <div className="kapt-stages grid grid-cols-5 gap-2 mb-4">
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
                  className="group text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md pb-2"
                >
                  <span
                    className={`block text-sm leading-snug transition-colors duration-150 ${
                      isActive ? 'text-[var(--ds-accent)] font-medium' : 'text-subtle group-hover:text-foreground'
                    }`}
                  >
                    <span className="stage-full">{stage.label}</span>
                    <span className="stage-short">{stage.compactLabel}</span>
                  </span>
                  <span
                    className={`mt-1 block font-display text-3xl font-semibold tracking-[-0.03em] tabular-nums leading-none transition-colors duration-150 ${
                      isActive ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground'
                    }`}
                  >
                    <CountUp>{stage.valueLabel}</CountUp>
                  </span>
                  <span
                    className={`mt-2 block h-[2px] w-6 rounded-full transition-all duration-150 ${
                      isActive ? 'bg-[var(--ds-accent)]' : 'bg-transparent group-hover:bg-border'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Continuous shared plot grid & bars */}
          <div className="relative h-[184px] sm:h-[212px] border-b border-border">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
              {[0, 1, 2].map((line) => (
                <div key={line} className="w-full border-t border-dashed border-border" />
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
                    className="relative h-full flex items-end group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-t-lg"
                  >
                    {isActive && (
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 bottom-0 bg-gradient-to-b from-orange/10 to-transparent rounded-t-lg"
                        aria-hidden="true"
                      />
                    )}

                    {isZero ? (
                      <div
                        className={`relative h-[3px] w-full rounded-t-sm transition-colors duration-150 ${
                          isActive ? 'bg-[var(--ds-accent)]' : 'bg-border group-hover:bg-subtle'
                        }`}
                        aria-hidden="true"
                      />
                    ) : (
                      <div
                        style={{ height: `${barHeight}%` }}
                        className={`relative w-full rounded-md transition-all duration-200 ${
                          isActive
                            ? 'bg-primary'
                            : 'kapt-hatch-cobalt opacity-80 group-hover:opacity-100'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Clean borderless readout line */}
        <p id={detailId} aria-live="polite" className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="inline-block w-2 h-2 rounded-full bg-[var(--ds-accent)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-foreground">{activeStage.label}</span>
          <span className="text-border" aria-hidden="true">·</span>
          <span className="tabular-nums">{activeStage.metricDetail}</span>
          <span className="text-border" aria-hidden="true">·</span>
          <span className="tabular-nums">{activeStage.conversionLabel}</span>
          <span className="text-border" aria-hidden="true">·</span>
          <span className="font-medium text-foreground tabular-nums">{activeStage.deltaLabel}</span>
        </p>

        {detailPanel && (
          <div className="mt-3 pt-3 border-t border-border/60">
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
          <h3 id={headingId} className="font-display text-base font-semibold tracking-[-0.015em] text-foreground">
            {title}
          </h3>
          {action}
        </div>

        <div className="flex flex-wrap items-baseline gap-2 mb-6">
          <span className="font-display text-3xl break-words font-semibold tracking-[-0.03em] text-foreground tabular-nums leading-none">
            <CountUp>{heroAmount}</CountUp>
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-success-soft px-2 py-1 text-xs font-medium text-success tabular-nums">
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            {deltaLabel}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.label} className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">{row.label}</span>
              <span className="flex items-center gap-2 font-medium text-foreground tabular-nums">
                {row.amountLabel}
                <span className="text-sm font-normal text-subtle tabular-nums">
                  {formatPercent(row.percent)}
                </span>
              </span>
            </div>
            <div
              className="kapt-track h-[10px] w-full rounded-full overflow-hidden"
              role="img"
              aria-label={`${row.label}: ${row.amountLabel}, ${formatPercent(row.percent)} of total`}
            >
              <div
                style={{ width: `${Math.min(100, Math.max(0, row.percent))}%` }}
                className={`h-full rounded-md ${row.hatchClass} transition-all duration-200`}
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
        <div className="mt-4 pt-4 border-t border-secondary">{footer}</div>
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
  const activeColor = accent === 'emerald' ? 'bg-success' : 'bg-[var(--ds-accent)]';
  const softColor = 'bg-muted-foreground/55';
  const midColor = 'bg-muted-foreground/80';

  const activeColumn = columns.find((c) => c.label === activeLabel);
  const headingId = useId();
  const summaryId = `${headingId}-summary`;

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-2">
        <h3 id={headingId} className="font-display text-base font-semibold tracking-[-0.015em] text-foreground">
          {title}
        </h3>
        <span className="text-sm font-medium text-muted-foreground tabular-nums">
          {activeColumn ? `${activeColumn.label}: ${formatValue(activeColumn.count)}` : peakLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 mt-2">
        <div>
          <div className="font-display text-4xl font-semibold tracking-[-0.03em] text-foreground tabular-nums leading-none">
            <CountUp>{heroValue}</CountUp>
          </div>
          <div className="text-sm text-muted-foreground mt-2 tabular-nums">{comparisonText}</div>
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
                className="flex flex-col items-center gap-2 cursor-pointer rounded-md px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
                <span className="text-sm text-subtle mt-1">{col.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p id={summaryId} aria-live="polite" className="mt-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{title}</span>: {heroValue}. {comparisonText}.{' '}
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
  const maxVal = Math.max(...points.map((p) => p.value), 1);
  const stepX = width / Math.max(points.length - 1, 1);
  const headingId = useId();

  // Build crisp SVG step path
  const coords = points.map((p, i) => ({
    label: p.label,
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
      <div className="flex flex-wrap gap-2 items-center justify-between mb-3">
        <h3 id={headingId} className="font-display text-base font-semibold tracking-[-0.015em] text-foreground">
          {title}
        </h3>
        <span className="text-sm font-semibold text-foreground tabular-nums">{highlightValue}</span>
      </div>

      <div className="kapt-trend">
        <div className="relative">
        <svg preserveAspectRatio="none"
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
            <pattern id={headingId + "-stripes"} patternTransform="rotate(35)" width="6" height="6" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--ds-fill)" strokeOpacity="0.18" strokeWidth="1.5" />
            </pattern>
          </defs>
          <path d={areaPath} fill={"url(#" + headingId + "-stripes)"} aria-hidden="true" />
          <path d={linePath} vectorEffect="non-scaling-stroke" fill="none" stroke="var(--ds-fill)" strokeWidth="2" strokeLinejoin="round" aria-hidden="true" />
        </svg>
        <span aria-hidden="true" className="kapt-peak"
          style={{left: (peakPoint.x / width * 100) + '%', top: (peakPoint.y / height * 100) + '%'}} />
        </div>
        <div className="relative mt-2 h-6 text-sm text-subtle" aria-hidden="true">
          {coords.map((point, i) => (
            <span key={point.label} style={{left: (point.x / width * 100) + '%'}}
              className={i === 0 || i === coords.length - 1 ? 'endpoint' : i % 3 === 0 ? 'major' : undefined}>
              {point.label}
            </span>
          ))}
        </div>
      </div>

      <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{title}</span>: {highlightValue}. Peak {peak.label} at{' '}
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
    <div className="relative rounded-2xl overflow-hidden kapt-insight-surface p-6 text-white flex flex-col justify-between min-h-[220px] shadow-none" data-spotlight="">
      {/* Subtle geometric architectural beam matching screenshot bottom-right */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-full w-3/4 opacity-25"
        viewBox="0 0 300 220"
        fill="none"
      >
        <path
          d="M170 -10 L310 90 L270 230 L110 120 Z"
          stroke="var(--ds-white)" strokeOpacity=".65"
          strokeWidth="1.5"
          fill="var(--ds-white)" fillOpacity=".08"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-sm font-medium text-white/90 tracking-tight">{current.kicker}</span>
        <div className="flex items-center gap-2 text-sm text-white/75 tabular-nums">
          {index + 1} / {slides.length}
          {current.action}
        </div>
      </div>

      <div ref={slide} className="relative z-10 my-4">
        <div className="font-display text-4xl font-semibold tracking-[-0.03em] leading-none tabular-nums">
          <CountUp>{current.metric}</CountUp>
        </div>
        <p className="font-display text-base font-medium text-white mt-3 leading-snug">{current.headline}</p>
        <p className="text-sm text-white/80 mt-2 leading-relaxed">{current.detail}</p>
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/35 text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            <span aria-hidden="true">←</span>
          </UiButton>
          <UiButton variant="plain" size="custom"
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label="Next insight"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/35 text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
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
              className="inline-flex min-h-[44px] items-center px-2 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
            >
              <span
                aria-hidden="true"
                className={`block h-[2px] w-full rounded-full transition-colors ${
                  idx === index ? 'bg-card' : 'bg-card/30 hover:bg-card/55'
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
            className="inline-flex min-h-[44px] items-center rounded-lg border border-white/35 px-3 text-sm font-medium text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
          >
            {paused ? 'Resume rotation' : 'Pause rotation'}
          </UiButton>
        ) : null}
      </div>
    </div>
  );
}
