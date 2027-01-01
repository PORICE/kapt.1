import { bookingInstant } from '../utils/venueTime'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  and, or,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import { appendAuditLog, Exhibition, ExhibitorWorkspace, newAuditEntry } from './kaptService';
import { logCentralEmail } from './phase2Service';
import { emitPlatformEvent } from './notificationService';
import { formatDate, toIsoDate } from '../utils/format';
import { emitExportActivity, emitReportExportToast } from '../utils/exportNotification';
import { getTenantProfile, senderEmail, tenantSlug } from '../tenant/tenantProfile';

export type AppointmentStatus =
  | 'Scheduled'
  | 'Checked in'
  | 'Completed'
  | 'Cancelled'
  | 'Rescheduled';

export type LeadSource =
  | 'Stand QR code'
  | 'Appointment booking'
  | 'Manual entry'
  | 'CSV import'
  | 'Public exhibitor page';

export type LeadRating = 'Hot' | 'Warm' | 'Cold';

export type LeadPriorityTag = 'None' | 'VIP' | 'Decision Maker' | 'Key Account' | 'Urgent';
export const LEAD_PRIORITY_TAGS: readonly LeadPriorityTag[] = [
  'None',
  'VIP',
  'Decision Maker',
  'Key Account',
  'Urgent',
] as const;

export type LeadTagColor = 'amber' | 'rose' | 'emerald' | 'sky' | 'violet' | 'slate';
export const LEAD_TAG_COLORS: readonly LeadTagColor[] = [
  'amber',
  'rose',
  'emerald',
  'sky',
  'violet',
  'slate',
] as const;

export interface LeadTag {
  label: string;
  color: LeadTagColor;
}

export function normalizeLeadPriorityTag(value?: string | null): LeadPriorityTag {
  return value && (LEAD_PRIORITY_TAGS as readonly string[]).includes(value)
    ? (value as LeadPriorityTag)
    : 'None';
}

export function normalizeLeadTags(tags?: readonly Partial<LeadTag>[] | null): LeadTag[] {
  if (!Array.isArray(tags) || tags.length === 0) return [];
  const seen = new Set<string>();
  const normalized: LeadTag[] = [];
  for (const item of tags) {
    const label = typeof item?.label === 'string' ? item.label.trim().slice(0, 32) : '';
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const color: LeadTagColor =
      item?.color && (LEAD_TAG_COLORS as readonly string[]).includes(item.color)
        ? (item.color as LeadTagColor)
        : 'slate';
    normalized.push({ label, color });
    if (normalized.length >= 8) break;
  }
  return normalized;
}

export const LEAD_SECTOR_TAG_PRESETS: readonly LeadTag[] = [
  { label: 'Manufacturing', color: 'slate' },
  { label: 'Healthcare', color: 'emerald' },
  { label: 'FinTech', color: 'sky' },
  { label: 'Aerospace', color: 'sky' },
  { label: 'Logistics', color: 'amber' },
  { label: 'Energy & CleanTech', color: 'emerald' },
  { label: 'Retail & Consumer', color: 'violet' },
] as const;

export const LEAD_BOOTH_INTEREST_PRESETS: readonly LeadTag[] = [
  { label: 'Live Demo', color: 'amber' },
  { label: 'Pricing Quote', color: 'rose' },
  { label: 'Custom Stand', color: 'violet' },
  { label: 'Bulk Order', color: 'emerald' },
  { label: 'Sample Request', color: 'sky' },
  { label: 'Partnership', color: 'violet' },
  { label: 'Technical Spec', color: 'slate' },
] as const;

export const LEAD_BUYER_TAG_PRESETS: readonly LeadTag[] = [
  { label: 'VIP Buyer', color: 'amber' },
  { label: 'Ready to Buy', color: 'emerald' },
  { label: 'Enterprise', color: 'sky' },
  { label: 'Distributor', color: 'violet' },
  { label: 'Urgent Follow-up', color: 'rose' },
  { label: 'Media / Press', color: 'slate' },
] as const;

export function mergeLeadTags(
  existing: readonly LeadTag[] | undefined,
  additions: readonly LeadTag[]
): { tags: LeadTag[]; added: number; capped: boolean } {
  const base = normalizeLeadTags(existing);
  const seen = new Set(base.map((t) => t.label.toLowerCase()));
  const next = [...base];
  let added = 0;
  let capped = false;
  for (const raw of additions) {
    const label = raw.label.trim().slice(0, 32);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    if (next.length >= 8) {
      capped = true;
      break;
    }
    seen.add(key);
    next.push({ label, color: raw.color });
    added += 1;
  }
  return { tags: next, added, capped };
}

export function removeLeadTagByLabel(
  existing: readonly LeadTag[] | undefined,
  label: string
): LeadTag[] {
  const key = label.trim().toLowerCase();
  return normalizeLeadTags(existing).filter((t) => t.label.toLowerCase() !== key);
}

export interface BookingProfile {
  id: string;
  workspaceId: string;
  exhibitionId: string;
  exhibitionName: string;
  organiserUid: string;
  ownerUid: string;
  companyName: string;
  standNumber: string;
  brochure?: string;
  tagline?: string;
  meetingLocation: string;
  durationMinutes: 15 | 30 | 45 | 60;
  bufferMinutes: number;
  maxDailyBookings: number;
  availableDates: string[];
  timeSlots: string[];
  representatives: string[];
  bookingEnabled: boolean;
  qrEnabled: boolean;
  cancellationPolicy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookedSlot {
  id: string;
  workspaceId: string;
  exhibitionId: string;
  slotDate: string;
  slotTime: string;
  durationMinutes: 15 | 30 | 45 | 60;
  status: 'Booked' | 'Cancelled';
  createdAt?: unknown;
}

export interface Appointment {
  startsAt?: string;
  timeZone?: string;
  id: string;
  workspaceId: string;
  exhibitionId: string;
  exhibitionName: string;
  ownerUid: string;
  organiserUid: string;
  companyName: string;
  standNumber: string;
  passCode: string;
  slotDate: string;
  slotTime: string;
  durationMinutes: 15 | 30 | 45 | 60;
  assignedRep: string;
  meetingLocation: string;
  visitorName: string;
  visitorEmail: string;
  visitorCompany: string;
  visitorJobTitle?: string;
  visitorPhone?: string;
  notes?: string;
  status: AppointmentStatus;
  source: 'public_link' | 'exhibitor_manual';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceLead {
  id: string;
  workspaceId: string;
  exhibitionId: string;
  exhibitionName: string;
  fullName: string;
  email: string;
  company: string;
  jobTitle?: string;
  phone?: string;
  source: LeadSource;
  rating: LeadRating;
  priorityTag?: LeadPriorityTag;
  tags?: LeadTag[];
  interestCategory?: string;
  estimatedValue: number;
  assignedTo?: string;
  followUpDate?: string;
  notes?: string;
  consentGranted: boolean;
  captureDay: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EngagementStat {
  id: string;
  workspaceId: string;
  exhibitionId: string;
  organiserUid: string;
  ownerUid: string;
  companyName: string;
  standNumber: string;
  interactionsCount: number;
  uniqueVisitorsCount: number;
  appointmentsCount: number;
  qrScansCount: number;
  updatedAt?: unknown;
}

export interface VisitorBookedPass {
  managementKey?: string;
  status?: 'Scheduled' | 'Rescheduled';
  id: string;
  workspaceId: string;
  companyName: string;
  standNumber: string;
  passCode: string;
  slotDate: string;
  slotTime: string;
  durationMinutes: 15 | 30 | 45 | 60;
  timeZone?: string;
  startsAt?: string;
  assignedRep: string;
  meetingLocation: string;
  visitorName: string;
  visitorEmail: string;
  visitorCompany: string;
}

export interface VisitorSession {
  exhibitionId: string;
  fullName: string;
  firstName: string;
  email: string;
  company: string;
  jobTitle: string;
  phone: string;
  sharedWorkspaceIds: string[];
  bookedPasses?: VisitorBookedPass[];
  expiresAt: number;
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

export function makeSlotKey(slotDate: string, slotTime: string): string {
  return sanitizeId(`${slotDate}_${slotTime.replace(/[^0-9]/g, '')}`);
}

function generateDatesBetween(startIso: string, endIso: string): string[] {
  const start = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return ['2027-04-14', '2027-04-15', '2027-04-16'];
  }
  const dates: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end && dates.length < 14) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates.length > 0 ? dates : [startIso];
}

export const DEFAULT_TIME_SLOTS = [
  '09:30',
  '10:15',
  '11:00',
  '11:45',
  '13:30',
  '14:15',
  '15:00',
  '15:45',
  '16:30',
];

// ---------------------------------------------------------------------------
// Visitor Reusable Event-Scoped Session (localStorage, zero-account QR flow)
// ---------------------------------------------------------------------------
export {getVisitorSession,clearVisitorSession,saveVisitorSession,removeVisitorBookedPass} from './visitorSession'

// ---------------------------------------------------------------------------
// Calendar (.ics) & CSV Helpers
// ---------------------------------------------------------------------------
export function downloadAppointmentIcs(apt: Appointment, zone: string): void {
  const dateCompact = apt.slotDate.replaceAll("-","")
  const startDateObj = new Date(apt.startsAt || bookingInstant(apt.slotDate,apt.slotTime,apt.timeZone || zone))
  const endDateObj = new Date(startDateObj.getTime() + apt.durationMinutes * 60 * 1000);
  const formatIcsUtc = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${getTenantProfile().name} Exhibition Platform//EN`,
    'BEGIN:VEVENT',
    `UID:${apt.id}@${getTenantProfile().emailDomain}`,
    `DTSTAMP:${formatIcsUtc(new Date())}`,
    `DTSTART:${formatIcsUtc(startDateObj)}`,
    `DTEND:${formatIcsUtc(endDateObj)}`,
    `SUMMARY:Stand Meeting: ${apt.companyName} (${apt.exhibitionName})`,
    `LOCATION:Stand ${apt.standNumber} · ${apt.meetingLocation}`,
    `DESCRIPTION:Representative: ${apt.assignedRep}\\nCheck-in Pass: ${apt.passCode}\\nVisitor: ${apt.visitorName} (${apt.visitorCompany})`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${tenantSlug()}-meeting-${apt.standNumber}-${dateCompact}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  emitExportActivity({ format: 'ics', rowCount: 1, target: { targetType: 'workspace', targetId: apt.workspaceId } });
}

export function exportLeadsToCsv(leads: WorkspaceLead[], companyName: string): void {
  const headers = [
    'Full Name',
    'Email',
    'Company',
    'Job Title',
    'Phone',
    'Source',
    'Rating',
    'Priority Tag',
    'Custom Tags',
    'Interest Category',
    'Estimated Value USD',
    'Assigned To',
    'Follow-up Date',
    'Consent Granted',
    'Capture Day',
    'Notes',
  ];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = leads.map((l) =>
    [
      l.fullName,
      l.email,
      l.company,
      l.jobTitle ?? '',
      l.phone ?? '',
      l.source,
      l.rating,
      l.priorityTag && l.priorityTag !== 'None' ? l.priorityTag : '',
      l.tags?.map((t) => `${t.label} (${t.color})`).join('; ') ?? '',
      l.interestCategory ?? '',
      l.estimatedValue,
      l.assignedTo ?? '',
      l.followUpDate ?? '',
      l.consentGranted ? 'Yes' : 'No',
      l.captureDay,
      l.notes ?? '',
    ]
      .map(escapeCsv)
      .join(',')
  );

  const csvContent = [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'exhibitor';
  const filename = `${tenantSlug()}-leads-${slug}.csv`;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  emitReportExportToast({
    format: 'csv',
    title: 'Leads CSV report downloaded',
    filename,
    rowCount: leads.length,
  });
}

export function buildPublicStandUrl(exhibitionId: string, standNumber: string, workspaceId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const q = new URLSearchParams({
    exhibition: exhibitionId,
    stand: standNumber || 'TBD',
    ws: workspaceId,
  });
  if (db.app.options.projectId === 'demo-kapt-local') q.set('salesLocal', 'visitor');
  return `${origin}/?${q.toString()}`;
}

// ---------------------------------------------------------------------------
// Booking Profile & Slot Availability
// ---------------------------------------------------------------------------
export async function getOrInitBookingProfile(
  workspace: ExhibitorWorkspace,
  exhibition?: Exhibition | null,
  defaultRepName = 'Stand Lead'
): Promise<BookingProfile> {
  const wsId = sanitizeId(workspace.id);
  const path = `bookingProfiles/${wsId}`;
  try {
    const snap = await getDoc(doc(db, 'bookingProfiles', wsId));
    if (snap.exists()) {
      const bp = snap.data() as BookingProfile;
      // Ensure matching engagementStats exists so visitor counters always increment cleanly
      const statSnap = await getDoc(doc(db, 'engagementStats', wsId));
      if (!statSnap.exists()) {
        await setDoc(doc(db, 'engagementStats', wsId), {
          id: wsId,
          workspaceId: wsId,
          exhibitionId: bp.exhibitionId,
          organiserUid: bp.organiserUid,
          ownerUid: bp.ownerUid,
          companyName: clamp(bp.companyName || 'Exhibitor', 120),
          standNumber: clamp(bp.standNumber || 'TBD', 32) || 'TBD',
          interactionsCount: 0,
          uniqueVisitorsCount: 0,
          appointmentsCount: 0,
          qrScansCount: 0,
          updatedAt: serverTimestamp(),
        });
      }
      return bp;
    }

    const dates = exhibition
      ? generateDatesBetween(exhibition.startDate, exhibition.endDate)
      : ['2027-04-14', '2027-04-15', '2027-04-16'];

    const safeCompany = clamp(workspace.companyName || 'Exhibitor', 120);
    const safeStand = clamp(workspace.standNumber || 'TBD', 32) || 'TBD';
    const safeRep = clamp(defaultRepName || safeCompany || 'Stand Lead', 80) || 'Stand Lead';

    const profile: BookingProfile = {
      id: wsId,
      workspaceId: wsId,
      exhibitionId: workspace.exhibitionId,
      exhibitionName: clamp(workspace.exhibitionName || 'Exhibition', 140),
      organiserUid: workspace.organiserUid,
      ownerUid: workspace.ownerUid,
      companyName: safeCompany.length >= 2 ? safeCompany : `${safeCompany} Stand`,
      standNumber: safeStand,
      tagline: `Book a live stand briefing with ${clamp(safeCompany, 80)}.`,
      meetingLocation: `Stand ${safeStand} Meeting Lounge`,
      durationMinutes: 30,
      bufferMinutes: 15,
      maxDailyBookings: 12,
      availableDates: dates,
      timeSlots: DEFAULT_TIME_SLOTS,
      representatives: [safeRep],
      bookingEnabled: true,
      qrEnabled: true,
      cancellationPolicy: 'Free rescheduling or cancellation up to 2 hours prior to slot time.',
    };

    // Commit bookingProfiles first so engagementStats create rules see the committed parent doc
    await setDoc(doc(db, 'bookingProfiles', wsId), {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const statSnap = await getDoc(doc(db, 'engagementStats', wsId));
    if (!statSnap.exists()) {
      await setDoc(doc(db, 'engagementStats', wsId), {
        id: wsId,
        workspaceId: wsId,
        exhibitionId: workspace.exhibitionId,
        organiserUid: workspace.organiserUid,
        ownerUid: workspace.ownerUid,
        companyName: profile.companyName,
        standNumber: profile.standNumber,
        interactionsCount: 0,
        uniqueVisitorsCount: 0,
        appointmentsCount: 0,
        qrScansCount: 0,
        updatedAt: serverTimestamp(),
      });
    }

    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function bookingSettings(profile: BookingProfile) {
  return {
    companyName: clamp(profile.companyName, 120),
    standNumber: clamp(profile.standNumber || 'TBD', 32),
    tagline: clamp(profile.tagline ?? '', 160),
    meetingLocation: clamp(profile.meetingLocation, 120),
    durationMinutes: profile.durationMinutes,
    bufferMinutes: Math.max(0, Math.min(60, Math.round(profile.bufferMinutes))),
    maxDailyBookings: Math.max(1, Math.min(100, Math.round(profile.maxDailyBookings))),
    availableDates: profile.availableDates.slice(0, 60),
    timeSlots: profile.timeSlots.slice(0, 40),
    representatives: profile.representatives.length > 0 ? profile.representatives.slice(0, 20) : ['Stand Lead'],
    bookingEnabled: profile.bookingEnabled,
    qrEnabled: profile.qrEnabled,
    cancellationPolicy: clamp(profile.cancellationPolicy ?? '', 200),
  };
}

export async function saveBookingProfile(original: BookingProfile, draft: BookingProfile, actor: WorkspaceAuditActor) {
  const wsId = sanitizeId(original.workspaceId);
  const ref = doc(db, 'bookingProfiles', wsId);
  const before = bookingSettings(original);
  const next = bookingSettings(draft);
  type Setting = keyof typeof next;
  const keys = Object.keys(next) as Setting[];
  const edited = keys.filter(key => JSON.stringify(before[key]) !== JSON.stringify(next[key]));
  try {
    return await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists()) throw new Error('The booking profile no longer exists.');
      const current = snapshot.data() as BookingProfile;
      if (current.workspaceId !== wsId || current.ownerUid !== original.ownerUid ||
          current.exhibitionId !== original.exhibitionId) {
        throw new Error('Workspace access changed. Refresh Connect before saving.');
      }
      const stored = bookingSettings(current);
      const changed = edited.filter(key => JSON.stringify(stored[key]) !== JSON.stringify(next[key]));
      if (!changed.length) return current;
      if (changed.some(key => JSON.stringify(stored[key]) !== JSON.stringify(before[key]))) {
        throw new Error('These settings changed in another session. Refresh Connect and review them.');
      }
      const patch = Object.fromEntries(changed.map(key => [key, next[key]]));
      transaction.update(ref, { ...patch, updatedAt: serverTimestamp() });
      const log = (action: string, detail: string) => {
        const entry = newAuditEntry({
          ...actor, action, targetType: 'workspace', targetId: wsId,
          details: 'Exhibitor Connect · Booking profile · ' + detail,
        });
        transaction.set(entry.ref, entry.data);
      };
      const settings = changed.filter(key => key !== 'bookingEnabled' && key !== 'qrEnabled');
      if (settings.length) log('Booking settings updated', settings.join(', '));
      for (const key of ['bookingEnabled', 'qrEnabled'] as const) {
        if (!changed.includes(key)) continue;
        const action = key === 'bookingEnabled' ? 'Public booking changed' : 'QR check-in changed';
        log(action, next[key] ? 'Paused → Active' : 'Active → Paused');
      }
      return { ...current, ...patch };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'bookingProfiles/' + wsId);
    throw error;
  }
}

export async function listPublicBookingProfilesByExhibition(exhibitionId: string): Promise<BookingProfile[]> {
  try {
    const q = query(
      collection(db, 'bookingProfiles'),
      and(where('exhibitionId', '==', exhibitionId),
      or(where('bookingEnabled', '==', true), where('qrEnabled','==',true))),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BookingProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookingProfiles');
  }
}

export function subscribePublicBookingProfilesByExhibition(params: {
  exhibitionId: string;
  onData: (profiles: BookingProfile[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!params.exhibitionId) {
    params.onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bookingProfiles'),
    and(where('exhibitionId', '==', params.exhibitionId),
    or(where('bookingEnabled', '==', true), where('qrEnabled','==',true))),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      params.onData(snap.docs.map((d) => d.data() as BookingProfile));
    },
    (error) => {
      console.error('Public booking profiles listener error:', JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'bookingProfiles',
      }));
      params.onError?.(error);
    }
  );
}

export function subscribePublicBookedSlotsForWorkspace(params: {
  workspaceId: string;
  onData: (rows: BookedSlot[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!params.workspaceId) {
    params.onData([]);
    return () => {};
  }
  const wsId = sanitizeId(params.workspaceId);
  const path = `bookingProfiles/${wsId}/bookedSlots`;
  const q = query(collection(db, path), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      params.onData(
        snap.docs
          .map((d) => d.data() as BookedSlot)
          .filter((s) => s.status === 'Booked')
      );
    },
    (error) => {
      console.error('Public booked slots listener error:', JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path,
      }));
      params.onError?.(error);
    }
  );
}

export async function listBookedSlotsForWorkspace(workspaceId: string): Promise<BookedSlot[]> {
  const path = `bookingProfiles/${workspaceId}/bookedSlots`;
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BookedSlot)
      .filter((s) => s.status === 'Booked');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeBookedSlotsForWorkspace(params: {
  workspaceId: string;
  onData: (rows: BookedSlot[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.workspaceId) {
    params.onData([]);
    return () => {};
  }
  const wsId = sanitizeId(params.workspaceId);
  const path = `bookingProfiles/${wsId}/bookedSlots`;
  const q = query(collection(db, path), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      params.onData(
        snap.docs
          .map((d) => d.data() as BookedSlot)
          .filter((s) => s.status === 'Booked')
      );
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path,
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Booked slots listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

export function subscribeBookingProfileForWorkspace(params: {
  workspaceId: string;
  onData: (profile: BookingProfile | null) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.workspaceId) {
    params.onData(null);
    return () => {};
  }
  const wsId = sanitizeId(params.workspaceId);
  const path = `bookingProfiles/${wsId}`;
  return onSnapshot(
    doc(db, 'bookingProfiles', wsId),
    (snap) => {
      params.onData(snap.exists() ? (snap.data() as BookingProfile) : null);
    },
    (error) => {
      console.error('Booking profile listener error:', JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.GET,
        path,
      }));
      params.onError?.(error);
    }
  );
}

export function subscribeEngagementStatsForWorkspace(params: {
  workspaceId: string;
  onData: (stat: EngagementStat | null) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.workspaceId) {
    params.onData(null);
    return () => {};
  }
  const wsId = sanitizeId(params.workspaceId);
  const path = `engagementStats/${wsId}`;
  return onSnapshot(
    doc(db, 'engagementStats', wsId),
    (snap) => {
      params.onData(snap.exists() ? (snap.data() as EngagementStat) : null);
    },
    (error) => {
      console.error('Engagement stats listener error:', JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.GET,
        path,
      }));
      params.onError?.(error);
    }
  );
}

// ---------------------------------------------------------------------------
// Appointment Booking, Status Control & Rescheduling
// ---------------------------------------------------------------------------
export async function bookAppointment(params: {
  managementKey?: string;
  timeZone: string;
  profile: BookingProfile;
  slotDate: string;
  slotTime: string;
  assignedRep: string;
  visitorName: string;
  visitorEmail: string;
  visitorCompany: string;
  visitorJobTitle?: string;
  visitorPhone?: string;
  notes?: string;
  source: 'public_link' | 'exhibitor_manual';
  isNewVisitorForStand?: boolean;
  actorUid?: string | null;
  actorName?: string;
}): Promise<Appointment> {
  const wsId = sanitizeId(params.profile.workspaceId);
  const slotKey = makeSlotKey(params.slotDate, params.slotTime);
  const aptId = sanitizeId(`apt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const leadId = sanitizeId(`lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const passCode = `PASS-${Math.floor(1000 + Math.random() * 8999)}`;
  const todayIso = toIsoDate();

  const appointment: Appointment = {
    timeZone:params.timeZone, startsAt:bookingInstant(params.slotDate,params.slotTime,params.timeZone),
    id: aptId,
    workspaceId: wsId,
    exhibitionId: params.profile.exhibitionId,
    exhibitionName: clamp(params.profile.exhibitionName, 140),
    ownerUid: params.profile.ownerUid,
    organiserUid: params.profile.organiserUid,
    companyName: clamp(params.profile.companyName, 120),
    standNumber: clamp(params.profile.standNumber || 'TBD', 32),
    passCode,
    slotDate: params.slotDate,
    slotTime: params.slotTime,
    durationMinutes: params.profile.durationMinutes,
    assignedRep: clamp(params.assignedRep || params.profile.representatives[0] || 'Stand Lead', 80),
    meetingLocation: clamp(params.profile.meetingLocation, 120),
    visitorName: clamp(params.visitorName, 100),
    visitorEmail: clamp(params.visitorEmail.toLowerCase(), 120),
    visitorCompany: clamp(params.visitorCompany, 120),
    visitorJobTitle: clamp(params.visitorJobTitle ?? '', 100),
    visitorPhone: clamp(params.visitorPhone ?? '', 40),
    notes: clamp(params.notes ?? '', 500),
    status: 'Scheduled',
    source: params.source,
  };

  try {
    // Atomic double-booking check via unique slotKey document creation
    const batch = writeBatch(db);

    batch.set(doc(db, 'bookingProfiles', wsId, 'bookedSlots', slotKey), {
      id: slotKey,
      workspaceId: wsId,
      exhibitionId: params.profile.exhibitionId,
      slotDate: params.slotDate,
      slotTime: params.slotTime,
      durationMinutes: params.profile.durationMinutes,
      status: 'Booked',
      createdAt: serverTimestamp(),
    });

    if (params.managementKey && params.source === 'public_link') {
      batch.set(doc(db,'visitorBookingAccess',aptId),{
        key:params.managementKey, createdAt:serverTimestamp()
      });
    }
    batch.set(doc(db, 'appointments', aptId), {
      ...appointment,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'workspaces', wsId, 'leads', leadId), {
      id: leadId,
      workspaceId: wsId,
      exhibitionId: params.profile.exhibitionId,
      exhibitionName: clamp(params.profile.exhibitionName, 140),
      fullName: appointment.visitorName,
      email: appointment.visitorEmail,
      company: appointment.visitorCompany,
      jobTitle: appointment.visitorJobTitle ?? '',
      phone: appointment.visitorPhone ?? '',
      source: 'Appointment booking',
      rating: 'Warm',
      interestCategory: 'Stand meeting',
      estimatedValue: 0,
      assignedTo: appointment.assignedRep,
      followUpDate: appointment.slotDate,
      notes: clamp(
        params.notes
          ? `Booking note: ${params.notes}`
          : `Booked ${formatDate(appointment.slotDate)} ${appointment.slotTime} (${passCode})`,
        600
      ),
      consentGranted: true,
      captureDay: todayIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.source === 'exhibitor_manual') {
      if (!params.actorUid) throw new Error('Sign in again to book this meeting.');
      const actor = { actorUid: params.actorUid, actorName: params.actorName || 'Workspace member' };
      const meeting = appointmentAudit(actor, wsId, aptId, 'Appointment created', 'Scheduled');
      const lead = appointmentAudit(actor, wsId, aptId, 'Lead created', 'Lead ID: ' + leadId);
      batch.set(meeting.ref, meeting.data);
      batch.set(lead.ref, lead.data);
    }
    await batch.commit();

    // Update aggregate stand engagement stat (best-effort; never blocks confirmation)
    try {
      await updateDoc(doc(db, 'engagementStats', wsId), {
        interactionsCount: increment(1),
        appointmentsCount: increment(1),
        ...(params.isNewVisitorForStand ? { uniqueVisitorsCount: increment(1) } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Stat doc may not exist if pre-Phase 4 workspace hasn't opened Connect yet
    }

    // Log transactional confirmation if signed-in exhibitor/actor created or tested it
    if (params.actorUid) {
      // The booking is already committed. A failed email log must not look like a failed booking.
      await logCentralEmail({
        senderIdentity: senderEmail('notifications'),
        recipientEmail: appointment.visitorEmail,
        recipientName: appointment.visitorName,
        subject: `Stand meeting confirmed with ${appointment.companyName} (${formatDate(appointment.slotDate)} · ${appointment.slotTime})`,
        bodyPreview: `Stand ${appointment.standNumber} (${appointment.meetingLocation}) at ${appointment.exhibitionName}. Check-in pass: ${passCode}. Representative: ${appointment.assignedRep}.`,
        triggerEvent: 'Appointment confirmed',
        exhibitionName: appointment.exhibitionName,
        actorUid: params.actorUid,
      }).catch(() => { console.warn('Appointment confirmation could not be recorded.'); });
    }

    if(params.source==='exhibitor_manual') void emitPlatformEvent({
      eventType: 'appointment_booked',
      eventKey: `appointment:${aptId}:booked`,
      category: 'appointments',
      priority: 'action_required',
      actionStatus: 'pending',
      title: 'New stand meeting booked',
      description: `${appointment.visitorName} (${appointment.visitorCompany}) booked ${formatDate(appointment.slotDate)} at ${appointment.slotTime} for Stand ${appointment.standNumber}.`,
      actorUid: params.actorUid || params.profile.ownerUid,
      actorName: appointment.visitorName,
      recipientUids: [params.profile.ownerUid],
      role: 'exhibitor',
      exhibitionId: params.profile.exhibitionId,
      exhibitionName: params.profile.exhibitionName,
      entityType: 'appointment',
      entityId: aptId,
      destination: {
        role: 'exhibitor',
        route: 'exhibitor/leads',
        tab: 'leads',
        entityId: aptId,
        exhibitionId: params.profile.exhibitionId,
      },
    });

    return appointment;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `appointments/${aptId}`);
  }
}

export async function listAppointmentsForWorkspace(
  workspaceId: string,
  ownerUid: string
): Promise<Appointment[]> {
  try {
    const q = query(
      collection(db, 'appointments'),
      where('ownerUid', '==', ownerUid),
      where('workspaceId', '==', workspaceId)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Appointment)
      .filter((a) => a.workspaceId === workspaceId && a.ownerUid === ownerUid)
      .sort((a, b) => `${a.slotDate} ${a.slotTime}`.localeCompare(`${b.slotDate} ${b.slotTime}`));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }
}

export function subscribeAppointmentsForWorkspace(params: {
  workspaceId: string;
  ownerUid: string;
  onData: (rows: Appointment[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.workspaceId || !params.ownerUid) {
    params.onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'appointments'),
    where('ownerUid', '==', params.ownerUid),
    where('workspaceId', '==', params.workspaceId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as Appointment)
        .filter((a) => a.workspaceId === params.workspaceId && a.ownerUid === params.ownerUid)
        .sort((a, b) => `${a.slotDate} ${a.slotTime}`.localeCompare(`${b.slotDate} ${b.slotTime}`));
      params.onData(rows);
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'appointments',
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Appointments listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

function appointmentAudit(actor: WorkspaceAuditActor, workspaceId: string, id: string, action: string, detail: string) {
  return newAuditEntry({
    ...actor,
    action,
    targetType: 'workspace',
    targetId: workspaceId,
    details: 'Exhibitor Connect · Appointment ID: ' + id + ' · ' + detail,
  });
}

export async function updateAppointmentDetails(params: {
  actor: WorkspaceAuditActor;
  timeZone?: string;
  appointment: Appointment;
  status?: AppointmentStatus;
  notes?: string;
  slotDate?: string;
  slotTime?: string;
  assignedRep?: string;
}): Promise<void> {
  const apt = params.appointment;
  const nextStatus = params.status ?? apt.status;
  const nextDate = params.slotDate ?? apt.slotDate;
  const nextTime = params.slotTime ?? apt.slotTime;
  const slotChanged = nextDate !== apt.slotDate || nextTime !== apt.slotTime;

  try {
    const appointmentRef = doc(db, 'appointments', apt.id);
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(appointmentRef);
      if (!snapshot.exists()) throw new Error('This appointment no longer exists.');
      const current = snapshot.data() as Appointment;
      if (current.workspaceId !== apt.workspaceId || current.status !== apt.status ||
          current.slotDate !== apt.slotDate || current.slotTime !== apt.slotTime) {
        throw new Error('This appointment changed. Refresh the calendar and try again.');
      }
      const notes = clamp(params.notes ?? '', 500);
      const notesChanged = params.notes !== undefined && notes !== (apt.notes ?? '');
      if (notesChanged && (current.notes ?? '') !== (apt.notes ?? '')) {
        throw new Error('The meeting notes changed. Refresh the calendar before editing.');
      }
      const repChanged = params.assignedRep !== undefined && params.assignedRep !== current.assignedRep;
      const statusChanged = current.status !== nextStatus;
      if (!slotChanged && !notesChanged && !repChanged && !statusChanged) return;
      if (current.status === 'Cancelled' && (slotChanged || statusChanged)) {
        throw new Error('This appointment has already been cancelled.');
      }

      const slotRef = (key: string) => doc(db, 'bookingProfiles', current.workspaceId, 'bookedSlots', key);
      const timeZone = params.timeZone || current.timeZone || '';
      if (slotChanged) {
        const key = makeSlotKey(nextDate, nextTime);
        const destination = slotRef(key);
        if ((await transaction.get(destination)).exists()) {
          throw new Error('That time was just reserved. Choose another slot.');
        }
        transaction.set(destination, {
          id: key,
          workspaceId: current.workspaceId,
          exhibitionId: current.exhibitionId,
          slotDate: nextDate,
          slotTime: nextTime,
          durationMinutes: current.durationMinutes,
          status: 'Booked',
          createdAt: serverTimestamp(),
        });
      }
      if (slotChanged || (statusChanged && nextStatus === 'Cancelled')) {
        transaction.delete(slotRef(makeSlotKey(current.slotDate, current.slotTime)));
      }
      transaction.update(appointmentRef, {
        ...(statusChanged && { status: nextStatus }),
        ...(notesChanged && { notes }),
        ...(repChanged && { assignedRep: clamp(params.assignedRep ?? '', 80) }),
        ...(slotChanged && {
          slotDate: nextDate, slotTime: nextTime, timeZone,
          startsAt: bookingInstant(nextDate, nextTime, timeZone),
        }),
        updatedAt: serverTimestamp(),
      });
      if (statusChanged) {
        const entry = appointmentAudit(params.actor, current.workspaceId, apt.id,
          'Appointment status changed', current.status + ' → ' + nextStatus);
        transaction.set(entry.ref, entry.data);
      }
      if (slotChanged || notesChanged || repChanged) {
        const fields = [slotChanged && 'Time slot', notesChanged && 'Notes', repChanged && 'Representative'];
        const entry = appointmentAudit(params.actor, current.workspaceId, apt.id,
          'Appointment updated', fields.filter(Boolean).join(', '));
        transaction.set(entry.ref, entry.data);
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${apt.id}`);
  }
}

// ---------------------------------------------------------------------------
// Visitor Stand QR Check-In (Zero-Account + Reusable Session)
// ---------------------------------------------------------------------------
export async function recordQrLeadCheckIn(params: {
  profile: BookingProfile;
  fullName: string;
  email: string;
  company: string;
  jobTitle?: string;
  phone?: string;
  interestCategory?: string;
  notes?: string;
  isNewVisitorForStand: boolean;
}): Promise<string> {
  const wsId = sanitizeId(params.profile.workspaceId);
  const leadId = sanitizeId(`qr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const todayIso = toIsoDate();

  try {
    await setDoc(doc(db, 'workspaces', wsId, 'leads', leadId), {
      id: leadId,
      workspaceId: wsId,
      exhibitionId: params.profile.exhibitionId,
      exhibitionName: clamp(params.profile.exhibitionName, 140),
      fullName: clamp(params.fullName, 100),
      email: clamp(params.email.toLowerCase(), 120),
      company: clamp(params.company, 120),
      jobTitle: clamp(params.jobTitle ?? '', 100),
      phone: clamp(params.phone ?? '', 40),
      source: 'Stand QR code',
      rating: 'Warm',
      interestCategory: clamp(params.interestCategory ?? 'Product enquiry', 80),
      estimatedValue: 0,
      assignedTo: params.profile.representatives[0] || 'Stand Lead',
      followUpDate: todayIso,
      notes: clamp(params.notes || `Checked in via Stand ${params.profile.standNumber} QR code`, 600),
      consentGranted: true,
      captureDay: todayIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await updateDoc(doc(db, 'engagementStats', wsId), {
        interactionsCount: increment(1),
        qrScansCount: increment(1),
        ...(params.isNewVisitorForStand ? { uniqueVisitorsCount: increment(1) } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-blocking counter update
    }

    // The visitorLeadCreated trigger delivers the owner's private inbox event.
    return leadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${wsId}/leads/${leadId}`);
  }
}

// ---------------------------------------------------------------------------
// Exhibitor Lead Management (Isolated per Workspace)
// ---------------------------------------------------------------------------
export async function listLeadsForWorkspace(workspaceId: string): Promise<WorkspaceLead[]> {
  const path = `workspaces/${workspaceId}/leads`;
  try {
    const q = collection(db, path);
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as WorkspaceLead)
      .sort((a, b) => (b.captureDay ?? '').localeCompare(a.captureDay ?? ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeLeadsForWorkspace(params: {
  workspaceId: string;
  onData: (rows: WorkspaceLead[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.workspaceId) {
    params.onData([]);
    return () => {};
  }
  const wsId = sanitizeId(params.workspaceId);
  const path = `workspaces/${wsId}/leads`;
  const q = collection(db, path);
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as WorkspaceLead)
        .sort((a, b) => (b.captureDay || '').localeCompare(a.captureDay || ''));
      params.onData(rows);
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path,
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Workspace leads listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

type WorkspaceAuditActor = { actorUid: string; actorName: string };

function leadAudit(actor: WorkspaceAuditActor, workspaceId: string, leadId: string, action: string, source: string) {
  return newAuditEntry({
    ...actor,
    action,
    targetType: 'workspace',
    targetId: workspaceId,
    details: `Exhibitor Leads · ${source} · Lead ID: ${leadId}`,
  });
}

export async function createManualLead(params: {
  workspace: ExhibitorWorkspace;
  actor: WorkspaceAuditActor;
  existingLeads: WorkspaceLead[];
  fullName: string;
  email: string;
  company: string;
  jobTitle?: string;
  phone?: string;
  rating: LeadRating;
  priorityTag?: LeadPriorityTag;
  tags?: LeadTag[];
  interestCategory?: string;
  estimatedValue: number;
  assignedTo?: string;
  followUpDate?: string;
  notes?: string;
}): Promise<{ status: 'created' | 'duplicate'; leadId?: string }> {
  const emailNorm = clamp(params.email.toLowerCase(), 120);
  if (params.existingLeads.some((l) => l.email.toLowerCase() === emailNorm)) {
    return { status: 'duplicate' };
  }

  const wsId = sanitizeId(params.workspace.id);
  const leadId = sanitizeId(`lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const todayIso = toIsoDate();
  const priorityTag = normalizeLeadPriorityTag(params.priorityTag);
  const tags = normalizeLeadTags(params.tags);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', wsId, 'leads', leadId), {
      id: leadId,
      workspaceId: wsId,
      exhibitionId: params.workspace.exhibitionId,
      exhibitionName: clamp(params.workspace.exhibitionName, 140),
      fullName: clamp(params.fullName, 100),
      email: emailNorm,
      company: clamp(params.company, 120),
      jobTitle: clamp(params.jobTitle ?? '', 100),
      phone: clamp(params.phone ?? '', 40),
      source: 'Manual entry',
      rating: params.rating,
      priorityTag,
      tags,
      interestCategory: clamp(params.interestCategory ?? 'General', 80),
      estimatedValue: Math.max(0, Math.round(params.estimatedValue || 0)),
      assignedTo: clamp(params.assignedTo ?? '', 80),
      followUpDate: clamp(params.followUpDate ?? '', 10),
      notes: clamp(params.notes ?? '', 600),
      consentGranted: true,
      captureDay: todayIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const audit = leadAudit(params.actor, wsId, leadId, 'Lead created', 'Manual entry');
    batch.set(audit.ref, audit.data);
    await batch.commit();

    void emitPlatformEvent({
      eventType: 'lead_created',
      eventKey: `lead:${leadId}:created`,
      category: 'leads',
      priority: params.rating === 'Hot' || priorityTag === 'VIP' ? 'action_required' : 'informational',
      title: params.rating === 'Hot' || priorityTag === 'VIP' ? `New ${priorityTag === 'VIP' ? 'VIP' : 'Hot'} lead captured` : 'New lead captured',
      description: `${clamp(params.fullName, 100)} (${clamp(params.company, 120)}) added to Stand ${params.workspace.standNumber || 'pipeline'}.`,
      actorUid: params.actor.actorUid,
      actorName: params.actor.actorName,
      recipientUids: [params.workspace.ownerUid],
      role: 'exhibitor',
      exhibitionId: params.workspace.exhibitionId,
      exhibitionName: params.workspace.exhibitionName,
      entityType: 'lead',
      entityId: leadId,
      destination: {
        role: 'exhibitor',
        route: 'exhibitor/leads',
        tab: 'leads',
        entityId: leadId,
        exhibitionId: params.workspace.exhibitionId,
      },
    });

    return { status: 'created', leadId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${wsId}/leads/${leadId}`);
  }
}

export async function bulkImportLeadsCsv(params: {
  workspace: ExhibitorWorkspace;
  actor: WorkspaceAuditActor;
  existingLeads: WorkspaceLead[];
  rows: {
    fullName: string;
    email: string;
    company: string;
    jobTitle?: string;
    phone?: string;
    rating?: LeadRating;
    priorityTag?: LeadPriorityTag;
    tags?: LeadTag[];
    estimatedValue?: number;
  }[];
}): Promise<{ imported: number; duplicatesSkipped: number }> {
  const existingEmails = new Set(params.existingLeads.map((l) => l.email.toLowerCase()));
  const uniqueRows: typeof params.rows = [];
  let duplicatesSkipped = 0;

  for (const row of params.rows) {
    const e = row.email.trim().toLowerCase();
    if (!e || existingEmails.has(e)) {
      duplicatesSkipped++;
      continue;
    }
    existingEmails.add(e);
    uniqueRows.push(row);
    if (uniqueRows.length >= 25) break;
  }

  if (uniqueRows.length === 0) {
    return { imported: 0, duplicatesSkipped };
  }

  const wsId = sanitizeId(params.workspace.id);
  const todayIso = toIsoDate();
  const batch = writeBatch(db);

  for (let i = 0; i < uniqueRows.length; i++) {
    const row = uniqueRows[i];
    const leadId = sanitizeId(`csv-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`);
    batch.set(doc(db, 'workspaces', wsId, 'leads', leadId), {
      id: leadId,
      workspaceId: wsId,
      exhibitionId: params.workspace.exhibitionId,
      exhibitionName: clamp(params.workspace.exhibitionName, 140),
      fullName: clamp(row.fullName || 'Contact', 100),
      email: clamp(row.email.toLowerCase(), 120),
      company: clamp(row.company || 'Organisation', 120),
      jobTitle: clamp(row.jobTitle ?? '', 100),
      phone: clamp(row.phone ?? '', 40),
      source: 'CSV import',
      rating: row.rating ?? 'Warm',
      priorityTag: normalizeLeadPriorityTag(row.priorityTag),
      tags: normalizeLeadTags(row.tags),
      interestCategory: 'CSV imported contact',
      estimatedValue: Math.max(0, Math.round(row.estimatedValue ?? 0)),
      assignedTo: '',
      followUpDate: '',
      notes: `Imported via ${getTenantProfile().name} Exhibitor CSV intake.`,
      consentGranted: true,
      captureDay: todayIso,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const audit = leadAudit(params.actor, wsId, leadId, 'Lead imported', 'CSV import');
    batch.set(audit.ref, audit.data);
  }

  try {
    await batch.commit();
    void emitPlatformEvent({
      eventType: 'leads_imported',
      eventKey: `ws:${wsId}:leads_import:${Date.now().toString(36)}`,
      category: 'leads',
      priority: 'informational',
      title: `Imported ${uniqueRows.length} lead${uniqueRows.length === 1 ? '' : 's'}`,
      description: `CSV intake added ${uniqueRows.length} contact${uniqueRows.length === 1 ? '' : 's'} for ${params.workspace.exhibitionName}${duplicatesSkipped > 0 ? ` (${duplicatesSkipped} duplicate${duplicatesSkipped === 1 ? '' : 's'} skipped)` : ''}.`,
      actorUid: params.actor.actorUid,
      actorName: params.actor.actorName,
      recipientUids: [params.workspace.ownerUid],
      role: 'exhibitor',
      exhibitionId: params.workspace.exhibitionId,
      exhibitionName: params.workspace.exhibitionName,
      entityType: 'workspace',
      entityId: wsId,
      destination: {
        role: 'exhibitor',
        route: 'exhibitor/leads',
        tab: 'leads',
        exhibitionId: params.workspace.exhibitionId,
      },
    });
    return { imported: uniqueRows.length, duplicatesSkipped };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${wsId}/leads`);
  }
}

// A notes-only edit must never overwrite another team member's qualification changes.
export async function saveLeadNotes(workspaceId: string, leadId: string, notes: string, actor: WorkspaceAuditActor) {
  const wsId = sanitizeId(workspaceId);
  const id = sanitizeId(leadId);
  const path = ['workspaces', wsId, 'leads', id].join('/');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, path), { notes: clamp(notes, 600), updatedAt: serverTimestamp() });
    const audit = leadAudit(actor, wsId, id, 'Lead notes saved', 'Notes only');
    batch.set(audit.ref, audit.data);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

type LeadQualificationPatch = Partial<Pick<WorkspaceLead,
  'fullName' | 'email' | 'company' | 'rating' | 'priorityTag' | 'tags' | 'interestCategory' | 'estimatedValue' | 'assignedTo' | 'followUpDate' | 'notes'
>>;

export async function updateWorkspaceLead(params: {
  workspaceId: string;
  leadId: string;
  actor: WorkspaceAuditActor;
  changes: LeadQualificationPatch;
  ownerUid?: string;
}): Promise<void> {
  const wsId = sanitizeId(params.workspaceId);
  const leadId = sanitizeId(params.leadId);
  const leadRef = doc(db, 'workspaces', wsId, 'leads', leadId);
  const { rating, priorityTag, tags, interestCategory, estimatedValue, assignedTo, followUpDate, notes } = params.changes;
  const patch: LeadQualificationPatch = {};
  const { fullName, email, company } = params.changes;
  if (fullName !== undefined) patch.fullName = clamp(fullName, 100);
  if (email !== undefined) patch.email = clamp(email.toLowerCase(), 120);
  if (company !== undefined) patch.company = clamp(company, 120);
  if (rating !== undefined) patch.rating = rating;
  if (priorityTag !== undefined) patch.priorityTag = normalizeLeadPriorityTag(priorityTag);
  if (tags !== undefined) patch.tags = normalizeLeadTags(tags);
  if (interestCategory !== undefined) patch.interestCategory = clamp(interestCategory, 80);
  if (estimatedValue !== undefined) patch.estimatedValue = Math.max(0, Math.round(estimatedValue || 0));
  if (assignedTo !== undefined) patch.assignedTo = clamp(assignedTo, 80);
  if (followUpDate !== undefined) patch.followUpDate = /^\d{4}-\d{2}-\d{2}$/.test(followUpDate) ? followUpDate : '';
  if (notes !== undefined) patch.notes = clamp(notes, 600);

  let notifyMeta: {
    lead: WorkspaceLead;
    ratingEscalated: boolean;
    priorityEscalated: boolean;
    followUpChanged: boolean;
    changedCount: number;
  } | null = null;

  try {
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(leadRef);
      if (!snapshot.exists()) throw new Error('This lead is no longer available. Refresh Leads to see the current list.');
      const lead = snapshot.data() as WorkspaceLead;
      const changes = Object.entries(patch).filter(([key, value]) => {
        const prev = lead[key as keyof LeadQualificationPatch];
        if (key === 'priorityTag') {
          return value !== normalizeLeadPriorityTag(prev as string | undefined);
        }
        if (Array.isArray(value) || Array.isArray(prev)) {
          return JSON.stringify(value ?? []) !== JSON.stringify(prev ?? []);
        }
        return value !== prev;
      });
      if (changes.length === 0) return;
      transaction.update(leadRef, { ...Object.fromEntries(changes), updatedAt: serverTimestamp() });

      if (changes.some(([key]) => key !== 'rating' && key !== 'priorityTag')) {
        const audit = leadAudit(params.actor, wsId, leadId, 'Lead qualification updated', 'Qualification edit');
        transaction.set(audit.ref, audit.data);
      }
      if (rating !== undefined && rating !== lead.rating) {
        const previousRating = ['Hot', 'Warm', 'Cold'].includes(lead.rating) ? lead.rating : 'Unspecified';
        const audit = leadAudit(params.actor, wsId, leadId, 'Lead rating changed', `Rating: ${previousRating} → ${rating}`);
        transaction.set(audit.ref, audit.data);
      }
      if (priorityTag !== undefined) {
        const nextPriority = normalizeLeadPriorityTag(priorityTag);
        const prevPriority = normalizeLeadPriorityTag(lead.priorityTag);
        if (nextPriority !== prevPriority) {
          const audit = leadAudit(params.actor, wsId, leadId, 'Lead priority tag changed', `Priority: ${prevPriority} → ${nextPriority}`);
          transaction.set(audit.ref, audit.data);
        }
      }

      const nextPriority = priorityTag !== undefined ? normalizeLeadPriorityTag(priorityTag) : normalizeLeadPriorityTag(lead.priorityTag);
      const prevPriority = normalizeLeadPriorityTag(lead.priorityTag);
      notifyMeta = {
        lead,
        ratingEscalated: rating !== undefined && rating !== lead.rating && rating === 'Hot',
        priorityEscalated: priorityTag !== undefined && nextPriority !== prevPriority && (nextPriority === 'VIP' || nextPriority === 'Urgent'),
        followUpChanged: followUpDate !== undefined && followUpDate !== (lead.followUpDate ?? ''),
        changedCount: changes.length,
      };
    });

    if (notifyMeta && params.ownerUid) {
      const meta = notifyMeta as {
        lead: WorkspaceLead;
        ratingEscalated: boolean;
        priorityEscalated: boolean;
        followUpChanged: boolean;
        changedCount: number;
      };
      const title = meta.priorityEscalated
        ? `Lead flagged as ${normalizeLeadPriorityTag(priorityTag)}`
        : meta.ratingEscalated
        ? 'Lead promoted to Hot'
        : meta.followUpChanged
        ? 'Lead follow-up updated'
        : 'Lead qualification updated';
      const detail = meta.followUpChanged && followUpDate
        ? `${meta.lead.fullName} (${meta.lead.company}) follow-up set to ${followUpDate}.`
        : `${meta.lead.fullName} (${meta.lead.company}) updated (${meta.changedCount} field${meta.changedCount === 1 ? '' : 's'}).`;
      void emitPlatformEvent({
        eventType: meta.priorityEscalated || meta.ratingEscalated ? 'lead_triaged' : 'lead_updated',
        eventKey: `lead:${leadId}:update:${Date.now().toString(36)}`,
        category: 'leads',
        priority: meta.priorityEscalated || meta.ratingEscalated ? 'action_required' : 'informational',
        title,
        description: detail,
        actorUid: params.actor.actorUid,
        actorName: params.actor.actorName,
        recipientUids: [params.ownerUid],
        role: 'exhibitor',
        exhibitionId: meta.lead.exhibitionId,
        exhibitionName: meta.lead.exhibitionName,
        entityType: 'lead',
        entityId: leadId,
        destination: {
          role: 'exhibitor',
          route: 'exhibitor/leads',
          tab: 'leads',
          entityId: leadId,
          exhibitionId: meta.lead.exhibitionId,
        },
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${wsId}/leads/${leadId}`);
  }
}

export async function deleteWorkspaceLead(params: {
  workspaceId: string;
  leadId: string;
  actor: WorkspaceAuditActor;
  ownerUid?: string;
  leadName?: string;
  exhibitionId?: string;
  exhibitionName?: string;
}): Promise<void> {
  const wsId = sanitizeId(params.workspaceId);
  const leadId = sanitizeId(params.leadId);
  const path = `workspaces/${wsId}/leads/${leadId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaces', wsId, 'leads', leadId));
    const audit = leadAudit(params.actor, wsId, leadId, 'Lead removed', 'Pipeline cleanup');
    batch.set(audit.ref, audit.data);
    await batch.commit();

    if (params.ownerUid) {
      void emitPlatformEvent({
        eventType: 'lead_removed',
        eventKey: `lead:${leadId}:removed`,
        category: 'leads',
        priority: 'informational',
        title: 'Lead removed from pipeline',
        description: `${params.leadName || 'Lead'} was removed during pipeline cleanup.`,
        actorUid: params.actor.actorUid,
        actorName: params.actor.actorName,
        recipientUids: [params.ownerUid],
        role: 'exhibitor',
        exhibitionId: params.exhibitionId,
        exhibitionName: params.exhibitionName,
        entityType: 'workspace',
        entityId: wsId,
        destination: {
          role: 'exhibitor',
          route: 'exhibitor/leads',
          tab: 'leads',
          exhibitionId: params.exhibitionId,
        },
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Organiser Aggregate Engagement Analytics (Privacy-Preserving)
// ---------------------------------------------------------------------------
function organiserStatsQuery(exhibitionId:string,organiserUid:string) {
  return query(collection(db,'engagementStats'),where('organiserUid','==',organiserUid),where('exhibitionId','==',exhibitionId))
}

export function watchEventEngagement(exhibitionId:string,organiserUid:string,onData:(rows:EngagementStat[])=>void,onError:(error:Error)=>void) {
  return onSnapshot(organiserStatsQuery(exhibitionId,organiserUid),snapshot=>{
    onData(snapshot.docs.map(d=>d.data() as EngagementStat).sort((a,b)=>b.interactionsCount-a.interactionsCount))
  },onError)
}

export async function listEngagementStatsForExhibition(
  exhibitionId: string,
  organiserUid: string
): Promise<EngagementStat[]> {
  try {
    const q = organiserStatsQuery(exhibitionId,organiserUid);
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as EngagementStat)
      .filter((s) => s.exhibitionId === exhibitionId && s.organiserUid === organiserUid)
      .sort((a, b) => b.interactionsCount - a.interactionsCount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'engagementStats');
  }
}

// ---------------------------------------------------------------------------
// Phase 4 Demo Dataset Seeder (Connect, Appointments, QR Leads & Analytics)
// ---------------------------------------------------------------------------
export async function seedPhase4DemoData(params: {
  uid: string;
  actorName: string;
  email: string;
}): Promise<void> {
  const uid = sanitizeId(params.uid);
  const batch = writeBatch(db);

  // 1. Booking Profiles (4 participating stands across seeded exhibitions)
  const bookingProfiles: Omit<BookingProfile, 'createdAt' | 'updatedAt'>[] = [
    {
      id: 'ws-demo-aerotech',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'B12',
      tagline: 'Avionics retrofits, ground radar telemetry, and fleet MRO partnerships across East Africa.',
      meetingLocation: 'Hall 2 · Stand B12 Private Pod',
      durationMinutes: 30,
      bufferMinutes: 15,
      maxDailyBookings: 12,
      availableDates: ['2027-04-14', '2027-04-15', '2027-04-16'],
      timeSlots: DEFAULT_TIME_SLOTS,
      representatives: [params.actorName || 'Wanjiku Kamau', 'Samuel Kiprop'],
      bookingEnabled: true,
      qrEnabled: true,
      cancellationPolicy: 'Reschedule or cancel free of charge up to 2 hours before your slot.',
    },
    {
      id: 'ws-demo-globaltech',
      workspaceId: 'ws-demo-globaltech',
      exhibitionId: 'exh-global-tech-exhibition-2027',
      exhibitionName: 'Global Technology Exhibition',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'D08',
      tagline: 'Industrial telemetry & edge aviation cloud briefings in Zaabeel Hall 4.',
      meetingLocation: 'Zaabeel Hall 4 · Stand D08',
      durationMinutes: 30,
      bufferMinutes: 15,
      maxDailyBookings: 10,
      availableDates: ['2027-05-19', '2027-05-20', '2027-05-21', '2027-05-22'],
      timeSlots: ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00'],
      representatives: ['Samuel Kiprop', params.actorName || 'Lead Representative'],
      bookingEnabled: true,
      qrEnabled: true,
      cancellationPolicy: 'Notice requested 2 hours prior to meeting.',
    },
    {
      id: 'ws-demo-skyline',
      workspaceId: 'ws-demo-skyline',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'Skyline Avionics Group',
      standNumber: 'A04',
      tagline: 'Flight deck display upgrades and regional fleet SATCOM integration.',
      meetingLocation: 'Hall 1 · Stand A04 Lounge',
      durationMinutes: 30,
      bufferMinutes: 15,
      maxDailyBookings: 10,
      availableDates: ['2027-04-14', '2027-04-15', '2027-04-16'],
      timeSlots: ['09:30', '10:30', '11:30', '14:00', '15:00'],
      representatives: ['Tariq Al-Mansoor'],
      bookingEnabled: true,
      qrEnabled: true,
      cancellationPolicy: 'Free cancellation up to 2 hours prior.',
    },
    {
      id: 'ws-demo-savanna',
      workspaceId: 'ws-demo-savanna',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'Savanna Ground Systems',
      standNumber: 'C19',
      tagline: 'Electric baggage tractors, GPU units, and airside turnaround safety hardware.',
      meetingLocation: 'Outdoor Apron · Stand C19',
      durationMinutes: 45,
      bufferMinutes: 15,
      maxDailyBookings: 8,
      availableDates: ['2027-04-14', '2027-04-15', '2027-04-16'],
      timeSlots: ['10:00', '11:30', '14:00', '15:30'],
      representatives: ['David Osei'],
      bookingEnabled: true,
      qrEnabled: true,
      cancellationPolicy: 'Please notify stand concierge 1 hour prior.',
    },
  ];

  // Ensure demo workspaces ws-demo-skyline & ws-demo-savanna exist BEFORE bookingProfiles commit
  const workspaceBatch = writeBatch(db);
  workspaceBatch.set(doc(db, 'workspaces', 'ws-demo-skyline'), {
    id: 'ws-demo-skyline',
    exhibitionId: 'exh-international-aviation-expo-2027',
    exhibitionName: 'International Aviation Expo',
    ownerUid: uid,
    organiserUid: uid,
    companyName: 'Skyline Avionics Group',
    standNumber: 'A04',
    licenceStatus: 'active',
    accessSource: 'organiser_invited',
    invitationId: 'inv-demo-skyline',
    readinessPercent: 72,
    plannedBudget: 21000,
    teamNotes: 'Hall 1 Stand A04 SATCOM demonstration pod.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  workspaceBatch.set(doc(db, 'workspaces', 'ws-demo-savanna'), {
    id: 'ws-demo-savanna',
    exhibitionId: 'exh-international-aviation-expo-2027',
    exhibitionName: 'International Aviation Expo',
    ownerUid: uid,
    organiserUid: uid,
    companyName: 'Savanna Ground Systems',
    standNumber: 'C19',
    licenceStatus: 'active',
    accessSource: 'organiser_invited',
    invitationId: 'inv-demo-safariair',
    readinessPercent: 64,
    plannedBudget: 19500,
    teamNotes: 'Outdoor GSE demonstration stand C19.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const profilesBatch = writeBatch(db);
  for (const bp of bookingProfiles) {
    profilesBatch.set(doc(db, 'bookingProfiles', bp.id), {
      ...bp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 2. Booked Slots + Appointments for AeroTech Stand B12
  const demoAppointments: Omit<Appointment, 'createdAt' | 'updatedAt'>[] = [
    {
      id: 'apt-demo-1',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      ownerUid: uid,
      organiserUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'B12',
      passCode: 'PASS-4812',
      slotDate: '2027-04-14',
      slotTime: '10:15',
      durationMinutes: 30,
      assignedRep: params.actorName || 'Wanjiku Kamau',
      meetingLocation: 'Hall 2 · Stand B12 Private Pod',
      visitorName: 'Dr. Grace Muthoni',
      visitorEmail: 'gmuthoni@kqaero-group.example.com',
      visitorCompany: 'Kenya Regional Carriers',
      visitorJobTitle: 'VP Fleet Engineering',
      visitorPhone: '+254 712 409 881',
      notes: 'Evaluating Boeing 737-800 HUD retrofit schedule for Q3.',
      status: 'Scheduled',
      source: 'public_link',
    },
    {
      id: 'apt-demo-2',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      ownerUid: uid,
      organiserUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'B12',
      passCode: 'PASS-7390',
      slotDate: '2027-04-14',
      slotTime: '14:15',
      durationMinutes: 30,
      assignedRep: 'Samuel Kiprop',
      meetingLocation: 'Hall 2 · Stand B12 Private Pod',
      visitorName: 'Henri Beaumont',
      visitorEmail: 'h.beaumont@sahelcargo.example.com',
      visitorCompany: 'Sahel Air Freight',
      visitorJobTitle: 'Head of MRO Procurement',
      visitorPhone: '+221 77 320 4412',
      notes: 'Requires multi-airport spares consignment proposal.',
      status: 'Checked in',
      source: 'public_link',
    },
    {
      id: 'apt-demo-3',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      ownerUid: uid,
      organiserUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'B12',
      passCode: 'PASS-2104',
      slotDate: '2027-04-15',
      slotTime: '11:00',
      durationMinutes: 30,
      assignedRep: 'Samuel Kiprop',
      meetingLocation: 'Hall 2 · Stand B12 Private Pod',
      visitorName: 'Amina Hassan',
      visitorEmail: 'ahassan@zanzibarairports.example.com',
      visitorCompany: 'Coastal Airport Authority',
      visitorJobTitle: 'Director of Ground Radar',
      visitorPhone: '+255 754 881 200',
      notes: 'Completed briefing; follow-up tender docs due next Friday.',
      status: 'Completed',
      source: 'public_link',
    },
  ];

  for (const apt of demoAppointments) {
    batch.set(doc(db, 'appointments', apt.id), {
      ...apt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const sk = makeSlotKey(apt.slotDate, apt.slotTime);
    batch.set(doc(db, 'bookingProfiles', apt.workspaceId, 'bookedSlots', sk), {
      id: sk,
      workspaceId: apt.workspaceId,
      exhibitionId: apt.exhibitionId,
      slotDate: apt.slotDate,
      slotTime: apt.slotTime,
      durationMinutes: apt.durationMinutes,
      status: 'Booked',
      createdAt: serverTimestamp(),
    });
  }

  // 3. Isolated Exhibitor Leads for AeroTech Stand B12
  const demoLeads: Omit<WorkspaceLead, 'createdAt' | 'updatedAt'>[] = [
    {
      id: 'lead-demo-1',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      fullName: 'Dr. Grace Muthoni',
      email: 'gmuthoni@kqaero-group.example.com',
      company: 'Kenya Regional Carriers',
      jobTitle: 'VP Fleet Engineering',
      phone: '+254 712 409 881',
      source: 'Appointment booking',
      rating: 'Hot',
      interestCategory: 'Avionics & MRO',
      estimatedValue: 185000,
      assignedTo: params.actorName || 'Wanjiku Kamau',
      followUpDate: '2027-04-18',
      notes: 'Confirmed RFP window for 4 narrow-body aircraft retrofits.',
      consentGranted: true,
      captureDay: '2027-04-14',
    },
    {
      id: 'lead-demo-2',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      fullName: 'Henri Beaumont',
      email: 'h.beaumont@sahelcargo.example.com',
      company: 'Sahel Air Freight',
      jobTitle: 'Head of MRO Procurement',
      phone: '+221 77 320 4412',
      source: 'Appointment booking',
      rating: 'Hot',
      interestCategory: 'Spares Consignment',
      estimatedValue: 94000,
      assignedTo: 'Samuel Kiprop',
      followUpDate: '2027-04-19',
      notes: 'Checked in at Stand B12; wants Dakar & Nairobi bonded stock pricing.',
      consentGranted: true,
      captureDay: '2027-04-14',
    },
    {
      id: 'lead-demo-3',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      fullName: 'Lina Al-Harbi',
      email: 'lina.alharbi@redseajets.example.com',
      company: 'Red Sea Executive Jets',
      jobTitle: 'Technical Operations Manager',
      phone: '+966 50 491 7732',
      source: 'Stand QR code',
      rating: 'Warm',
      interestCategory: 'Ground Telemetry',
      estimatedValue: 48000,
      assignedTo: 'Samuel Kiprop',
      followUpDate: '2027-04-21',
      notes: 'Scanned Stand B12 QR plaque and downloaded spec sheet.',
      consentGranted: true,
      captureDay: '2027-04-14',
    },
    {
      id: 'lead-demo-4',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      fullName: 'Amina Hassan',
      email: 'ahassan@zanzibarairports.example.com',
      company: 'Coastal Airport Authority',
      jobTitle: 'Director of Ground Radar',
      phone: '+255 754 881 200',
      source: 'Stand QR code',
      rating: 'Hot',
      interestCategory: 'Airfield Radar',
      estimatedValue: 140000,
      assignedTo: params.actorName || 'Wanjiku Kamau',
      followUpDate: '2027-04-20',
      notes: 'Follow up with tender compliance pack next week.',
      consentGranted: true,
      captureDay: '2027-04-15',
    },
    {
      id: 'lead-demo-5',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      fullName: 'Marcus Van Der Berg',
      email: 'm.vanderberg@capecharters.example.com',
      company: 'Cape Aero Charters',
      jobTitle: 'Maintenance Controller',
      phone: '+27 82 554 9012',
      source: 'Manual entry',
      rating: 'Cold',
      interestCategory: 'Component Overhaul',
      estimatedValue: 22000,
      assignedTo: 'Samuel Kiprop',
      followUpDate: '2027-05-02',
      notes: 'Budget cycle opens Q4 2027; send quarterly parts bulletin.',
      consentGranted: true,
      captureDay: '2027-04-15',
    },
  ];

  for (const lead of demoLeads) {
    batch.set(doc(db, 'workspaces', 'ws-demo-aerotech', 'leads', lead.id), {
      ...lead,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Privacy-Preserving Aggregate Engagement Stats (Organiser Analytics)
  const demoStats: Omit<EngagementStat, 'updatedAt'>[] = [
    {
      id: 'ws-demo-aerotech',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'B12',
      interactionsCount: 142,
      uniqueVisitorsCount: 98,
      appointmentsCount: 24,
      qrScansCount: 118,
    },
    {
      id: 'ws-demo-skyline',
      workspaceId: 'ws-demo-skyline',
      exhibitionId: 'exh-international-aviation-expo-2027',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'Skyline Avionics Group',
      standNumber: 'A04',
      interactionsCount: 109,
      uniqueVisitorsCount: 79,
      appointmentsCount: 18,
      qrScansCount: 91,
    },
    {
      id: 'ws-demo-savanna',
      workspaceId: 'ws-demo-savanna',
      exhibitionId: 'exh-international-aviation-expo-2027',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'Savanna Ground Systems',
      standNumber: 'C19',
      interactionsCount: 74,
      uniqueVisitorsCount: 56,
      appointmentsCount: 11,
      qrScansCount: 63,
    },
    {
      id: 'ws-demo-globaltech',
      workspaceId: 'ws-demo-globaltech',
      exhibitionId: 'exh-global-tech-exhibition-2027',
      organiserUid: uid,
      ownerUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'D08',
      interactionsCount: 38,
      uniqueVisitorsCount: 29,
      appointmentsCount: 9,
      qrScansCount: 29,
    },
  ];

  const statsBatch = writeBatch(db);
  for (const stat of demoStats) {
    statsBatch.set(doc(db, 'engagementStats', stat.id), {
      ...stat,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await workspaceBatch.commit();
    await profilesBatch.commit();
    await batch.commit();
    await statsBatch.commit();
    await appendAuditLog({
      actorUid: uid,
      actorName: clamp(params.actorName || 'Admin', 100),
      action: 'Seeded Phase 4 engagement data',
      targetType: 'workspace',
      targetId: 'ws-demo-aerotech',
      details: `Populated 4 booking profiles, 3 appointments, 5 isolated leads, and aggregate stand engagement counters for ${params.email}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedPhase4DemoData');
  }
}

// ---------------------------------------------------------------------------
// Organiser Live Incidents
// ---------------------------------------------------------------------------
export type IncidentSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export interface ExhibitionIncident {
  id: string;
  exhibitionId: string;
  exhibitionName: string;
  organiserUid: string;
  title: string;
  detail: string;
  severity: IncidentSeverity;
  status: 'Open' | 'Resolved';
  resolvedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

function incidentMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis?: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function incidentQuery(organiserUid: string) {
  return query(collection(db, 'exhibitionIncidents'), where('organiserUid', '==', organiserUid));
}

export async function listExhibitionIncidentsForOrganiser(organiserUid: string): Promise<ExhibitionIncident[]> {
  try {
    const snap = await getDocs(incidentQuery(organiserUid));
    return snap.docs
      .map((d) => d.data() as ExhibitionIncident)
      .filter((row) => row.organiserUid === organiserUid)
      .sort((a, b) => incidentMillis(b.createdAt) - incidentMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exhibitionIncidents');
  }
}

export function subscribeExhibitionIncidentsForOrganiser(params: {
  organiserUid: string;
  onData: (rows: ExhibitionIncident[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.organiserUid) {
    params.onData([]);
    return () => {};
  }
  return onSnapshot(
    incidentQuery(params.organiserUid),
    (snap) => {
      params.onData(
        snap.docs
          .map((d) => d.data() as ExhibitionIncident)
          .filter((row) => row.organiserUid === params.organiserUid)
          .sort((a, b) => incidentMillis(b.createdAt) - incidentMillis(a.createdAt))
      );
    },
    (error) => params.onError?.(error)
  );
}

export async function logExhibitionIncident(params: {
  exhibition: Pick<Exhibition, 'id' | 'name'>;
  organiserUid: string;
  title: string;
  detail: string;
  severity: IncidentSeverity;
}): Promise<string> {
  const id = sanitizeId(`inc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  try {
    await setDoc(doc(db, 'exhibitionIncidents', id), {
      id,
      exhibitionId: params.exhibition.id,
      exhibitionName: clamp(params.exhibition.name, 140),
      organiserUid: sanitizeId(params.organiserUid),
      title: clamp(params.title, 140),
      detail: clamp(params.detail, 2000),
      severity: params.severity,
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      actorUid: params.organiserUid,
      actorName: clamp(params.title, 100),
      action: 'Live incident logged',
      targetType: 'exhibition',
      targetId: params.exhibition.id,
      details: `${params.severity} · ${params.exhibition.name} · ${clamp(params.title, 140)}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `exhibitionIncidents/${id}`);
  }
}

export async function resolveExhibitionIncident(params: {
  incident: ExhibitionIncident;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'exhibitionIncidents', params.incident.id), {
      status: 'Resolved',
      resolvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: clamp(params.actorName || 'Organiser', 100),
      action: 'Live incident resolved',
      targetType: 'exhibition',
      targetId: params.incident.exhibitionId,
      details: `${params.incident.severity} · ${params.incident.exhibitionName} · ${params.incident.title}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exhibitionIncidents/${params.incident.id}`);
  }
}
