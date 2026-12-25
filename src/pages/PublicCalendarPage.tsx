import { FilterToolbar } from '@/components/FilterToolbar'
import {Confirmation, sharedCard, sharedDetail} from '@/components/motion/feedback'
import {cleanName, cleanEmail, cleanPhone} from '@/utils/contact'
import { LoadFailure } from '@/components/LoadFailure'
import { CardGridSkeleton, ListSkeleton } from '@/components/Skeletons'
import { venueZone, slotInstant } from '../utils/venueTime'
import { CountUp } from '@/components/motion/CountUp'
import { MovingRow } from '@/components/motion/MovingRow'
import { useSlide } from '@/components/motion/useSlide'
import { Button as UiButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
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
  Clock,
  QrCode,
  Download,
  Mail,
  UserCheck,
  Copy,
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
  Appointment,
  bookAppointment,
  BookedSlot,
  BookingProfile,
  buildPublicStandUrl,
  clearVisitorSession,
  downloadAppointmentIcs,
  getVisitorSession,
  listBookedSlotsForWorkspace,
  recordQrLeadCheckIn,
  removeVisitorBookedPass,
  saveVisitorSession,
  subscribePublicBookedSlotsForWorkspace,
  subscribePublicBookingProfilesByExhibition,
  VisitorBookedPass,
  VisitorSession,
} from '../firebase/phase4Service';
import { useAuth } from '../firebase/authContext';
import { QrCodeSvg } from '../components/QrCodeSvg';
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
    'PRODID:-//KAPT//Exhibitions//EN',
    'BEGIN:VEVENT',
    `UID:kapt-${ex.id}@kapt.app`,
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

type SlotAvailabilityKind = 'open' | 'booked' | 'past' | 'cutoff' | 'invalid';

function classifySlotAvailability(
  day: string,
  slot: string,
  zone: string,
  bufferMinutes: number,
  bookedSet: Set<string>,
  nowMs: number
): SlotAvailabilityKind {
  if (bookedSet.has(slot)) return 'booked';
  const instant = slotInstant(day, slot, zone);
  if (!instant) return 'invalid';
  const ms = instant.getTime();
  if (ms <= nowMs) return 'past';
  const bufferMs = Math.max(0, bufferMinutes || 0) * 60_000;
  if (bufferMs > 0 && ms < nowMs + bufferMs) return 'cutoff';
  return 'open';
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
  const [copiedBookingRef, setCopiedBookingRef] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  /** Exhibition awaiting review + terms + payment confirmation for $100 activation. */
  const [activationReview, setActivationReview] = useState<Exhibition | null>(null);
  const [activationConsent, setActivationConsent] = useState(false);
  const [standInput, setStandInput] = useState('');

  // Phase 4: Zero-account Visitor Engagement & Appointment Engine state
  const [targetWorkspaceId, setTargetWorkspaceId] = useState<string>(initialWorkspaceId || '');
  const [directoryError,setDirectoryError] = useState('')
  const [attempt,retryDirectory] = useState(0)
  const [bookingProfiles, setBookingProfiles] = useState<BookingProfile[]>([]);
  const [standQuery, setStandQuery] = useState('');
  const [standFilter, setStandFilter] = useState<'all' | 'qr' | 'visited'>('all');
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [activeProfileId, setActiveProfileId] = useState<string>('');
  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);
  const [engagementMode, setEngagementMode] = useState<'book' | 'qr'>('book');

  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedRep, setSelectedRep] = useState('');

  const [visitorName, setVisitorName] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [visitorCompany, setVisitorCompany] = useState('');
  const [visitorJobTitle, setVisitorJobTitle] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorNotes, setVisitorNotes] = useState('');
  const [qrInterest, setQrInterest] = useState('Product enquiry');
  const [qrConsent, setQrConsent] = useState(false);

  const [visitorSession, setVisitorSession] = useState<VisitorSession | null>(null);
  const [editingSession, setEditingSession] = useState(false);
  const [confirmClearSessionInline, setConfirmClearSessionInline] = useState(false);
  const [confirmRemovePassId, setConfirmRemovePassId] = useState<string | null>(null);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  /** Wizard step for appointment booking. */
  const [bookingStep, setBookingStep] = useState<'datetime' | 'details' | 'review'>('datetime');
  const slide = useSlide<HTMLFormElement>(['datetime', 'details', 'review'].indexOf(bookingStep))
  const [bookingConsent, setBookingConsent] = useState(false);
  const [bookingFieldErrors, setBookingFieldErrors] = useState<Record<string, string>>({});
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);
  const [qrCheckInDone, setQrCheckInDone] = useState<{
    companyName: string;
    standNumber: string;
    visitorName: string;
  } | null>(null);
  const [copiedStandLink, setCopiedStandLink] = useState(false);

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
    window.history.replaceState(null, '', url.toString());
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
    const queryWsId = initialWorkspaceId || params?.get('ws') || '';
    const queryMode = params?.get('mode');
    if (queryWsId) {
      setTargetWorkspaceId(queryWsId);
    }
    if (queryMode === 'qr') {
      setEngagementMode('qr');
    }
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
      setActiveProfileId('');
      setBookedSlots([]);
      setVisitorSession(null);
      setConfirmedAppointment(null);
      setQrCheckInDone(null);
      setBookingError(null);
      setStandQuery('');
      setStandFilter('all');
      setConfirmClearSessionInline(false);
      setConfirmRemovePassId(null);
      return;
    }

    const session = getVisitorSession(selectedExhibition.id);
    setVisitorSession(session);
    setEditingSession(false);
    setConfirmClearSessionInline(false);
    setConfirmRemovePassId(null);
    if (session) {
      setVisitorName(session.fullName);
      setVisitorEmail(session.email);
      setVisitorCompany(session.company);
      setVisitorJobTitle(session.jobTitle);
      setVisitorPhone(session.phone);
      setQrConsent(true);
    } else {
      setVisitorName('');
      setVisitorEmail('');
      setVisitorCompany('');
      setVisitorJobTitle('');
      setVisitorPhone('');
      setQrConsent(false);
    }

    setConfirmedAppointment(null);
    setQrCheckInDone(null);
    setBookingError(null);
    setDirectoryError('');
    setLoadingDirectory(true);

    const unsubscribe = subscribePublicBookingProfilesByExhibition({
      exhibitionId: selectedExhibition.id,
      onData: (profiles) => {
        if (!active) return;
        setBookingProfiles(profiles);
        setLoadingDirectory(false);
        setDirectoryError('');
        setActiveProfileId((prev) => {
          if (prev && profiles.some((p) => p.workspaceId === prev)) return prev;
          if (targetWorkspaceId) {
            const preferred = profiles.find((p) => p.workspaceId === targetWorkspaceId);
            if (preferred) return preferred.workspaceId;
          }
          return profiles[0]?.workspaceId ?? '';
        });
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
  }, [selectedExhibition?.id, targetWorkspaceId, refreshNonce, attempt]);

  const activeBookingProfile = useMemo(
    () => bookingProfiles.find((p) => p.workspaceId === activeProfileId) ?? bookingProfiles[0] ?? null,
    [bookingProfiles, activeProfileId]
  );

  // Subscribe live to booked slots whenever selected exhibitor stand changes
  useEffect(() => {
    if (!activeBookingProfile) {
      setBookedSlots([]);
      return;
    }
    setSelectedDate((prev) =>
      prev && activeBookingProfile.availableDates.includes(prev)
        ? prev
        : activeBookingProfile.availableDates[0] ?? ''
    );
    setSelectedRep((prev) =>
      prev && activeBookingProfile.representatives.includes(prev)
        ? prev
        : activeBookingProfile.representatives[0] ?? 'Stand Lead'
    );
    setSelectedTime('');
    setBookingError(null);
    setConfirmedAppointment(null);
    setQrCheckInDone(null);

    return subscribePublicBookedSlotsForWorkspace({
      workspaceId: activeBookingProfile.workspaceId,
      onData: setBookedSlots,
      onError: () => setBookedSlots([]),
    });
  }, [activeBookingProfile?.workspaceId]);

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

  const bookedTimesForSelectedDate = useMemo(() => {
    return new Set(
      bookedSlots
        .filter((s) => s.slotDate === selectedDate && s.status === 'Booked')
        .map((s) => s.slotTime)
    );
  }, [bookedSlots, selectedDate]);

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
      if (standFilter === 'qr' && !bp.qrEnabled) return false;
      if (standFilter === 'visited' && !sharedSet.has(bp.workspaceId)) return false;
      if (q) {
        const hay = `${bp.companyName} ${bp.standNumber} ${bp.tagline ?? ''} ${bp.meetingLocation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookingProfiles, standFilter, standQuery, visitorSession]);

  const timeZoneName = venueZone(selectedExhibition);
  const slotQueueSummary = useMemo(() => {
    if (!activeBookingProfile || !selectedDate) {
      return {
        statuses: new Map<string, SlotAvailabilityKind>(),
        openCount: 0,
        takenCount: 0,
        cutoffOrPastCount: 0,
        nextOpenDate: null as string | null,
      };
    }
    const statuses = new Map<string, SlotAvailabilityKind>();
    let openCount = 0;
    let takenCount = 0;
    let cutoffOrPastCount = 0;
    for (const slot of activeBookingProfile.timeSlots) {
      const kind = classifySlotAvailability(
        selectedDate,
        slot,
        timeZoneName,
        activeBookingProfile.bufferMinutes,
        bookedTimesForSelectedDate,
        nowMs
      );
      statuses.set(slot, kind);
      if (kind === 'open') openCount += 1;
      else if (kind === 'booked') takenCount += 1;
      else cutoffOrPastCount += 1;
    }

    let nextOpenDate: string | null = null;
    if (openCount === 0) {
      for (const date of activeBookingProfile.availableDates) {
        if (date === selectedDate) continue;
        const bookedOnDate = new Set(
          bookedSlots.filter((s) => s.slotDate === date && s.status === 'Booked').map((s) => s.slotTime)
        );
        if (bookedOnDate.size >= activeBookingProfile.maxDailyBookings) continue;
        const hasOpen = activeBookingProfile.timeSlots.some(
          (slot) =>
            classifySlotAvailability(
              date,
              slot,
              timeZoneName,
              activeBookingProfile.bufferMinutes,
              bookedOnDate,
              nowMs
            ) === 'open'
        );
        if (hasOpen) {
          nextOpenDate = date;
          break;
        }
      }
    }

    return { statuses, openCount, takenCount, cutoffOrPastCount, nextOpenDate };
  }, [activeBookingProfile, selectedDate, timeZoneName, bookedTimesForSelectedDate, bookedSlots, nowMs]);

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

  // ------------------------------------------------------------------
  // Booking wizard helpers
  // ------------------------------------------------------------------
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const localSlot = (day:string,time:string) => {
    const instant = slotInstant(day,time,timeZoneName)
    if (!instant || deviceZone === timeZoneName) return ''
    return ' · Your time: '+instant.toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:deviceZone})+' '+deviceZone
  }

  const isEmailValid = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const validateBookingDetails = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (cleanName(visitorName).length < 2) errs.visitorName = 'Enter your full name.';
    if (!isEmailValid(visitorEmail)) errs.visitorEmail = 'Enter a valid work email.';
    if (!visitorCompany.trim()) errs.visitorCompany = 'Enter your company / organisation.';
    if (!bookingConsent) errs.consent = 'Please consent to share your details with this exhibitor.';
    return errs;
  };

  const detailsValid =
    cleanName(visitorName).length >= 2 && isEmailValid(visitorEmail) && visitorCompany.trim().length > 0;

  const advanceBooking = () => {
    if (bookingStep === 'datetime') {
      if (!selectedDate || !selectedTime) {
        setBookingError('Please select an available date and time slot.');
        return;
      }
      const kind = slotQueueSummary.statuses.get(selectedTime);
      if (kind && kind !== 'open') {
        setBookingError(
          kind === 'booked'
            ? 'That slot has just been booked. Please pick another time.'
            : 'That slot has passed or is inside the exhibitor cutoff window. Pick a later time.'
        );
        return;
      }
      setBookingStep('details');
      setBookingError(null);
      return;
    }
    if (bookingStep === 'details') {
      const errs = validateBookingDetails();
      setBookingFieldErrors(errs);
      if (Object.keys(errs).length > 0) {
        setBookingError('Please correct the highlighted fields.');
        return;
      }
      setBookingStep('review');
      setBookingError(null);
    }
  };

  // Reset the wizard when switching exhibitor stand.
  useEffect(() => {
    setBookingStep('datetime');
    setBookingConsent(false);
    setBookingFieldErrors({});
    setBookingError(null);
  }, [activeBookingProfile?.workspaceId]);

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExhibition || !activeBookingProfile) return;
    if (!selectedDate || !selectedTime) {
      setBookingError('Please select an available date and time slot.');
      return;
    }
    if (bookedTimesForSelectedDate.has(selectedTime)) {
      setBookingError('That slot has just been booked. Please pick another time.');
      return;
    }
    if (bookedTimesForSelectedDate.size >= activeBookingProfile.maxDailyBookings) {
      setBookingError('Daily booking capacity reached for this date. Please select another exhibition day.');
      return;
    }
    const fieldErrs = validateBookingDetails();
    if (Object.keys(fieldErrs).length > 0) {
      setBookingFieldErrors(fieldErrs);
      setBookingError('Please correct the highlighted fields.');
      return;
    }
    setBookingFieldErrors({});

    setSubmittingBooking(true);
    setBookingError(null);
    try {
      const existingSession = getVisitorSession(selectedExhibition.id);
      const isNewVisitorForStand = !existingSession?.sharedWorkspaceIds.includes(
        activeBookingProfile.workspaceId
      );

      const apt = await bookAppointment({
        timeZone:timeZoneName,
        profile: activeBookingProfile,
        slotDate: selectedDate,
        slotTime: selectedTime,
        assignedRep: selectedRep || activeBookingProfile.representatives[0] || 'Stand Lead',
        visitorName: cleanName(visitorName),
        visitorEmail: cleanEmail(visitorEmail),
        visitorCompany: visitorCompany.trim(),
        visitorJobTitle: visitorJobTitle.trim(),
        visitorPhone: cleanPhone(visitorPhone),
        notes: visitorNotes.trim(),
        source: 'public_link',
        isNewVisitorForStand,
        actorUid: user?.uid ?? null,
      });

      const updatedSession = saveVisitorSession({
        exhibitionId: selectedExhibition.id,
        exhibitionEndDate: selectedExhibition.endDate,
        fullName: cleanName(visitorName),
        email: cleanEmail(visitorEmail),
        company: visitorCompany.trim(),
        jobTitle: visitorJobTitle.trim(),
        phone: cleanPhone(visitorPhone),
        sharedWorkspaceId: activeBookingProfile.workspaceId,
        bookedPass: {
          id: apt.id,
          workspaceId: apt.workspaceId,
          companyName: apt.companyName,
          standNumber: apt.standNumber,
          passCode: apt.passCode,
          slotDate: apt.slotDate,
          slotTime: apt.slotTime,
          durationMinutes: apt.durationMinutes,
          timeZone: apt.timeZone,
          startsAt: apt.startsAt,
          assignedRep: apt.assignedRep,
          meetingLocation: apt.meetingLocation,
          visitorName: apt.visitorName,
          visitorEmail: apt.visitorEmail,
          visitorCompany: apt.visitorCompany,
        },
      });

      setVisitorSession(updatedSession);
      setConfirmedAppointment(apt);
      setSelectedTime('');
      setVisitorNotes('');
      // Reset the wizard so a visitor can book another stand without re-entering details.
      setBookingStep('datetime');
      setBookingConsent(false);
      setBookingFieldErrors({});
      setBookingError(null);

      const freshSlots = await listBookedSlotsForWorkspace(activeBookingProfile.workspaceId);
      setBookedSlots(freshSlots);
    } catch (err) {
      setBookingError('Could not reserve this slot right now. Please select another open slot and try again.');
      notify.error(getErrorMessage(err));
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleQrFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExhibition || !activeBookingProfile) return;
    if (!cleanName(visitorName) || !cleanEmail(visitorEmail) || !visitorCompany.trim()) {
      setBookingError('Full name, work email, and company are required.');
      return;
    }
    if (!qrConsent) {
      setBookingError('Please confirm consent to share your details with this exhibitor.');
      return;
    }

    setSubmittingBooking(true);
    setBookingError(null);
    try {
      const existingSession = getVisitorSession(selectedExhibition.id);
      const isNewVisitorForStand = !existingSession?.sharedWorkspaceIds.includes(
        activeBookingProfile.workspaceId
      );

      await recordQrLeadCheckIn({
        profile: activeBookingProfile,
        fullName: cleanName(visitorName),
        email: cleanEmail(visitorEmail),
        company: visitorCompany.trim(),
        jobTitle: visitorJobTitle.trim(),
        phone: cleanPhone(visitorPhone),
        interestCategory: qrInterest,
        notes: visitorNotes.trim(),
        isNewVisitorForStand,
      });

      const updatedSession = saveVisitorSession({
        exhibitionId: selectedExhibition.id,
        exhibitionEndDate: selectedExhibition.endDate,
        fullName: cleanName(visitorName),
        email: cleanEmail(visitorEmail),
        company: visitorCompany.trim(),
        jobTitle: visitorJobTitle.trim(),
        phone: cleanPhone(visitorPhone),
        sharedWorkspaceId: activeBookingProfile.workspaceId,
      });

      setVisitorSession(updatedSession);
      setEditingSession(false);
      setQrCheckInDone({
        companyName: activeBookingProfile.companyName,
        standNumber: activeBookingProfile.standNumber,
        visitorName: updatedSession.fullName,
      });
      setVisitorNotes('');
    } catch (err) {
      setBookingError('Unable to record stand check-in right now. Please try again.');
      notify.error(getErrorMessage(err));
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleOneTapShare = async () => {
    if (!selectedExhibition || !activeBookingProfile || !visitorSession) return;
    setSubmittingBooking(true);
    setBookingError(null);
    try {
      const isNewVisitorForStand = !visitorSession.sharedWorkspaceIds.includes(
        activeBookingProfile.workspaceId
      );

      await recordQrLeadCheckIn({
        profile: activeBookingProfile,
        fullName: visitorSession.fullName,
        email: visitorSession.email,
        company: visitorSession.company,
        jobTitle: visitorSession.jobTitle,
        phone: visitorSession.phone,
        interestCategory: qrInterest,
        notes: `1-tap exhibition session check-in at Stand ${activeBookingProfile.standNumber}`,
        isNewVisitorForStand,
      });

      const updatedSession = saveVisitorSession({
        exhibitionId: selectedExhibition.id,
        exhibitionEndDate: selectedExhibition.endDate,
        fullName: visitorSession.fullName,
        email: visitorSession.email,
        company: visitorSession.company,
        jobTitle: visitorSession.jobTitle,
        phone: visitorSession.phone,
        sharedWorkspaceId: activeBookingProfile.workspaceId,
      });

      setVisitorSession(updatedSession);
      setQrCheckInDone({
        companyName: activeBookingProfile.companyName,
        standNumber: activeBookingProfile.standNumber,
        visitorName: updatedSession.fullName,
      });
    } catch (err) {
      setBookingError('Unable to share details right now. Please try again.');
      notify.error(getErrorMessage(err));
    } finally {
      setSubmittingBooking(false);
    }
  };

  const performClearVisitorSession = () => {
    if (!selectedExhibition) return;
    clearVisitorSession(selectedExhibition.id);
    setVisitorSession(null);
    setEditingSession(false);
    setConfirmClearSessionInline(false);
    setConfirmRemovePassId(null);
    setQrCheckInDone(null);
    setVisitorName('');
    setVisitorEmail('');
    setVisitorCompany('');
    setVisitorJobTitle('');
    setVisitorPhone('');
    setQrConsent(false);
    notify.success('Visitor pass cleared from this device.');
  };

  if (selectedExhibition) {
    const startFmt = formatMonthBadge(selectedExhibition.startDate);
    const endFmt = formatMonthBadge(selectedExhibition.endDate);
    const standShareUrl = activeBookingProfile
      ? buildPublicStandUrl(
          selectedExhibition.id,
          activeBookingProfile.standNumber,
          activeBookingProfile.workspaceId
        )
      : '';
    const dailyCapReached =
      Boolean(activeBookingProfile) &&
      bookedTimesForSelectedDate.size >= (activeBookingProfile?.maxDailyBookings ?? 12);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <UiButton variant="plain" size="custom"
            type="button"
            onClick={() => {
              closeExhibitionDetail();
              setTargetWorkspaceId('');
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
                    ? 'Verified KAPT Partner'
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
                download={`kapt-exhibition-${selectedExhibition.startDate.replace(/-/g, '')}.ics`}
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
                  ? 'This exhibition is an official KAPT partner. Access your exhibitor workspace or request direct onboarding.'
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
                Book a stand meeting or scan Stand QR
              </h2>
            </div>

            <SegmentedTabs
              value={engagementMode}
              onChange={(mode) => {
                setEngagementMode(mode);
                setBookingError(null);
              }}
              options={[
                { value: 'book', label: 'Book appointment' },
                { value: 'qr', label: 'Stand QR check-in' },
              ]}
            />
          </div>

          {loadingDirectory ? (
            <ListSkeleton rows={3} label="Loading participating exhibitor stands…" />
          ) : directoryError ? <LoadFailure operation="the exhibitor directory" error={directoryError} retry={()=>retryDirectory(n=>n+1)} /> : bookingProfiles.length === 0 ? (
            <EmptyState
              icon={<QrCode aria-hidden="true" />}
              title="No public stand booking links active yet"
              description={`Exhibitors participating in ${selectedExhibition.name} can enable public appointment booking and Stand QR check-in from Connect in their workspace.`}
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      closeExhibitionDetail();
                      setTargetWorkspaceId('');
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

                  {bookingProfiles.length > 1 && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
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
                          { value: 'qr', label: `QR active (${directoryStats.qrReadyCount})` },
                          { value: 'visited', label: `Visited (${directoryStats.visitedCount})` },
                        ]}
                      />
                    </div>
                  )}
                </div>

                {bookingProfiles.length > 1 && (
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
                      {filteredBookingProfiles.map((bp) => {
                        const selected = bp.workspaceId === activeBookingProfile?.workspaceId;
                        const alreadyCheckedIn = visitorSession?.sharedWorkspaceIds.includes(bp.workspaceId);
                        return (
                          <UiButton variant="plain" size="custom"
                            key={bp.workspaceId}
                            type="button"
                            onClick={() => setActiveProfileId(bp.workspaceId)}
                            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                              selected
                                ? 'border-foreground bg-background'
                                : 'border-border bg-card hover:border-foreground/35'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-foreground truncate">
                                {bp.companyName}
                              </span>
                              <span className="font-mono text-sm font-semibold text-muted-foreground shrink-0">
                                Stand {bp.standNumber}
                              </span>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2 text-sm text-subtle">
                              <span className="tabular-nums">{bp.durationMinutes} min slots</span>
                              <div className="flex items-center gap-2">
                                {bp.qrEnabled && (
                                  <SemanticStatus tone="info" label="QR" />
                                )}
                                {alreadyCheckedIn && (
                                  <SemanticStatus tone="success" label="Shared" />
                                )}
                              </div>
                            </div>
                          </UiButton>
                        );
                      })}
                    </div>
                  )
                )}
              </div>

              {activeBookingProfile && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Main Interactive Engagement Form */}
                  <div className="lg:col-span-8 space-y-4">
                    <div className="p-4 kapt-panel flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-base font-semibold text-foreground">
                          {activeBookingProfile.companyName} · Stand {activeBookingProfile.standNumber}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {activeBookingProfile.tagline || activeBookingProfile.meetingLocation}
                        </p>
                        {activeBookingProfile.brochure?.startsWith('https://') && <a className="inline-flex min-h-11 items-center underline" href={activeBookingProfile.brochure} target="_blank" rel="noopener noreferrer">View exhibitor brochure ↗</a>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            const ok = await copyTextToClipboard(standShareUrl);
                            if (ok) {
                              setCopiedStandLink(true);
                              setTimeout(() => setCopiedStandLink(false), 1600);
                            } else {
                              setCopyNotice(true);
                            }
                          }}
                        >
                          <Confirmation done={copiedStandLink} icon={Copy} success="Copied">Copy stand link</Confirmation>
                        </Button>
                      </div>
                    </div>

                    {bookingError && (
                      <div role="alert" className="p-4 rounded-lg bg-danger-soft border border-danger-soft text-sm text-danger">
                        {bookingError}
                      </div>
                    )}

                    {engagementMode === 'book' ? (
                      <form ref={slide}
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (bookingStep === 'review') { void handleBookAppointment(e); } else { advanceBooking(); }
                          }}
                          className="space-y-4"
                          noValidate
                        >
                          {/* Wizard progress */}
                          <ol aria-label="Booking progress" className="flex items-center gap-2 text-sm">
                            {[
                              { id: 'datetime', label: 'Date & time', n: 1 },
                              { id: 'details', label: 'Your details', n: 2 },
                              { id: 'review', label: 'Review', n: 3 },
                            ].map((s, index) => {
                              const active = bookingStep === s.id;
                              const complete = index < (bookingStep === 'datetime' ? 0 : bookingStep === 'details' ? 1 : 2);
                              return (
                                <React.Fragment key={s.id}>
                                  {index > 0 && <span aria-hidden="true" className="h-px w-6 bg-border" />}
                                  <li className={`flex items-center gap-2 ${active ? 'text-foreground' : 'text-muted-foreground'}`}>
                                    <span
                                      aria-current={active ? 'step' : undefined}
                                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${
                                        active
                                          ? 'border-primary bg-primary text-primary-foreground'
                                          : complete
                                          ? 'border-foreground text-foreground'
                                          : 'border-border'
                                      }`}
                                    >
                                      {s.n}
                                    </span>
                                    <span className="font-medium">{s.label}</span>
                                  </li>
                                </React.Fragment>
                              );
                            })}
                          </ol>

                          {/* Progressive summary: hidden until visitor selects a time or progresses */}
                          {bookingStep !== 'review' && (Boolean(selectedTime) || bookingStep !== 'datetime' || Boolean(cleanName(visitorName))) && (
                            <section
                              aria-label="Booking summary"
                              className="rounded-lg border border-border bg-secondary p-4 text-sm space-y-2"
                            >
                              <h3 className="mb-2 font-display text-sm font-semibold text-foreground">
                                Selected appointment
                              </h3>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">Date &amp; time</span>
                                <span className="max-w-[60%] break-words text-right font-mono text-foreground">
                                  {selectedDate && selectedTime
                                    ? `${formatDate(selectedDate)} ${selectedTime}`
                                    : 'Not selected'}{' '}
                                  {timeZoneName}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">Duration</span>
                                <span className="text-right font-mono text-foreground">
                                  {activeBookingProfile.durationMinutes} min
                                </span>
                              </div>
                              {cleanName(visitorName) && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-muted-foreground">Visitor</span>
                                  <span className="max-w-[60%] truncate text-right font-medium text-foreground">
                                    {cleanName(visitorName)}
                                  </span>
                                </div>
                              )}
                            </section>
                          )}

                          {bookingStep === 'datetime' && (
                            <>
                              {/* Date & Slot Picker */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-medium text-muted-foreground">
                                    Select exhibition date
                                  </span>
                                  <span className="text-sm text-subtle tabular-nums">
                                    {activeBookingProfile.durationMinutes} min · {activeBookingProfile.bufferMinutes} min buffer
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {activeBookingProfile.availableDates.map((d) => (
                                    <UiButton variant="plain" size="custom"
                                      key={d}
                                      type="button"
                                      onClick={() => {
                                        setSelectedDate(d);
                                        setSelectedTime('');
                                        setBookingError(null);
                                      }}
                                      className={`min-h-11 px-4 rounded-lg border font-mono text-sm font-medium transition-colors cursor-pointer ${
                                        selectedDate === d
                                          ? 'bg-primary text-primary-foreground border-foreground'
                                          : 'bg-card text-foreground border-border hover:border-foreground/40'
                                      }`}
                                    >
                                      {formatDate(d)}
                                    </UiButton>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-sm font-medium text-muted-foreground">
                                    Select open meeting time
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <SemanticStatus
                                      tone={
                                        dailyCapReached || slotQueueSummary.openCount === 0
                                          ? 'danger'
                                          : slotQueueSummary.openCount <= 2
                                          ? 'warning'
                                          : 'success'
                                      }
                                      label={`${slotQueueSummary.openCount} open`}
                                    />
                                    <span className="text-sm text-subtle tabular-nums">
                                      {bookedTimesForSelectedDate.size}/{activeBookingProfile.maxDailyBookings} booked on{' '}
                                      {formatDate(selectedDate)}
                                    </span>
                                  </div>
                                </div>
                                {/* Timezone & cutoff SLA notice */}
                                <p className="text-sm text-muted-foreground">
                                  {timeZoneName ? 'Venue time · ' + timeZoneName : 'Ask the organiser to confirm the venue time zone before booking.'}
                                  {selectedTime && localSlot(selectedDate, selectedTime)}
                                  {slotQueueSummary.cutoffOrPastCount > 0 && (
                                    <span className="ml-2 text-warning font-medium">
                                      · {formatPlural(slotQueueSummary.cutoffOrPastCount, 'earlier slot')} closed or within {activeBookingProfile.bufferMinutes}m cutoff
                                    </span>
                                  )}
                                </p>
                                {dailyCapReached || slotQueueSummary.openCount === 0 ? (
                                  <EmptyState
                                    icon={<Clock aria-hidden="true" />}
                                    title={
                                      dailyCapReached
                                        ? `Daily booking limit reached for ${formatDate(selectedDate)}`
                                        : `No remaining slots on ${formatDate(selectedDate)}`
                                    }
                                    description={
                                      slotQueueSummary.nextOpenDate
                                        ? `All slots on ${formatDate(selectedDate)} are taken or past cutoff. Jump to ${formatDate(slotQueueSummary.nextOpenDate)} or use Stand QR check-in.`
                                        : 'All time slots for this day are unavailable. Choose another exhibition day or use instant Stand QR check-in.'
                                    }
                                    action={
                                      <div className="flex flex-wrap items-center justify-center gap-2">
                                        {slotQueueSummary.nextOpenDate && (
                                          <Button
                                            type="button"
                                            variant="primary"
                                            size="sm"
                                            onClick={() => {
                                              setSelectedDate(slotQueueSummary.nextOpenDate!);
                                              setSelectedTime('');
                                              setBookingError(null);
                                            }}
                                          >
                                            Next open day ({formatDate(slotQueueSummary.nextOpenDate)})
                                          </Button>
                                        )}
                                        {activeBookingProfile.qrEnabled && (
                                          <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => {
                                              setEngagementMode('qr');
                                              setBookingError(null);
                                            }}
                                          >
                                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                                            Use Stand QR check-in
                                          </Button>
                                        )}
                                      </div>
                                    }
                                  />
                                ) : (
                                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                                    {activeBookingProfile.timeSlots.map((slot) => {
                                      const availability = slotQueueSummary.statuses.get(slot) ?? 'invalid';
                                      const isUnavailable = availability !== 'open';
                                      const isSelected = selectedTime === slot;
                                      const statusTag =
                                        availability === 'booked'
                                          ? 'Taken'
                                          : availability === 'past'
                                          ? 'Passed'
                                          : availability === 'cutoff'
                                          ? 'Cutoff'
                                          : availability === 'invalid'
                                          ? 'Unavailable'
                                          : '';
                                      return (
                                        <UiButton variant="plain" size="custom"
                                          key={slot}
                                          type="button"
                                          disabled={isUnavailable}
                                          aria-label={`${slot} ${isUnavailable ? statusTag.toLowerCase() : 'available'} ${timeZoneName}`}
                                          onClick={() => {
                                            setSelectedTime(slot);
                                            setBookingError(null);
                                          }}
                                          className={`min-h-11 rounded-lg border font-mono text-sm font-medium flex flex-col items-center justify-center gap-2 transition-colors ${
                                            isUnavailable
                                              ? 'bg-secondary text-subtle border-border line-through cursor-not-allowed'
                                              : isSelected
                                              ? 'bg-primary text-primary-foreground border-brand cursor-pointer'
                                              : 'bg-card text-foreground border-border hover:border-foreground cursor-pointer'
                                          }`}
                                        >
                                          <span className="inline-flex items-center gap-2">
                                            <Clock className="w-3 h-3" />
                                            <span>{isUnavailable ? `${slot} ${statusTag}` : slot}</span>
                                          </span>
                                          {!isUnavailable && timeZoneName && (
                                            <span className="text-sm font-normal leading-none">{timeZoneName}</span>
                                          )}
                                        </UiButton>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </>
                          )}

                          {bookingStep === 'details' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-secondary">
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="vis-name">
                                  Full name *
                                </label>
                                <Input
                                  id="vis-name"
                                  value={visitorName}
                                  onChange={(e) => setVisitorName(e.target.value)}
                                  placeholder="Dr. Grace Muthoni"
                                  aria-invalid={bookingFieldErrors.visitorName ? true : undefined}
                                  aria-describedby={bookingFieldErrors.visitorName ? 'vis-name-error' : undefined}
                                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                                {bookingFieldErrors.visitorName && (
                                  <p id="vis-name-error" role="alert" className="mt-1 text-sm font-medium text-danger">
                                    {bookingFieldErrors.visitorName}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="vis-email">
                                  Work email *
                                </label>
                                <Input
                                  id="vis-email"
                                  type="email"
                                  value={visitorEmail}
                                  onChange={(e) => setVisitorEmail(e.target.value)}
                                  placeholder="name@company.com"
                                  aria-invalid={bookingFieldErrors.visitorEmail ? true : undefined}
                                  aria-describedby={bookingFieldErrors.visitorEmail ? 'vis-email-error' : undefined}
                                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                                {bookingFieldErrors.visitorEmail && (
                                  <p id="vis-email-error" role="alert" className="mt-1 text-sm font-medium text-danger">
                                    {bookingFieldErrors.visitorEmail}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="vis-company">
                                  Company / organisation *
                                </label>
                                <Input
                                  id="vis-company"
                                  value={visitorCompany}
                                  onChange={(e) => setVisitorCompany(e.target.value)}
                                  placeholder="Kenya Regional Carriers"
                                  aria-invalid={bookingFieldErrors.visitorCompany ? true : undefined}
                                  aria-describedby={bookingFieldErrors.visitorCompany ? 'vis-company-error' : undefined}
                                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                                {bookingFieldErrors.visitorCompany && (
                                  <p id="vis-company-error" role="alert" className="mt-1 text-sm font-medium text-danger">
                                    {bookingFieldErrors.visitorCompany}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="vis-role">
                                  Job title
                                </label>
                                <Input
                                  id="vis-role"
                                  value={visitorJobTitle}
                                  onChange={(e) => setVisitorJobTitle(e.target.value)}
                                  placeholder="VP Fleet Engineering"
                                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="vis-phone">
                                  Phone (optional)
                                </label>
                                <Input
                                  id="vis-phone"
                                  value={visitorPhone}
                                  onChange={(e) => setVisitorPhone(e.target.value)}
                                  placeholder="+254 712 000 000"
                                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="vis-rep">
                                  Exhibitor representative
                                </label>
                                <select
                                  id="vis-rep"
                                  value={selectedRep}
                                  onChange={(e) => setSelectedRep(e.target.value)}
                                  className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                                >
                                  {activeBookingProfile.representatives.map((rep) => (
                                    <option key={rep} value={rep}>
                                      {rep}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="vis-notes">
                                  Meeting topic / requirements (optional)
                                </label>
                                <Input
                                  id="vis-notes"
                                  value={visitorNotes}
                                  onChange={(e) => setVisitorNotes(e.target.value)}
                                  placeholder="Avionics upgrade RFQ, technical specification briefing..."
                                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                                />
                              </div>

                              <div className="sm:col-span-2 pt-1">
                                <div className="flex items-start gap-2">
                                  <input
                                    id="vis-consent"
                                    type="checkbox"
                                    checked={bookingConsent}
                                    onChange={(e) => setBookingConsent(e.target.checked)}
                                    className="mt-1 h-4 w-4 rounded border-border"
                                  />
                                  <label htmlFor="vis-consent" className="cursor-pointer text-sm text-muted-foreground">
                                    I consent to sharing my details listed above with{' '}
                                    <strong className="font-semibold text-foreground">
                                      {activeBookingProfile.companyName}
                                    </strong>{' '}
                                    (stand {activeBookingProfile.standNumber}) so they can hold my meeting and respond
                                    to my requirements. A confirmation copy is sent to my email. See KAPT Privacy
                                    Policy.
                                  </label>
                                </div>
                                {bookingFieldErrors.consent && (
                                  <p role="alert" className="mt-2 text-sm font-medium text-danger">
                                    {bookingFieldErrors.consent}
                                  </p>
                                )}
                                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                  <strong className="font-semibold text-foreground">
                                    What the exhibitor receives:
                                  </strong>{' '}
                                  your name, work email, company, job title, phone (if provided), meeting topic,
                                  selected appointment slot, which stand/meeting rep, and attendance/confirmation
                                  status. Nothing is shared with other exhibitors. Withdrawal/retention follows KAPT
                                  Privacy Policy; contact the exhibitor or KAPT to correct/delete eligible details.
                                </p>
                              </div>
                            </div>
                          )}

                          {bookingStep === 'review' && (
                            <div className="space-y-4 pt-2 border-t border-secondary">
                              <h3 className="font-display text-base font-semibold text-foreground">
                                Confirm your appointment
                              </h3>
                              <dl className="divide-y divide-secondary rounded-lg border border-border">
                                <div className="flex items-start justify-between gap-4 px-4 py-4 text-sm">
                                  <dt className="text-muted-foreground">Date &amp; time</dt>
                                  <dd className="max-w-[60%] text-right font-mono font-medium text-foreground">
                                    {formatDate(selectedDate)} {selectedTime} {timeZoneName}{localSlot(selectedDate,selectedTime)}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-4 text-sm">
                                  <dt className="text-muted-foreground">Exhibitor / stand</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                                    {activeBookingProfile.companyName} · Stand {activeBookingProfile.standNumber}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-4 text-sm">
                                  <dt className="text-muted-foreground">Meeting rep + location</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                                    {selectedRep || activeBookingProfile.representatives[0] || 'Stand Lead'} ·{' '}
                                    {activeBookingProfile.meetingLocation}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-4 text-sm">
                                  <dt className="text-muted-foreground">Visitor</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                                    {cleanName(visitorName)} · {cleanEmail(visitorEmail)}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-4 text-sm">
                                  <dt className="text-muted-foreground">Company</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                                    {visitorCompany.trim()}
                                    {visitorJobTitle.trim() ? ` · ${visitorJobTitle.trim()}` : ''}
                                  </dd>
                                </div>
                                {cleanPhone(visitorPhone) && (
                                  <div className="flex items-start justify-between gap-4 px-4 py-4 text-sm">
                                    <dt className="text-muted-foreground">Phone</dt>
                                    <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                                      {cleanPhone(visitorPhone)}
                                    </dd>
                                  </div>
                                )}
                                {visitorNotes.trim() && (
                                  <div className="flex items-start justify-between gap-4 px-4 py-4 text-sm">
                                    <dt className="text-muted-foreground">Topic</dt>
                                    <dd className="max-w-[60%] break-words text-right font-medium text-foreground">
                                      {visitorNotes.trim()}
                                    </dd>
                                  </div>
                                )}
                              </dl>

                              <div className="rounded-lg border border-border bg-secondary p-4 text-sm leading-relaxed text-muted-foreground">
                                <strong className="font-semibold text-foreground">Consent confirmed.</strong>{' '}
                                {activeBookingProfile.companyName} will receive your details listed above to run this
                                meeting; a confirmation is emailed to {cleanEmail(visitorEmail) || 'your email'}.{' '}
                                {activeBookingProfile.cancellationPolicy && (
                                  <>
                                    {' '}
                                    <strong className="font-semibold text-foreground">Policy:</strong>{' '}
                                    {activeBookingProfile.cancellationPolicy}
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                            <div className="flex items-center gap-2">
                              {bookingStep !== 'datetime' ? (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => { setBookingStep(bookingStep === 'review' ? 'details' : 'datetime'); setBookingError(null); }}
                                >
                                  Back
                                </Button>
                              ) : null}
                              {visitorSession && !confirmClearSessionInline && (
                                <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmClearSessionInline(true)}>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Clear visitor session
                                </Button>
                              )}
                            </div>
                            {bookingStep !== 'review' ? (
                              <Button
                                type="button"
                                variant="primary"
                                disabled={bookingStep === 'datetime' ? !selectedDate || !selectedTime || dailyCapReached || slotQueueSummary.openCount === 0 : !detailsValid || !bookingConsent}
                                onClick={advanceBooking}
                              >
                                {bookingStep === 'datetime' ? 'Continue to details' : 'Review appointment'}
                              </Button>
                            ) : (
                              <Button type="submit" variant="primary" disabled={submittingBooking || !detailsValid || !bookingConsent || dailyCapReached}>
                                {submittingBooking ? 'Confirming slot...' : 'Confirm stand appointment'}
                              </Button>
                            )}
                          </div>

                          {visitorSession && confirmClearSessionInline && (
                            <div
                              role="alert"
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-4"
                            >
                              <span className="text-sm font-medium text-danger">
                                Clear your saved visitor pass and booking references from this device?
                              </span>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setConfirmClearSessionInline(false)}
                                >
                                  Keep pass
                                </Button>
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  onClick={performClearVisitorSession}
                                >
                                  Confirm clear
                                </Button>
                              </div>
                            </div>
                          )}
                        </form>
                    ) : !activeBookingProfile.qrEnabled ? (
                      <div className="p-6 kapt-panel text-sm text-muted-foreground">
                        Stand QR check-in is currently paused by this exhibitor. Use the Book appointment tab to schedule a meeting.
                      </div>
                    ) : visitorSession && !editingSession ? (
                      /* Returning Exhibition Visitor 1-Tap QR Session (§14) */
                      <div className="p-4 kapt-panel space-y-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <SemanticStatus tone="info" label="Reusable exhibition pass active" />
                            <h3 className="font-display text-xl font-semibold text-foreground mt-2">
                              Welcome back, {visitorSession.firstName}. You&apos;re connecting with{' '}
                              {activeBookingProfile.companyName}.
                            </h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              Share your verified visitor card with Stand {activeBookingProfile.standNumber} in one tap, or edit your details first.
                            </p>
                          </div>
                          <UserCheck className="w-6 h-6 text-brand shrink-0" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-4 rounded-lg bg-card border border-border text-sm">
                          <div>
                            <span className="text-sm text-subtle block">Visitor</span>
                            <span className="font-medium text-foreground">{visitorSession.fullName}</span>
                          </div>
                          <div>
                            <span className="text-sm text-subtle block">Company</span>
                            <span className="font-medium text-foreground">
                              {visitorSession.company}
                              {visitorSession.jobTitle ? ` · ${visitorSession.jobTitle}` : ''}
                            </span>
                          </div>
                          <div>
                            <span className="text-sm text-subtle block">Email</span>
                            <span className="font-mono text-sm text-foreground">{visitorSession.email}</span>
                          </div>
                          <div>
                            <label className="text-sm text-subtle block mb-1" htmlFor="qr-topic-return">
                              Topic of interest
                            </label>
                            <select
                              id="qr-topic-return"
                              value={qrInterest}
                              onChange={(e) => setQrInterest(e.target.value)}
                              className="w-full h-7 px-2 rounded-md border border-border bg-background text-xs"
                            >
                              <option value="Product enquiry">Product enquiry</option>
                              <option value="Partnership / distribution">Partnership / distribution</option>
                              <option value="Live stand demo">Live stand demo</option>
                              <option value="Procurement / RFP">Procurement / RFP</option>
                              <option value="Technical specifications">Technical specifications</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="primary"
                            disabled={submittingBooking}
                            onClick={handleOneTapShare}
                          >
                            <UserCheck className="w-4 h-4" />
                            {submittingBooking ? 'Sharing...' : 'Share my details'}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setEditingSession(true)}
                          >
                            Edit my information
                          </Button>
                          {!confirmClearSessionInline && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmClearSessionInline(true)}
                            >
                              Clear session
                            </Button>
                          )}
                        </div>

                        {confirmClearSessionInline && (
                          <div
                            role="alert"
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-4"
                          >
                            <span className="text-sm font-medium text-danger">
                              Delete saved visitor pass and clear your details from this device?
                            </span>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setConfirmClearSessionInline(false)}
                              >
                                Keep pass
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                onClick={performClearVisitorSession}
                              >
                                Confirm clear
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      /* First-time or Editing Visitor Stand QR Check-In Form (§14) */
                      <form onSubmit={handleQrFormSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="qr-name">
                              Full name *
                            </label>
                            <Input
                              id="qr-name"
                              required
                              minLength={2}
                              value={visitorName}
                              onChange={(e) => setVisitorName(e.target.value)}
                              placeholder="Lina Al-Harbi"
                              className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="qr-email">
                              Work email *
                            </label>
                            <Input
                              id="qr-email"
                              type="email"
                              required
                              value={visitorEmail}
                              onChange={(e) => setVisitorEmail(e.target.value)}
                              placeholder="name@company.com"
                              className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="qr-company">
                              Company *
                            </label>
                            <Input
                              id="qr-company"
                              required
                              value={visitorCompany}
                              onChange={(e) => setVisitorCompany(e.target.value)}
                              placeholder="Red Sea Executive Jets"
                              className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="qr-role">
                              Job title
                            </label>
                            <Input
                              id="qr-role"
                              value={visitorJobTitle}
                              onChange={(e) => setVisitorJobTitle(e.target.value)}
                              placeholder="Technical Operations Manager"
                              className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="qr-phone">
                              Phone
                            </label>
                            <Input
                              id="qr-phone"
                              value={visitorPhone}
                              onChange={(e) => setVisitorPhone(e.target.value)}
                              placeholder="+966 50 000 0000"
                              className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="qr-topic">
                              Interest category
                            </label>
                            <select
                              id="qr-topic"
                              value={qrInterest}
                              onChange={(e) => setQrInterest(e.target.value)}
                              className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                            >
                              <option value="Product enquiry">Product enquiry</option>
                              <option value="Partnership / distribution">Partnership / distribution</option>
                              <option value="Live stand demo">Live stand demo</option>
                              <option value="Procurement / RFP">Procurement / RFP</option>
                              <option value="Technical specifications">Technical specifications</option>
                            </select>
                          </div>
                        </div>

                        <label className="flex items-start gap-2 p-4 rounded-lg bg-background border border-border text-sm text-muted-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={qrConsent}
                            onChange={(e) => setQrConsent(e.target.checked)}
                            className="mt-1 rounded border-border"
                          />
                          <span>
                            I consent to share my contact details with{' '}
                            <strong className="text-foreground">{activeBookingProfile.companyName}</strong>{' '}
                            for this exhibition and save my visitor pass for fast check-in at other stands.
                          </span>
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button type="submit" variant="primary" loading={submittingBooking}>
                            <QrCode className="w-4 h-4" />
                            {submittingBooking ? 'Recording check-in...' : 'Check in & share details'}
                          </Button>
                          {editingSession && (
                            <Button type="button" variant="secondary" onClick={() => setEditingSession(false)}>
                              Cancel edit
                            </Button>
                          )}
                        </div>
                      </form>
                    )}
                  </div>

                  {/* Right Column: Live Confirmation, QR Pass, .ics & Email Preview */}
                  <div className="lg:col-span-4 space-y-4">
                    {confirmedAppointment ? (
                      <div className="rounded-xl border border-success-soft bg-success-soft/60 p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <SemanticStatus tone="success" label="Appointment confirmed" />
                          <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                            {formatDate(confirmedAppointment.slotDate)} · {confirmedAppointment.slotTime} {timeZoneName}{localSlot(confirmedAppointment.slotDate,confirmedAppointment.slotTime)}
                          </span>
                        </div>

                        {/* Booking reference + confirmation */}
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-success-soft bg-card p-4 text-sm">
                          <div className="min-w-0">
                            <div className="font-medium text-muted-foreground">Booking reference</div>
                            <div className="font-mono text-sm font-semibold text-foreground break-all">
                              {confirmedAppointment.passCode}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={async () => {
                              const ok = await Promise.race([
                                copyTextToClipboard(confirmedAppointment.passCode),
                                new Promise<boolean>((resolve) =>
                                  window.setTimeout(() => resolve(false), 1500)
                                ),
                              ]);
                              if (ok) {
                                setCopiedBookingRef(true);
                                window.setTimeout(() => setCopiedBookingRef(false), 2000);
                              } else {
                                setCopyNotice(true);
                              }
                            }}
                          >
                            <Confirmation done={copiedBookingRef} icon={Copy} success="Copied">Copy</Confirmation>
                          </Button>
                        </div>

                        <div className="flex items-center gap-4">
                          <QrCodeSvg
                            value={`kapt-pass:${confirmedAppointment.passCode}:${confirmedAppointment.workspaceId}`}
                            size={88}
                            label={`Appointment pass ${confirmedAppointment.passCode}`}
                          />
                          <div className="min-w-0 space-y-2 text-sm text-muted-foreground">
                            <div className="text-sm font-semibold text-foreground truncate">
                              {confirmedAppointment.companyName}
                            </div>
                            <div className="font-mono text-foreground tabular-nums">
                              {formatDate(confirmedAppointment.slotDate)} · {confirmedAppointment.slotTime} {timeZoneName}{localSlot(confirmedAppointment.slotDate,confirmedAppointment.slotTime)}
                            </div>
                            <div>{confirmedAppointment.meetingLocation}</div>
                            <div>With {confirmedAppointment.assignedRep}</div>
                          </div>
                        </div>

                        <Button
                          variant="primary"
                          size="sm"
                          className="w-full"
                          onClick={() => downloadAppointmentIcs(confirmedAppointment,timeZoneName)}
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download calendar invite (.ics)
                        </Button>

                        <div className="p-4 rounded-lg bg-card border border-border space-y-2 text-sm">
                          <div className="flex items-center gap-2 font-medium text-foreground">
                            <Mail className="w-3.5 h-3.5 text-brand" />
                            <span>Confirmation email (preview)</span>
                          </div>
                          <div className="text-subtle font-mono text-sm">
                            From: notifications@kapt.com · To: {confirmedAppointment.visitorEmail}
                          </div>
                          <p className="text-muted-foreground leading-relaxed">
                            Your meeting at Stand {confirmedAppointment.standNumber} ({confirmedAppointment.meetingLocation}) with {confirmedAppointment.assignedRep} is confirmed. Pass code: {confirmedAppointment.passCode}.
                          </p>
                          <p className="border-t border-secondary pt-2 text-subtle leading-relaxed">
                            Demo build: this confirmation is written to the in-app notification log. No external
                            email is sent until a mail provider is connected.
                          </p>
                        </div>
                      </div>
                    ) : qrCheckInDone ? (
                      <div className="rounded-xl border border-success-soft bg-success-soft/60 p-4 space-y-2">
                        <SemanticStatus tone="success" label="Stand check-in recorded" />
                        <h3 className="font-display text-xl font-semibold text-foreground">
                          Details shared with {qrCheckInDone.companyName}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Thank you, {qrCheckInDone.visitorName}. Stand {qrCheckInDone.standNumber} now has your verified contact record.
                        </p>
                        <p className="text-sm text-success pt-2 border-t border-success-soft">
                          Your exhibition pass is saved on this device—select another participating stand above to share your details in one tap.
                        </p>
                      </div>
                    ) : (
                      <div className="kapt-panel p-4 space-y-4">
                        <div className="text-sm font-semibold text-foreground text-center">
                          Stand QR &amp; Visitor Pass
                        </div>
                        <div className="flex justify-center">
                          <QrCodeSvg
                            value={standShareUrl}
                            size={128}
                            label={`Stand ${activeBookingProfile.standNumber} QR code`}
                          />
                        </div>
                        <p className="text-sm text-muted-foreground text-center leading-relaxed">
                          Scan this QR code or complete the booking form to generate a pass or activate 1-tap Stand QR check-in across {selectedExhibition.name}.
                        </p>
                      </div>
                    )}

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
                                    onClick={() => setActiveProfileId(pass.workspaceId)}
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
                invoicing, refunds, cancellation, taxes, and KAPT/organiser revenue share follow the KAPT commercial
                terms. Workspace access is created once you confirm; billing status is tracked separately, not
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
                  <li>KAPT and organiser share arrangements follow published licence terms.</li>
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
    <div className="space-y-6">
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
                      <div className="px-4 py-2 rounded-lg bg-background border border-border/80 text-center min-w-[56px]">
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
