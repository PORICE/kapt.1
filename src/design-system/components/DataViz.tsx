import React, { useState } from 'react';
import { MoreHorizontal, ArrowUpRight } from 'lucide-react';
import { SurfaceCard } from './Primitives';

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
}: {
  title: string;
  stages: FunnelStage[];
  initialActiveId?: string;
}) {
  const [activeId, setActiveId] = useState<string>(initialActiveId ?? stages[2]?.id ?? stages[0]?.id);
  const activeStage = stages.find((s) => s.id === activeId) ?? stages[0];

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        <span className="text-[12px] text-[#6B7280] tabular-nums">
          Click stage to inspect
        </span>
      </div>

      <div className="relative pt-2">
        {/* Top stage labels and values */}
        <div className="grid grid-cols-5 gap-2 mb-3">
          {stages.map((stage) => {
            const isActive = stage.id === activeStage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveId(stage.id)}
                className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg p-1 -m-1"
              >
                <div
                  className={`text-[12px] truncate transition-colors ${
                    isActive ? 'text-[#111315] font-medium' : 'text-[#6B7280] group-hover:text-[#525866]'
                  }`}
                >
                  {stage.label}
                </div>
                <div
                  className={`font-display text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] tabular-nums mt-0.5 transition-colors ${
                    isActive ? 'text-[#111315]' : 'text-[#525866] group-hover:text-[#111315]'
                  }`}
                >
                  {stage.valueLabel}
                </div>
              </button>
            );
          })}
        </div>

        {/* Hatched + Active Funnel Bars */}
        <div className="relative h-[180px] grid grid-cols-5 gap-2 items-end pt-8 border-t border-[#F2F4F7]">
          {/* Subtle y-axis guide lines */}
          <div className="pointer-events-none absolute inset-x-0 top-8 bottom-0 flex flex-col justify-between">
            {[0, 1, 2].map((line) => (
              <div key={line} className="w-full border-b border-dashed border-[#E5E7EB]/70" />
            ))}
          </div>

          {stages.map((stage) => {
            const isActive = stage.id === activeStage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveId(stage.id)}
                aria-label={`${stage.label}: ${stage.valueLabel}`}
                className="relative h-full flex items-end group cursor-pointer focus-visible:outline-none"
              >
                {/* Soft vertical spotlight backdrop for active column */}
                {isActive && (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 bottom-0 bg-gradient-to-b from-[#DBEAFE]/35 to-transparent rounded-t-xl"
                    aria-hidden="true"
                  />
                )}
                <div
                  style={{ height: `${stage.percentHeight}%` }}
                  className={`relative w-full rounded-t-[8px] transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] shadow-[0_6px_18px_rgba(37,99,235,0.22)]'
                      : 'kapt-hatch-cobalt opacity-80 group-hover:opacity-100'
                  }`}
                >
                  {/* Top solid cap line matching screenshot */}
                  <div
                    className={`h-[3px] w-full rounded-t-[8px] ${
                      isActive ? 'bg-[#1E40AF]' : 'bg-[#2563EB]'
                    }`}
                  />
                </div>
              </button>
            );
          })}

          {/* Floating frosted glass detail callout */}
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-2 z-10 bg-white/95 backdrop-blur-md border border-[#E5E7EB] rounded-[12px] px-3.5 py-2 shadow-[0_8px_24px_rgba(17,19,21,0.08)] flex items-center gap-2.5 text-[12px] whitespace-nowrap">
            <span className="font-semibold text-[#111315] tabular-nums">
              {activeStage.metricDetail}
            </span>
            <span className="text-[#D1D5DB]" aria-hidden="true">|</span>
            <span className="text-[#525866] tabular-nums">
              {activeStage.conversionLabel}
            </span>
            <span className="text-[#D1D5DB]" aria-hidden="true">|</span>
            <span className="text-[#111315] font-medium tabular-nums">
              {activeStage.deltaLabel}
            </span>
          </div>
        </div>
      </div>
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
  title,
  heroAmount,
  deltaLabel,
  rows,
}: {
  title: string;
  heroAmount: string;
  deltaLabel: string;
  rows: BreakdownRow[];
}) {
  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
            {title}
          </h3>
          <MoreHorizontal className="w-4 h-4 text-[#6B7280]" aria-hidden="true" />
        </div>

        <div className="flex items-baseline gap-3 mb-6">
          <span className="font-display text-[36px] font-semibold tracking-[-0.03em] text-[#111315] tabular-nums leading-none">
            {heroAmount}
          </span>
          <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#15803D] tabular-nums">
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            {deltaLabel}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {rows.map((row) => (
          <div key={row.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#525866]">{row.label}</span>
              <span className="font-medium text-[#111315] tabular-nums">
                {row.amountLabel}
              </span>
            </div>
            <div className="h-[10px] w-full bg-[#F2F4F7] rounded-[6px] overflow-hidden">
              <div
                style={{ width: `${Math.min(100, Math.max(6, row.percent))}%` }}
                className={`h-full rounded-[6px] ${row.hatchClass} transition-all duration-300`}
              />
            </div>
          </div>
        ))}
      </div>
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
}: {
  title: string;
  heroValue: string;
  comparisonText: string;
  peakLabel: string;
  columns: DotColumn[];
  accent?: 'emerald' | 'cobalt';
}) {
  const [hoveredCol, setHoveredCol] = useState<string | null>(null);
  const maxDots = 6;
  const activeColor = accent === 'emerald' ? 'bg-[#16A34A]' : 'bg-[#2563EB]';
  const softColor = accent === 'emerald' ? 'bg-[#BBF7D0]' : 'bg-[#BFDBFE]';
  const midColor = accent === 'emerald' ? 'bg-[#86EFAC]' : 'bg-[#93C5FD]';

  const activeColumn = columns.find((c) => c.label === hoveredCol);

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        <span className="text-[12px] font-medium text-[#525866] tabular-nums">
          {activeColumn ? `${activeColumn.label}: ${activeColumn.count}` : peakLabel}
        </span>
      </div>

      <div className="flex items-end justify-between gap-4 mt-2">
        <div>
          <div className="font-display text-[32px] font-semibold tracking-[-0.03em] text-[#111315] tabular-nums leading-none">
            {heroValue}
          </div>
          <div className="text-[12px] text-[#525866] mt-2 tabular-nums">
            {comparisonText}
          </div>
        </div>

        <div className="flex items-end gap-2.5 pt-2">
          {columns.map((col) => {
            const isHighlighted = hoveredCol ? hoveredCol === col.label : col.isPeak;
            return (
              <div
                key={col.label}
                onMouseEnter={() => setHoveredCol(col.label)}
                onMouseLeave={() => setHoveredCol(null)}
                className="flex flex-col items-center gap-[4px] cursor-pointer"
                title={`${col.label}: ${col.count}`}
              >
                {Array.from({ length: maxDots }).map((_, idx) => {
                  const rowFromBottom = maxDots - idx;
                  const filled = rowFromBottom <= col.dots;
                  if (!filled) {
                    return <span key={idx} className="w-[8px] h-[8px] rounded-full bg-transparent" />;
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
                    />
                  );
                })}
                <span className="text-[12px] text-[#6B7280] mt-1">{col.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </SurfaceCard>
  );
}

export function SteppedAreaChart({
  title,
  highlightValue,
  points,
}: {
  title: string;
  highlightValue: string;
  points: { label: string; value: number }[];
}) {
  const width = 260;
  const height = 128;
  const maxVal = Math.max(...points.map((p) => p.value), 100);
  const stepX = width / Math.max(points.length - 1, 1);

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
  const peakPoint = coords[Math.floor(coords.length / 2)];

  return (
    <SurfaceCard className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        <span className="text-[13px] font-semibold text-[#111315] tabular-nums">
          {highlightValue}
        </span>
      </div>

      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[140px] overflow-visible">
          <defs>
            <pattern id="kapt-rose-stripes" width="6" height="6" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="6" stroke="#EC4899" strokeOpacity="0.18" strokeWidth="1.5" />
            </pattern>
          </defs>
          <path d={areaPath} fill="url(#kapt-rose-stripes)" />
          <path d={linePath} fill="none" stroke="#DB2777" strokeWidth="2" strokeLinejoin="round" />
          <circle cx={peakPoint.x} cy={peakPoint.y} r="4" fill="#DB2777" stroke="#FFFFFF" strokeWidth="2" />
        </svg>

        <div className="flex items-center justify-between text-[12px] text-[#6B7280] mt-1 px-1">
          {points.map((p) => (
            <span key={p.label}>{p.label}</span>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}

export interface InsightSlide {
  kicker: string;
  metric: string;
  headline: string;
  detail: string;
}

export function AtmosphericInsightCard({ slides }: { slides: InsightSlide[] }) {
  const [index, setIndex] = useState(0);
  const current = slides[index] ?? slides[0];

  return (
    <div className="relative rounded-[20px] overflow-hidden kapt-insight-surface p-6 text-white flex flex-col justify-between min-h-[220px] shadow-[0_2px_10px_rgba(17,19,21,0.08)]">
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
        <span className="text-[12px] font-medium text-white/90 tracking-tight">
          {current.kicker}
        </span>
        <span className="text-[12px] text-white/75 tabular-nums">
          {index + 1} / {slides.length}
        </span>
      </div>

      <div className="relative z-10 my-4">
        <div className="font-display text-[40px] font-semibold tracking-[-0.03em] leading-none tabular-nums">
          {current.metric}
        </div>
        <p className="font-display text-[15px] font-medium text-white mt-3 leading-snug">
          {current.headline}
        </p>
        <p className="text-[13px] text-white/80 mt-1.5 leading-relaxed">
          {current.detail}
        </p>
      </div>

      <div className="relative z-10 grid grid-cols-3 gap-2 pt-2">
        {slides.map((s, idx) => (
          <button
            key={s.headline}
            type="button"
            aria-label={`View insight ${idx + 1}: ${s.headline}`}
            onClick={() => setIndex(idx)}
            className="py-2 cursor-pointer focus-visible:outline-none"
          >
            <span
              className={`block h-[2px] w-full rounded-full transition-colors ${
                idx === index ? 'bg-white' : 'bg-white/30 hover:bg-white/55'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}


