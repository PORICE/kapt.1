import {LiquidHeart} from '../components/motion/LiquidHeart'
import { FilterToolbar } from '@/components/FilterToolbar'
import {Confirmation, sharedCard, sharedDetail} from '@/components/motion/feedback'
import { LoadFailure } from '@/components/LoadFailure'
import { CardGridSkeleton, ListSkeleton } from '@/components/Skeletons'
import { venueZone, slotInstant } from '../utils/venueTime'
import { CountUp } from '@/components/motion/CountUp'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { getTenantProfile, tenantSlug } from '../tenant/tenantProfile';
import {
  formatDate,
  formatMonthBadge,
  formatNumber,
  formatPlural,
} from '../utils/format';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Calendar as CalendarIcon,
  Globe,
  ArrowRight,
  ArrowLeft,
  Share2,
  Check,
  Building2,
  QrCode,
  Download,
  RotateCcw,
  CalendarPlus,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import {
  Exhibition,
  joinExhibitionWorkspace,
  listPublicExhibitions,
  seedSampleExhibitions,
} from '../firebase/kaptService';
import {
  BookingProfile,
  buildPublicStandUrl,
  downloadAppointmentIcs,
  getVisitorSession,
  removeVisitorBookedPass,
  subscribePublicBookingProfilesByExhibition,
  VisitorBookedPass,
  VisitorSession,
} from '../firebase/phase4Service';
import { useAuth } from '../firebase/authContext';
import {
  Button,
  Drawer,
  EmptyState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
  ToolbarDropdown,
} from '../design-system/components/Primitives';

function readInitialFilterParam(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  return new URLSearchParams(window.location.search).get(key) || fallback;
}

function getSkeletonCount(): number {
  if (typeof window === 'undefined') return 3;
  return window.innerWidth >= 1024 ? 6 : window.innerWidth >= 768 ? 4 : 2;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      // A pending permission prompt can leave writeText unresolved; bound the wait.
      const write = navigator.clipboard.writeText(text).then(
        () => true,
        () => false
      );
      const timeout = new Promise<boolean>((resolve) => {
        window.setTimeout(() => resolve(false), 1200);
      });
      if (await Promise.race([write, timeout])) return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function exhibitionIcs(ex: Exhibition): string {
  const end = ex.endDate || ex.startDate;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${getTenantProfile().name}//Exhibitions//EN`,
    'BEGIN:VEVENT',
    `UID:${tenantSlug()}-${ex.id}@${getTenantProfile().emailDomain}`,
    `DTSTAMP:20260101T000000Z`,
    `DTSTART:${ex.startDate.replace(/-/g, '')}T000000`,
    `DTEND:${end.replace(/-/g, '')}T000000`,
    `SUMMARY:${ex.name}`,
    `LOCATION:${ex.venue}, ${ex.city}, ${ex.country}`,
    `DESCRIPTION:${ex.name}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}


function classifyExhibitionSchedule(
  ex: Exhibition,
  nowMs: number
): { tone: 'success' | 'warning' | 'info' | 'neutral'; label: string } {
  const startMs = Date.parse(`${ex.startDate}T00:00:00Z`);
  const endMs = Date.parse(`${(ex.endDate || ex.startDate)}T23:59:59Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return { tone: ex.partnershipVerified ? 'success' : 'neutral', label: ex.status };
  }
  if (nowMs >= startMs && nowMs <= endMs) {
    return { tone: 'success', label: 'Live now' };
  }
  if (nowMs < startMs) {
    const days = Math.ceil((startMs - nowMs) / 86_400_000);
    if (days <= 7) {
      return { tone: 'warning', label: `Starts in ${formatPlural(days, 'day')}` };
    }
    return { tone: ex.partnershipVerified ? 'success' : 'info', label: ex.partnershipVerified ? 'Official Partner' : ex.status };
  }
  return { tone: 'neutral', label: 'Past event' };
}

function classifyVisitorPassStatus(
  pass: VisitorBookedPass,
  fallbackZone: string,
  nowMs: number
): { tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; label: string; isUrgent: boolean } {
  const zone = pass.timeZone || fallbackZone;
  let startMs = pass.startsAt ? Date.parse(pass.startsAt) : NaN;
  if (!Number.isFinite(startMs)) {
    const instant = zone ? slotInstant(pass.slotDate, pass.slotTime, zone) : null;
    startMs = instant ? instant.getTime() : Date.parse(`${pass.slotDate}T${pass.slotTime.padStart(5, '0')}:00`);
  }
  if (!Number.isFinite(startMs)) {
    return { tone: 'info', label: 'Confirmed', isUrgent: false };
  }
  const endMs = startMs + Math.max(15, pass.durationMinutes || 30) * 60_000;
  if (nowMs > endMs) {
    return { tone: 'neutral', label: 'Window passed', isUrgent: false };
  }
  if (nowMs > startMs + 10 * 60_000) {
    return { tone: 'danger', label: 'Check-in overdue', isUrgent: true };
  }
  if (nowMs >= startMs) {
    return { tone: 'info', label: 'In session', isUrgent: true };
  }
  if (nowMs >= startMs - 60 * 60_000) {
    return { tone: 'warning', label: 'Starting soon', isUrgent: true };
  }
  return { tone: 'success', label: 'Upcoming', isUrgent: false };
}

export function PublicCalendarPage({
  onNavigateWorkspace,
  onTriggerOnboarding,
  refreshNonce = 0,
  initialExhibitionId,
  initialWorkspaceId,
  onClearInitialTarget,
}: {
  onNavigateWorkspace: () => void;
  onTriggerOnboarding: () => void;
  refreshNonce?: number;
  initialExhibitionId?: string;
  initialWorkspaceId?: string;
  onClearInitialTarget?: () => void;
}) {
  const { user, profile, signInWithGoogle } = useAuth();
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const exhibitionSearch = React.useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState(() => readInitialFilterParam('search', ''));
  const [countryFilter, setCountryFilter] = useState(() => readInitialFilterParam('country', 'All countries'));
  const [industryFilter, setIndustryFilter] = useState(() => readInitialFilterParam('industry', 'All industries'));
  const [monthFilter, setMonthFilter] = useState(() => readInitialFilterParam('month', 'All dates'));
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'country'>(() => {
    const saved = readInitialFilterParam('sort', 'date');
    return saved === 'name' || saved === 'country' ? saved : 'date';
  });
  const [selectedExhibition, setSelectedExhibition] = useState<Exhibition | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  /** Exhibition awaiting review + terms + payment confirmation for $100 activation. */
  const [activationReview, setActivationReview] = useState<Exhibition | null>(null);
  const [activationConsent, setActivationConsent] = useState(false);
  const [standInput, setStandInput] = useState('');

  // Phase 4: Zero-account Visitor Engagement & Appointment Engine state
  const [directoryError,setDirectoryError] = useState('')
  const [attempt,retryDirectory] = useState(0)
  const [bookingProfiles, setBookingProfiles] = useState<BookingProfile[]>([]);
  const [standQuery, setStandQuery] = useState('');
  const [standFilter, setStandFilter] = useState<'all' | 'qr' | 'visited' | 'saved' | 'meetings'>('all');
  const savedKey = JSON.stringify(['kapt.savedStands', user?.uid || 'guest', selectedExhibition?.id]);
  const [savedRevision,refreshSaved] = useState(0);
  const savedStands = useMemo(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(savedKey) || '[]');
      if (Array.isArray(ids)) return new Set<string>(ids.filter(id => typeof id === 'string'));
    } catch { /* Browsing still works when storage is unavailable. */ }
    return new Set<string>();
  }, [savedKey, savedRevision]);
  const [heartRevision,refreshHearts] = useState(0);
  const [saveError,setSaveError] = useState(false);
  useEffect(() => {
    setStandFilter('all');
    setStandQuery('');
    setSaveError(false);
    function sync(e: StorageEvent) {
      if (!e.key || e.key === savedKey) { refreshSaved(n => n + 1); refreshHearts(n => n + 1); }
    }
    window.addEventListener('storage',sync);
    return () => window.removeEventListener('storage',sync);
  }, [savedKey]);
  function saveStand(id: string, saved: boolean) {
    const next = new Set(savedStands);
    if (saved) next.add(id);
    else next.delete(id);
    try {
      localStorage.setItem(savedKey,JSON.stringify([...next]));
      setSaveError(false);
    } catch { setSaveError(true); }
    refreshSaved(n => n + 1);
  }
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [visitorSession, setVisitorSession] = useState<VisitorSession | null>(null);
  const [confirmRemovePassId, setConfirmRemovePassId] = useState<string | null>(null);

  // Persist the public search/filters/view in the URL so filtered views can
  // be shared and restored on load. Unrelated query params (e.g. `exhibition`,
  // `ws`, `mode`, `workspace`, `ticket`) are preserved.
  useEffect(() => {
    const FILTER_KEYS = ['search', 'country', 'industry', 'month', 'view', 'sort'];
    const url = new URL(window.location.href);
    for (const key of FILTER_KEYS) url.searchParams.delete(key);
    if (searchQuery.trim()) url.searchParams.set('search', searchQuery.trim());
    if (countryFilter !== 'All countries') url.searchParams.set('country', countryFilter);
    if (industryFilter !== 'All industries') url.searchParams.set('industry', industryFilter);
    if (monthFilter !== 'All dates') url.searchParams.set('month', monthFilter);
    url.searchParams.delete('calendarMonth');
    if (sortBy !== 'date') url.searchParams.set('sort', sortBy);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url.href);
  }, [searchQuery, countryFilter, industryFilter, monthFilter, sortBy]);

  const [loadError,setLoadError] = useState('')
  const loadExhibitions = async () => {
    setLoadError('')
    setLoading(true);
    try {
      const items = await listPublicExhibitions();
      setExhibitions(items);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExhibitions();
  }, [refreshNonce]);

  // Apply deep link from props or URL query (?exhibition=...&ws=...)
  useEffect(() => {
    if (exhibitions.length === 0) return;
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const queryExId = initialExhibitionId || params?.get('exhibition') || '';
    if (queryExId) {
      const match = exhibitions.find((e) => e.id === queryExId);
      if (match) {
        setSelectedExhibition(match);
      }
    }
  }, [exhibitions, initialExhibitionId, initialWorkspaceId]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Load & subscribe live to participating exhibitor booking/QR profiles & visitor session when an exhibition is opened
  useEffect(() => {
    let active = true;
    if (!selectedExhibition) {
      setBookingProfiles([]);
      setStandQuery('');
      setStandFilter('all');
      setConfirmRemovePassId(null);
      return;
    }

    const session = getVisitorSession(selectedExhibition.id);
    setVisitorSession(session);
    setConfirmRemovePassId(null);
    setDirectoryError('');
    setLoadingDirectory(true);

    const unsubscribe = subscribePublicBookingProfilesByExhibition({
      exhibitionId: selectedExhibition.id,
      onData: (profiles) => {
        if (!active) return;
        setBookingProfiles(profiles);
        setLoadingDirectory(false);
        setDirectoryError('');
      },
      onError: (err) => {
        if (!active) return;
        setDirectoryError(getErrorMessage(err));
        setBookingProfiles([]);
        setLoadingDirectory(false);
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [selectedExhibition?.id, refreshNonce, attempt]);


  const countries = useMemo(
    () => ['All countries', ...Array.from(new Set(exhibitions.map((e) => e.country))).sort()],
    [exhibitions]
  );

  const industries = useMemo(
    () => ['All industries', ...Array.from(new Set(exhibitions.map((e) => e.industry))).sort()],
    [exhibitions]
  );

  const months = useMemo(() => {
    const keys = Array.from(
      new Set(exhibitions.map((e) => e.startDate.slice(0, 7)))
    ).sort();
    return ['All dates', ...keys];
  }, [exhibitions]);

  const filteredExhibitions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = exhibitions.filter((ex) => {
      const matchesSearch =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.city.toLowerCase().includes(q) ||
        ex.venue.toLowerCase().includes(q) ||
        ex.industry.toLowerCase().includes(q);
      const matchesCountry = countryFilter === 'All countries' || ex.country === countryFilter;
      const matchesIndustry = industryFilter === 'All industries' || ex.industry === industryFilter;
      const matchesMonth = monthFilter === 'All dates' || ex.startDate.startsWith(monthFilter);
      return matchesSearch && matchesCountry && matchesIndustry && matchesMonth;
    });
    if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'country') {
      list.sort((a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
    }
    return list;
  }, [exhibitions, searchQuery, countryFilter, industryFilter, monthFilter, sortBy]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    countryFilter !== 'All countries' ||
    industryFilter !== 'All industries' ||
    monthFilter !== 'All dates';

  const visibleCount = filteredExhibitions.length;
  const noMatchingExhibitions = visibleCount === 0;

  function clearExhibitionFilters() {
    setSearchQuery('');
    setCountryFilter('All countries');
    setIndustryFilter('All industries');
    setMonthFilter('All dates');
    exhibitionSearch.current?.focus();
  }

  function standLink(id:string,stand:string,mode:string){
    const url=new URL(buildPublicStandUrl(selectedExhibition?.id||'',stand,id))
    url.searchParams.set('mode',mode)
    if(new URLSearchParams(location.search).get('salesLocal')==='visitor')url.searchParams.set('salesLocal','visitor')
    return url.toString()
  }
  useEffect(()=>{
    if(initialWorkspaceId&&selectedExhibition?.id===initialExhibitionId)
      location.assign(standLink(initialWorkspaceId,'','qr'))
  },[initialWorkspaceId,initialExhibitionId,selectedExhibition?.id])
  const directoryStats = useMemo(() => {
    const sharedSet = new Set(visitorSession?.sharedWorkspaceIds ?? []);
    const qrReadyCount = bookingProfiles.filter((bp) => bp.qrEnabled).length;
    const visitedCount = bookingProfiles.filter((bp) => sharedSet.has(bp.workspaceId)).length;
    return {
      totalCount: bookingProfiles.length,
      qrReadyCount,
      visitedCount,
    };
  }, [bookingProfiles, visitorSession]);

  const filteredBookingProfiles = useMemo(() => {
    const q = standQuery.trim().toLowerCase();
    const sharedSet = new Set(visitorSession?.sharedWorkspaceIds ?? []);
    return bookingProfiles.filter((bp) => {
      if (standFilter === 'saved' && !savedStands.has(bp.workspaceId)) return false;
      if (standFilter === 'meetings' && !bp.bookingEnabled) return false;
      if (standFilter === 'qr' && !bp.qrEnabled) return false;
      if (standFilter === 'visited' && !sharedSet.has(bp.workspaceId)) return false;
      if (q) {
        const hay = `${bp.companyName} ${bp.standNumber} ${bp.tagline ?? ''} ${bp.meetingLocation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookingProfiles, standFilter, standQuery, visitorSession, savedStands]);

  const timeZoneName = venueZone(selectedExhibition);
  const savedPassesSummary = useMemo(() => {
    const passes = visitorSession?.bookedPasses ?? [];
    let urgentCount = 0;
    let overdueCount = 0;
    let upcomingCount = 0;
    for (const pass of passes) {
      const st = classifyVisitorPassStatus(pass, timeZoneName, nowMs);
      if (st.tone === 'danger') overdueCount += 1;
      if (st.isUrgent) urgentCount += 1;
      if (st.tone === 'success' || st.tone === 'warning') upcomingCount += 1;
    }
    return { passes, urgentCount, overdueCount, upcomingCount };
  }, [visitorSession?.bookedPasses, timeZoneName, nowMs]);

  /** Open an exhibition as a routed detail view, pushing a history entry. */
  const openExhibition = (ex: Exhibition) => {
    sharedDetail(() => setSelectedExhibition(ex));
    const url = new URL(window.location.href);
    url.searchParams.set('exhibition', ex.id);
    window.history.pushState(null, '', url.toString());
  };

  /** Close the exhibition detail, popping the query params that scoped it. */
  const closeExhibitionDetail = () => {
    sharedDetail(() => setSelectedExhibition(null));
    const url = new URL(window.location.href);
    url.searchParams.delete('exhibition');
    url.searchParams.delete('ws');
    url.searchParams.delete('mode');
    window.history.pushState(null, '', url.toString());
  };

  // Support browser back/forward + shared links for the exhibition detail.
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const exhibitionId = params.get('exhibition') || '';
      if (!exhibitionId) {
        setSelectedExhibition(null);
        return;
      }
      const match = exhibitions.find((e) => e.id === exhibitionId);
      if (match) setSelectedExhibition(match);
    };
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [exhibitions]);

  const handleCopyShareLink = async (ex: Exhibition) => {
    const url = `${window.location.origin}/?exhibition=${encodeURIComponent(ex.id)}`;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedId(ex.id);
      setTimeout(() => setCopiedId(null), 1600);
    } else {
      setCopyNotice(true);
    }
  };

  const handleJoinAsExhibitor = async (ex: Exhibition) => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (!profile) {
      onTriggerOnboarding();
      return;
    }
    // Review + terms + payment step before activation, not a one-tap commit.
    setActivationConsent(false);
    setActivationReview(ex);
  };

  const handleConfirmActivation = async () => {
    if (!activationReview || !user || !profile) return;
    if (!activationConsent) return;
    const ex = activationReview;
    setActivationReview(null);
    setActionBusy(true);
    setActionMessage(null);
    try {
      await joinExhibitionWorkspace({
        exhibition: ex,
        ownerUid: user.uid,
        companyName: profile.organisationName,
        standNumber: standInput || 'Pending allocation',
      });
      setActionMessage('Exhibitor workspace created for this exhibition.');
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleSeedSamples = async () => {
    if (!user) return;
    setActionBusy(true);
    try {
      await seedSampleExhibitions(user.uid, user.displayName || 'Super Admin');
      await loadExhibitions();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  if (selectedExhibition) {
    const startFmt = formatMonthBadge(selectedExhibition.startDate);
    const endFmt = formatMonthBadge(selectedExhibition.endDate);
    return (
      <div data-calendar="detail" className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <UiButton variant="plain" size="custom"
            type="button"
            onClick={() => {
              closeExhibitionDetail();

              setActionMessage(null);
              onClearInitialTarget?.();
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to exhibitions
          </UiButton>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleCopyShareLink(selectedExhibition)}
          >
            <Confirmation done={copiedId === selectedExhibition.id} icon={Share2} success="Link copied">Share exhibition</Confirmation>
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <SurfaceCard style={sharedCard(selectedExhibition.id)} className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm text-muted-foreground">
                <span>{selectedExhibition.industry}</span>
                <span aria-hidden="true" className="mx-2">·</span>
                <span>{selectedExhibition.status}</span>
                <span aria-hidden="true" className="mx-2">·</span>
                <span>Organised by {selectedExhibition.organiserName}</span>
              </div>
              <SemanticStatus
                tone={selectedExhibition.partnershipVerified ? 'success' : 'neutral'}
                label={
                  selectedExhibition.partnershipVerified
                    ? `Verified ${getTenantProfile().name} Partner`
                    : 'Independent Listing'
                }
              />
            </div>

            <div>
              <h1 className="font-display text-4xl font-semibold tracking-[-0.025em] text-foreground [text-wrap:balance]">
                {selectedExhibition.name}
              </h1>
              <p className="text-base text-muted-foreground mt-4 leading-relaxed">
                {selectedExhibition.description ||
                  'Exhibition preparation, commercial rentals, stand construction requests, and visitor appointment scheduling.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-secondary">
              <div>
                <div className="text-sm text-subtle">Exhibition dates</div>
                <div className="text-sm font-medium text-foreground mt-1 tabular-nums">
                  {startFmt.full} – {endFmt.full}
                </div>
              </div>
              <div>
                <div className="text-sm text-subtle">Venue &amp; city</div>
                <div className="text-sm font-medium text-foreground mt-1">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selectedExhibition.venue}, ${selectedExhibition.city}, ${selectedExhibition.country}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-border underline-offset-2 hover:decoration-foreground"
                  >
                    {selectedExhibition.venue}
                  </a>
                  , {selectedExhibition.city}, {selectedExhibition.country}
                </div>
              </div>
              <div>
                <div className="text-sm text-subtle">Expected exhibitors</div>
                <div className="text-sm font-medium text-foreground mt-1 tabular-nums">
                  {formatNumber(selectedExhibition.expectedExhibitors)} companies
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-secondary flex flex-wrap items-center gap-4 text-sm">
              {selectedExhibition.officialWebsite && (
                <a
                  href={selectedExhibition.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-medium text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
                >
                  <Globe className="w-4 h-4 text-foreground" aria-hidden="true" />
                  Official website
                </a>
              )}
              <a
                href={`data:text/calendar;charset=utf-8,${encodeURIComponent(exhibitionIcs(selectedExhibition))}`}
                download={`${tenantSlug()}-exhibition-${selectedExhibition.startDate.replace(/-/g, '')}.ics`}
                className="inline-flex items-center gap-2 font-medium text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
              >
                <CalendarPlus className="w-4 h-4 text-foreground" aria-hidden="true" />
                Add dates to calendar (.ics)
              </a>
            </div>
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-4 flex flex-col justify-between space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-foreground">
                Participate in this exhibition
              </h2>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                {selectedExhibition.partnershipVerified
                  ? `This exhibition is an official ${getTenantProfile().name} partner. Access your exhibitor workspace or request direct onboarding.`
                  : 'This listing is independent and does not imply an official organiser partnership. Exhibitors may still request direct workspace access.'}
              </p>

              <div className="mt-4 space-y-2">
                <label className="block text-sm font-medium text-muted-foreground" htmlFor="stand-num-input">
                  Stand number (optional)
                </label>
                <Input
                  id="stand-num-input"
                  type="text"
                  value={standInput}
                  onChange={(e) => setStandInput(e.target.value)}
                  placeholder="e.g. Stand B12"
                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm text-foreground focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>

            <div className="space-y-2">
              {actionMessage && (
                <div className="p-4 rounded-lg bg-success-soft border border-success-soft text-sm text-success">
                  {actionMessage}
                </div>
              )}

              <Button
                variant="primary"
                className="w-full"
                disabled={actionBusy}
                data-magnetic="" onClick={() => handleJoinAsExhibitor(selectedExhibition)}
              >
                {!user
                  ? 'Sign in to access exhibitor workspace'
                  : !profile
                  ? 'Complete onboarding to join'
                  : actionBusy
                  ? 'Creating workspace...'
                  : 'Activate workspace ($100)'}
              </Button>

              {actionMessage && (
                <Button variant="secondary" className="w-full" onClick={onNavigateWorkspace}>
                  Go to my workspace
                  <ArrowRight className="w-4 h-4" />
                </Button>
              )}
            </div>
          </SurfaceCard>
        </div>

        {/* Phase 4: Zero-Account Visitor Appointment Booking & Reusable Stand QR Session (§13 & §14) */}
        <SurfaceCard className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-secondary">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Exhibitor Directory & Visitor Access · No visitor account required
              </p>
              <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-foreground mt-1">
                Choose an exhibitor
              </h2>
            </div>

          </div>

          {loadingDirectory ? (
            <ListSkeleton rows={3} label="Loading participating exhibitor stands…" />
          ) : directoryError ? <LoadFailure operation="the exhibitor directory" error={directoryError} retry={()=>retryDirectory(n=>n+1)} /> : bookingProfiles.length === 0 ? (
            <EmptyState
              icon={<QrCode aria-hidden="true" />}
              title="No public stands yet"
              description={`Exhibitors participating in ${selectedExhibition.name} can enable public appointment booking and Stand QR check-in from Connect in their workspace.`}
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      closeExhibitionDetail();

                      onClearInitialTarget?.();
                    }}
                  >
                    Browse other exhibitions
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => { void handleJoinAsExhibitor(selectedExhibition); }}
                  >
                    Activate your stand workspace
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="space-y-6">
              {/* Live Participating Stand Directory & Saved Pass Bar */}
              <div className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-muted-foreground">
                      Participating stands ({formatNumber(directoryStats.totalCount)})
                    </span>
                    <SemanticStatus tone="success" label={`${directoryStats.qrReadyCount} QR active`} />
                    {savedPassesSummary.passes.length > 0 && (
                      <SemanticStatus
                        tone={savedPassesSummary.overdueCount > 0 ? 'danger' : savedPassesSummary.urgentCount > 0 ? 'warning' : 'info'}
                        label={`${formatPlural(savedPassesSummary.passes.length, 'saved pass')}${savedPassesSummary.urgentCount > 0 ? ` · ${savedPassesSummary.urgentCount} active` : ''}`}
                      />
                    )}
                    {visitorSession && (
                      <span className="text-sm text-success font-medium">
                        Pass active: {visitorSession.firstName} ({visitorSession.company})
                      </span>
                    )}
                  </div>

                  {bookingProfiles.length > 0 && (
                    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                      <Input
                        aria-label="Search participating stands"
                        value={standQuery}
                        onChange={(e) => setStandQuery(e.target.value)}
                        placeholder="Search company or stand number..."
                        className="h-9 px-4 rounded-lg border border-border bg-background text-sm sm:w-64"
                      />
                      <SegmentedTabs
                        ariaLabel="Filter participating stands"
                        value={standFilter}
                        onChange={setStandFilter}
                        options={[
                          { value: 'all', label: `All (${directoryStats.totalCount})` },
                          { value: 'saved', label: `Saved (${bookingProfiles.filter(bp=>savedStands.has(bp.workspaceId)).length})` },
                          { value: 'meetings', label: 'Meetings' },
                          { value: 'qr', label: `QR active (${directoryStats.qrReadyCount})` },
                          { value: 'visited', label: `Visited (${directoryStats.visitedCount})` },
                        ]}
                      />
                    </div>
                  )}
                </div>

                <p className="text-sm text-muted-foreground">Save stands on this device without sharing your details.</p>
                {saveError && <p role="alert">Could not save changes. Allow browser storage and try again.</p>}
                {bookingProfiles.length > 0 && (
                  filteredBookingProfiles.length === 0 ? (
                    <EmptyState
                      icon={<Search aria-hidden="true" />}
                      title="No stands match your directory filter"
                      description="Clear your stand search or switch back to all participating stands."
                      action={
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setStandQuery('');
                            setStandFilter('all');
                          }}
                        >
                          Show all stands ({directoryStats.totalCount})
                        </Button>
                      }
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {filteredBookingProfiles.map(bp=>{
                        return <article key={bp.workspaceId} className="flex min-w-0 items-start rounded-2xl bg-card">
                          <a href={standLink(bp.workspaceId,bp.standNumber,bp.qrEnabled?'qr':'book')}
                          className="flex min-w-0 flex-1 flex-col gap-2 rounded-2xl p-4 [overflow-wrap:anywhere]">
                          <strong>{bp.companyName}</strong><span>Stand {bp.standNumber}</span>
                          <span className="text-sm text-muted-foreground">{[bp.qrEnabled&&'Share details',bp.bookingEnabled&&'Book a meeting',visitorSession?.sharedWorkspaceIds.includes(bp.workspaceId)&&'Visited'].filter(Boolean).join(' · ')}</span>
                          </a>
                          <LiquidHeart key={JSON.stringify([savedKey,heartRevision,saveError && savedRevision])}
                            label={'Save '+bp.companyName+' stand '+bp.standNumber}
                            className="m-2 grid size-11 shrink-0 place-items-center rounded-full"
                            size={20} saved={savedStands.has(bp.workspaceId)}
                            onChange={next=>saveStand(bp.workspaceId,next)}/>
                        </article>
                      })}
                    </div>
                  )
                )}
              </div>

                    {/* Saved Visitor Pass & Live Check-In Queue */}
                    {savedPassesSummary.passes.length > 0 && (
                      <div className="kapt-panel p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            My saved stand passes ({savedPassesSummary.passes.length})
                          </span>
                          {savedPassesSummary.overdueCount > 0 ? (
                            <SemanticStatus tone="danger" label={`${savedPassesSummary.overdueCount} check-in due`} />
                          ) : savedPassesSummary.urgentCount > 0 ? (
                            <SemanticStatus tone="warning" label={`${savedPassesSummary.urgentCount} active now`} />
                          ) : (
                            <SemanticStatus tone="info" label={`${savedPassesSummary.upcomingCount} upcoming`} />
                          )}
                        </div>

                        {savedPassesSummary.overdueCount > 0 && (
                          <div role="status" className="rounded-lg border border-danger/30 bg-danger-soft p-2 flex items-start gap-2 text-sm text-danger">
                            <AlertTriangle className="w-4 h-4 mt-1 shrink-0" aria-hidden="true" />
                            <span>
                              {formatPlural(savedPassesSummary.overdueCount, 'meeting')} passed its start time—head to the stand or show your pass code below.
                            </span>
                          </div>
                        )}

                        <div className="space-y-2">
                          {savedPassesSummary.passes.map((pass) => {
                            const status = classifyVisitorPassStatus(pass, timeZoneName, nowMs);
                            const isConfirmingRemove = confirmRemovePassId === pass.id;
                            return (
                              <div key={pass.id} className="rounded-lg border border-border bg-card p-4 space-y-2 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-foreground truncate">
                                    {pass.companyName} · Stand {pass.standNumber}
                                  </span>
                                  <SemanticStatus tone={status.tone} label={status.label} />
                                </div>
                                <div className="font-mono text-sm text-muted-foreground tabular-nums">
                                  {formatDate(pass.slotDate)} · {pass.slotTime} · {pass.passCode}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => {
                                      try {
                                        downloadAppointmentIcs(
                                          {
                                            ...pass,
                                            exhibitionId: selectedExhibition.id,
                                            exhibitionName: selectedExhibition.name,
                                            ownerUid: '',
                                            organiserUid: '',
                                            status: 'Scheduled',
                                            source: 'public_link',
                                          },
                                          timeZoneName
                                        );
                                      } catch (err) {
                                        notify.error(getErrorMessage(err));
                                      }
                                    }}
                                  >
                                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                    .ics
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => location.assign(standLink(pass.workspaceId,pass.standNumber,'book'))}
                                  >
                                    View stand
                                  </Button>
                                  {!isConfirmingRemove && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      aria-label={`Remove saved pass ${pass.passCode}`}
                                      onClick={() => setConfirmRemovePassId(pass.id)}
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
                                    </Button>
                                  )}
                                </div>
                                {isConfirmingRemove && (
                                  <div
                                    role="alert"
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger-soft p-2"
                                  >
                                    <span className="text-sm text-danger font-medium">
                                      Remove {pass.passCode} from saved passes?
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => setConfirmRemovePassId(null)}
                                      >
                                        Keep
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="danger"
                                        size="sm"
                                        onClick={() => {
                                          const next = removeVisitorBookedPass(selectedExhibition.id, pass.id);
                                          if (next) setVisitorSession(next);
                                          setConfirmRemovePassId(null);
                                          notify.success('Pass removed from this device.');
                                        }}
                                      >
                                        Remove
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
            </div>
          )}
        </SurfaceCard>

        {/* Review + terms + payment before $100 workspace activation */}
        <Drawer
          open={activationReview !== null}
          onClose={() => setActivationReview(null)}
          title="Review & activate workspace"
          ariaLabel="Review and activate exhibitor workspace"
          widthClass="w-[min(94vw,560px)]"
        >
          {activationReview && (
            <div className="h-full space-y-4 overflow-y-auto p-6 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Exhibitor workspace activation
                </p>
                <h2 className="font-display text-xl font-semibold text-foreground mt-1">
                  Review &amp; activate
                </h2>
              </div>

              <dl className="divide-y divide-secondary rounded-lg border border-border">
                <div className="flex items-start justify-between gap-4 px-4 py-4">
                  <dt className="text-muted-foreground">Exhibition</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                    {activationReview.name}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-4">
                  <dt className="text-muted-foreground">Dates</dt>
                  <dd className="max-w-[60%] text-right font-medium text-foreground">
                    {formatMonthBadge(activationReview.startDate).full} –{' '}
                    {formatMonthBadge(activationReview.endDate).full}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-4">
                  <dt className="text-muted-foreground">Venue</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                    {activationReview.venue}, {activationReview.city}, {activationReview.country}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-4">
                  <dt className="text-muted-foreground">Organiser</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                    {activationReview.organiserName}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-4">
                  <dt className="text-muted-foreground">Your organisation</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                    {profile?.organisationName || 'Your organisation'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-4">
                  <dt className="text-muted-foreground">Stand number</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                    {standInput || 'Pending allocation'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-4">
                  <dt className="text-muted-foreground">Price</dt>
                  <dd className="text-right font-semibold text-foreground">USD 100 per event</dd>
                </div>
              </dl>

              <section>
                <h3 className="font-display text-base font-semibold text-foreground mb-2">
                  What&rsquo;s included
                </h3>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    'Stand preparation checklist + readiness tracking',
                    'Budget, expenses, and invoices register',
                    'Stand construction, exclusives & rental requests',
                    'Service directory quote requests',
                    'Team + documents workspace',
                    'Appointment booking + stand QR check-in',
                    'Lead capture, CSV import/export, and reports',
                    'ROI reporting + post-show window',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>

              <section
                role="note"
                className="rounded-lg border border-warning-soft bg-warning-soft p-4 text-sm leading-relaxed text-warning"
              >
                <strong className="font-semibold">Payment &amp; terms.</strong> The commercial term is{' '}
                <strong className="font-semibold">USD 100 per exhibition workspace</strong>.{' '}
                <strong className="font-semibold">No card payment is collected on this screen</strong>; payment,
                invoicing, refunds, cancellation, taxes, and {getTenantProfile().name}/organiser revenue share follow the{' '}
                {getTenantProfile().name} commercial terms. Workspace access is created once you confirm; billing status is tracked separately, not
                represented as already paid here. Licence share / commission terms apply per exhibition. Review
                applicable Terms of Service, Privacy Policy, invoice instructions, cancellation policy, and legal
                approvals before committing.
              </section>

              <details className="rounded-lg border border-border bg-secondary p-4">
                <summary className="cursor-pointer text-sm font-semibold text-foreground">
                  Key terms summary
                </summary>
                <ul className="mt-2 list-disc space-y-2 pl-4 text-sm text-muted-foreground">
                  <li>One USD 100 workspace per exhibition per exhibitor, unless otherwise confirmed in writing.</li>
                  <li>{getTenantProfile().name} and organiser share arrangements follow published licence terms.</li>
                  <li>Rentals, stand construction, services, and exclusives are separate ordered items with their own terms.</li>
                  <li>Appointment/QR shares only the details a visitor chooses to share with this exhibitor.</li>
                  <li>Cancellation, refunds, invoicing timing, taxes, and dispute resolution are confirmed on invoices or a separate order confirmation.</li>
                </ul>
              </details>

              <div className="pt-1">
                <label className="flex items-start gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={activationConsent}
                    onChange={(event) => setActivationConsent(event.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-border"
                  />
                  <span>
                    I have reviewed the price, inclusions, payment/invoicing terms, cancellation, privacy, and
                    commercial terms, and agree to proceed.
                  </span>
                </label>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="secondary" onClick={() => setActivationReview(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!activationConsent || actionBusy}
                  onClick={() => { void handleConfirmActivation(); }}
                >
                  {actionBusy ? 'Activating…' : 'Activate workspace'}
                </Button>
              </div>
            </div>
          )}
        </Drawer>
      </div>
    );
  }

  return (
    <div data-calendar="directory" className="space-y-6">
      {/* Hero Discovery Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end kapt-card bg-card p-4 sm:p-6">
        <div className="lg:col-span-8">
          <h1 className="kapt-reveal font-display text-4xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.1] text-foreground [text-wrap:balance]">
            Explore exhibitions
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-muted-foreground mt-2 max-w-2xl">
            Browse upcoming exhibitions, book exhibitor meetings, or launch your exhibitor workspace.
          </p>
        </div>

      </div>

      {/* Consolidated Search & Filter Bar */}
      <SurfaceCard padding="p-4">
        <FilterToolbar
          active={[countryFilter !== 'All countries' && countryFilter, industryFilter !== 'All industries' && industryFilter,
            monthFilter !== 'All dates' && monthFilter, sortBy !== 'date' && (sortBy === 'name' ? 'Name' : 'Country')]}
          searched={hasActiveFilters}
          reset={loading || loadError || !noMatchingExhibitions ? () => { clearExhibitionFilters(); setSortBy('date') } : undefined}
          primary={
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search exhibitions by name, city, venue, or industry..."
                ref={exhibitionSearch}
                aria-label="Search exhibitions"
                className="w-full h-11 pl-8 pr-4 rounded-lg border border-border bg-background text-sm text-foreground placeholder:text-subtle focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          }>
            <ToolbarDropdown
              icon={<MapPin className="w-3.5 h-3.5" />}
              label="Filter by country"
              options={countries}
              value={countryFilter}
              onChange={setCountryFilter}
            />
            <ToolbarDropdown
              icon={<Building2 className="w-3.5 h-3.5" />}
              label="Filter by industry"
              options={industries}
              value={industryFilter}
              onChange={setIndustryFilter}
            />
            <ToolbarDropdown
              icon={<CalendarIcon className="w-3.5 h-3.5" />}
              label="Filter by month"
              options={months.includes(monthFilter) || monthFilter === 'All dates' ? months : [...months, monthFilter].sort()}
              value={monthFilter}
              onChange={setMonthFilter}
            />
            <select
              aria-label="Sort exhibitions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'name' | 'country')}
              className="min-h-11 px-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="date">Sort: Date</option>
              <option value="name">Sort: Name</option>
              <option value="country">Sort: Country</option>
            </select>
        </FilterToolbar>
            {!loading && !loadError && (
              <span className="text-sm text-muted-foreground block mt-2">
                <CountUp>{formatPlural(visibleCount, 'exhibition')}</CountUp>
              </span>
            )}
      </SurfaceCard>

      {copyNotice && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-danger-soft border border-danger-soft text-sm text-danger"
        >
          Could not copy automatically. Select the text and copy it manually.
        </div>
      )}

      {/* Loading State */}
      {loadError ? <LoadFailure operation="exhibitions" error={loadError} retry={loadExhibitions} /> : loading ? (
        <CardGridSkeleton count={getSkeletonCount()} label="Loading exhibitions…" />
      ) : noMatchingExhibitions ? (
        <SurfaceCard className="p-6">
          <EmptyState
            icon={<CalendarIcon aria-hidden="true" />}
            title={exhibitions.length === 0 ? 'No published exhibitions yet' : 'No exhibitions match your filters'}
            description={
              exhibitions.length === 0
                ? 'New exhibitions are added regularly. Submit an exhibition or open your workspace.'
                : 'Clear your search query or reset country, industry, and date filters.'
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {exhibitions.length > 0 && (
                  <Button variant="secondary" onClick={clearExhibitionFilters}>
                    Clear filters
                  </Button>
                )}
                {exhibitions.length === 0 && (
                  <Button variant="primary" onClick={onNavigateWorkspace}>
                    Submit an exhibition
                  </Button>
                )}
              </div>
            }
          />
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredExhibitions.map((ex) => {
            const fmt = formatMonthBadge(ex.startDate);
            const scheduleBadge = classifyExhibitionSchedule(ex, nowMs);
            return (
              <MovingRow as="SurfaceCard" key={ex.id}>
                <SurfaceCard animateEntrance={false} style={sharedCard(ex.id)}
                  padding="p-4"
                  className="flex flex-col justify-between hover:border-foreground/25 transition-colors"
                >
                  <div
                    onClick={() => openExhibition(ex)}
                    className="cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div data-event-date="" className="px-4 py-2 rounded-lg bg-background border border-border/80 text-center min-w-[56px]">
                        <div className="text-sm font-semibold text-muted-foreground tracking-wide">
                          {fmt.month}
                        </div>
                        <div className="font-display text-xl font-semibold text-foreground leading-tight tabular-nums">
                          {fmt.day}
                        </div>
                      </div>

                      <div className="text-right text-sm text-muted-foreground">
                        <div>{ex.industry}</div>
                        <div className="text-subtle mt-1 tabular-nums">
                          {formatNumber(ex.expectedExhibitors)} exhibitors
                        </div>
                      </div>
                    </div>

                    <h2 className="font-display text-xl font-semibold text-foreground leading-snug">
                      {ex.name}
                    </h2>

                    <div className="text-sm text-muted-foreground mt-2">
                      <span>{ex.city}, {ex.country}</span>
                      <span aria-hidden="true" className="mx-2">·</span>
                      <span>{ex.venue}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-secondary flex items-center justify-between gap-2">
                    <SemanticStatus
                      tone={scheduleBadge.tone}
                      label={scheduleBadge.label}
                    />
                    <UiButton variant="outline" size="sm"
                      type="button"
                      onClick={() => openExhibition(ex)}
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground hover:underline cursor-pointer"
                    >
                      Exhibition details
                      <ArrowRight className="w-3.5 h-3.5" />
                    </UiButton>
                  </div>
                </SurfaceCard>
              </MovingRow>
            );
          })}
        </div>
      )}
    </div>
  );
}
