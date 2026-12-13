import { LoadFailure } from '@/components/LoadFailure'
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
  toMonthKey,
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
  Users,
  Clock,
  QrCode,
  Download,
  Mail,
  UserCheck,
  Copy,
  RotateCcw,
  CalendarPlus,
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
  listPublicBookingProfilesByExhibition,
  recordQrLeadCheckIn,
  saveVisitorSession,
  VisitorSession,
} from '../firebase/phase4Service';
import { useAuth } from '../firebase/authContext';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { MonthGridCalendar } from '../components/MonthGridCalendar';
import {
  Button,
  Drawer,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
  ToolbarDropdown,
} from '../design-system/components/Primitives';
import { useConfirm } from '../design-system/components/Feedback';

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
  const { user, profile, isSuperAdmin, signInWithGoogle } = useAuth();
  const confirm = useConfirm();
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(() => readInitialFilterParam('search', ''));
  const [countryFilter, setCountryFilter] = useState(() => readInitialFilterParam('country', 'All countries'));
  const [industryFilter, setIndustryFilter] = useState(() => readInitialFilterParam('industry', 'All industries'));
  const [monthFilter, setMonthFilter] = useState(() => readInitialFilterParam('month', 'All dates'));
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>(() => (readInitialFilterParam('view', 'list') === 'calendar' ? 'calendar' : 'list'));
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
    if (viewMode !== 'list') url.searchParams.set('view', viewMode);
    if (sortBy !== 'date') url.searchParams.set('sort', sortBy);
    window.history.replaceState(null, '', url.toString());
  }, [searchQuery, countryFilter, industryFilter, monthFilter, viewMode, sortBy]);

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

  // Load participating exhibitor booking/QR profiles & visitor session when an exhibition is opened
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
      return;
    }

    const session = getVisitorSession(selectedExhibition.id);
    setVisitorSession(session);
    setEditingSession(false);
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
    setDirectoryError('')
    setLoadingDirectory(true);

    listPublicBookingProfilesByExhibition(selectedExhibition.id)
      .then((profiles) => {
        if (!active) return;
        setBookingProfiles(profiles);
        if (profiles.length > 0) {
          const preferred =
            (targetWorkspaceId && profiles.find((p) => p.workspaceId === targetWorkspaceId)) ||
            profiles[0];
          setActiveProfileId(preferred.workspaceId);
        } else {
          setActiveProfileId('');
        }
      })
      .catch(err => {
        if (active) {setDirectoryError(getErrorMessage(err)); setBookingProfiles([])}
      })
      .finally(() => {
        if (active) setLoadingDirectory(false);
      });

    return () => {
      active = false;
    };
  }, [selectedExhibition?.id, targetWorkspaceId, refreshNonce, attempt]);

  const activeBookingProfile = useMemo(
    () => bookingProfiles.find((p) => p.workspaceId === activeProfileId) ?? bookingProfiles[0] ?? null,
    [bookingProfiles, activeProfileId]
  );

  // Load booked slots whenever selected exhibitor stand changes
  useEffect(() => {
    let active = true;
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

    listBookedSlotsForWorkspace(activeBookingProfile.workspaceId)
      .then((slots) => {
        if (active) setBookedSlots(slots);
      })
      .catch(() => {
        if (active) setBookedSlots([]);
      });

    return () => {
      active = false;
    };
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

  const activeFilterChips: { id: string; label: string; clear: () => void }[] = [];
  if (searchQuery.trim()) {
    activeFilterChips.push({ id: 'search', label: searchQuery.trim(), clear: () => setSearchQuery('') });
  }
  if (countryFilter !== 'All countries') {
    activeFilterChips.push({ id: 'country', label: countryFilter, clear: () => setCountryFilter('All countries') });
  }
  if (industryFilter !== 'All industries') {
    activeFilterChips.push({ id: 'industry', label: industryFilter, clear: () => setIndustryFilter('All industries') });
  }
  if (monthFilter !== 'All dates') {
    activeFilterChips.push({ id: 'month', label: monthFilter, clear: () => setMonthFilter('All dates') });
  }

  /** Month currently displayed in the month-grid calendar (`YYYY-MM`). */
  const [calendarMonthKey, setCalendarMonthKey] = useState(() => {
    const saved = readInitialFilterParam('calendarMonth', '');
    return /^\d{4}-\d{2}$/.test(saved) ? saved : '';
  });

  const effectiveCalendarMonthKey =
    monthFilter !== 'All dates' && /^\d{4}-\d{2}$/.test(monthFilter)
      ? monthFilter
      : calendarMonthKey || toMonthKey();

  // Initialise the calendar month from the first matching exhibition.
  useEffect(() => {
    if (calendarMonthKey) return;
    if (monthFilter !== 'All dates' && /^\d{4}-\d{2}$/.test(monthFilter)) return;
    const firstMonth = filteredExhibitions[0]?.startDate.slice(0, 7);
    setCalendarMonthKey(firstMonth ?? toMonthKey());
  }, [calendarMonthKey, filteredExhibitions, monthFilter]);

  /** Month-grid events: all public filters *except* the month restriction;
      the grid itself chooses which month to render. */
  const calendarPool = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exhibitions.filter((ex) => {
      const matchesSearch =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.city.toLowerCase().includes(q) ||
        ex.venue.toLowerCase().includes(q) ||
        ex.industry.toLowerCase().includes(q);
      const matchesCountry = countryFilter === 'All countries' || ex.country === countryFilter;
      const matchesIndustry = industryFilter === 'All industries' || ex.industry === industryFilter;
      return matchesSearch && matchesCountry && matchesIndustry;
    });
  }, [exhibitions, searchQuery, countryFilter, industryFilter]);

  const handleCalendarMonthChange = (key: string) => {
    setCalendarMonthKey(key);
    if (monthFilter !== 'All dates') setMonthFilter(key);
  };

  const bookedTimesForSelectedDate = useMemo(() => {
    return new Set(
      bookedSlots
        .filter((s) => s.slotDate === selectedDate && s.status === 'Booked')
        .map((s) => s.slotTime)
    );
  }, [bookedSlots, selectedDate]);

  /** Open an exhibition as a routed detail view, pushing a history entry. */
  const openExhibition = (ex: Exhibition) => {
    setSelectedExhibition(ex);
    const url = new URL(window.location.href);
    url.searchParams.set('exhibition', ex.id);
    window.history.pushState(null, '', url.toString());
  };

  /** Close the exhibition detail, popping the query params that scoped it. */
  const closeExhibitionDetail = () => {
    setSelectedExhibition(null);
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
  const timeZoneName = venueZone(selectedExhibition)
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const localSlot = (day:string,time:string) => {
    const instant = slotInstant(day,time,timeZoneName)
    if (!instant || deviceZone === timeZoneName) return ''
    return ' · Your time: '+instant.toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:deviceZone})+' '+deviceZone
  }

  const isEmailValid = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const validateBookingDetails = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (visitorName.trim().length < 2) errs.visitorName = 'Enter your full name.';
    if (!isEmailValid(visitorEmail)) errs.visitorEmail = 'Enter a valid work email.';
    if (!visitorCompany.trim()) errs.visitorCompany = 'Enter your company / organisation.';
    if (!bookingConsent) errs.consent = 'Please consent to share your details with this exhibitor.';
    return errs;
  };

  const detailsValid =
    visitorName.trim().length >= 2 && isEmailValid(visitorEmail) && visitorCompany.trim().length > 0;

  const advanceBooking = () => {
    if (bookingStep === 'datetime') {
      if (!selectedDate || !selectedTime) {
        setBookingError('Please select an available date and time slot.');
        return;
      }
      if (bookedTimesForSelectedDate.has(selectedTime)) {
        setBookingError('That slot has just been booked. Please pick another time.');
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
        visitorName: visitorName.trim(),
        visitorEmail: visitorEmail.trim(),
        visitorCompany: visitorCompany.trim(),
        visitorJobTitle: visitorJobTitle.trim(),
        visitorPhone: visitorPhone.trim(),
        notes: visitorNotes.trim(),
        source: 'public_link',
        isNewVisitorForStand,
        actorUid: user?.uid ?? null,
      });

      const updatedSession = saveVisitorSession({
        exhibitionId: selectedExhibition.id,
        exhibitionEndDate: selectedExhibition.endDate,
        fullName: visitorName.trim(),
        email: visitorEmail.trim(),
        company: visitorCompany.trim(),
        jobTitle: visitorJobTitle.trim(),
        phone: visitorPhone.trim(),
        sharedWorkspaceId: activeBookingProfile.workspaceId,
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
    if (!visitorName.trim() || !visitorEmail.trim() || !visitorCompany.trim()) {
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
        fullName: visitorName.trim(),
        email: visitorEmail.trim(),
        company: visitorCompany.trim(),
        jobTitle: visitorJobTitle.trim(),
        phone: visitorPhone.trim(),
        interestCategory: qrInterest,
        notes: visitorNotes.trim(),
        isNewVisitorForStand,
      });

      const updatedSession = saveVisitorSession({
        exhibitionId: selectedExhibition.id,
        exhibitionEndDate: selectedExhibition.endDate,
        fullName: visitorName.trim(),
        email: visitorEmail.trim(),
        company: visitorCompany.trim(),
        jobTitle: visitorJobTitle.trim(),
        phone: visitorPhone.trim(),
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

  const confirmClearVisitorSession = async () => {
    if (!selectedExhibition) return;
    const result = await confirm({
      title: 'Clear visitor session',
      description:
        'This deletes the saved visitor pass for this exhibition, including the details you entered. The exhibitor will no longer see your details from this device.',
      confirmLabel: 'Clear session',
      tone: 'danger',
    });
    if (!result.confirmed) return;
    clearVisitorSession(selectedExhibition.id);
    setVisitorSession(null);
    setEditingSession(false);
    setQrCheckInDone(null);
    setVisitorName('');
    setVisitorEmail('');
    setVisitorCompany('');
    setVisitorJobTitle('');
    setVisitorPhone('');
    setQrConsent(false);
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
            className="inline-flex items-center gap-2 text-[13px] font-medium text-[#525866] hover:text-[#111315] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to exhibition calendar
          </UiButton>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleCopyShareLink(selectedExhibition)}
          >
            {copiedId === selectedExhibition.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                Link copied
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                Share exhibition
              </>
            )}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <SurfaceCard className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13px] text-[#525866]">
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
              <h1 className="font-display text-[32px] font-semibold tracking-[-0.025em] text-[#111315] [text-wrap:balance]">
                {selectedExhibition.name}
              </h1>
              <p className="text-[15px] text-[#525866] mt-3 leading-relaxed">
                {selectedExhibition.description ||
                  'Exhibition preparation, commercial rentals, stand construction requests, and visitor appointment scheduling.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#F2F4F7]">
              <div>
                <div className="text-[12px] text-[#5B6270]">Exhibition dates</div>
                <div className="text-[14px] font-medium text-[#111315] mt-1 tabular-nums">
                  {startFmt.full} – {endFmt.full}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[#5B6270]">Venue & city</div>
                <div className="text-[14px] font-medium text-[#111315] mt-1">
                  {selectedExhibition.venue}, {selectedExhibition.city}, {selectedExhibition.country}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[#5B6270]">Expected exhibitors</div>
                <div className="text-[14px] font-medium text-[#111315] mt-1 tabular-nums">
                  {formatNumber(selectedExhibition.expectedExhibitors)} companies
                </div>
              </div>
            </div>

            {selectedExhibition.officialWebsite && (
              <div className="pt-4 border-t border-[#F2F4F7] flex flex-wrap items-center gap-2 text-[13px] text-[#525866]">
                <Globe className="w-4 h-4 text-[#111315]" aria-hidden="true" />
                <span>Official website:</span>
                <a
                  href={selectedExhibition.officialWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#111315] underline decoration-[#E5E7EB] underline-offset-2 hover:decoration-[#111315]"
                >
                  {selectedExhibition.officialWebsite}
                </a>
              </div>
            )}

            <div className="pt-4 border-t border-[#F2F4F7] flex flex-wrap items-center gap-2 text-[13px]">
              <MapPin className="w-4 h-4 text-[#111315]" aria-hidden="true" />
              <span className="text-[#525866]">Venue:</span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selectedExhibition.venue}, ${selectedExhibition.city}, ${selectedExhibition.country}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#111315] underline decoration-[#E5E7EB] underline-offset-2 hover:decoration-[#111315]"
              >
                {selectedExhibition.venue}
              </a>
            </div>

            <div className="pt-4 border-t border-[#F2F4F7] flex flex-wrap items-center gap-2 text-[13px]">
              <CalendarPlus className="w-4 h-4 text-[#111315]" aria-hidden="true" />
              <a
                href={`data:text/calendar;charset=utf-8,${encodeURIComponent(exhibitionIcs(selectedExhibition))}`}
                download={`kapt-exhibition-${selectedExhibition.startDate.replace(/-/g, '')}.ics`}
                className="font-medium text-[#111315] underline decoration-[#E5E7EB] underline-offset-2 hover:decoration-[#111315]"
              >
                Add exhibition dates to calendar (.ics)
              </a>
            </div>
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-4 flex flex-col justify-between space-y-5">
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[#111315]">
                Participate in this exhibition
              </h2>
              <p className="text-[13px] text-[#525866] mt-1.5 leading-relaxed">
                {selectedExhibition.partnershipVerified
                  ? 'This exhibition is an official KAPT partner. Access your exhibitor workspace or request direct onboarding.'
                  : 'This listing is independent and does not imply an official organiser partnership. Exhibitors may still request direct workspace access.'}
              </p>

              <div className="mt-5 space-y-3">
                <label className="block text-[13px] font-medium text-[#525866]" htmlFor="stand-num-input">
                  Stand number (optional)
                </label>
                <Input
                  id="stand-num-input"
                  type="text"
                  value={standInput}
                  onChange={(e) => setStandInput(e.target.value)}
                  placeholder="e.g. Stand B12"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] text-[#111315] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
            </div>

            <div className="space-y-3">
              {actionMessage && (
                <div className="p-3 rounded-[10px] bg-[#F0FDF4] border border-[#BBF7D0] text-[13px] text-[#15803D]">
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F2F4F7]">
            <div>
              <p className="text-[13px] font-medium text-[#525866]">
                Exhibitor Directory & Visitor Access · No visitor account required
              </p>
              <h2 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#111315] mt-0.5">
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
            <div className="py-10 text-center text-[13px] text-[#525866]">
              Loading participating exhibitor stands...
            </div>
          ) : directoryError ? <LoadFailure error={directoryError} retry={()=>retryDirectory(n=>n+1)} /> : bookingProfiles.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <QrCode className="w-7 h-7 text-[#5B6270] mx-auto" />
              <div className="text-[15px] font-medium text-[#111315]">
                No public stand booking links active yet
              </div>
              <p className="text-[13px] text-[#525866] max-w-md mx-auto">
                Exhibitors participating in {selectedExhibition.name} can enable public appointment booking and Stand QR check-in from the Connect module in their dashboard.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Participating Exhibitor Selector */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-[12px] font-medium text-[#525866]">
                    Participating exhibitor stands ({formatNumber(bookingProfiles.length)})
                  </span>
                  {visitorSession && (
                    <span className="text-[12px] text-[#15803D] font-medium">
                      Active exhibition pass: {visitorSession.firstName} ({visitorSession.company})
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {bookingProfiles.map((bp) => {
                    const selected = bp.workspaceId === activeBookingProfile?.workspaceId;
                    const alreadyCheckedIn = visitorSession?.sharedWorkspaceIds.includes(bp.workspaceId);
                    return (
                      <UiButton variant="plain" size="custom"
                        key={bp.workspaceId}
                        type="button"
                        onClick={() => setActiveProfileId(bp.workspaceId)}
                        className={`text-left p-4 rounded-[14px] border transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#111315] bg-[#F6F7F9]'
                            : 'border-[#E5E7EB] bg-white hover:border-[#111315]/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-semibold text-[#111315] truncate">
                            {bp.companyName}
                          </span>
                          <span className="font-mono text-[12px] font-semibold text-[#525866] shrink-0">
                            Stand {bp.standNumber}
                          </span>
                        </div>
                        <p className="text-[13px] text-[#525866] mt-1 line-clamp-1">
                          {bp.meetingLocation}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#5B6270]">
                          <span className="tabular-nums">{bp.durationMinutes} min slots</span>
                          {alreadyCheckedIn && (
                            <span className="text-[#15803D] font-medium">Details shared</span>
                          )}
                        </div>
                      </UiButton>
                    );
                  })}
                </div>
              </div>

              {activeBookingProfile && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Main Interactive Engagement Form */}
                  <div className="lg:col-span-8 space-y-5">
                    <div className="p-4 rounded-[14px] bg-[#F6F7F9] border border-[#E5E7EB]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[15px] font-semibold text-[#111315]">
                          {activeBookingProfile.companyName} · Stand {activeBookingProfile.standNumber}
                        </div>
                        <p className="text-[13px] text-[#525866] mt-0.5">
                          {activeBookingProfile.tagline || activeBookingProfile.meetingLocation}
                        </p>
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
                          {copiedStandLink ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy stand link
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    {bookingError && (
                      <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
                        {bookingError}
                      </div>
                    )}

                    {engagementMode === 'book' ? (
                      <form ref={slide}
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (bookingStep === 'review') { void handleBookAppointment(e); } else { advanceBooking(); }
                          }}
                          className="space-y-5"
                          noValidate
                        >
                          {/* Wizard progress */}
                          <ol aria-label="Booking progress" className="flex items-center gap-3 text-[13px]">
                            {[
                              { id: 'datetime', label: 'Date & time', n: 1 },
                              { id: 'details', label: 'Your details', n: 2 },
                              { id: 'review', label: 'Review', n: 3 },
                            ].map((s, index) => {
                              const active = bookingStep === s.id;
                              const complete = index < (bookingStep === 'datetime' ? 0 : bookingStep === 'details' ? 1 : 2);
                              return (
                                <React.Fragment key={s.id}>
                                  {index > 0 && <span aria-hidden="true" className="h-px w-6 bg-[#E5E7EB]" />}
                                  <li className={`flex items-center gap-2 ${active ? 'text-[#111315]' : 'text-[#525866]'}`}>
                                    <span
                                      aria-current={active ? 'step' : undefined}
                                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[12px] font-semibold ${
                                        active
                                          ? 'border-[#111315] bg-[#111315] text-white'
                                          : complete
                                          ? 'border-[#111315] text-[#111315]'
                                          : 'border-[#E5E7EB]'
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

                          {bookingError && (
                            <div
                              role="alert"
                              className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]"
                            >
                              {bookingError}
                            </div>
                          )}

                          {/* Persistent summary */}
                          <section
                            aria-label="Booking summary"
                            className="rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 text-[13px] space-y-1.5"
                          >
                            <h3 className="mb-1.5 font-display text-[14px] font-semibold text-[#111315]">
                              Booking summary
                            </h3>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-[#525866]">Date &amp; time</span>
                              <span className="max-w-[60%] break-words text-right font-mono text-[#111315]">
                                {selectedDate && selectedTime
                                  ? `${formatDate(selectedDate)} ${selectedTime}`
                                  : 'Not selected'}{' '}
                                {timeZoneName}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-[#525866]">Exhibitor</span>
                              <span className="max-w-[60%] truncate text-right font-medium text-[#111315]">
                                {activeBookingProfile.companyName} · Stand {activeBookingProfile.standNumber}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-[#525866]">Duration</span>
                              <span className="text-right font-mono text-[#111315]">
                                {activeBookingProfile.durationMinutes} min
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-[#525866]">Visitor</span>
                              <span className="max-w-[60%] truncate text-right font-medium text-[#111315]">
                                {visitorName.trim() || 'Not entered'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-[#525866]">Consent</span>
                              <span className="text-right font-medium text-[#111315]">
                                {bookingConsent ? 'Given' : 'Not given'}
                              </span>
                            </div>
                          </section>

                          {bookingStep === 'datetime' && (
                            <>
                              {/* Date & Slot Picker */}
                              <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-[12px] font-medium text-[#525866]">
                                    Select exhibition date
                                  </span>
                                  <span className="text-[12px] text-[#5B6270] tabular-nums">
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
                                      className={`min-h-11 px-3.5 rounded-[10px] border font-mono text-[12px] font-medium transition-colors cursor-pointer ${
                                        selectedDate === d
                                          ? 'bg-[#111315] text-white border-[#111315]'
                                          : 'bg-white text-[#111315] border-[#E5E7EB] hover:border-[#111315]/40'
                                      }`}
                                    >
                                      {formatDate(d)}
                                    </UiButton>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[12px] font-medium text-[#525866]">
                                    Select open meeting time
                                  </span>
                                  <span className="text-[12px] text-[#5B6270] tabular-nums">
                                    {bookedTimesForSelectedDate.size}/{activeBookingProfile.maxDailyBookings} booked on{' '}
                                    {formatDate(selectedDate)}
                                  </span>
                                </div>
                                {/* Timezone */}
                                <p className="text-[13px] text-[#525866]">
                                  {timeZoneName ? 'Venue time · '+timeZoneName : 'Ask the organiser to confirm the venue time zone before booking.'}
                                  {selectedTime && localSlot(selectedDate,selectedTime)}
                                </p>
                                {dailyCapReached ? (
                                  <div className="p-3 rounded-[10px] bg-[#FFFBEB] border border-[#FDE68A] text-[13px] text-[#B45309]">
                                    Daily booking limit reached for {formatDate(selectedDate)}. Select another exhibition date above.
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                                    {activeBookingProfile.timeSlots.map((slot) => {
                                      const isBooked = bookedTimesForSelectedDate.has(slot) || !slotInstant(selectedDate,slot,timeZoneName);
                                      const isSelected = selectedTime === slot;
                                      return (
                                        <UiButton variant="plain" size="custom"
                                          key={slot}
                                          type="button"
                                          disabled={isBooked}
                                          aria-label={`${slot} ${isBooked ? 'taken' : 'available'} ${timeZoneName}`}
                                          onClick={() => {
                                            setSelectedTime(slot);
                                            setBookingError(null);
                                          }}
                                          className={`min-h-11 rounded-[10px] border font-mono text-[12px] font-medium flex flex-col items-center justify-center gap-0.5 transition-colors ${
                                            isBooked
                                              ? 'bg-[#F2F4F7] text-[#5B6270] border-[#E5E7EB] line-through cursor-not-allowed'
                                              : isSelected
                                              ? 'bg-[#2563EB] text-white border-[#2563EB] cursor-pointer'
                                              : 'bg-white text-[#111315] border-[#E5E7EB] hover:border-[#111315] cursor-pointer'
                                          }`}
                                        >
                                          <span className="inline-flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            <span>{isBooked ? `${slot} Taken` : slot}</span>
                                          </span>
                                          {!isBooked && timeZoneName && (
                                            <span className="text-[12px] font-normal leading-none">{timeZoneName}</span>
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
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#F2F4F7]">
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="vis-name">
                                  Full name *
                                </label>
                                <Input
                                  id="vis-name"
                                  value={visitorName}
                                  onChange={(e) => setVisitorName(e.target.value)}
                                  placeholder="Dr. Grace Muthoni"
                                  aria-invalid={bookingFieldErrors.visitorName ? true : undefined}
                                  aria-describedby={bookingFieldErrors.visitorName ? 'vis-name-error' : undefined}
                                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                                />
                                {bookingFieldErrors.visitorName && (
                                  <p id="vis-name-error" role="alert" className="mt-1 text-[13px] font-medium text-[#DC2626]">
                                    {bookingFieldErrors.visitorName}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="vis-email">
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
                                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                                />
                                {bookingFieldErrors.visitorEmail && (
                                  <p id="vis-email-error" role="alert" className="mt-1 text-[13px] font-medium text-[#DC2626]">
                                    {bookingFieldErrors.visitorEmail}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="vis-company">
                                  Company / organisation *
                                </label>
                                <Input
                                  id="vis-company"
                                  value={visitorCompany}
                                  onChange={(e) => setVisitorCompany(e.target.value)}
                                  placeholder="Kenya Regional Carriers"
                                  aria-invalid={bookingFieldErrors.visitorCompany ? true : undefined}
                                  aria-describedby={bookingFieldErrors.visitorCompany ? 'vis-company-error' : undefined}
                                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                                />
                                {bookingFieldErrors.visitorCompany && (
                                  <p id="vis-company-error" role="alert" className="mt-1 text-[13px] font-medium text-[#DC2626]">
                                    {bookingFieldErrors.visitorCompany}
                                  </p>
                                )}
                              </div>
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="vis-role">
                                  Job title
                                </label>
                                <Input
                                  id="vis-role"
                                  value={visitorJobTitle}
                                  onChange={(e) => setVisitorJobTitle(e.target.value)}
                                  placeholder="VP Fleet Engineering"
                                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                                />
                              </div>
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="vis-phone">
                                  Phone (optional)
                                </label>
                                <Input
                                  id="vis-phone"
                                  value={visitorPhone}
                                  onChange={(e) => setVisitorPhone(e.target.value)}
                                  placeholder="+254 712 000 000"
                                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                                />
                              </div>
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="vis-rep">
                                  Exhibitor representative
                                </label>
                                <select
                                  id="vis-rep"
                                  value={selectedRep}
                                  onChange={(e) => setSelectedRep(e.target.value)}
                                  className="w-full h-10 px-3 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                                >
                                  {activeBookingProfile.representatives.map((rep) => (
                                    <option key={rep} value={rep}>
                                      {rep}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="vis-notes">
                                  Meeting topic / requirements (optional)
                                </label>
                                <Input
                                  id="vis-notes"
                                  value={visitorNotes}
                                  onChange={(e) => setVisitorNotes(e.target.value)}
                                  placeholder="Avionics upgrade RFQ, technical specification briefing..."
                                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                                />
                              </div>

                              <div className="sm:col-span-2 pt-1">
                                <div className="flex items-start gap-2.5">
                                  <input
                                    id="vis-consent"
                                    type="checkbox"
                                    checked={bookingConsent}
                                    onChange={(e) => setBookingConsent(e.target.checked)}
                                    className="mt-0.5 h-4 w-4 rounded border-[#E5E7EB]"
                                  />
                                  <label htmlFor="vis-consent" className="cursor-pointer text-[13px] text-[#525866]">
                                    I consent to sharing my details listed above with{' '}
                                    <strong className="font-semibold text-[#111315]">
                                      {activeBookingProfile.companyName}
                                    </strong>{' '}
                                    (stand {activeBookingProfile.standNumber}) so they can hold my meeting and respond
                                    to my requirements. A confirmation copy is sent to my email. See KAPT Privacy
                                    Policy.
                                  </label>
                                </div>
                                {bookingFieldErrors.consent && (
                                  <p role="alert" className="mt-1.5 text-[13px] font-medium text-[#DC2626]">
                                    {bookingFieldErrors.consent}
                                  </p>
                                )}
                                <p className="mt-2 text-[13px] leading-relaxed text-[#525866]">
                                  <strong className="font-semibold text-[#111315]">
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
                            <div className="space-y-4 pt-2 border-t border-[#F2F4F7]">
                              <h3 className="font-display text-[16px] font-semibold text-[#111315]">
                                Confirm your appointment
                              </h3>
                              <dl className="divide-y divide-[#F2F4F7] rounded-[12px] border border-[#E5E7EB]">
                                <div className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                                  <dt className="text-[#525866]">Date &amp; time</dt>
                                  <dd className="max-w-[60%] text-right font-mono font-medium text-[#111315]">
                                    {formatDate(selectedDate)} {selectedTime} {timeZoneName}{localSlot(selectedDate,selectedTime)}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                                  <dt className="text-[#525866]">Exhibitor / stand</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                                    {activeBookingProfile.companyName} · Stand {activeBookingProfile.standNumber}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                                  <dt className="text-[#525866]">Meeting rep + location</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                                    {selectedRep || activeBookingProfile.representatives[0] || 'Stand Lead'} ·{' '}
                                    {activeBookingProfile.meetingLocation}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                                  <dt className="text-[#525866]">Visitor</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                                    {visitorName.trim()} · {visitorEmail.trim()}
                                  </dd>
                                </div>
                                <div className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                                  <dt className="text-[#525866]">Company</dt>
                                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                                    {visitorCompany.trim()}
                                    {visitorJobTitle.trim() ? ` · ${visitorJobTitle.trim()}` : ''}
                                  </dd>
                                </div>
                                {visitorPhone.trim() && (
                                  <div className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                                    <dt className="text-[#525866]">Phone</dt>
                                    <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                                      {visitorPhone.trim()}
                                    </dd>
                                  </div>
                                )}
                                {visitorNotes.trim() && (
                                  <div className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                                    <dt className="text-[#525866]">Topic</dt>
                                    <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                                      {visitorNotes.trim()}
                                    </dd>
                                  </div>
                                )}
                              </dl>

                              <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-[12px] leading-relaxed text-[#525866]">
                                <strong className="font-semibold text-[#111315]">Consent confirmed.</strong>{' '}
                                {activeBookingProfile.companyName} will receive your details listed above to run this
                                meeting; a confirmation is emailed to {visitorEmail.trim() || 'your email'}.{' '}
                                {activeBookingProfile.cancellationPolicy && (
                                  <>
                                    {' '}
                                    <strong className="font-semibold text-[#111315]">Policy:</strong>{' '}
                                    {activeBookingProfile.cancellationPolicy}
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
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
                              {visitorSession && (
                                <Button type="button" variant="ghost" size="sm" onClick={() => { void confirmClearVisitorSession(); }}>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Clear visitor session
                                </Button>
                              )}
                            </div>
                            {bookingStep !== 'review' ? (
                              <Button
                                type="button"
                                variant="primary"
                                disabled={bookingStep === 'datetime' ? !selectedDate || !selectedTime || dailyCapReached : !detailsValid || !bookingConsent}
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
                        </form>
                    ) : !activeBookingProfile.qrEnabled ? (
                      <div className="p-6 rounded-[14px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] text-[#525866]">
                        Stand QR check-in is currently paused by this exhibitor. Use the Book appointment tab to schedule a meeting.
                      </div>
                    ) : visitorSession && !editingSession ? (
                      /* Returning Exhibition Visitor 1-Tap QR Session (§14) */
                      <div className="p-5 rounded-[16px] border border-[#E5E7EB] bg-[#F6F7F9] space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <SemanticStatus tone="info" label="Reusable exhibition pass active" />
                            <h3 className="font-display text-[19px] font-semibold text-[#111315] mt-2">
                              Welcome back, {visitorSession.firstName}. You&apos;re connecting with{' '}
                              {activeBookingProfile.companyName}.
                            </h3>
                            <p className="text-[13px] text-[#525866] mt-1">
                              Share your verified visitor card with Stand {activeBookingProfile.standNumber} in one tap, or edit your details first.
                            </p>
                          </div>
                          <UserCheck className="w-6 h-6 text-[#2563EB] shrink-0" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-[12px] bg-white border border-[#E5E7EB] text-[13px]">
                          <div>
                            <span className="text-[12px] text-[#5B6270] block">Visitor</span>
                            <span className="font-medium text-[#111315]">{visitorSession.fullName}</span>
                          </div>
                          <div>
                            <span className="text-[12px] text-[#5B6270] block">Company</span>
                            <span className="font-medium text-[#111315]">
                              {visitorSession.company}
                              {visitorSession.jobTitle ? ` · ${visitorSession.jobTitle}` : ''}
                            </span>
                          </div>
                          <div>
                            <span className="text-[12px] text-[#5B6270] block">Email</span>
                            <span className="font-mono text-[12px] text-[#111315]">{visitorSession.email}</span>
                          </div>
                          <div>
                            <label className="text-[13px] text-[#5B6270] block mb-0.5" htmlFor="qr-topic-return">
                              Topic of interest
                            </label>
                            <select
                              id="qr-topic-return"
                              value={qrInterest}
                              onChange={(e) => setQrInterest(e.target.value)}
                              className="w-full h-7 px-2 rounded-[6px] border border-[#E5E7EB] bg-[#F6F7F9] text-[12px]"
                            >
                              <option value="Product enquiry">Product enquiry</option>
                              <option value="Partnership / distribution">Partnership / distribution</option>
                              <option value="Live stand demo">Live stand demo</option>
                              <option value="Procurement / RFP">Procurement / RFP</option>
                              <option value="Technical specifications">Technical specifications</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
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
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => { void confirmClearVisitorSession(); }}
                          >
                            Clear session
                          </Button>
                        </div>
                      </div>
                    ) : (
                      /* First-time or Editing Visitor Stand QR Check-In Form (§14) */
                      <form onSubmit={handleQrFormSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="qr-name">
                              Full name *
                            </label>
                            <Input
                              id="qr-name"
                              required
                              minLength={2}
                              value={visitorName}
                              onChange={(e) => setVisitorName(e.target.value)}
                              placeholder="Lina Al-Harbi"
                              className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="qr-email">
                              Work email *
                            </label>
                            <Input
                              id="qr-email"
                              type="email"
                              required
                              value={visitorEmail}
                              onChange={(e) => setVisitorEmail(e.target.value)}
                              placeholder="name@company.com"
                              className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="qr-company">
                              Company *
                            </label>
                            <Input
                              id="qr-company"
                              required
                              value={visitorCompany}
                              onChange={(e) => setVisitorCompany(e.target.value)}
                              placeholder="Red Sea Executive Jets"
                              className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="qr-role">
                              Job title
                            </label>
                            <Input
                              id="qr-role"
                              value={visitorJobTitle}
                              onChange={(e) => setVisitorJobTitle(e.target.value)}
                              placeholder="Technical Operations Manager"
                              className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="qr-phone">
                              Phone
                            </label>
                            <Input
                              id="qr-phone"
                              value={visitorPhone}
                              onChange={(e) => setVisitorPhone(e.target.value)}
                              placeholder="+966 50 000 0000"
                              className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="qr-topic">
                              Interest category
                            </label>
                            <select
                              id="qr-topic"
                              value={qrInterest}
                              onChange={(e) => setQrInterest(e.target.value)}
                              className="w-full h-10 px-3 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                            >
                              <option value="Product enquiry">Product enquiry</option>
                              <option value="Partnership / distribution">Partnership / distribution</option>
                              <option value="Live stand demo">Live stand demo</option>
                              <option value="Procurement / RFP">Procurement / RFP</option>
                              <option value="Technical specifications">Technical specifications</option>
                            </select>
                          </div>
                        </div>

                        <label className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#F6F7F9] border border-[#E5E7EB] text-[13px] text-[#525866] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={qrConsent}
                            onChange={(e) => setQrConsent(e.target.checked)}
                            className="mt-0.5 rounded border-[#D1D5DB]"
                          />
                          <span>
                            I consent to share my contact details with{' '}
                            <strong className="text-[#111315]">{activeBookingProfile.companyName}</strong>{' '}
                            for this exhibition and save my visitor pass for fast check-in at other stands.
                          </span>
                        </label>

                        <div className="flex flex-wrap items-center gap-3">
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
                      <div className="rounded-[16px] border border-[#BBF7D0] bg-[#F0FDF4]/60 p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <SemanticStatus tone="success" label="Appointment confirmed" />
                          <span className="font-mono text-[12px] font-medium tabular-nums text-[#111315]">
                            {formatDate(confirmedAppointment.slotDate)} · {confirmedAppointment.slotTime} {timeZoneName}{localSlot(confirmedAppointment.slotDate,confirmedAppointment.slotTime)}
                          </span>
                        </div>

                        {/* Booking reference + confirmation */}
                        <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[#BBF7D0] bg-white p-3 text-[12px]">
                          <div className="min-w-0">
                            <div className="font-medium text-[#525866]">Booking reference</div>
                            <div className="font-mono text-[14px] font-semibold text-[#111315] break-all">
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
                            {copiedBookingRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedBookingRef ? 'Copied' : 'Copy'}
                          </Button>
                        </div>

                        <div className="flex items-center gap-4">
                          <QrCodeSvg
                            value={`kapt-pass:${confirmedAppointment.passCode}:${confirmedAppointment.workspaceId}`}
                            size={88}
                            label={`Appointment pass ${confirmedAppointment.passCode}`}
                          />
                          <div className="min-w-0 space-y-1 text-[12px] text-[#525866]">
                            <div className="text-[14px] font-semibold text-[#111315] truncate">
                              {confirmedAppointment.companyName}
                            </div>
                            <div className="font-mono text-[#111315] tabular-nums">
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

                        <div className="p-3.5 rounded-[12px] bg-white border border-[#E5E7EB] space-y-1.5 text-[12px]">
                          <div className="flex items-center gap-1.5 font-medium text-[#111315]">
                            <Mail className="w-3.5 h-3.5 text-[#2563EB]" />
                            <span>Confirmation email (preview)</span>
                          </div>
                          <div className="text-[#5B6270] font-mono text-[12px]">
                            From: notifications@kapt.com · To: {confirmedAppointment.visitorEmail}
                          </div>
                          <p className="text-[#525866] leading-relaxed">
                            Your meeting at Stand {confirmedAppointment.standNumber} ({confirmedAppointment.meetingLocation}) with {confirmedAppointment.assignedRep} is confirmed. Pass code: {confirmedAppointment.passCode}.
                          </p>
                          <p className="border-t border-[#F2F4F7] pt-1.5 text-[#5B6270] leading-relaxed">
                            Demo build: this confirmation is written to the in-app notification log. No external
                            email is sent until a mail provider is connected.
                          </p>
                        </div>
                      </div>
                    ) : qrCheckInDone ? (
                      <div className="rounded-[16px] border border-[#BBF7D0] bg-[#F0FDF4]/60 p-5 space-y-3">
                        <SemanticStatus tone="success" label="Stand check-in recorded" />
                        <h3 className="font-display text-[17px] font-semibold text-[#111315]">
                          Details shared with {qrCheckInDone.companyName}
                        </h3>
                        <p className="text-[13px] text-[#525866]">
                          Thank you, {qrCheckInDone.visitorName}. Stand {qrCheckInDone.standNumber} now has your verified contact record.
                        </p>
                        <p className="text-[13px] text-[#15803D] pt-2 border-t border-[#BBF7D0]">
                          Your exhibition pass is saved on this device—select another participating stand above to share your details in one tap.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-[16px] border border-[#E5E7EB] bg-[#F6F7F9] p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-semibold text-[#111315]">
                            Stand QR & Visitor Pass
                          </span>
                          <span className="font-mono text-[12px] text-[#525866]">
                            Stand {activeBookingProfile.standNumber}
                          </span>
                        </div>
                        <div className="flex justify-center">
                          <QrCodeSvg
                            value={standShareUrl}
                            size={128}
                            label={`Stand ${activeBookingProfile.standNumber} QR code`}
                          />
                        </div>
                        <p className="text-[13px] text-[#525866] text-center leading-relaxed">
                          Scan or submit your details on the left to generate a booking pass or activate 1-tap Stand QR check-in across {selectedExhibition.name}.
                        </p>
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
            <div className="h-full space-y-5 overflow-y-auto p-6 text-[13px]">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wide text-[#525866]">
                  Exhibitor workspace activation
                </p>
                <h2 className="font-display text-[20px] font-semibold text-[#111315] mt-1">
                  Review &amp; activate
                </h2>
              </div>

              <dl className="divide-y divide-[#F2F4F7] rounded-[12px] border border-[#E5E7EB]">
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-[#525866]">Exhibition</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                    {activationReview.name}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-[#525866]">Dates</dt>
                  <dd className="max-w-[60%] text-right font-medium text-[#111315]">
                    {formatMonthBadge(activationReview.startDate).full} –{' '}
                    {formatMonthBadge(activationReview.endDate).full}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-[#525866]">Venue</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                    {activationReview.venue}, {activationReview.city}, {activationReview.country}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-[#525866]">Organiser</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                    {activationReview.organiserName}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-[#525866]">Your organisation</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                    {profile?.organisationName || 'Your organisation'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-[#525866]">Stand number</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">
                    {standInput || 'Pending allocation'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4 px-4 py-3">
                  <dt className="text-[#525866]">Price</dt>
                  <dd className="text-right font-semibold text-[#111315]">USD 100 per event</dd>
                </div>
              </dl>

              <section>
                <h3 className="font-display text-[15px] font-semibold text-[#111315] mb-2">
                  What&rsquo;s included
                </h3>
                <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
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
                    <li key={item} className="flex items-start gap-2 text-[13px] text-[#525866]">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>

              <section
                role="note"
                className="rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[13px] leading-relaxed text-[#B45309]"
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

              <details className="rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                <summary className="cursor-pointer text-[12px] font-semibold text-[#111315]">
                  Key terms summary
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-[#525866]">
                  <li>One USD 100 workspace per exhibition per exhibitor, unless otherwise confirmed in writing.</li>
                  <li>KAPT and organiser share arrangements follow published licence terms.</li>
                  <li>Rentals, stand construction, services, and exclusives are separate ordered items with their own terms.</li>
                  <li>Appointment/QR shares only the details a visitor chooses to share with this exhibitor.</li>
                  <li>Cancellation, refunds, invoicing timing, taxes, and dispute resolution are confirmed on invoices or a separate order confirmation.</li>
                </ul>
              </details>

              <div className="pt-1">
                <label className="flex items-start gap-2.5 text-[13px] text-[#525866]">
                  <input
                    type="checkbox"
                    checked={activationConsent}
                    onChange={(event) => setActivationConsent(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#E5E7EB]"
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
    <div className="space-y-8">
      {/* Hero Discovery Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end rounded-[20px] border border-[#E5E7EB] bg-linear-to-br from-white via-white to-[#FEF3C7] p-5 sm:p-8">
        <div className="lg:col-span-8">
          <p className="text-[13px] font-medium text-[#525866]">
            Global Exhibition Discovery Calendar
          </p>
          <h1 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.1] text-[#111315] mt-2 [text-wrap:balance]">
            Your next exhibition starts here.
          </h1>
          <p className="text-base leading-relaxed text-[#525866] mt-3 max-w-2xl">
            Discover exhibitions, verify organiser partnerships, and launch your exhibitor workspace in one search.
          </p>
        </div>

        <div className="lg:col-span-4 flex lg:justify-end">
          <SegmentedTabs
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'list', label: 'List view' },
              { value: 'calendar', label: 'By month' },
            ]}
          />
        </div>
      </div>

      {/* Search & Multi-Facet Filter Bar */}
      <SurfaceCard padding="p-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5B6270] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exhibitions by name, city, venue, or industry..."
              aria-label="Search exhibitions"
              className="w-full h-10 pl-10 pr-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] text-[#111315] placeholder:text-[#5B6270] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
              className="min-h-11 px-2.5 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px] font-medium text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#111315]"
            >
              <option value="date">Sort: Date</option>
              <option value="name">Sort: Name</option>
              <option value="country">Sort: Country</option>
            </select>
          </div>
          <div className="flex items-center gap-2 text-[13px] text-[#525866]">
            <span>
              <CountUp>{formatPlural(filteredExhibitions.length, 'exhibition')}</CountUp>
            </span>
            {activeFilterChips.map((chip) => (
              <UiButton variant="outline" size="sm"
                key={chip.id}
                type="button"
                onClick={chip.clear}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#525866] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
              >
                {chip.label}
                <span aria-hidden="true">×</span>
              </UiButton>
            ))}
            {activeFilterChips.length > 0 && (
              <UiButton variant="plain" size="custom"
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCountryFilter('All countries');
                  setIndustryFilter('All industries');
                  setMonthFilter('All dates');
                }}
                className="text-[12px] font-medium text-[#111315] hover:underline cursor-pointer"
              >
                Clear all filters
              </UiButton>
            )}
          </div>
        </div>
      </SurfaceCard>

      {copyNotice && (
        <div
          role="alert"
          className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]"
        >
          Could not copy automatically. Select the text and copy it manually.
        </div>
      )}

      {/* Loading State */}
      {loadError ? <LoadFailure error={loadError} retry={loadExhibitions} /> : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: getSkeletonCount() }, (_, n) => (
            <SurfaceCard key={n} className="h-56 animate-pulse flex flex-col justify-between">
              <div className="space-y-3">
                <div className="h-4 w-24 bg-[#F2F4F7] rounded" />
                <div className="h-6 w-3/4 bg-[#F2F4F7] rounded" />
                <div className="h-4 w-1/2 bg-[#F2F4F7] rounded" />
              </div>
              <div className="h-4 w-full bg-[#F2F4F7] rounded" />
            </SurfaceCard>
          ))}
        </div>
      ) : filteredExhibitions.length === 0 ? (
        <SurfaceCard className="py-12 text-center space-y-4">
          <CalendarIcon className="w-8 h-8 text-[#5B6270] mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-[18px] font-semibold text-[#111315]">
              {exhibitions.length === 0
                ? 'No published exhibitions yet'
                : 'No exhibitions match your filters'}
            </h2>
            <p className="text-[14px] text-[#525866] max-w-md mx-auto">
              {exhibitions.length === 0
                ? 'New exhibitions are added regularly.'
                : 'Clear your search query or reset country, industry, and date filters.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {exhibitions.length > 0 && (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setCountryFilter('All countries');
                  setIndustryFilter('All industries');
                  setMonthFilter('All dates');
                }}
              >
                Reset filters
              </Button>
            )}
            {exhibitions.length === 0 && (
              <Button variant="primary" onClick={onNavigateWorkspace}>
                Submit an exhibition
              </Button>
            )}
          </div>
        </SurfaceCard>
      ) : viewMode === 'list' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredExhibitions.map((ex) => {
            const fmt = formatMonthBadge(ex.startDate);
            return (
              <MovingRow as="SurfaceCard" key={ex.id}>
                <SurfaceCard
                  padding="p-5"
                  className="flex flex-col justify-between hover:border-[#111315]/25 transition-colors"
                >
                  <div
                    onClick={() => openExhibition(ex)}
                    className="cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="px-3 py-2 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/80 text-center min-w-[56px]">
                        <div className="text-[12px] font-semibold text-[#525866] tracking-wide">
                          {fmt.month}
                        </div>
                        <div className="font-display text-[20px] font-semibold text-[#111315] leading-tight tabular-nums">
                          {fmt.day}
                        </div>
                      </div>

                      <div className="text-right text-[12px] text-[#525866]">
                        <div>{ex.industry}</div>
                        <div className="text-[#5B6270] mt-0.5 tabular-nums">
                          {formatNumber(ex.expectedExhibitors)} exhibitors
                        </div>
                      </div>
                    </div>

                    <h2 className="font-display text-[18px] font-semibold text-[#111315] leading-snug">
                      {ex.name}
                    </h2>

                    <div className="text-[13px] text-[#525866] mt-2">
                      <span>{ex.city}, {ex.country}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{ex.venue}</span>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#F2F4F7] flex items-center justify-between gap-2">
                    <SemanticStatus
                      tone={ex.partnershipVerified ? 'success' : 'neutral'}
                      label={ex.partnershipVerified ? 'Official Partner' : ex.status}
                    />
                    <UiButton variant="outline" size="sm"
                      type="button"
                      onClick={() => openExhibition(ex)}
                      className="inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-[#111315] hover:underline cursor-pointer"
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
      ) : (
        /* True month-grid calendar view */
        <MonthGridCalendar
          exhibitions={calendarPool}
          monthKey={effectiveCalendarMonthKey}
          onMonthKeyChange={handleCalendarMonthChange}
          onOpenExhibition={openExhibition}
        />
      )}
    </div>
  );
}
