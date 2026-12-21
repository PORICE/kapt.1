import { PulseMetric, PulsePlot } from '@/components/ui/pulse-metric-stats'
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

      <div id={tableId} className={expanded ? 'kapt-table mt-2 overflow-x-auto' : 'sr-only'}>
        <table role="table" className="w-full border-collapse text-left text-sm">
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
                  <td role="cell" data-field={column.label}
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
  value: number;
  metricDetail: string;
  conversionLabel: string;
  deltaLabel: string;
}

export function PulseFunnelChart({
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
                      isActive ? 'text-brand font-medium' : 'text-subtle group-hover:text-foreground'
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
                      isActive ? 'bg-brand' : 'bg-transparent group-hover:bg-border'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <PulsePlot title={title} baseline={0} labels={false}
            points={stages.map(stage=>({label:stage.label,value:stage.value,display:stage.valueLabel}))}
            selected={stages.indexOf(activeStage)}
            onSelect={i=>{setActiveId(stages[i].id);onStageSelect?.(stages[i].id)}}/>
        </div>

        {/* Clean borderless readout line */}
        <p id={detailId} aria-live="polite" className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="inline-block w-2 h-2 rounded-full bg-brand shrink-0" aria-hidden="true" />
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
}

export function PulseBreakdownCard({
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
    <SurfaceCard className="kapt-breakdown flex flex-col justify-between h-full">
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

      {rows.some(row => row.percent !== 0) && <PulsePlot compact labels={false} baseline={0} title={title}
        points={rows.map(row=>({label:row.label,value:row.percent,display:row.amountLabel+' · '+formatPercent(row.percent)}))}/>}
      <dl className="space-y-2">
        {rows.map(row=><div key={row.label} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="tabular-nums font-semibold">{row.amountLabel} <span className="text-subtle">{formatPercent(row.percent)}</span></dd>
        </div>)}
      </dl>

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

export interface ActivityPoint {
  label: string;
  count: number;
}

export function PulseActivityChart({
  title,
  heroValue,
  comparisonText,
  peakLabel,
  columns,
  formatValue = formatNumber,
}: {
  title: string;
  heroValue: string;
  comparisonText: string;
  peakLabel: string;
  columns: ActivityPoint[];
  formatValue?: (value: number) => string;
}) {
  const headingId = useId();
  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="font-display text-base font-semibold text-foreground">{title}</h3>
        <span className="text-sm text-muted-foreground">{peakLabel}</span>
      </div>
      <PulseMetric value={heroValue} context={comparisonText}/>
      <PulsePlot title={title} points={columns.map(col=>({label:col.label,value:col.count,display:formatValue(col.count)}))}/>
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

export function PulsePeriodChart({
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
  const headingId = useId();
  const last=points.at(-1)
  const prior=points.at(-2)
  const trend=last && prior && prior.value>0 ? (last.value-prior.value)*100/prior.value : undefined
  const peak=points.reduce<typeof last>((best,p)=>!best || p.value>best.value?p:best,undefined)
  return (
    <SurfaceCard className="flex flex-col justify-between">
      <h3 id={headingId} className="font-display text-base font-semibold text-foreground">{title}</h3>
      <PulseMetric value={highlightValue} trend={trend}
        context={trend!==undefined ? last!.label+' vs '+prior!.label : peak && 'Peak '+peak.label+' · '+formatValue(peak.value)}/>
      <PulsePlot title={title} points={points.map(point=>({...point,display:formatValue(point.value)}))}/>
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
