import { Button as UiButton } from '@/components/ui/button'
import { lazy, Suspense } from 'react'
const FunnelComparison = lazy(() => import('../components/FunnelComparison'))
import { Input } from '@/components/ui/input';
import React, { useState } from 'react';
import {
  Check,
  Copy,
  Calendar,
  SlidersHorizontal,
  Download,
  Plus,
  Search,
} from 'lucide-react';
import {
  KAPT_COLOR_TOKENS,
  KAPT_TYPOGRAPHY_SCALE,
  KAPT_RADIUS_SYSTEM,
} from '../design-system/tokens';
import {
  Button,
  CardHeader,
  KaptLogo,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
  ToolbarDropdown,
} from '../design-system/components/Primitives';
import {
  AtmosphericInsightCard,
  DotMatrixActivityChart,
  HatchedBreakdownCard,
  HatchedFunnelChart,
  SteppedAreaChart,
} from '../design-system/components/DataViz';

export function FoundationsSection() {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [filterGroup, setFilterGroup] = useState<'all' | '60% Canvas' | '30% Surface & Ink' | '10% Accent' | 'Semantic & Data'>('all');

  const visibleTokens =
    filterGroup === 'all'
      ? KAPT_COLOR_TOKENS
      : KAPT_COLOR_TOKENS.filter((t) => t.allocation === filterGroup);

  const handleCopy = (hex: string) => {
    navigator.clipboard?.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1500);
  };

  return (
    <section aria-labelledby="foundations-heading" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[#525866]">
            01. Foundations · Derived from reference dashboard
          </p>
          <h2
            id="foundations-heading"
            className="font-display text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-1"
          >
            Color architecture & 60-30-10 discipline
          </h2>
        </div>

        <SegmentedTabs
          value={filterGroup}
          onChange={setFilterGroup}
          options={[
            { value: 'all', label: 'All Tokens' },
            { value: '60% Canvas', label: '60% Canvas' },
            { value: '30% Surface & Ink', label: '30% Surfaces' },
            { value: '10% Accent', label: '10% Accent' },
            { value: 'Semantic & Data', label: 'Data & State' },
          ]}
        />
      </div>

      {/* 60-30-10 visual allocation bar */}
      <SurfaceCard padding="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <span className="text-[13px] font-medium text-[#111315]">
            Viewport color allocation ratio
          </span>
          <span className="text-[12px] text-[#525866] tabular-nums">
            60% Neutral Canvas · 30% Surfaces & Inks · 10% Brand & Analytic Accents
          </span>
        </div>
        <div className="h-3 w-full rounded-[6px] overflow-hidden flex gap-1">
          <div className="w-[60%] bg-[#F6F7F9] border border-[#E5E7EB] rounded-l-[6px]" title="60% Canvas (#F6F7F9)" />
          <div className="w-[30%] bg-[#111315]" title="30% Surfaces & Primary Inks (#FFFFFF / #111315)" />
          <div className="w-[5%] bg-[#E5851A]" title="Brand Amber (#E5851A)" />
          <div className="w-[5%] bg-[#2563EB] rounded-r-[6px]" title="Analytic Cobalt (#2563EB)" />
        </div>
      </SurfaceCard>

      {/* Swatch grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {visibleTokens.map((token) => {
          const isCopied = copiedHex === token.hex;
          return (
            <UiButton variant="plain" size="custom"
              key={token.cssVar}
              type="button"
              onClick={() => handleCopy(token.hex)}
              className="text-left bg-white rounded-[20px] border border-[#E5E7EB]/85 p-4 hover:border-[#111315]/25 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] group"
            >
              <div
                style={{ backgroundColor: token.hex }}
                className="h-20 w-full rounded-[12px] border border-black/5 mb-3.5 flex items-end justify-end p-2.5"
              >
                <span className="inline-flex items-center gap-1 bg-white/95 backdrop-blur-sm text-[#111315] text-[12px] font-mono font-medium px-2 py-1 rounded-[6px] shadow-xs">
                  {isCopied ? (
                    <>
                      <Check className="w-3 h-3 text-[#16A34A]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#525866] group-hover:text-[#111315]" />
                      {token.hex}
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[15px] font-semibold text-[#111315]">
                  {token.name}
                </span>
                <span className="text-[12px] text-[#5B6270]">{token.allocation}</span>
              </div>
              <div className="font-mono text-[12px] text-[#525866] mt-0.5">{token.cssVar}</div>
              <p className="text-[13px] text-[#525866] mt-2 leading-relaxed">{token.usage}</p>
              <p className="text-[13px] text-[#5B6270] mt-1.5">{token.contrastNote}</p>
            </UiButton>
          );
        })}
      </div>
    </section>
  );
}

export function TypographyAndSpatialSection() {
  const [sampleHeadline, setSampleHeadline] = useState('Your next exhibition starts here.');

  return (
    <section aria-labelledby="typography-heading" className="space-y-6">
      <div>
        <p className="text-[13px] font-medium text-[#525866]">
          02. Typography & Spatial Math · 2+1 Font Discipline
        </p>
        <h2
          id="typography-heading"
          className="font-display text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-1"
        >
          Type hierarchy, tabular numerals & surface rules
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Type scale */}
        <SurfaceCard className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <CardHeader
              title="Type scale (Plus Jakarta Sans · DM Sans · JetBrains Mono)"
              subtitle="Zero Inter/Geist defaults. Tabular figures enforced on every KPI and table."
            />

            <div className="divide-y divide-[#F2F4F7]">
              {KAPT_TYPOGRAPHY_SCALE.map((item) => (
                <div key={item.role} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] text-[#5B6270]">
                      {item.role} · {item.fontFamily}
                    </div>
                    <div
                      className={`mt-1 text-[#111315] truncate ${
                        item.role === 'Hero KPI Figure'
                          ? 'font-display text-[30px] font-semibold tracking-[-0.03em] tabular-nums'
                          : item.role === 'Page Title'
                          ? 'font-display text-[24px] font-semibold tracking-[-0.025em]'
                          : item.role === 'Card Heading'
                          ? 'font-display text-[16px] font-semibold tracking-[-0.015em]'
                          : item.role === 'Tabular Code & IDs'
                          ? 'font-mono text-[13px] font-medium tabular-nums'
                          : 'text-[14px]'
                      }`}
                    >
                      {item.sample}
                    </div>
                  </div>
                  <div className="text-[12px] font-mono text-[#525866] whitespace-nowrap shrink-0 tabular-nums">
                    {item.size} · {item.weight}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#E5E7EB]/80">
            <label htmlFor="live-type-tester" className="block text-[13px] font-medium text-[#525866] mb-2">
              Live display headline preview (Plus Jakarta Sans · text-wrap: balance)
            </label>
            <Input
              id="live-type-tester"
              type="text"
              value={sampleHeadline}
              onChange={(e) => setSampleHeadline(e.target.value)}
              className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[14px] text-[#111315] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
            />
            <p className="font-display text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-3 leading-tight [text-wrap:balance]">
              {sampleHeadline || 'Everything exhibition. One place.'}
            </p>
          </div>
        </SurfaceCard>

        {/* Right: Spatial rules, Radius Math & Zero-Pill discipline */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <SurfaceCard>
            <CardHeader
              title="Nested radius & single-elevation geometry"
              subtitle="Use 20px for main cards, 16px on mobile and 12px for inset sections."
            />
            <div className="space-y-3">
              {KAPT_RADIUS_SYSTEM.map((r) => (
                <div
                  key={r.token}
                  className="flex items-center justify-between gap-4 py-2 border-b border-[#F2F4F7] last:border-b-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 shrink-0 bg-[#EFF6FF] border border-[#2563EB]/40 ${r.tailwind}`}
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-[12px] font-medium text-[#111315]">
                        {r.token} ({r.value})
                      </div>
                      <div className="text-[12px] text-[#525866] truncate">{r.usage}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard>
            <CardHeader
              title="Metadata & status discipline"
              subtitle="Use muted metadata and labelled status icons on tinted surfaces."
            />
            <div className="space-y-4">
              <div className="p-3.5 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/80">
                <div className="text-[12px] font-medium text-[#DC2626] mb-1.5">
                  Avoid: Static pill sandwiches & hue-only status dots
                </div>
                <div className="text-[12px] text-[#5B6270] line-through">
                  [Aviation] [Kenya] [Apr 14] · [● Active]
                </div>
              </div>

              <div className="p-3.5 rounded-[12px] bg-white border border-[#E5E7EB]">
                <div className="text-[12px] font-medium text-[#15803D] mb-1.5">
                  KAPT Standard: Clean unboxed metadata + semantic label
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] text-[#525866]">
                    Aviation · Nairobi, Kenya · 14–16 Apr 2026
                  </span>
                  <SemanticStatus tone="success" label="Verified Partner" />
                </div>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </div>
    </section>
  );
}

export function SignatureDataVizSection() {
  const [period, setPeriod] = useState<'q2' | 'annual'>('q2');

  const funnelStages =
    period === 'q2'
      ? [
          {
            id: 'invited',
            label: 'Invited Exhibitors',
            valueLabel: '400',
            percentHeight: 92,
            metricDetail: '400 workspaces',
            conversionLabel: '100% batch',
            deltaLabel: '8 batches',
          },
          {
            id: 'verified',
            label: 'Email Verified',
            valueLabel: '342',
            percentHeight: 78,
            metricDetail: '342 verified',
            conversionLabel: '85.5% rate',
            deltaLabel: '-14.5% pending',
          },
          {
            id: 'activated',
            label: 'Active Stands',
            valueLabel: '285',
            percentHeight: 65,
            metricDetail: '285 stands active',
            conversionLabel: '71.3% activation',
            deltaLabel: '$5,700 share',
          },
          {
            id: 'procured',
            label: 'Rentals & RFQs',
            valueLabel: '164',
            percentHeight: 46,
            metricDetail: '164 commercial orders',
            conversionLabel: '57.5% of active',
            deltaLabel: '$42,600 GMV',
          },
          {
            id: 'reporting',
            label: 'ROI Exported',
            valueLabel: '118',
            percentHeight: 34,
            metricDetail: '118 reports',
            conversionLabel: '5-day window',
            deltaLabel: 'On schedule',
          },
        ]
      : [
          {
            id: 'invited',
            label: 'Invited Exhibitors',
            valueLabel: '4,000',
            percentHeight: 94,
            metricDetail: '4,000 licences',
            conversionLabel: '10 exhibitions',
            deltaLabel: '$400k gross',
          },
          {
            id: 'verified',
            label: 'Email Verified',
            valueLabel: '3,620',
            percentHeight: 82,
            metricDetail: '3,620 verified',
            conversionLabel: '90.5% rate',
            deltaLabel: '80% KAPT share',
          },
          {
            id: 'activated',
            label: 'Active Stands',
            valueLabel: '3,240',
            percentHeight: 72,
            metricDetail: '3,240 active',
            conversionLabel: '81.0% activation',
            deltaLabel: '$320k KAPT net',
          },
          {
            id: 'procured',
            label: 'Rentals & RFQs',
            valueLabel: '1,300',
            percentHeight: 48,
            metricDetail: '1,200 rentals · 100 stands',
            conversionLabel: '40.1% attach',
            deltaLabel: '$230k combined',
          },
          {
            id: 'reporting',
            label: 'ROI Exported',
            valueLabel: '2,890',
            percentHeight: 62,
            metricDetail: '2,890 reports',
            conversionLabel: '89.2% completion',
            deltaLabel: '100% archived',
          },
        ];

  return (
    <section aria-labelledby="dataviz-heading" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[#525866]">
            03. Signature Visualizations · Screenshot Bento Grammar
          </p>
          <h2
            id="dataviz-heading"
            className="font-display text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-1"
          >
            Hatched funnels, dot matrices & rule-based insights
          </h2>
        </div>

        <SegmentedTabs
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'q2', label: 'Single Exhibition (400)' },
            { value: 'annual', label: 'Annual Pipeline (10 Events)' },
          ]}
        />
      </div>

      <Suspense fallback={<div className="h-[320px]" role="status">Loading chart…</div>}><FunnelComparison stages={funnelStages} /></Suspense>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <HatchedFunnelChart
            title="Exhibitor lifecycle funnel"
            stages={funnelStages}
            initialActiveId="activated"
          />
        </div>

        <div className="lg:col-span-4">
          <HatchedBreakdownCard
            title={period === 'q2' ? 'Exhibition Revenue' : 'Annual KAPT Revenue'}
            heroAmount={period === 'q2' ? '$55,000' : '$550,000'}
            deltaLabel={period === 'q2' ? '+18% vs target' : '$406k net contribution'}
            rows={
              period === 'q2'
                ? [
                    {
                      label: 'KAPT Licences (80% of 400 × $100)',
                      amountLabel: '$32,000',
                      percent: 78,
                      hatchClass: 'kapt-hatch-emerald',
                    },
                    {
                      label: 'KAPT Exclusives Rentals',
                      amountLabel: '$18,000',
                      percent: 48,
                      hatchClass: 'kapt-hatch-cobalt',
                    },
                    {
                      label: 'Stand Builder Commissions (10%)',
                      amountLabel: '$5,000',
                      percent: 22,
                      hatchClass: 'kapt-hatch-rose',
                    },
                  ]
                : [
                    {
                      label: 'Exhibition Licensing (4,000 licences)',
                      amountLabel: '$320,000',
                      percent: 82,
                      hatchClass: 'kapt-hatch-emerald',
                    },
                    {
                      label: 'KAPT Exclusives Direct Rentals',
                      amountLabel: '$180,000',
                      percent: 54,
                      hatchClass: 'kapt-hatch-cobalt',
                    },
                    {
                      label: 'Stand Builder Commissions (10%)',
                      amountLabel: '$50,000',
                      percent: 24,
                      hatchClass: 'kapt-hatch-rose',
                    },
                  ]
            }
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-3">
          <SteppedAreaChart
            title="Stand readiness"
            highlightValue="65%"
            formatValue={(value) => `${value}%`}
            points={[
              { label: 'M-6', value: 18 },
              { label: 'M-4', value: 34 },
              { label: 'M-3', value: 52 },
              { label: 'M-2', value: 65 },
              { label: 'M-1', value: 84 },
              { label: 'Live', value: 96 },
            ]}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <DotMatrixActivityChart
            title="Recorded visitor QR scans"
            heroValue="12,480"
            comparisonText="6,210 unique visitors across 285 active stands"
            peakLabel="Peak: Day 2"
            accent="emerald"
            columns={[
              { label: 'Pre', count: 640, dots: 1 },
              { label: 'D1', count: 3120, dots: 4 },
              { label: 'D2', count: 4890, dots: 6, isPeak: true },
              { label: 'D3', count: 2940, dots: 4 },
              { label: 'Post', count: 890, dots: 2 },
            ]}
          />
          <DotMatrixActivityChart
            title="Booked stand appointments"
            heroValue="1,840"
            comparisonText="+320 scheduled in final 48h window"
            peakLabel="Highest: Thu"
            accent="cobalt"
            columns={[
              { label: 'Mon', count: 190, dots: 2 },
              { label: 'Tue', count: 340, dots: 4 },
              { label: 'Wed', count: 460, dots: 5 },
              { label: 'Thu', count: 520, dots: 6, isPeak: true },
              { label: 'Fri', count: 330, dots: 3 },
            ]}
          />
        </div>

        <div className="lg:col-span-4">
          <AtmosphericInsightCard
            slides={[
              {
                kicker: 'Rule-Based Insight',
                metric: '78%',
                headline: 'Budget committed ($19,500 of $25,000)',
                detail:
                  'KAPT Exclusives rental orders and stand construction quotations synced automatically into the exhibitor ledger.',
              },
              {
                kicker: 'Deadline Watch',
                metric: '24h',
                headline: 'Organiser licence settlement rule',
                detail:
                  'All outstanding organiser batch invoices must settle 1 day prior to opening without disrupting exhibitor access.',
              },
              {
                kicker: 'Post-Event Window',
                metric: '5 days',
                headline: 'Reporting & ZIP archive export',
                detail:
                  'Exhibitor workspaces remain active for 5 days post-closing for lead CSV, ROI reports, and document downloads.',
              },
            ]}
          />
        </div>
      </div>
    </section>
  );
}

export function ComponentsAndTablesSection() {
  const [dateRange, setDateRange] = useState('Apr 14 – Apr 16, 2026');
  const [countryFilter, setCountryFilter] = useState('All countries');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLeadTab, setSelectedLeadTab] = useState<'all' | 'Hot' | 'Warm' | 'Cold'>('all');

  const sampleLeads = [
    { name: 'James Morgan', company: 'Global Aviation Ltd', source: 'Stand QR', rating: 'Hot' as const, value: '$45,000', owner: 'A. Mwangi' },
    { name: 'Sarah Chen', company: 'International Logistics', source: 'Appointment', rating: 'Warm' as const, value: '$28,500', owner: 'R. Patel' },
    { name: 'David Otieno', company: 'East Africa Trade', source: 'Stand QR', rating: 'Hot' as const, value: '$62,000', owner: 'A. Mwangi' },
    { name: 'Maria Silva', company: 'Aero Services Group', source: 'Public Page', rating: 'Cold' as const, value: '$12,000', owner: 'L. Okafor' },
  ].filter((lead) => {
    const matchesRating = selectedLeadTab === 'all' || lead.rating === selectedLeadTab;
    const matchesQuery =
      !searchQuery.trim() ||
      lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.company.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRating && matchesQuery;
  });

  return (
    <section aria-labelledby="components-heading" className="space-y-6">
      <div>
        <p className="text-[13px] font-medium text-[#525866]">
          04. Core Components · Multi-Tenant Brand Variants & Data Grids
        </p>
        <h2
          id="components-heading"
          className="font-display text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-1"
        >
          Controls, brand lockups & high-density tables
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls & Brand Lockups */}
        <SurfaceCard className="lg:col-span-5 space-y-6">
          <div>
            <CardHeader
              title="Brand lockups & role identities"
              subtitle="Consistent KAPT mark across customer, partner, and internal consoles."
            />
            <div className="flex flex-wrap items-center gap-6 py-2">
              <KaptLogo variant="default" />
              <KaptLogo variant="partners" />
              <KaptLogo variant="admin" />
            </div>
          </div>

          <div className="pt-4 border-t border-[#F2F4F7]">
            <h4 className="text-[13px] font-medium text-[#525866] mb-3">
              Action hierarchy (1 primary CTA per viewport frame)
            </h4>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary">
                <Plus className="w-4 h-4" />
                Invite exhibitors
              </Button>
              <Button variant="accent">Reserve rentals</Button>
              <Button variant="secondary">
                <Download className="w-4 h-4" />
                Export CSV
              </Button>
              <Button variant="ghost">Cancel</Button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F2F4F7]">
            <h4 className="text-[13px] font-medium text-[#525866] mb-3">
              Contextual filter toolbar (replaces AI prompt bar)
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <ToolbarDropdown
                icon={<Calendar className="w-3.5 h-3.5" />}
                label="Exhibition dates"
                value={dateRange}
                onChange={setDateRange}
                options={['Apr 14 – Apr 16, 2026', 'May 19 – May 22, 2026', 'Jun 08 – Jun 10, 2026']}
              />
              <ToolbarDropdown
                icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                label="Country filter"
                value={countryFilter}
                onChange={setCountryFilter}
                options={['All countries', 'Kenya', 'UAE', 'South Africa']}
              />
            </div>
          </div>
        </SurfaceCard>

        {/* High-density tabular data grid */}
        <SurfaceCard className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
                  Exhibitor lead qualification table
                </h3>
                <p className="text-[13px] text-[#525866] mt-0.5">
                  Left-aligned entities · right-aligned tabular currency · 42px compact rows
                </p>
              </div>
              <SegmentedTabs
                value={selectedLeadTab}
                onChange={setSelectedLeadTab}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'Hot', label: 'Hot' },
                  { value: 'Warm', label: 'Warm' },
                  { value: 'Cold', label: 'Cold' },
                ]}
              />
            </div>

            <div className="relative mb-4">
              <Search className="w-4 h-4 text-[#5B6270] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter leads by contact or company..."
                aria-label="Filter leads by contact or company"
                className="w-full h-9 pl-9 pr-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] text-[#111315] placeholder:text-[#5B6270] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                    <th className="py-2.5 pr-4">Contact</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3">Owner</th>
                    <th className="py-2.5 px-3">Qualification</th>
                    <th className="py-2.5 pl-3 text-right">Est. Pipeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7] text-[13px]">
                  {sampleLeads.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#525866]">
                        No matching leads in this filter. Clear search to view all records.
                      </td>
                    </tr>
                  ) : (
                    sampleLeads.map((lead) => (
                      <tr key={lead.name} className="h-[44px] hover:bg-[#F9FAFB] transition-colors">
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-[#111315]">{lead.name}</div>
                          <div className="text-[12px] text-[#5B6270]">{lead.company}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[#525866] whitespace-nowrap">{lead.source}</td>
                        <td className="py-2.5 px-3 text-[#525866] whitespace-nowrap">{lead.owner}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <SemanticStatus
                            tone={
                              lead.rating === 'Hot'
                                ? 'success'
                                : lead.rating === 'Warm'
                                ? 'warning'
                                : 'neutral'
                            }
                            label={lead.rating}
                          />
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-medium text-[#111315] tabular-nums whitespace-nowrap">
                          {lead.value}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </section>
  );
}


