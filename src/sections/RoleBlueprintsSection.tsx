import { Button as UiButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input';
import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Calendar,
  Clock,
  CheckCircle2,
  QrCode,
  ArrowRight,
  Building2,
} from 'lucide-react';
import { KAPT_ROLES, KaptRoleSpec } from '../design-system/tokens';
import {
  Button,
  KaptLogo,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import { HatchedBreakdownCard } from '../design-system/components/DataViz';

export function RoleBlueprintsSection() {
  const [activeRole, setActiveRole] = useState<KaptRoleSpec['id']>('exhibitor');
  const [selectedDate, setSelectedDate] = useState('14 Apr');
  const [selectedSlot, setSelectedSlot] = useState('09:30');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<'Essential' | 'Business' | 'Executive'>('Business');
  const [visitorShared, setVisitorShared] = useState(false);
  const [calendarSearch, setCalendarSearch] = useState('');

  const roleMeta = KAPT_ROLES.find((r) => r.id === activeRole) ?? KAPT_ROLES[0];

  const exhibitions = [
    {
      date: 'APR 14',
      name: 'International Aviation Expo',
      location: 'Nairobi, Kenya',
      industry: 'Aviation',
      verified: true,
    },
    {
      date: 'MAY 19',
      name: 'Global Technology Exhibition',
      location: 'Dubai, UAE',
      industry: 'Technology',
      verified: true,
    },
    {
      date: 'JUN 08',
      name: 'International Trade Exhibition',
      location: 'Johannesburg, South Africa',
      industry: 'Trade & Logistics',
      verified: false,
    },
  ].filter(
    (ex) =>
      !calendarSearch.trim() ||
      ex.name.toLowerCase().includes(calendarSearch.toLowerCase()) ||
      ex.location.toLowerCase().includes(calendarSearch.toLowerCase())
  );

  return (
    <section aria-labelledby="blueprints-heading" className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-[#525866]">
            05. PRD Screen Blueprints · Multi-Tenant Workspace Specimens
          </p>
          <h2
            id="blueprints-heading"
            className="font-display text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-1"
          >
            Unified design language across every KAPT user role
          </h2>
        </div>

        <div className="overflow-x-auto pb-1">
          <SegmentedTabs
            value={activeRole}
            onChange={(val) => {
              setActiveRole(val);
              setBookingConfirmed(false);
              setVisitorShared(false);
            }}
            options={KAPT_ROLES.map((r) => ({ value: r.id, label: r.label }))}
          />
        </div>
      </div>

      {/* Role specification bar (clean unboxed metadata) */}
      <SurfaceCard padding="p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[13px] text-[#525866]">
              <span>{roleMeta.accountModel}</span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span className="font-medium text-[#111315]">{roleMeta.commercialModel}</span>
            </div>
            <p className="text-[14px] text-[#111315]">{roleMeta.coreObjective}</p>
          </div>
          <div className="text-[12px] font-mono text-[#525866] min-w-0 max-w-lg">
            Nav: {roleMeta.primaryNav.join(' / ')}
          </div>
        </div>
      </SurfaceCard>

      {/* Interactive preview frame styled like the reference shell */}
      <div className="rounded-[24px] border border-[#E5E7EB] bg-[#F6F7F9] p-4 sm:p-6 shadow-[0_4px_20px_rgba(17,19,21,0.04)]">
        {/* Simulated workspace top bar */}
        <div className="bg-white rounded-[16px] border border-[#E5E7EB]/85 px-5 h-14 flex items-center justify-between gap-6 mb-5">
          <KaptLogo
            size="sm"
            variant={
              activeRole === 'partner'
                ? 'partners'
                : activeRole === 'admin'
                ? 'admin'
                : 'default'
            }
          />
          <div className="hidden min-w-0 overflow-x-auto md:flex items-center gap-1">
            {roleMeta.primaryNav.map((item, idx) => (
              <span
                key={item}
                className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium whitespace-nowrap ${
                  idx === 0 ? 'bg-[#111315] text-white' : 'text-[#525866]'
                }`}
              >
                {item}
              </span>
            ))}
          </div>
          <span className="text-[12px] font-medium text-[#525866] whitespace-nowrap">
            {activeRole === 'visitor' ? 'Guest Session' : 'Bennie W.'}
          </span>
        </div>

        {/* Role-specific interactive specimen */}
        {activeRole === 'public' && (
          <div className="space-y-4">
            <SurfaceCard className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[#111315]">
                  Your next exhibition starts here.
                </h3>
                <p className="text-[14px] text-[#525866] mt-1">
                  Discover verified exhibitions, prepare your stand, and book commercial services in one place.
                </p>
              </div>
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-[#5B6270] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="text"
                  value={calendarSearch}
                  onChange={(e) => setCalendarSearch(e.target.value)}
                  placeholder="Search exhibitions..."
                  aria-label="Search exhibitions"
                  className="w-full h-10 pl-9 pr-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] text-[#111315] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
            </SurfaceCard>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {exhibitions.map((ex) => (
                <SurfaceCard key={ex.name} padding="p-5" className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[12px] text-[#525866] mb-3">
                      <span className="font-mono font-semibold text-[#111315]">{ex.date}</span>
                      <span>{ex.industry}</span>
                    </div>
                    <h4 className="font-display text-[17px] font-semibold text-[#111315] leading-snug">
                      {ex.name}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[13px] text-[#525866] mt-2">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{ex.location}</span>
                    </div>
                  </div>
                  <div className="mt-5 pt-4 border-t border-[#F2F4F7] flex items-center justify-between">
                    <SemanticStatus
                      tone={ex.verified ? 'success' : 'neutral'}
                      label={ex.verified ? 'Official Partner' : 'Direct Access'}
                    />
                    <span className="text-[13px] font-medium text-[#111315] inline-flex items-center gap-1">
                      View <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </SurfaceCard>
              ))}
            </div>
          </div>
        )}

        {activeRole === 'exhibitor' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <SurfaceCard className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="text-[12px] text-[#525866]">
                  International Aviation Expo · Stand B12 · 126 days remaining
                </div>
                <div className="flex items-baseline justify-between mt-3 mb-4">
                  <h3 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#111315]">
                    Exhibition readiness
                  </h3>
                  <span className="font-display text-[32px] font-semibold tabular-nums text-[#111315]">
                    65%
                  </span>
                </div>
                <div className="h-3 w-full bg-[#F2F4F7] rounded-[6px] overflow-hidden mb-6">
                  <div className="h-full w-[65%] kapt-hatch-emerald rounded-[6px]" />
                </div>

                <div className="space-y-2.5">
                  {[
                    { task: 'Confirm stand construction quotation', status: 'Pending approval', tone: 'warning' as const },
                    { task: 'Reserve KAPT Exclusives Business package', status: 'Confirmed', tone: 'success' as const },
                    { task: 'Publish stand appointment booking link', status: 'Active', tone: 'success' as const },
                  ].map((item) => (
                    <div
                      key={item.task}
                      className="flex items-center justify-between py-2.5 border-b border-[#F2F4F7] last:border-b-0 text-[13px]"
                    >
                      <span className="text-[#111315] font-medium">{item.task}</span>
                      <SemanticStatus tone={item.tone} label={item.status} />
                    </div>
                  ))}
                </div>
              </div>
            </SurfaceCard>

            <div className="lg:col-span-5">
              <HatchedBreakdownCard
                title="Exhibition budget ($25,000 cap)"
                heroAmount="$19,500"
                deltaLabel="78% committed"
                rows={[
                  { label: 'Exhibition space (Manual)', amountLabel: '$8,000', percent: 32, hatchClass: 'kapt-hatch-amber' },
                  { label: 'Stand construction (RFQ)', amountLabel: '$7,000', percent: 28, hatchClass: 'kapt-hatch-cobalt' },
                  { label: 'KAPT Exclusives rentals', amountLabel: '$2,000', percent: 12, hatchClass: 'kapt-hatch-emerald' },
                ]}
              />
            </div>
          </div>
        )}

        {activeRole === 'organiser' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total exhibitors', value: '400', meta: '8 batches of 50' },
              { label: 'Activated accounts', value: '285', meta: '71.3% activation' },
              { label: 'Available licences', value: '50', meta: '1 batch remaining' },
              { label: 'Organiser earnings (20%)', value: '$5,700', meta: 'Settles 1d pre-show' },
            ].map((kpi) => (
              <SurfaceCard key={kpi.label} padding="p-5">
                <div className="text-[13px] text-[#525866]">{kpi.label}</div>
                <div className="font-display text-[32px] font-semibold tracking-[-0.03em] text-[#111315] tabular-nums mt-2">
                  {kpi.value}
                </div>
                <div className="text-[12px] text-[#5B6270] mt-2">{kpi.meta}</div>
              </SurfaceCard>
            ))}
          </div>
        )}

        {activeRole === 'partner' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <SurfaceCard className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-[16px] font-semibold text-[#111315]">
                    Stand quotation comparison (10% KAPT commission)
                  </h3>
                  <p className="text-[13px] text-[#525866]">
                    Exhibitors compare verified builder bids side by side.
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                {[
                  { builder: 'Stand Builder A', quote: '$5,000', commission: '$500', spec: 'Custom fabrication · Installation included' },
                  { builder: 'Stand Builder B', quote: '$5,800', commission: '$580', spec: 'Custom fabrication · Lighting included' },
                  { builder: 'Stand Builder C', quote: '$6,200', commission: '$620', spec: 'Premium finishes · Full installation' },
                ].map((b) => (
                  <div
                    key={b.builder}
                    className="flex items-center justify-between py-2.5 border-b border-[#F2F4F7] last:border-b-0"
                  >
                    <div>
                      <div className="text-[14px] font-medium text-[#111315]">{b.builder}</div>
                      <div className="text-[12px] text-[#525866]">{b.spec}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[14px] font-semibold text-[#111315] tabular-nums">
                        {b.quote}
                      </div>
                      <div className="text-[12px] text-[#5B6270] tabular-nums">
                        {b.commission} KAPT fee
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-[16px] font-semibold text-[#111315]">
                    KAPT Exclusives rental packages
                  </h3>
                  <p className="text-[13px] text-[#525866]">
                    Date-locked inventory prevents double-booking across overlapping events.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(['Essential', 'Business', 'Executive'] as const).map((pkg) => {
                  const active = selectedPackage === pkg;
                  return (
                    <UiButton variant="plain" size="custom"
                      key={pkg}
                      type="button"
                      onClick={() => setSelectedPackage(pkg)}
                      className={`p-3.5 rounded-[14px] border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#111315] text-white border-[#111315]'
                          : 'bg-[#F6F7F9] text-[#111315] border-[#E5E7EB] hover:bg-white'
                      }`}
                    >
                      <div className="font-display text-[14px] font-semibold">{pkg}</div>
                      <div className={`text-[12px] mt-1 tabular-nums ${active ? 'text-white/80' : 'text-[#525866]'}`}>
                        {pkg === 'Essential' ? '$150 / event' : pkg === 'Business' ? '$380 / event' : '$740 / event'}
                      </div>
                    </UiButton>
                  );
                })}
              </div>
              <p className="text-[13px] text-[#525866]">
                Selected: <span className="font-medium text-[#111315]">{selectedPackage} Package</span> — includes delivery to stand, condition check, and post-event collection.
              </p>
            </SurfaceCard>
          </div>
        )}

        {activeRole === 'visitor' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Public Appointment Booking Engine */}
            <SurfaceCard className="lg:col-span-7 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[12px] text-[#525866]">
                    International Aviation Expo · Stand B12 · No account required
                  </div>
                  <h3 className="font-display text-[20px] font-semibold text-[#111315] mt-1">
                    Meet Exhibitor A (30-minute meeting)
                  </h3>
                </div>
                <Calendar className="w-5 h-5 text-[#525866] shrink-0" />
              </div>

              <div className="flex flex-wrap gap-2">
                {['14 Apr', '15 Apr', '16 Apr'].map((d) => (
                  <UiButton variant="plain" size="custom"
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d);
                      setBookingConfirmed(false);
                    }}
                    className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium border cursor-pointer transition-colors ${
                      selectedDate === d
                        ? 'bg-[#111315] text-white border-[#111315]'
                        : 'bg-white text-[#111315] border-[#E5E7EB] hover:bg-[#F6F7F9]'
                    }`}
                  >
                    {d}
                  </UiButton>
                ))}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {['09:00', '09:30', '10:00', '10:30', '11:00', '14:00'].map((slot) => (
                  <UiButton variant="plain" size="custom"
                    key={slot}
                    type="button"
                    onClick={() => {
                      setSelectedSlot(slot);
                      setBookingConfirmed(false);
                    }}
                    className={`py-2 rounded-[8px] font-mono text-[12px] font-medium border cursor-pointer transition-colors tabular-nums ${
                      selectedSlot === slot
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-[#F6F7F9] text-[#111315] border-[#E5E7EB] hover:bg-white'
                    }`}
                  >
                    {slot}
                  </UiButton>
                ))}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-[13px] text-[#525866] inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  Selected: {selectedDate} · {selectedSlot} EAT · 30 min
                </span>
                <Button
                  variant={bookingConfirmed ? 'accent' : 'primary'}
                  size="sm"
                  onClick={() => setBookingConfirmed(true)}
                >
                  {bookingConfirmed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Appointment confirmed
                    </>
                  ) : (
                    'Confirm appointment'
                  )}
                </Button>
              </div>
            </SurfaceCard>

            {/* Returning Visitor One-Tap QR Connect */}
            <SurfaceCard className="lg:col-span-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[12px] text-[#525866]">
                    Reusable visitor session · Stand B12
                  </span>
                  <QrCode className="w-4 h-4 text-[#111315]" />
                </div>
                <h3 className="font-display text-[19px] font-semibold text-[#111315]">
                  Welcome back, Bennie.
                </h3>
                <p className="text-[13px] text-[#525866] mt-1">
                  Share your saved business details with Exhibitor A in one tap.
                </p>

                <div className="mt-4 p-3.5 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#111315] text-white text-[12px] font-semibold flex items-center justify-center shrink-0">
                    BW
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#111315]">Bennie Wambua</div>
                    <div className="text-[12px] text-[#525866] truncate">
                      Example Company · Procurement Director
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <Button
                  variant={visitorShared ? 'accent' : 'primary'}
                  size="sm"
                  className="w-full"
                  onClick={() => setVisitorShared(true)}
                >
                  {visitorShared ? 'Details shared with Stand B12' : 'Share my details'}
                </Button>
              </div>
            </SurfaceCard>
          </div>
        )}

        {activeRole === 'admin' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'Exhibitions & Partnerships', metric: '10 active', detail: '4–6 month rolling pipeline · Organiser verification queue' },
              { title: 'KAPT Exclusives Inventory', metric: '94.2% utilisation', detail: 'Date-locked stock across 6 equipment categories' },
              { title: 'Billing & Audit Logs', metric: '$550,000 YTD', detail: 'Licences ($320k) · Rentals ($180k) · Commissions ($50k)' },
            ].map((mod) => (
              <SurfaceCard key={mod.title} padding="p-5">
                <div className="flex items-center gap-2 text-[13px] text-[#525866]">
                  <Building2 className="w-4 h-4 text-[#111315]" />
                  <span>{mod.title}</span>
                </div>
                <div className="font-display text-[26px] font-semibold tracking-[-0.02em] text-[#111315] tabular-nums mt-2">
                  {mod.metric}
                </div>
                <p className="text-[13px] text-[#525866] mt-2 leading-relaxed">{mod.detail}</p>
              </SurfaceCard>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}


