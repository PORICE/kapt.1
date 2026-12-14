import {Confirmation} from './motion/feedback'
import { LoadFailure } from '@/components/LoadFailure'
import { venueZone } from '../utils/venueTime'
import { MovingRow } from '@/components/motion/MovingRow'
import { CountUp } from '@/components/motion/CountUp'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDate } from '../utils/format';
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
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import { QrCodeSvg } from './QrCodeSvg';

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

  // All React hooks strictly before any conditional return
  const [profile, setProfile] = useState<BookingProfile | null>(null);
  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedBanner, setSavedBanner] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [dateFilter, setDateFilter] = useState('All dates');
  const [showSettingsForm, setShowSettingsForm] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);

  // Editable settings form fields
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
      const bp = await getOrInitBookingProfile(workspace, exhibition, user?.displayName || 'Stand Lead');
      const slots = await listBookedSlotsForWorkspace(workspace.id);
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
    loadConnect();
  }, [workspace.id]);

  const bookedKeySet = useMemo(() => new Set(bookedSlots.map((s) => s.id)), [bookedSlots]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (dateFilter !== 'All dates' && a.slotDate !== dateFilter) return false;
      return true;
    });
  }, [appointments, statusFilter, dateFilter]);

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

  const scheduledCount = useMemo(
    () => appointments.filter((a) => a.status === 'Scheduled' || a.status === 'Rescheduled').length,
    [appointments]
  );
  const checkedInCount = useMemo(
    () => appointments.filter((a) => a.status === 'Checked in' || a.status === 'Completed').length,
    [appointments]
  );

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingSettings(true);
    setSavedBanner('');
    try {
      const parsedDates = datesCsv
        .split(',')
        .map((d) => d.trim())
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
      const parsedSlots = slotsCsv
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length >= 4 && s.length <= 10);
      const parsedReps = repsCsv
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      const updated: BookingProfile = {
        ...profile,
        standNumber: standNumber.trim() || 'TBD',
        tagline: tagline.trim(),
        meetingLocation: meetingLocation.trim() || `Stand ${standNumber || 'TBD'} Meeting Area`,
        durationMinutes,
        bufferMinutes,
        maxDailyBookings,
        availableDates: parsedDates.length > 0 ? parsedDates : profile.availableDates,
        timeSlots: parsedSlots.length > 0 ? parsedSlots : profile.timeSlots,
        representatives: parsedReps.length > 0 ? parsedReps : ['Stand Lead'],
        bookingEnabled,
        qrEnabled,
        cancellationPolicy: cancellationPolicy.trim(),
      };
      await saveBookingProfile(updated);
      setProfile(updated);
      setSavedBanner('Booking and QR settings updated.');
      setShowSettingsForm(false);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleManualBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !manName.trim() || !manEmail.trim() || !manCompany.trim()) return;
    setBookingError('');
    const key = makeSlotKey(manDate, manTime);
    if (bookedKeySet.has(key)) {
      setBookingError(`The ${manTime} slot on ${formatDate(manDate)} is already reserved. Pick another time.`);
      return;
    }
    setBookingBusy(true);
    try {
      await bookAppointment({
        timeZone:venueZone(exhibition),
        profile,
        slotDate: manDate,
        slotTime: manTime,
        assignedRep: manRep || profile.representatives[0] || 'Stand Lead',
        visitorName: manName.trim(),
        visitorEmail: manEmail.trim(),
        visitorCompany: manCompany.trim(),
        notes: manNotes.trim(),
        source: 'exhibitor_manual',
        isNewVisitorForStand: true,
        actorUid: user?.uid ?? null,
      });
      setManName('');
      setManEmail('');
      setManCompany('');
      setManNotes('');
      setShowManualForm(false);
      await loadConnect();
      await onMutated();
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to book slot.');
      notify.error(getErrorMessage(err));
    } finally {
      setBookingBusy(false);
    }
  };

  const handleStatusChange = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    await updateAppointmentDetails({
      appointment: apt,
      status: nextStatus,
    });
    await loadConnect();
    await onMutated();
  };

  const handleSaveAppointmentChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppointment) return;
    const slotChanged =
      rescheduleDate !== selectedAppointment.slotDate ||
      rescheduleTime !== selectedAppointment.slotTime;
    await updateAppointmentDetails({
      appointment: selectedAppointment,
      timeZone:venueZone(exhibition),
      notes: editNotes,
      slotDate: rescheduleDate,
      slotTime: rescheduleTime,
      status: slotChanged ? 'Rescheduled' : selectedAppointment.status,
    });
    await loadConnect();
    await onMutated();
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

  if (loadError) return <LoadFailure error={loadError} retry={loadConnect} />
  if (loading || !profile) {
    return (
      <SurfaceCard className="py-6 text-center text-[14px] text-[#525866]">
        Loading Stand Connect & booking engine...
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Live Meeting Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Upcoming meetings</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{scheduledCount}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1 tabular-nums">
            {profile.durationMinutes} min slots
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Checked in & completed</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{checkedInCount}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1">
            Recorded on stand
          </div>
        </SurfaceCard>
      </div>

      {savedBanner && (
        <div className="p-4 rounded-[12px] bg-[#DCFCE7] text-[#15803D] text-[13px] font-medium flex items-center justify-between">
          <span>{savedBanner}</span>
          <UiButton variant="plain" size="custom"
            type="button"
            onClick={() => setSavedBanner('')}
            className="text-[12px] underline cursor-pointer"
          >
            Dismiss
          </UiButton>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Stand QR Card + Settings */}
        <div className="lg:col-span-5 space-y-6">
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

            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-[16px] bg-[#F6F7F9] border border-[#E5E7EB]">
              <QrCodeSvg value={publicUrl} size={132} label={`QR code for ${profile.companyName} Stand ${profile.standNumber}`} />
              <div className="space-y-2 flex-1 min-w-0">
                <div className="text-[14px] font-semibold text-[#111315]">
                  {profile.companyName}
                </div>
                <div className="text-[12px] text-[#525866] leading-relaxed">
                  {profile.tagline || 'Meet our specialists directly at the exhibition stand.'}
                </div>
                <div className="text-[12px] font-mono text-[#525866] truncate bg-white px-2 py-2 rounded-[8px] border border-[#E5E7EB]">
                  {publicUrl}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="secondary" size="sm" onClick={handleCopyUrl} disabled={copying || copiedUrl}>
                    <Confirmation done={copiedUrl} icon={Copy} success="Copied link">{copying ? "Copying…" : "Copy link"}</Confirmation>
                  </Button>
                  {onOpenVisitorPreview && (
                    <Button variant="primary" size="sm" onClick={() => onOpenVisitorPreview(publicUrl)}>
                      <QrCode className="w-3.5 h-3.5" />
                      Preview visitor flow
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E5E7EB]/80 bg-white px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
              <div className="min-w-0">
                <span className="text-[#5B6270]">Location: </span>
                <span className="font-medium text-[#111315]">{profile.meetingLocation}</span>
              </div>
              <div className="min-w-0">
                <span className="text-[#5B6270]">Booking rules: </span>
                <span className="font-medium text-[#111315] tabular-nums">
                  {profile.durationMinutes}m · Max {profile.maxDailyBookings}/day · {profile.bufferMinutes}m buffer
                </span>
              </div>
              <div className="sm:col-span-2 min-w-0 truncate">
                <span className="text-[#5B6270]">Reps: </span>
                <span className="font-medium text-[#111315]">{profile.representatives.join(', ')}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowSettingsForm((v) => !v)}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showSettingsForm ? 'Close availability editor' : 'Configure availability & slots'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowManualForm((v) => !v)}
              >
                <Plus data-open={showManualForm} className="kapt-plus w-3.5 h-3.5" />
                {showManualForm ? 'Close' : 'Add meeting'}
              </Button>
            </div>

            {showSettingsForm && (
              <form data-reveal="" onSubmit={handleSaveSettings} className="pt-4 border-t border-[#F2F4F7] space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 text-[13px] font-medium text-[#111315] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bookingEnabled}
                      onChange={(e) => setBookingEnabled(e.target.checked)}
                      className="rounded border-[#E5E7EB]"
                    />
                    Public booking active
                  </label>
                  <label className="flex items-center gap-2 text-[13px] font-medium text-[#111315] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qrEnabled}
                      onChange={(e) => setQrEnabled(e.target.checked)}
                      className="rounded border-[#E5E7EB]"
                    />
                    Stand QR check-in active
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1">
                      Stand number
                    </label>
                    <Input
                      required
                      value={standNumber}
                      onChange={(e) => setStandNumber(e.target.value)}
                      className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1">
                      Meeting duration
                    </label>
                    <select
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value) as 15 | 30 | 45 | 60)}
                      className="w-full h-9 px-2 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                    >
                      <option value={15}>15 minutes</option>
                      <option value={30}>30 minutes</option>
                      <option value={45}>45 minutes</option>
                      <option value={60}>60 minutes</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1">
                      Buffer (mins)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={60}
                      value={bufferMinutes}
                      onChange={(e) => setBufferMinutes(Number(e.target.value) || 0)}
                      className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1">
                      Max daily bookings
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={maxDailyBookings}
                      onChange={(e) => setMaxDailyBookings(Number(e.target.value) || 1)}
                      className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[13px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Meeting location
                  </label>
                  <Input
                    required
                    value={meetingLocation}
                    onChange={(e) => setMeetingLocation(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Available dates (comma-separated YYYY-MM-DD)
                  </label>
                  <Input
                    value={datesCsv}
                    onChange={(e) => setDatesCsv(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[12px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Time slots (comma-separated HH:MM)
                  </label>
                  <Input
                    value={slotsCsv}
                    onChange={(e) => setSlotsCsv(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[12px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Assigned representatives (comma-separated)
                  </label>
                  <Input
                    value={repsCsv}
                    onChange={(e) => setRepsCsv(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Public booking headline
                  </label>
                  <Input
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Cancellation policy note
                  </label>
                  <Input
                    value={cancellationPolicy}
                    onChange={(e) => setCancellationPolicy(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>

                <Button type="submit" variant="primary" size="sm" loading={savingSettings} className="w-full">
                  <Save className="w-3.5 h-3.5" />
                  {savingSettings ? 'Saving settings...' : 'Save availability & QR settings'}
                </Button>
              </form>
            )}

            {showManualForm && (
              <form data-reveal="" onSubmit={handleManualBook} className="pt-4 border-t border-[#F2F4F7] space-y-2">
                <div className="text-[13px] font-semibold text-[#111315]">
                  Schedule internal appointment
                </div>
                {bookingError && (
                  <div className="p-2 rounded-[10px] bg-[#FEE2E2] text-[#DC2626] text-[12px]">
                    {bookingError}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={manDate}
                    onChange={(e) => setManDate(e.target.value)}
                    className="h-9 px-2 rounded-[10px] border border-[#E5E7EB] bg-white font-mono text-[12px]"
                  >
                    {profile.availableDates.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <select
                    value={manTime}
                    onChange={(e) => setManTime(e.target.value)}
                    className="h-9 px-2 rounded-[10px] border border-[#E5E7EB] bg-white font-mono text-[12px]"
                  >
                    {profile.timeSlots.map((t) => {
                      const taken = bookedKeySet.has(makeSlotKey(manDate, t));
                      return (
                        <option key={t} value={t} disabled={taken}>
                          {t} {taken ? '(Booked)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <Input
                  required
                  minLength={2}
                  value={manName}
                  onChange={(e) => setManName(e.target.value)}
                  placeholder="Visitor full name"
                  className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    type="email"
                    value={manEmail}
                    onChange={(e) => setManEmail(e.target.value)}
                    placeholder="Work email"
                    className="h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                  <Input
                    required
                    value={manCompany}
                    onChange={(e) => setManCompany(e.target.value)}
                    placeholder="Company name"
                    className="h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>
                <select
                  value={manRep}
                  onChange={(e) => setManRep(e.target.value)}
                  className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                >
                  {profile.representatives.map((r) => (
                    <option key={r} value={r}>
                      Rep: {r}
                    </option>
                  ))}
                </select>
                <Input
                  value={manNotes}
                  onChange={(e) => setManNotes(e.target.value)}
                  placeholder="Agenda or preparation notes"
                  className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                />
                <Button type="submit" variant="primary" size="sm" loading={bookingBusy} className="w-full">
                  {bookingBusy ? 'Booking slot...' : 'Confirm & lock time slot'}
                </Button>
              </form>
            )}
          </SurfaceCard>
        </div>

        {/* Right Column: Internal Appointment Calendar & Check-In */}
        <div className="lg:col-span-7 space-y-6">
          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Appointment calendar"
              subtitle="Track visitor check-ins, download .ics invites, reschedule slots, and record notes."
              action={
                <select
                  aria-label="Filter appointments by date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-white font-mono text-[12px]"
                >
                  <option value="All dates">All dates</option>
                  {profile.availableDates.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              }
            />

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

            {filteredAppointments.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <Calendar className="w-6 h-6 text-[#5B6270] mx-auto" />
                <div className="text-[13px] font-medium text-[#111315]">
                  No appointments in this view
                </div>
                <p className="text-[13px] text-[#525866]">
                  Share your booking link or use Add meeting to schedule a stand appointment.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7]">
                {filteredAppointments.map((apt) => {
                  const isSelected = selectedAptId === apt.id;
                  return (
                    <MovingRow as="div" key={apt.id}>
                      <div
                        className={`py-4 px-4 -mx-4 rounded-[12px] transition-colors ${
                          isSelected ? 'bg-[#F6F7F9]' : 'hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <UiButton variant="plain" size="custom"
                            type="button"
                            onClick={() => setSelectedAptId(isSelected ? null : apt.id)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[12px] font-semibold text-[#111315] tabular-nums">
                                {formatDate(apt.slotDate)} · {apt.slotTime} {apt.timeZone || venueZone(exhibition)}
                              </span>
                              <span className="font-mono text-[12px] text-[#525866]">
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
                            <div className="text-[14px] font-semibold text-[#111315] mt-1">
                              {apt.visitorName} · {apt.visitorCompany}
                            </div>
                            <div className="text-[12px] text-[#525866] mt-1">
                              Rep: {apt.assignedRep} · {apt.visitorEmail}
                            </div>
                            {apt.notes && (
                              <p className="text-[13px] text-[#525866] mt-1 line-clamp-1">
                                Note: {apt.notes}
                              </p>
                            )}
                          </UiButton>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {apt.status === 'Scheduled' || apt.status === 'Rescheduled' ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleStatusChange(apt, 'Checked in')}
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Check in
                              </Button>
                            ) : null}
                            {apt.status === 'Checked in' && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleStatusChange(apt, 'Completed')}
                              >
                                Complete
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {try { downloadAppointmentIcs(apt,venueZone(exhibition)) } catch(error){notify.error(getErrorMessage(error))}}}
                            >
                              <Download className="w-3.5 h-3.5" />
                              .ics
                            </Button>
                            {apt.status !== 'Cancelled' && apt.status !== 'Completed' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Cancel appointment with ${apt.visitorName}`}
                                onClick={() => handleStatusChange(apt, 'Cancelled')}
                              >
                                <XCircle className="w-3.5 h-3.5 text-[#DC2626]" />
                              </Button>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <form data-reveal=""
                            onSubmit={handleSaveAppointmentChanges}
                            className="mt-4 pt-4 border-t border-[#E5E7EB] space-y-2"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1">
                                  Reschedule date
                                </label>
                                <select
                                  value={rescheduleDate}
                                  onChange={(e) => setRescheduleDate(e.target.value)}
                                  className="w-full h-9 px-2 rounded-[10px] border border-[#E5E7EB] bg-white font-mono text-[12px]"
                                >
                                  {profile.availableDates.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[13px] font-medium text-[#525866] mb-1">
                                  Reschedule slot
                                </label>
                                <select
                                  value={rescheduleTime}
                                  onChange={(e) => setRescheduleTime(e.target.value)}
                                  className="w-full h-9 px-2 rounded-[10px] border border-[#E5E7EB] bg-white font-mono text-[12px]"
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
                              <label className="block text-[13px] font-medium text-[#525866] mb-1">
                                Post-meeting notes
                              </label>
                              <Textarea
                                rows={2}
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                placeholder="Capture discussion outcome, agreed next steps, or technical specs..."
                                className="w-full p-2 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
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
                        )}
                      </div>
                    </MovingRow>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
