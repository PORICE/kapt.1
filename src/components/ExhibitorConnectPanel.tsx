import { FilterToolbar } from '@/components/FilterToolbar'
import { Switch } from '@/components/ui/switch'
import { GlassActionButton } from '../../vendor/liquid-glass/glass-action-button'
import { useGlass } from '@/design-system/Glass'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FormField, ValidatedForm } from '@/components/ValidatedForm';
import {Confirmation} from './motion/feedback'
import { LoadFailure } from '@/components/LoadFailure'
import { venueZone } from '../utils/venueTime'
import { MovingRow } from '@/components/motion/MovingRow'
import { CountUp } from '@/components/motion/CountUp'
import { Expand } from '@/components/motion/Expand'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDate, formatNumber, formatPlural } from '../utils/format';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  History,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  SlidersHorizontal,
  UserCheck,
  XCircle,
  Ellipsis,
} from 'lucide-react';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import { emitPlatformEvent } from '../firebase/notificationService';
import { ExhibitionBranding } from '../firebase/phase2Service';
import {
  Appointment,
  AppointmentStatus,
  bookAppointment,
  BookedSlot,
  BookingProfile,
  buildPublicStandUrl,
  downloadAppointmentIcs,
  EngagementStat,
  getOrInitBookingProfile,
  listBookedSlotsForWorkspace,
  makeSlotKey,
  saveBookingProfile,
  subscribeBookedSlotsForWorkspace,
  subscribeBookingProfileForWorkspace,
  subscribeEngagementStatsForWorkspace,
  updateAppointmentDetails,
} from '../firebase/phase4Service';
import { slotInstant } from '../utils/venueTime';
import { useAuth } from '../firebase/authContext';
import {
  Button,
  CardHeader,
  EmptyState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import { QrCodeSvg } from './QrCodeSvg';

function splitSettings(value: string) {
  return value.split(',').map(item => item.trim());
}

function validateAvailability(input: HTMLInputElement) {
  const values = splitSettings(input.value);
  let message = '';
  if (input.id === 'availability-datesCsv') {
    const valid = values.every(value => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(value + 'T00:00:00Z');
      return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
    });
    if (!valid || values.length > 60) message = 'Enter 1 to 60 valid dates in YYYY-MM-DD format, separated by commas.';
  } else if (input.id === 'availability-slotsCsv') {
    if (values.length > 40 || values.some(value => !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))) {
      message = 'Enter 1 to 40 times from 00:00 to 23:59, separated by commas.';
    }
  } else if (values.length > 20 || values.some(value => !value)) {
    message = 'Enter 1 to 20 names. Remove empty entries between commas.';
  }
  input.setCustomValidity(message);
}

type AppointmentSlaState = 'overdue_checkin' | 'overdue_wrapup' | 'starting_soon' | 'in_session' | null;
type TimeQueueView = 'All' | 'Needs action' | 'Upcoming' | 'Today' | 'Past';

function resolveAppointmentStartMs(apt: Appointment, fallbackZone: string): number | null {
  if (apt.startsAt) {
    const parsed = Date.parse(apt.startsAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  const zone = apt.timeZone || fallbackZone;
  const instant = zone ? slotInstant(apt.slotDate, apt.slotTime, zone) : null;
  if (instant) return instant.getTime();
  const localFallback = Date.parse(`${apt.slotDate}T${apt.slotTime.padStart(5, '0')}:00`);
  return Number.isFinite(localFallback) ? localFallback : null;
}

function classifyAppointmentSla(
  apt: Appointment,
  fallbackZone: string,
  nowMs: number
): AppointmentSlaState {
  if (apt.status === 'Completed' || apt.status === 'Cancelled') return null;
  const startMs = resolveAppointmentStartMs(apt, fallbackZone);
  if (startMs === null) return null;
  const durationMs = Math.max(15, apt.durationMinutes || 30) * 60_000;
  const endMs = startMs + durationMs;

  if (apt.status === 'Checked in') {
    return nowMs > endMs + 15 * 60_000 ? 'overdue_wrapup' : 'in_session';
  }
  if (nowMs > startMs + 10 * 60_000) return 'overdue_checkin';
  if (nowMs >= startMs && nowMs <= startMs + 10 * 60_000) return 'in_session';
  if (nowMs >= startMs - 60 * 60_000 && nowMs < startMs) return 'starting_soon';
  return null;
}

export function ExhibitorConnectPanel({
  workspace,
  exhibition,
  appointments,
  onMutated,
  onOpenVisitorPreview,
}: {
  workspace: ExhibitorWorkspace;
  exhibition: ExhibitionBranding | null;
  appointments: Appointment[];
  onMutated: () => Promise<void>;
  onOpenVisitorPreview?: (url: string) => void;
}) {
  const { user } = useAuth();
  const actor = user && { actorUid: user.uid, actorName: user.displayName || 'Workspace member' };

  // All React hooks strictly before any conditional return
  const [profile, setProfile] = useState<BookingProfile | null>(null);
  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);
  const [engagementStat, setEngagementStat] = useState<EngagementStat | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [auditEntries, setAuditEntries] = useState<{ action: string; target: string; actor: string; at: number }[]>([]);
  const [confirmEscalateQueue, setConfirmEscalateQueue] = useState(false);
  const [escalatingQueue, setEscalatingQueue] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [dateFilter, setDateFilter] = useState('All dates');
  const [query, setQuery] = useState('');
  const [timeView, setTimeView] = useState<TimeQueueView>('All');
  const [showSettingsForm, setShowSettingsForm] = useState(false);
  const [confirmPauseSave, setConfirmPauseSave] = useState(false);
  const [updatingId, setUpdatingId] = useState<string>();
  const [confirmCancelAptId, setConfirmCancelAptId] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);

  // Editable settings form fields
  const glass = useGlass()
  const [bookingEnabled, setBookingEnabled] = useState(true);
  const [qrEnabled, setQrEnabled] = useState(true);
  const [standNumber, setStandNumber] = useState(workspace.standNumber || 'TBD');
  const [tagline, setTagline] = useState('');
  const [meetingLocation, setMeetingLocation] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<15 | 30 | 45 | 60>(30);
  const [bufferMinutes, setBufferMinutes] = useState(15);
  const [maxDailyBookings, setMaxDailyBookings] = useState(12);
  const [datesCsv, setDatesCsv] = useState('');
  const [slotsCsv, setSlotsCsv] = useState('');
  const [repsCsv, setRepsCsv] = useState('');
  const [cancellationPolicy, setCancellationPolicy] = useState('');

  // Manual appointment form fields
  const [manDate, setManDate] = useState('');
  const [manTime, setManTime] = useState('');
  const [manRep, setManRep] = useState('');
  const [manName, setManName] = useState('');
  const [manEmail, setManEmail] = useState('');
  const [manCompany, setManCompany] = useState('');
  const [manNotes, setManNotes] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');

  // Selected appointment notes / reschedule drawer
  const [selectedAptId, setSelectedAptId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');

  const hydrateForm = (bp: BookingProfile) => {
    setBookingEnabled(bp.bookingEnabled);
    setQrEnabled(bp.qrEnabled);
    setStandNumber(bp.standNumber);
    setTagline(bp.tagline ?? '');
    setMeetingLocation(bp.meetingLocation);
    setDurationMinutes(bp.durationMinutes);
    setBufferMinutes(bp.bufferMinutes);
    setMaxDailyBookings(bp.maxDailyBookings);
    setDatesCsv(bp.availableDates.join(', '));
    setSlotsCsv(bp.timeSlots.join(', '));
    setRepsCsv(bp.representatives.join(', '));
    setCancellationPolicy(bp.cancellationPolicy ?? '');
    setManDate(bp.availableDates[0] ?? '2027-04-14');
    setManTime(bp.timeSlots[0] ?? '09:30');
    setManRep(bp.representatives[0] ?? 'Stand Lead');
  };

  const recordConnectEvent = (params: {
    action: string;
    target: string;
    eventType: string;
    category: 'appointments' | 'system';
    priority?: 'informational' | 'action_required' | 'urgent';
    description: string;
    entityId?: string;
    eventKey?: string;
  }) => {
    const actorName = actor?.actorName || 'Workspace member';
    setAuditEntries((prev) => [
      { action: params.action, target: params.target, actor: actorName, at: Date.now() },
      ...prev.slice(0, 29),
    ]);
    if (!user?.uid) return;
    void emitPlatformEvent({
      eventType: params.eventType,
      category: params.category,
      priority: params.priority ?? 'informational',
      title: params.action,
      description: params.description,
      actorUid: user.uid,
      actorName,
      recipientUids: [user.uid],
      role: 'exhibitor',
      exhibitionId: workspace.exhibitionId,
      exhibitionName: workspace.exhibitionName,
      entityType: 'appointment',
      entityId: params.entityId,
      eventKey: params.eventKey,
      actionStatus: params.priority === 'urgent' || params.priority === 'action_required' ? 'pending' : 'none',
      destination: {
        role: 'exhibitor',
        route: 'exhibitor/leads',
        exhibitionId: workspace.exhibitionId,
        entityId: params.entityId,
      },
    }).catch(() => {});
  };

  const [loadError,setLoadError] = useState('')
  const loadConnect = async (isManual = false) => {
    setLoadError('')
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const [bp, slots] = await Promise.all([
        getOrInitBookingProfile(workspace, exhibition, user?.displayName || 'Stand Lead'),
        listBookedSlotsForWorkspace(workspace.id),
      ]);
      setProfile(bp);
      setBookedSlots(slots);
      setLastSyncedAt(Date.now());
      hydrateForm(bp);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadConnect();
  }, [workspace.id]);

  useEffect(() => {
    if (!user?.uid || !workspace.id) return;
    return subscribeBookedSlotsForWorkspace({
      workspaceId: workspace.id,
      onData: (slots) => {
        setBookedSlots(slots);
        setLastSyncedAt(Date.now());
      },
    });
  }, [user?.uid, workspace.id]);

  useEffect(() => {
    if (!user?.uid || !workspace.id) return;
    return subscribeBookingProfileForWorkspace({
      workspaceId: workspace.id,
      onData: (liveProfile) => {
        if (!liveProfile) return;
        setProfile(liveProfile);
        setLastSyncedAt(Date.now());
        if (!showSettingsForm) {
          hydrateForm(liveProfile);
        }
      },
    });
  }, [user?.uid, workspace.id, showSettingsForm]);

  useEffect(() => {
    if (!user?.uid || !workspace.id) return;
    return subscribeEngagementStatsForWorkspace({
      workspaceId: workspace.id,
      onData: setEngagementStat,
    });
  }, [user?.uid, workspace.id]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const bookedKeySet = useMemo(() => new Set(bookedSlots.map((s) => s.id)), [bookedSlots]);
  const availableTimes = profile?.timeSlots.filter(time => !bookedKeySet.has(makeSlotKey(manDate, time))) ?? [];
  const bookingTime = availableTimes.includes(manTime) ? manTime : (availableTimes[0] ?? '');

  const fallbackZone = venueZone(exhibition);
  const slaByAppointmentId = useMemo(() => {
    const map = new Map<string, AppointmentSlaState>();
    for (const apt of appointments) {
      map.set(apt.id, classifyAppointmentSla(apt, fallbackZone, nowMs));
    }
    return map;
  }, [appointments, fallbackZone, nowMs]);

  const queueCounts = useMemo(() => {
    let overdueCheckIn = 0;
    let overdueWrapUp = 0;
    let startingSoon = 0;
    let inSession = 0;
    let scheduled = 0;
    let checkedInActive = 0;
    let completed = 0;
    let cancelled = 0;
    let today = 0;
    const localDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: fallbackZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(nowMs));

    for (const apt of appointments) {
      const sla = slaByAppointmentId.get(apt.id) ?? null;
      if (sla === 'overdue_checkin') overdueCheckIn += 1;
      else if (sla === 'overdue_wrapup') overdueWrapUp += 1;
      else if (sla === 'starting_soon') startingSoon += 1;
      else if (sla === 'in_session') inSession += 1;

      if (apt.status === 'Scheduled' || apt.status === 'Rescheduled') scheduled += 1;
      else if (apt.status === 'Checked in') checkedInActive += 1;
      else if (apt.status === 'Completed') completed += 1;
      else if (apt.status === 'Cancelled') cancelled += 1;

      if (apt.slotDate === localDate) today += 1;
    }

    const overdueTotal = overdueCheckIn + overdueWrapUp;
    const needsAction = overdueTotal + startingSoon;
    return {
      overdueCheckIn,
      overdueWrapUp,
      overdueTotal,
      startingSoon,
      inSession,
      needsAction,
      scheduled,
      checkedInActive,
      completed,
      cancelled,
      today,
      past: completed + cancelled,
      localDate,
    };
  }, [appointments, slaByAppointmentId, fallbackZone, nowMs]);

  const capacityAlerts = useMemo(() => {
    if (!profile || profile.maxDailyBookings <= 0) {
      return { fullDates: [] as string[], nearCapacityDates: [] as { date: string; count: number }[] };
    }
    const byDate = new Map<string, number>();
    for (const slot of bookedSlots) {
      byDate.set(slot.slotDate, (byDate.get(slot.slotDate) ?? 0) + 1);
    }
    const fullDates: string[] = [];
    const nearCapacityDates: { date: string; count: number }[] = [];
    const nearThreshold = Math.max(1, Math.ceil(profile.maxDailyBookings * 0.8));
    for (const d of profile.availableDates) {
      const count = byDate.get(d) ?? 0;
      if (count >= profile.maxDailyBookings) fullDates.push(d);
      else if (count >= nearThreshold) nearCapacityDates.push({ date: d, count });
    }
    return { fullDates, nearCapacityDates };
  }, [profile, bookedSlots]);

  const filteredAppointments = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = appointments.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (dateFilter !== 'All dates' && a.slotDate !== dateFilter) return false;
      if (timeView !== 'All') {
        const isUpcoming = a.status === 'Scheduled' || a.status === 'Rescheduled';
        const isPast = a.status === 'Completed' || a.status === 'Cancelled';
        const sla = slaByAppointmentId.get(a.id) ?? null;
        if (
          timeView === 'Needs action' &&
          sla !== 'overdue_checkin' &&
          sla !== 'overdue_wrapup' &&
          sla !== 'starting_soon'
        ) {
          return false;
        }
        if (timeView === 'Upcoming' && !isUpcoming) return false;
        if (timeView === 'Today' && a.slotDate !== queueCounts.localDate) return false;
        if (timeView === 'Past' && !isPast) return false;
      }
      if (q) {
        const hay = `${a.visitorName} ${a.visitorCompany} ${a.visitorEmail} ${a.assignedRep} ${a.passCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const slaRank = (sla: AppointmentSlaState) =>
      sla === 'overdue_checkin' || sla === 'overdue_wrapup'
        ? 0
        : sla === 'in_session'
        ? 1
        : sla === 'starting_soon'
        ? 2
        : 3;
    const rank = (s: AppointmentStatus) =>
      s === 'Scheduled' || s === 'Rescheduled' ? 0 : s === 'Checked in' ? 1 : s === 'Completed' ? 2 : 3;
    return filtered.slice().sort((a, b) => {
      const sa = slaRank(slaByAppointmentId.get(a.id) ?? null);
      const sb = slaRank(slaByAppointmentId.get(b.id) ?? null);
      if (sa !== sb) return sa - sb;
      const ra = rank(a.status);
      const rb = rank(b.status);
      if (ra !== rb) return ra - rb;
      const da = `${a.slotDate}T${a.slotTime}`;
      const db = `${b.slotDate}T${b.slotTime}`;
      return ra <= 1 ? da.localeCompare(db) : db.localeCompare(da);
    });
  }, [appointments, statusFilter, dateFilter, query, timeView, slaByAppointmentId, queueCounts.localDate]);

  const groupedAppointments = useMemo(() => {
    const groups: { date: string; items: Appointment[] }[] = [];
    for (const apt of filteredAppointments) {
      const last = groups[groups.length - 1];
      if (!last || last.date !== apt.slotDate) groups.push({ date: apt.slotDate, items: [apt] });
      else last.items.push(apt);
    }
    return groups;
  }, [filteredAppointments]);

  const selectedAppointment = useMemo(
    () => appointments.find((a) => a.id === selectedAptId) ?? null,
    [appointments, selectedAptId]
  );

  useEffect(() => {
    if (selectedAppointment) {
      setEditNotes(selectedAppointment.notes ?? '');
      setRescheduleDate(selectedAppointment.slotDate);
      setRescheduleTime(selectedAppointment.slotTime);
    }
  }, [selectedAppointment?.id]);

  const publicUrl = useMemo(
    () => buildPublicStandUrl(workspace.exhibitionId, standNumber || workspace.standNumber || 'TBD', workspace.id),
    [workspace.exhibitionId, standNumber, workspace.standNumber, workspace.id]
  );

  const readinessIssues = useMemo(() => {
    const issues: { tone: 'warning' | 'danger'; text: string }[] = [];
    if (!profile) return issues;
    if (!profile.bookingEnabled) issues.push({ tone: 'warning', text: 'Public booking is paused. Visitors can open the link, but booking will be unavailable until you turn booking back on.' });
    if (!profile.qrEnabled) issues.push({ tone: 'warning', text: 'Stand QR check-in is paused. The QR/link still points to your stand page, but QR check-in is marked inactive.' });
    if (!profile.standNumber || profile.standNumber.trim().toUpperCase() === 'TBD') issues.push({ tone: 'warning', text: 'Stand number is TBD. Set a real stand number so the visitor page and QR label match your stand.' });
    if (profile.availableDates.length === 0) issues.push({ tone: 'danger', text: 'No available dates are configured. Visitors cannot choose a meeting day until you add dates.' });
    if (profile.timeSlots.length === 0) issues.push({ tone: 'danger', text: 'No time slots are configured. Visitors cannot book a meeting until you add slots.' });
    if (profile.representatives.length === 0) issues.push({ tone: 'danger', text: 'No representatives are configured. Add at least one representative for meeting assignment.' });
    return issues;
  }, [profile]);

  const upcomingAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.status === 'Scheduled' || a.status === 'Rescheduled')
        .slice()
        .sort((a, b) => `${a.slotDate}T${a.slotTime}`.localeCompare(`${b.slotDate}T${b.slotTime}`)),
    [appointments]
  );
  const scheduledCount = upcomingAppointments.length;
  const nextUpcoming = upcomingAppointments[0] ?? null;
  const checkedInCount = useMemo(
    () => appointments.filter((a) => a.status === 'Checked in' || a.status === 'Completed').length,
    [appointments]
  );

  const commitSaveSettings = async () => {
    if (!profile || !actor || savingSettings) return;
    setSavingSettings(true);
    try {
      const updated: BookingProfile = {
        ...profile,
        standNumber: standNumber.trim() || 'TBD',
        tagline: tagline.trim(),
        meetingLocation: meetingLocation.trim() || `Stand ${standNumber || 'TBD'} Meeting Area`,
        durationMinutes,
        bufferMinutes,
        maxDailyBookings,
        availableDates: splitSettings(datesCsv),
        timeSlots: splitSettings(slotsCsv),
        representatives: splitSettings(repsCsv),
        bookingEnabled,
        qrEnabled,
        cancellationPolicy: cancellationPolicy.trim(),
      };
      const saved = await saveBookingProfile(profile, updated, actor);
      setProfile(saved);
      hydrateForm(saved);
      setConfirmPauseSave(false);
      const accessChanged = profile.bookingEnabled !== bookingEnabled || profile.qrEnabled !== qrEnabled;
      recordConnectEvent({
        action: accessChanged
          ? (!bookingEnabled || !qrEnabled ? 'Visitor booking/QR paused' : 'Visitor booking/QR enabled')
          : 'Booking settings updated',
        target: `Stand ${saved.standNumber}`,
        eventType: 'connect_settings_updated',
        category: 'system',
        priority: !bookingEnabled || !qrEnabled ? 'action_required' : 'informational',
        description: `Stand ${saved.standNumber} booking=${saved.bookingEnabled ? 'on' : 'paused'}, QR=${saved.qrEnabled ? 'on' : 'paused'}.`,
      });
      notify.success('Booking and QR settings updated.');
      setShowSettingsForm(false);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !actor || savingSettings) return;
    const disablingVisitorAccess =
      (profile.bookingEnabled && !bookingEnabled) || (profile.qrEnabled && !qrEnabled);
    if (disablingVisitorAccess && !confirmPauseSave) {
      setConfirmPauseSave(true);
      return;
    }
    await commitSaveSettings();
  };

  const handleManualBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || bookingBusy || !profile.availableDates.includes(manDate) || !bookingTime ||
      !manName.trim() || !manEmail.trim() || !manCompany.trim()) return;
    setBookingError('');
    const key = makeSlotKey(manDate, bookingTime);
    if (bookedKeySet.has(key)) {
      setBookingError(`The ${bookingTime} slot on ${formatDate(manDate)} is already reserved. Pick another time.`);
      return;
    }
    setBookingBusy(true);
    try {
      await bookAppointment({
        timeZone:venueZone(exhibition),
        profile,
        slotDate: manDate,
        slotTime: bookingTime,
        assignedRep: manRep || profile.representatives[0] || 'Stand Lead',
        visitorName: manName.trim(),
        visitorEmail: manEmail.trim(),
        visitorCompany: manCompany.trim(),
        notes: manNotes.trim(),
        source: 'exhibitor_manual',
        isNewVisitorForStand: true,
        actorUid: user?.uid ?? null,
        actorName: actor?.actorName,
      });
      const bookedName = manName.trim();
      const bookedCompany = manCompany.trim();
      setManName('');
      setManEmail('');
      setManCompany('');
      setManNotes('');
      setShowManualForm(false);
      recordConnectEvent({
        action: 'Meeting booked',
        target: `${bookedName} · ${manDate} ${bookingTime}`,
        eventType: 'connect_meeting_booked',
        category: 'appointments',
        description: `${bookedName} (${bookedCompany}) scheduled for ${manDate} at ${bookingTime}.`,
      });
      notify.success('Meeting booked', bookedName);
      await Promise.all([loadConnect(), onMutated()]);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to book slot.');
      notify.error(getErrorMessage(err));
    } finally {
      setBookingBusy(false);
    }
  };

  const handleStatusChange = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    if (!actor || updatingId) return;
    setUpdatingId(apt.id);
    try {
      await updateAppointmentDetails({ actor, appointment: apt, status: nextStatus });
      recordConnectEvent({
        action: `Meeting ${nextStatus.toLowerCase()}`,
        target: `${apt.visitorName} · ${apt.slotDate} ${apt.slotTime}`,
        eventType: `connect_meeting_${nextStatus.toLowerCase().replace(/\s+/g, '_')}`,
        category: 'appointments',
        priority: nextStatus === 'Cancelled' ? 'action_required' : 'informational',
        description: `${apt.visitorName} (${apt.visitorCompany}) marked ${nextStatus}.`,
        entityId: apt.id,
      });
      notify.success(nextStatus === 'Cancelled' ? 'Appointment cancelled' :
        nextStatus === 'Completed' ? 'Appointment completed' : 'Visitor checked in', apt.visitorName);
      await Promise.all([loadConnect(), onMutated()]);
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setUpdatingId(undefined);
    }
  };

  const handleEscalateOverdueMeetings = async () => {
    if (escalatingQueue) return;
    const overdueList = appointments.filter((apt) => {
      const s = slaByAppointmentId.get(apt.id);
      return s === 'overdue_checkin' || s === 'overdue_wrapup';
    });
    if (overdueList.length === 0) return;
    setEscalatingQueue(true);
    try {
      for (const apt of overdueList.slice(0, 8)) {
        const state = slaByAppointmentId.get(apt.id);
        recordConnectEvent({
          action: state === 'overdue_wrapup' ? 'Overdue wrap-up alert' : 'Overdue check-in alert',
          target: `${apt.visitorName} · ${apt.slotDate} ${apt.slotTime}`,
          eventType: 'connect_sla_escalation',
          category: 'appointments',
          priority: 'urgent',
          description: `${apt.visitorName} (${apt.visitorCompany}) requires immediate attention (${state === 'overdue_wrapup' ? 'wrap-up overdue' : 'check-in overdue'}).`,
          entityId: apt.id,
          eventKey: `apt-sla:${apt.id}:${state}`,
        });
      }
      setConfirmEscalateQueue(false);
      notify.success('SLA alerts sent', formatPlural(Math.min(8, overdueList.length), 'overdue meeting'));
    } finally {
      setEscalatingQueue(false);
    }
  };

  const handleSaveAppointmentChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !selectedAppointment) return;
    const slotChanged =
      rescheduleDate !== selectedAppointment.slotDate ||
      rescheduleTime !== selectedAppointment.slotTime;
    if (slotChanged) {
      const key = makeSlotKey(rescheduleDate, rescheduleTime);
      const conflict = appointments.find(
        (a) => a.id !== selectedAppointment.id && a.status !== 'Cancelled' && makeSlotKey(a.slotDate, a.slotTime) === key
      );
      if (conflict || bookedKeySet.has(key)) {
        const who = conflict ? ` for ${conflict.visitorName} (${conflict.visitorCompany})` : '';
        notify.error(`The ${rescheduleTime} slot on ${formatDate(rescheduleDate)} is already reserved${who}. Pick another time.`);
        return;
      }
    }
    try {
      await updateAppointmentDetails({
        actor,
        appointment: selectedAppointment,
        timeZone: venueZone(exhibition),
        notes: editNotes,
        slotDate: rescheduleDate,
        slotTime: rescheduleTime,
        status: slotChanged ? 'Rescheduled' : selectedAppointment.status,
      });
      recordConnectEvent({
        action: slotChanged ? 'Meeting rescheduled' : 'Meeting notes updated',
        target: `${selectedAppointment.visitorName} · ${rescheduleDate} ${rescheduleTime}`,
        eventType: slotChanged ? 'connect_meeting_rescheduled' : 'connect_meeting_notes_updated',
        category: 'appointments',
        priority: slotChanged ? 'action_required' : 'informational',
        description: slotChanged
          ? `Moved ${selectedAppointment.visitorName} to ${rescheduleDate} at ${rescheduleTime}.`
          : `Updated meeting notes for ${selectedAppointment.visitorName}.`,
        entityId: selectedAppointment.id,
      });
      notify.success(slotChanged ? 'Appointment rescheduled' : 'Appointment updated', selectedAppointment.visitorName);
      await Promise.all([loadConnect(), onMutated()]);
    } catch (err) {
      notify.error(getErrorMessage(err));
    }
  };

  const [copying, setCopying] = useState(false)
  const handleCopyUrl = async () => {
    setCopying(true)
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopiedUrl(true)
      setTimeout(() => setCopiedUrl(false), 1800)
    } catch {
      setCopiedUrl(false)
      notify.error('Copy failed. Select the link above and copy it manually.')
    } finally {
      setCopying(false)
    }
  };

  if (loadError) return <LoadFailure operation="Connect meetings and availability" error={loadError} retry={loadConnect} />
  if (loading || !profile) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading Connect">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SurfaceCard key={i} padding="p-4" className="space-y-4">
              <div className="h-4 w-28 rounded bg-secondary animate-pulse" />
              <div className="h-8 w-16 rounded bg-secondary animate-pulse" />
              <div className="h-3 w-36 rounded bg-secondary animate-pulse" />
            </SurfaceCard>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <SurfaceCard className="lg:col-span-5 space-y-4">
            <div className="h-5 w-48 rounded bg-secondary animate-pulse" />
            <div className="h-40 rounded-xl bg-secondary animate-pulse" />
          </SurfaceCard>
          <SurfaceCard className="lg:col-span-7 space-y-4">
            <div className="h-5 w-40 rounded bg-secondary animate-pulse" />
            <div className="h-10 rounded-lg bg-secondary animate-pulse" />
            <div className="h-24 rounded-lg bg-secondary animate-pulse" />
          </SurfaceCard>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI strip — live queue, SLA alerts & QR engagement */}
      <div className="kapt-tiles kapt-metrics grid gap-4">
        <SurfaceCard className="kapt-featured" padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Pending check-in</span>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${queueCounts.overdueCheckIn > 0 ? 'bg-danger-soft text-danger' : 'bg-secondary text-muted-foreground'}`}>
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-display text-3xl font-semibold tabular-nums text-foreground">
              <CountUp>{scheduledCount}</CountUp>
            </span>
            {queueCounts.overdueCheckIn > 0 ? (
              <SemanticStatus tone="danger" label={`${queueCounts.overdueCheckIn} overdue`} />
            ) : queueCounts.startingSoon > 0 ? (
              <SemanticStatus tone="warning" label={`${queueCounts.startingSoon} starting soon`} />
            ) : null}
          </div>
          <div className="mt-1 text-sm text-subtle">
            {nextUpcoming
              ? `Next: ${formatDate(nextUpcoming.slotDate)} · ${nextUpcoming.slotTime}`
              : 'No scheduled meetings'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Checked in / completed</span>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${queueCounts.overdueWrapUp > 0 ? 'bg-warning-soft text-warning' : checkedInCount > 0 ? 'bg-success-soft text-success' : 'bg-secondary text-muted-foreground'}`}>
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-display text-3xl font-semibold tabular-nums text-foreground">
              <CountUp>{checkedInCount}</CountUp>
            </span>
            {queueCounts.overdueWrapUp > 0 ? (
              <SemanticStatus tone="danger" label={`${queueCounts.overdueWrapUp} wrap-up due`} />
            ) : queueCounts.checkedInActive > 0 ? (
              <SemanticStatus tone="info" label={`${queueCounts.checkedInActive} active`} />
            ) : null}
          </div>
          <div className="mt-1 text-sm text-subtle">
            {queueCounts.completed > 0 ? `${queueCounts.completed} completed on stand` : 'Recorded on stand'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Stand QR & booking</span>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${profile.bookingEnabled ? 'bg-success-soft text-success' : 'bg-secondary text-muted-foreground'}`}>
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-display text-xl font-semibold text-foreground tabular-nums">
              {engagementStat ? `${formatNumber(engagementStat.qrScansCount)} scans` : (profile.bookingEnabled ? 'Active' : 'Paused')}
            </span>
            <SemanticStatus
              tone={profile.bookingEnabled && profile.qrEnabled ? 'success' : 'warning'}
              label={profile.bookingEnabled ? (profile.qrEnabled ? 'Live' : 'QR paused') : 'Paused'}
            />
          </div>
          <div className="mt-1 text-sm text-subtle truncate tabular-nums">
            {engagementStat
              ? `${formatNumber(engagementStat.uniqueVisitorsCount)} visitors · ${formatNumber(engagementStat.appointmentsCount)} booked`
              : `Stand ${profile.standNumber} · ${profile.qrEnabled ? 'QR on' : 'QR paused'}`}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Queue SLA watch</span>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${queueCounts.overdueTotal > 0 ? 'bg-danger-soft text-danger' : queueCounts.startingSoon > 0 ? 'bg-warning-soft text-warning' : 'bg-secondary text-muted-foreground'}`}>
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-display text-lg font-semibold text-foreground truncate">
            {queueCounts.needsAction > 0
              ? `${formatPlural(queueCounts.needsAction, 'meeting')} needs action`
              : nextUpcoming
              ? nextUpcoming.visitorName
              : 'Queue clear'}
          </div>
          <div className="mt-1 text-sm text-subtle truncate">
            {queueCounts.overdueTotal > 0
              ? `${queueCounts.overdueCheckIn} late check-in · ${queueCounts.overdueWrapUp} pending wrap-up`
              : nextUpcoming
              ? `${nextUpcoming.visitorCompany}${nextUpcoming.assignedRep ? ` · ${nextUpcoming.assignedRep}` : ''}`
              : 'Share your booking link to fill slots'}
          </div>
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Stand QR Card + Settings */}
        <div className="lg:col-span-5 space-y-4">
          <SurfaceCard className="space-y-4">
            <CardHeader
              title={`Stand ${profile.standNumber} QR & booking link`}
              subtitle="Visitors scan this QR plaque or open your link with zero account required."
              action={
                <SemanticStatus
                  tone={profile.bookingEnabled ? 'success' : 'neutral'}
                  label={profile.bookingEnabled ? 'Active for visitors' : 'Paused'}
                />
              }
            />

            {readinessIssues.length > 0 && (
              <div className="space-y-2">
                {readinessIssues.map((issue) => (
                  <div
                    key={issue.text}
                    className={`rounded-lg border px-4 py-2 text-sm leading-5 flex flex-col gap-2 ${
                      issue.tone === 'danger'
                        ? 'border-danger-soft bg-danger-soft text-danger'
                        : 'border-warning-soft bg-warning-soft text-warning'
                    }`}
                  >
                    <span>{issue.text}</span>
                    {!showSettingsForm && (
                      <div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setShowSettingsForm(true)}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                          Fix in availability settings
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 kapt-panel">
              <QrCodeSvg value={publicUrl} size={132} label={`QR code for ${profile.companyName} Stand ${profile.standNumber}`} />
              <div className="space-y-2 flex-1 min-w-0 w-full">
                <div className="text-sm font-semibold text-foreground">
                  {profile.companyName}
                </div>
                <div className="text-sm text-muted-foreground leading-relaxed">
                  {profile.tagline || 'Meet our specialists directly at the exhibition stand.'}
                </div>
                <div className="text-sm font-mono text-muted-foreground truncate bg-card px-2 py-2 rounded-md border border-border">
                  {publicUrl}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {glass ? <GlassActionButton icon={<Copy size={16}/>} resetAfter={1800}
                    pendingLabel="Copying…" successLabel="Copied link" errorLabel="Retry copy"
                    onAction={()=>navigator.clipboard.writeText(publicUrl)}
                    onActionError={()=>notify.error('Copy failed. Select the link above and copy it manually.')}>
                    Copy link
                  </GlassActionButton> : <Button variant="secondary" size="sm" onClick={handleCopyUrl} disabled={copying || copiedUrl}>
                    <Confirmation done={copiedUrl} icon={Copy} success="Copied link">{copying ? "Copying…" : "Copy link"}</Confirmation>
                  </Button>}
                  {onOpenVisitorPreview && (
                    <Button variant="primary" size="sm" onClick={() => onOpenVisitorPreview(publicUrl)}>
                      <QrCode className="w-3.5 h-3.5" />
                      Preview visitor flow
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                {(!profile.bookingEnabled || profile.availableDates.length === 0 || profile.timeSlots.length === 0 || profile.representatives.length === 0) && (
                  <p className="text-sm leading-5 text-subtle">
                    Link preview/copy is available, but visitors may not be able to complete a booking until the issues above are fixed.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-border/80 bg-card px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <div className="min-w-0">
                <span className="text-subtle">Location: </span>
                <span className="font-medium text-foreground">{profile.meetingLocation}</span>
              </div>
              <div className="min-w-0">
                <span className="text-subtle">Booking rules: </span>
                <span className="font-medium text-foreground tabular-nums">
                  {profile.durationMinutes}m · Max {profile.maxDailyBookings}/day · {profile.bufferMinutes}m buffer
                </span>
              </div>
              <div className="sm:col-span-2 min-w-0 truncate">
                <span className="text-subtle">Reps: </span>
                <span className="font-medium text-foreground">{profile.representatives.join(', ')}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                data-create={showSettingsForm ? undefined : ''}
                aria-expanded={showSettingsForm}
                onClick={() => setShowSettingsForm((v) => !v)}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showSettingsForm ? 'Close availability editor' : 'Configure availability & slots'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                data-create={showManualForm ? undefined : ''}
                aria-expanded={showManualForm}
                disabled={bookingBusy}
                onClick={() => setShowManualForm((v) => !v)}
              >
                <Plus data-open={showManualForm} className="kapt-plus w-3.5 h-3.5" />
                {showManualForm ? 'Close' : 'Add meeting'}
              </Button>
            </div>

            {showSettingsForm && (
              <ValidatedForm data-reveal="" onSubmit={handleSaveSettings} className="pt-4 border-t border-secondary space-y-4">
                <div className="grid grid-cols-1 gap-2">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                    <Switch checked={bookingEnabled} onCheckedChange={setBookingEnabled} />
                    Public booking active
                  </label>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                    <Switch checked={qrEnabled} onCheckedChange={setQrEnabled} />
                    Stand QR check-in active
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <FormField label="Stand number">
                    <Input id="availability-standNumber" maxLength={32}
                      required
                      value={standNumber}
                      onChange={(e) => setStandNumber(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                    />
                  </FormField>
                  <FormField label="Meeting duration">
                    <select id="availability-durationMinutes"
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value) as 15 | 30 | 45 | 60)}
                      className="w-full min-h-11 px-2 rounded-lg border border-border bg-card text-sm"
                    >
                      <option value={15}>15 minutes</option>
                      <option value={30}>30 minutes</option>
                      <option value={45}>45 minutes</option>
                      <option value={60}>60 minutes</option>
                    </select>
                  </FormField>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <FormField label="Buffer (mins)">
                    <Input id="availability-bufferMinutes"
                      type="number"
                      min={0}
                      max={60}
                      value={bufferMinutes}
                      onChange={(e) => setBufferMinutes(Number(e.target.value) || 0)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                    />
                  </FormField>
                  <FormField label="Max daily bookings">
                    <Input id="availability-maxDailyBookings"
                      type="number"
                      min={1}
                      max={100}
                      value={maxDailyBookings}
                      onChange={(e) => setMaxDailyBookings(Number(e.target.value) || 1)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                    />
                  </FormField>
                </div>

                <FormField label="Meeting location">
                  <Input id="availability-meetingLocation" minLength={2} maxLength={120}
                    required
                    value={meetingLocation}
                    onChange={(e) => setMeetingLocation(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </FormField>

                <FormField label="Available dates" hint="Separate dates with commas, for example 2027-04-14, 2027-04-15. Enter up to 60 dates.">
                  <Input id="availability-datesCsv" required
                    ref={field => { if (field) validateAvailability(field); }}
                    onInput={event => validateAvailability(event.currentTarget)}
                    value={datesCsv}
                    onChange={(e) => setDatesCsv(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                  />
                </FormField>

                <FormField label="Time slots" hint={'Use 24-hour time in ' + venueZone(exhibition) + ', for example 09:00, 14:30. Enter up to 40 slots.'}>
                  <Input id="availability-slotsCsv" required
                    ref={field => { if (field) validateAvailability(field); }}
                    onInput={event => validateAvailability(event.currentTarget)}
                    value={slotsCsv}
                    onChange={(e) => setSlotsCsv(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                  />
                </FormField>

                <FormField label="Assigned representatives" hint="Separate up to 20 names with commas.">
                  <Input id="availability-repsCsv" required
                    ref={field => { if (field) validateAvailability(field); }}
                    onInput={event => validateAvailability(event.currentTarget)}
                    value={repsCsv}
                    onChange={(e) => setRepsCsv(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </FormField>

                <FormField label="Public booking headline">
                  <Input id="availability-tagline" maxLength={160}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </FormField>

                <FormField label="Cancellation policy note">
                  <Input id="availability-cancellationPolicy" maxLength={200}
                    value={cancellationPolicy}
                    onChange={(e) => setCancellationPolicy(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </FormField>

                {confirmPauseSave ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-warning/40 bg-warning-soft p-4 space-y-2"
                  >
                    <p className="text-sm font-medium text-warning">
                      Pause visitor access? Visitors opening your stand link or scanning your QR plaque will see a paused notice until re-enabled.
                    </p>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={savingSettings}
                        onClick={() => {
                          setBookingEnabled(profile.bookingEnabled);
                          setQrEnabled(profile.qrEnabled);
                          setConfirmPauseSave(false);
                        }}
                      >
                        Keep visitor access active
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        loading={savingSettings}
                        onClick={() => void commitSaveSettings()}
                      >
                        Confirm pause &amp; save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button type="submit" variant="primary" loading={savingSettings} className="w-full">
                    <Save className="w-3.5 h-3.5" />
                    {savingSettings ? 'Saving settings...' : 'Save availability & QR settings'}
                  </Button>
                )}
              </ValidatedForm>
            )}

            {showManualForm && (
              <ValidatedForm data-reveal="" onSubmit={handleManualBook} className="space-y-4 border-t border-secondary pt-4">
                <h3 className="text-sm font-semibold text-foreground">Schedule internal appointment</h3>
                {bookingError && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{bookingError}</p>}
                <FormField label="Meeting date">
                  <select id="connect-meeting-date" data-create="" required value={manDate} onChange={event => setManDate(event.target.value)}
                    className="min-h-11 w-full rounded-lg border border-border bg-card px-4 text-sm">
                    {profile.availableDates.map(date => <option key={date} value={date}>{formatDate(date)}</option>)}
                  </select>
                </FormField>
                <FormField label="Meeting time" hint={bookingTime ? 'Times are in ' + venueZone(exhibition) + '.' : 'Choose a date with an available slot.'}>
                  <select id="connect-meeting-time" required value={bookingTime} onChange={event => setManTime(event.target.value)}
                    className="min-h-11 w-full rounded-lg border border-border bg-card px-4 text-sm">
                    {!bookingTime && <option value="">No slots available</option>}
                    {profile.timeSlots.map(time => (
                      <option key={time} value={time} disabled={!availableTimes.includes(time)}>
                        {time}{!availableTimes.includes(time) ? ' (Booked)' : ''}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Visitor full name">
                  <Input id="connect-visitor-name" required minLength={2} maxLength={100} value={manName}
                    onChange={event => setManName(event.target.value)} placeholder="Visitor full name" />
                </FormField>
                <FormField label="Work email">
                  <Input id="connect-visitor-email" required type="email" maxLength={120} value={manEmail}
                    onChange={event => setManEmail(event.target.value)} placeholder="Work email" />
                </FormField>
                <FormField label="Company name">
                  <Input id="connect-visitor-company" required maxLength={120} value={manCompany}
                    onChange={event => setManCompany(event.target.value)} placeholder="Company name" />
                </FormField>
                <FormField label="Representative">
                  <select id="connect-meeting-rep" value={manRep} onChange={event => setManRep(event.target.value)}
                    className="min-h-11 w-full rounded-lg border border-border bg-card px-4 text-sm">
                    {profile.representatives.map(rep => <option key={rep} value={rep}>{rep}</option>)}
                  </select>
                </FormField>
                <FormField label="Agenda or preparation notes">
                  <Textarea id="connect-meeting-notes" maxLength={500} rows={3} value={manNotes}
                    onChange={event => setManNotes(event.target.value)} />
                </FormField>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="secondary" size="sm" disabled={bookingBusy} onClick={() => setShowManualForm(false)}>Close booking form</Button>
                  <Button type="submit" variant="primary" size="sm" loading={bookingBusy} disabled={!bookingTime || !manDate}>
                    Confirm &amp; lock time slot
                  </Button>
                </div>
              </ValidatedForm>
            )}
          </SurfaceCard>
        </div>

        {/* Right Column: Internal Appointment Calendar & Check-In */}
        <div className="lg:col-span-7 space-y-4">
          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Appointment calendar"
              subtitle={`Live stand queue with venue-time SLA tracking${lastSyncedAt ? ` · Updated ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}.`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {queueCounts.overdueTotal > 0 && (
                    <SemanticStatus tone="danger" label={`${queueCounts.overdueTotal} overdue`} />
                  )}
                  <span className="text-sm text-muted-foreground tabular-nums">{filteredAppointments.length} shown</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    loading={refreshing}
                    onClick={() => void Promise.all([loadConnect(true), onMutated()])}
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    Refresh
                  </Button>
                </div>
              }
            />

            {(queueCounts.overdueTotal > 0 ||
              queueCounts.startingSoon > 0 ||
              capacityAlerts.fullDates.length > 0 ||
              capacityAlerts.nearCapacityDates.length > 0) && (
              <div
                role="status"
                className={`rounded-xl border p-4 space-y-2 ${
                  queueCounts.overdueTotal > 0
                    ? 'border-danger/30 bg-danger-soft'
                    : 'border-warning/30 bg-warning-soft'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className={`w-4 h-4 mt-1 shrink-0 ${queueCounts.overdueTotal > 0 ? 'text-danger' : 'text-warning'}`}
                      aria-hidden="true"
                    />
                    <div className="space-y-1 text-sm">
                      <div className="font-semibold text-foreground">
                        Live queue SLA &amp; slot capacity alerts
                      </div>
                      <div className="text-muted-foreground">
                        {queueCounts.overdueCheckIn > 0 && (
                          <span className="mr-2 font-medium text-danger">
                            {formatPlural(queueCounts.overdueCheckIn, 'meeting')} past start time without check-in.
                          </span>
                        )}
                        {queueCounts.overdueWrapUp > 0 && (
                          <span className="mr-2 font-medium text-danger">
                            {formatPlural(queueCounts.overdueWrapUp, 'checked-in meeting')} awaiting completion.
                          </span>
                        )}
                        {queueCounts.startingSoon > 0 && (
                          <span className="mr-2 text-warning font-medium">
                            {formatPlural(queueCounts.startingSoon, 'meeting')} starting within 60 mins.
                          </span>
                        )}
                        {capacityAlerts.fullDates.length > 0 && (
                          <span className="mr-2 text-foreground">
                            Full capacity on {capacityAlerts.fullDates.map((d) => formatDate(d)).join(', ')}.
                          </span>
                        )}
                        {capacityAlerts.nearCapacityDates.length > 0 && (
                          <span className="text-foreground">
                            High demand on{' '}
                            {capacityAlerts.nearCapacityDates
                              .map((d) => `${formatDate(d.date)} (${d.count}/${profile.maxDailyBookings})`)
                              .join(', ')}.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {queueCounts.overdueTotal > 0 && !confirmEscalateQueue && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setConfirmEscalateQueue(true)}
                      >
                        <BellRing className="w-4 h-4" aria-hidden="true" />
                        Notify overdue ({queueCounts.overdueTotal})
                      </Button>
                    )}
                    {queueCounts.needsAction > 0 && timeView !== 'Needs action' && (
                      <Button
                        type="button"
                        variant={queueCounts.overdueTotal > 0 ? 'danger' : 'secondary'}
                        size="sm"
                        onClick={() => {
                          setTimeView('Needs action');
                          setStatusFilter('All');
                          setDateFilter('All dates');
                        }}
                      >
                        Review queue ({queueCounts.needsAction})
                      </Button>
                    )}
                  </div>
                </div>
                {confirmEscalateQueue && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-2 text-sm">
                    <span className="text-foreground">
                      Log SLA escalation alerts for {formatPlural(queueCounts.overdueTotal, 'overdue meeting')}?
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        loading={escalatingQueue}
                        onClick={() => void handleEscalateOverdueMeetings()}
                      >
                        Send alerts
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={escalatingQueue}
                        onClick={() => setConfirmEscalateQueue(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <FilterToolbar
              active={[dateFilter !== 'All dates' && dateFilter, timeView !== 'All' && timeView, statusFilter !== 'All' && statusFilter]}
              reset={() => { setDateFilter('All dates'); setTimeView('All'); setStatusFilter('All') }}
              primary={
                <Input
                  aria-label="Search appointments"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search visitor, company, email, rep, or pass code"
                  className="h-9 w-full px-4 rounded-lg border border-border bg-background text-sm"
                />
              }>
                <select
                  aria-label="Filter appointments by date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="h-9 px-4 rounded-lg border border-border bg-card font-mono text-sm"
                >
                  <option value="All dates">All dates</option>
                  {profile.availableDates.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <div className="overflow-x-auto pb-1">
                  <SegmentedTabs
                    ariaLabel="Filter appointments by queue timing"
                    value={timeView}
                    onChange={setTimeView}
                    options={[
                      { value: 'All', label: `All (${appointments.length})` },
                      { value: 'Needs action', label: `Needs action (${queueCounts.needsAction})` },
                      { value: 'Upcoming', label: `Upcoming (${queueCounts.scheduled})` },
                      { value: 'Today', label: `Today (${queueCounts.today})` },
                      { value: 'Past', label: `Past (${queueCounts.past})` },
                    ]}
                  />
                </div>
              <div className="overflow-x-auto pb-1">
                <SegmentedTabs
                  ariaLabel="Filter appointments by status"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: 'All', label: `All (${appointments.length})` },
                    { value: 'Scheduled', label: `Scheduled (${queueCounts.scheduled})` },
                    { value: 'Checked in', label: `Checked in (${queueCounts.checkedInActive})` },
                    { value: 'Completed', label: `Completed (${queueCounts.completed})` },
                    { value: 'Cancelled', label: `Cancelled (${queueCounts.cancelled})` },
                  ]}
                />
              </div>
            </FilterToolbar>

            {filteredAppointments.length === 0 ? (
              <EmptyState
                icon={<Calendar aria-hidden="true" />}
                title={
                  timeView === 'Needs action' && appointments.length > 0
                    ? 'All stand appointments are on schedule'
                    : appointments.length > 0
                    ? 'No matching appointments'
                    : 'No appointments scheduled yet'
                }
                description={
                  timeView === 'Needs action' && appointments.length > 0
                    ? 'No overdue check-ins, overdue wrap-ups, or starting-soon meetings require action right now.'
                    : appointments.length > 0
                    ? 'Clear your search or filters to see all scheduled stand meetings.'
                    : 'Share your booking link or add an internal meeting to lock in stand time slots.'
                }
                action={
                  appointments.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setQuery('');
                          setDateFilter('All dates');
                          setTimeView('All');
                          setStatusFilter('All');
                        }}
                      >
                        {timeView === 'Needs action' ? 'View all meetings' : 'Clear filters'}
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => setShowManualForm(true)}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add meeting
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => setShowManualForm(true)}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add meeting
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (navigator.clipboard?.writeText) {
                            void navigator.clipboard.writeText(publicUrl);
                            setCopiedUrl(true);
                            notify.success('Booking link copied');
                            window.setTimeout(() => setCopiedUrl(false), 2000);
                          }
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        {copiedUrl ? 'Copied link' : 'Copy booking link'}
                      </Button>
                    </div>
                  )
                }
              />
            ) : (
              <div className="space-y-4">
                {groupedAppointments.map((group) => (
                  <div key={group.date} className="space-y-1">
                    <div className="-mx-1 px-1 py-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.05em] text-subtle">
                          {formatDate(group.date)}
                        </span>
                        <span className="h-px flex-1 bg-secondary" />
                        <span className="font-mono text-sm tabular-nums text-subtle">
                          {group.items.length}
                        </span>
                      </div>
                    </div>
                    <div className="divide-y divide-secondary">
                      {group.items.map((apt) => {
                        const isSelected = selectedAptId === apt.id;
                        const sla = slaByAppointmentId.get(apt.id) ?? null;
                        return (
                          <MovingRow as="div" key={apt.id}>
                      <div
                        className={`py-4 px-4 -mx-4 rounded-lg transition-colors ${
                          isSelected ? 'bg-background' : 'hover:bg-secondary'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <UiButton variant="plain" size="custom"
                            type="button"
                            onClick={() => setSelectedAptId(isSelected ? null : apt.id)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                                {formatDate(apt.slotDate)} · {apt.slotTime} {apt.timeZone || fallbackZone}
                              </span>
                              <span className="font-mono text-sm text-muted-foreground">
                                {apt.passCode}
                              </span>
                              <SemanticStatus
                                tone={
                                  apt.status === 'Completed' || apt.status === 'Checked in'
                                    ? 'success'
                                    : apt.status === 'Cancelled'
                                    ? 'danger'
                                    : apt.status === 'Rescheduled'
                                    ? 'info'
                                    : 'warning'
                                }
                                label={apt.status}
                              />
                              {sla === 'overdue_checkin' && (
                                <SemanticStatus tone="danger" label="Overdue check-in" />
                              )}
                              {sla === 'overdue_wrapup' && (
                                <SemanticStatus tone="danger" label="Wrap-up overdue" />
                              )}
                              {sla === 'starting_soon' && (
                                <SemanticStatus tone="warning" label="Starting soon" />
                              )}
                              {sla === 'in_session' && (
                                <SemanticStatus tone="info" label="In session" />
                              )}
                            </div>
                            <div className="text-sm font-semibold text-foreground mt-1">
                              {apt.visitorName} · {apt.visitorCompany}
                            </div>
                            <div className="text-sm text-muted-foreground mt-1">
                              Rep: {apt.assignedRep} · {apt.visitorEmail}
                            </div>
                            {apt.notes && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                                Note: {apt.notes}
                              </p>
                            )}
                          </UiButton>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {apt.status === 'Scheduled' || apt.status === 'Rescheduled' ? (
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={Boolean(updatingId)}
                                onClick={() => void handleStatusChange(apt, 'Checked in')}
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Check in
                              </Button>
                            ) : null}
                            {apt.status === 'Checked in' && (
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={Boolean(updatingId)}
                                onClick={() => void handleStatusChange(apt, 'Completed')}
                              >
                                Complete
                              </Button>
                            )}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <UiButton variant="outline" size="icon" aria-label={'More actions for ' + apt.visitorName}>
                                  <Ellipsis aria-hidden="true" />
                                </UiButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem className="min-h-11" onSelect={() => {
                                  try { downloadAppointmentIcs(apt, venueZone(exhibition)); }
                                  catch (error) { notify.error(getErrorMessage(error)); }
                                }}>
                                  <Download aria-hidden="true" /> Download calendar invite
                                </DropdownMenuItem>
                                {apt.status !== 'Cancelled' && <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem variant="destructive" className="min-h-11" disabled={Boolean(updatingId)}
                                    onSelect={() => setConfirmCancelAptId(apt.id)}>
                                    <XCircle aria-hidden="true" /> Cancel appointment
                                  </DropdownMenuItem>
                                </>}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>

                        {confirmCancelAptId === apt.id && apt.status !== 'Cancelled' && (
                          <div
                            role="alert"
                            className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3"
                          >
                            <span className="text-sm font-medium text-danger">
                              Cancel meeting with {apt.visitorName} and release the {apt.slotTime} slot?
                            </span>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={Boolean(updatingId)}
                                onClick={() => setConfirmCancelAptId(null)}
                              >
                                Keep meeting
                              </Button>
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                loading={updatingId === apt.id}
                                onClick={async () => {
                                  await handleStatusChange(apt, 'Cancelled');
                                  setConfirmCancelAptId(null);
                                }}
                              >
                                Confirm cancellation
                              </Button>
                            </div>
                          </div>
                        )}

                        <Expand show={isSelected}>
                          <form data-reveal=""
                            onSubmit={handleSaveAppointmentChanges}
                            className="mt-4 pt-4 border-t border-border space-y-2"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">
                                  Reschedule date
                                </label>
                                <select
                                  value={rescheduleDate}
                                  onChange={(e) => setRescheduleDate(e.target.value)}
                                  className="w-full min-h-11 px-2 rounded-lg border border-border bg-card font-mono text-sm"
                                >
                                  {profile.availableDates.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">
                                  Reschedule slot
                                </label>
                                <select
                                  value={rescheduleTime}
                                  onChange={(e) => setRescheduleTime(e.target.value)}
                                  className="w-full min-h-11 px-2 rounded-lg border border-border bg-card font-mono text-sm"
                                >
                                  {profile.timeSlots.map((t) => (
                                    <option key={t} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-muted-foreground mb-1">
                                Post-meeting notes
                              </label>
                              <Textarea
                                rows={2}
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                placeholder="Capture discussion outcome, agreed next steps, or technical specs..."
                                className="w-full p-2 rounded-lg border border-border bg-card text-sm"
                              />
                            </div>

                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedAptId(null)}
                              >
                                Close
                              </Button>
                              <Button type="submit" variant="primary" size="sm">
                                <Save className="w-3.5 h-3.5" />
                                Save appointment
                              </Button>
                            </div>
                          </form>
                        </Expand>
                      </div>
                    </MovingRow>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Meeting & booking activity log"
              subtitle="Recorded bookings, check-ins, reschedules, pauses, and SLA escalations."
            />
            {auditEntries.length === 0 ? (
              <EmptyState
                icon={<History className="w-6 h-6" aria-hidden="true" />}
                title="No meeting activity logged yet"
                description="Booking meetings, updating statuses, or escalating overdue SLAs automatically records notifications and audit entries here."
              />
            ) : (
              <div className="divide-y divide-secondary text-sm">
                {auditEntries.slice(0, 10).map((entry, idx) => (
                  <div key={`${entry.at}-${idx}`} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-foreground">{entry.action}</div>
                      <div className="text-muted-foreground [overflow-wrap:anywhere]">{entry.actor} · {entry.target}</div>
                    </div>
                    <span className="text-muted-foreground shrink-0 tabular-nums">
                      {new Date(entry.at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
