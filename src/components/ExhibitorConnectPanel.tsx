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
import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDate, formatPlural } from '../utils/format';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  QrCode,
  Save,
  SlidersHorizontal,
  UserCheck,
  XCircle,
  Ellipsis,
} from 'lucide-react';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import { ExhibitionBranding } from '../firebase/phase2Service';
import {
  Appointment,
  AppointmentStatus,
  bookAppointment,
  BookedSlot,
  BookingProfile,
  buildPublicStandUrl,
  downloadAppointmentIcs,
  getOrInitBookingProfile,
  listBookedSlotsForWorkspace,
  makeSlotKey,
  saveBookingProfile,
  updateAppointmentDetails,
} from '../firebase/phase4Service';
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
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [dateFilter, setDateFilter] = useState('All dates');
  const [query, setQuery] = useState('');
  const [timeView, setTimeView] = useState<'All' | 'Upcoming' | 'Today' | 'Past'>('All');
  const [showSettingsForm, setShowSettingsForm] = useState(false);
  const confirm = useConfirm();
  const [updatingId, setUpdatingId] = useState<string>();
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

  const [loadError,setLoadError] = useState('')
  const loadConnect = async () => {
    setLoadError('')
    setLoading(true);
    try {
      const [bp, slots] = await Promise.all([
        getOrInitBookingProfile(workspace, exhibition, user?.displayName || 'Stand Lead'),
        listBookedSlotsForWorkspace(workspace.id),
      ]);
      setProfile(bp);
      setBookedSlots(slots);
      hydrateForm(bp);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConnect();
  }, [workspace.id]);

  const bookedKeySet = useMemo(() => new Set(bookedSlots.map((s) => s.id)), [bookedSlots]);
  const availableTimes = profile?.timeSlots.filter(time => !bookedKeySet.has(makeSlotKey(manDate, time))) ?? [];
  const bookingTime = availableTimes.includes(manTime) ? manTime : (availableTimes[0] ?? '');

  const filteredAppointments = useMemo(() => {
    const tz = venueZone(exhibition);
    const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const q = query.trim().toLowerCase();
    const filtered = appointments.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (dateFilter !== 'All dates' && a.slotDate !== dateFilter) return false;
      if (timeView !== 'All') {
        const isUpcoming = a.status === 'Scheduled' || a.status === 'Rescheduled';
        const isPast = a.status === 'Completed' || a.status === 'Cancelled';
        if (timeView === 'Upcoming' && !isUpcoming) return false;
        if (timeView === 'Today' && a.slotDate !== localDate) return false;
        if (timeView === 'Past' && !isPast) return false;
      }
      if (q) {
        const hay = `${a.visitorName} ${a.visitorCompany} ${a.visitorEmail} ${a.assignedRep} ${a.passCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const rank = (s: AppointmentStatus) =>
      s === 'Scheduled' || s === 'Rescheduled' ? 0 : s === 'Checked in' ? 1 : s === 'Completed' ? 2 : 3;
    return filtered.slice().sort((a, b) => {
      const ra = rank(a.status);
      const rb = rank(b.status);
      if (ra !== rb) return ra - rb;
      const da = `${a.slotDate}T${a.slotTime}`;
      const db = `${b.slotDate}T${b.slotTime}`;
      // Upcoming/active: soonest first. Completed/cancelled: most recent first.
      return ra <= 1 ? da.localeCompare(db) : db.localeCompare(da);
    });
  }, [appointments, statusFilter, dateFilter, query, timeView, exhibition]);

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

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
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
      notify.success('Booking and QR settings updated.');
      setShowSettingsForm(false);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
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
      setManName('');
      setManEmail('');
      setManCompany('');
      setManNotes('');
      setShowManualForm(false);
      notify.success('Meeting booked', manName.trim());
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
      if (nextStatus === 'Cancelled') {
        const result = await confirm({
          title: 'Cancel appointment',
          description: 'Cancel the appointment with ' + apt.visitorName + ' on ' + formatDate(apt.slotDate) + ' at ' + apt.slotTime + '? This releases the time slot.',
          confirmLabel: 'Cancel appointment',
          cancelLabel: 'Keep appointment',
          tone: 'danger',
        });
        if (!result.confirmed) return;
      }
      await updateAppointmentDetails({ actor, appointment: apt, status: nextStatus });
      notify.success(nextStatus === 'Cancelled' ? 'Appointment cancelled' :
        nextStatus === 'Completed' ? 'Appointment completed' : 'Visitor checked in', apt.visitorName);
      await Promise.all([loadConnect(), onMutated()]);
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setUpdatingId(undefined);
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
      {/* KPI strip — same metric-card language as the dashboard */}
      <div className="kapt-tiles kapt-metrics grid gap-4">
        <SurfaceCard className="kapt-featured" padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Upcoming meetings</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
            <CountUp>{scheduledCount}</CountUp>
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
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${checkedInCount > 0 ? 'bg-success-soft text-success' : 'bg-secondary text-muted-foreground'}`}>
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
            <CountUp>{checkedInCount}</CountUp>
          </div>
          <div className="mt-1 text-sm text-subtle">Recorded on stand</div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Booking link</span>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${profile.bookingEnabled ? 'bg-success-soft text-success' : 'bg-secondary text-muted-foreground'}`}>
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-display text-xl font-semibold text-foreground">
            {profile.bookingEnabled ? 'Active' : 'Paused'}
          </div>
          <div className="mt-1 text-sm text-subtle truncate">
            Stand {profile.standNumber} · {profile.qrEnabled ? 'QR on' : 'QR paused'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Next visitor</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-display text-lg font-semibold text-foreground truncate">
            {nextUpcoming ? nextUpcoming.visitorName : 'No one scheduled'}
          </div>
          <div className="mt-1 text-sm text-subtle truncate">
            {nextUpcoming ? `${nextUpcoming.visitorCompany}${nextUpcoming.assignedRep ? ` · ${nextUpcoming.assignedRep}` : ''}` : 'Share your booking link to fill slots'}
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
                    className={`rounded-lg border px-3 py-2 text-sm leading-5 ${
                      issue.tone === 'danger'
                        ? 'border-danger-soft bg-danger-soft text-danger'
                        : 'border-warning-soft bg-warning-soft text-warning'
                    }`}
                  >
                    {issue.text}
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

                <Button type="submit" variant="primary" loading={savingSettings} className="w-full">
                  <Save className="w-3.5 h-3.5" />
                  {savingSettings ? 'Saving settings...' : 'Save availability & QR settings'}
                </Button>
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
              subtitle="Track visitor check-ins, download .ics invites, reschedule slots, and record notes."
              action={<span className="text-sm text-muted-foreground">{filteredAppointments.length} shown</span>}
            />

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
                    value={timeView}
                    onChange={setTimeView}
                    options={[
                      { value: 'All', label: 'All' },
                      { value: 'Upcoming', label: 'Upcoming' },
                      { value: 'Today', label: 'Today' },
                      { value: 'Past', label: 'Past' },
                    ]}
                  />
                </div>
              <div className="overflow-x-auto pb-1">
                <SegmentedTabs
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: 'All', label: 'All' },
                    { value: 'Scheduled', label: 'Scheduled' },
                    { value: 'Checked in', label: 'Checked in' },
                    { value: 'Completed', label: 'Completed' },
                    { value: 'Cancelled', label: 'Cancelled' },
                  ]}
                />
              </div>
            </FilterToolbar>

            {filteredAppointments.length === 0 ? (
              <EmptyState
                icon={<Calendar aria-hidden="true" />}
                title="No appointments in this view"
                description="Share your booking link or use Add meeting to schedule a stand appointment."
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
                                {formatDate(apt.slotDate)} · {apt.slotTime} {apt.timeZone || venueZone(exhibition)}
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
                                    onSelect={() => void handleStatusChange(apt, 'Cancelled')}>
                                    <XCircle aria-hidden="true" /> Cancel appointment
                                  </DropdownMenuItem>
                                </>}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>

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
        </div>
      </div>
    </div>
  );
}
