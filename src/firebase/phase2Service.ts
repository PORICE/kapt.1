import { allocate } from '../utils/phase9'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  runTransaction,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import {
  appendAuditLog,
  Exhibition,
  listAllExhibitionsForAdmin,
  listOrganiserExhibitions,
  listPublicExhibitions,
  newAuditEntry,
} from './kaptService';
import { formatDate, formatMoney, formatPlural } from '../utils/format';
import { emitPlatformEvent } from './notificationService';
import { getTenantProfile, senderEmail, type SenderLocal } from '../tenant/tenantProfile';

export type SenderIdentity = `${SenderLocal}@${string}`;


export interface ExhibitionBranding extends Exhibition {
  welcomeMessage?: string;
  bannerTagline?: string;
}

export interface Invitation {
  id: string;
  exhibitionId: string;
  exhibitionName: string;
  organiserUid: string;
  organiserName: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  standNumber: string;
  hall?: string;
  eventDate?: string;
  standFeeUsd?: number;
  invitationType?: 'Exhibitor' | 'Co-exhibitor';
  reminder?: boolean;
  notes?: string;
  attachmentName?: string;
  status: 'sent' | 'accepted' | 'revoked';
  sentCount: number;
  workspaceId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InvoicePaymentStatus =
  | 'Issued'
  | 'Partially paid'
  | 'Paid'
  | 'Overdue'
  | 'Cancelled';

export interface LicenceBatch {
  id: string;
  exhibitionId: string;
  exhibitionName: string;
  organiserUid: string;
  organiserName: string;
  batchCount: number;
  licenceQuantity: number;
  assignedCount: number;
  grossAmount: number;
  kaptShareAmount: number;
  organiserShareAmount: number;
  invoiceNumber: string;
  paymentStatus: InvoicePaymentStatus;
  paymentDeadline: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Announcement {
  id: string;
  exhibitionId: string;
  organiserUid: string;
  title: string;
  body: string;
  pinned?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationLog {
  id: string;
  senderIdentity: SenderIdentity;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  bodyPreview: string;
  triggerEvent: string;
  exhibitionName?: string;
  status: 'Logged' | 'Delivered' | 'Queued' | 'Sent' | 'Failed' | 'Bounced';
  actorUid: string;
  createdAt?: unknown;
}

export interface WorkspaceTask {
  id: string;
  title: string;
  category: string;
  assignee: string;
  dueDate: string;
  priority: 'High' | 'Normal';
  completed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ExpenseCategory =
  | 'Exhibition space'
  | 'Stand construction'
  | 'Equipment rentals'
  | 'Travel and accommodation'
  | 'Other expenses';

export interface WorkspaceExpense {
  id: string;
  title: string;
  category: ExpenseCategory;
  estimatedAmount: number;
  committedAmount: number;
  actualAmount: number;
  source: 'manual' | 'kapt_order';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceTeamMember {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  status: 'invited' | 'active';
  createdAt?: unknown;
}

export interface WorkspaceDocument {
  id: string;
  title: string;
  category: 'Floorplan' | 'Stand Design' | 'Invoice' | 'Logistics' | 'Other';
  referenceUrl: string;
  approvalStatus: 'Draft' | 'Submitted' | 'Approved';
  createdAt?: unknown;
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

export function minusOneDay(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

interface NotificationInput {
  senderIdentity: SenderIdentity;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  bodyPreview: string;
  triggerEvent: string;
  exhibitionName?: string;
  actorUid: string;
}

function notificationRecord(params: NotificationInput) {
  const id = sanitizeId(`mail-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  return {
      id,
      senderIdentity: params.senderIdentity,
      recipientEmail: clamp(params.recipientEmail, 120),
      recipientName: clamp(params.recipientName || 'Recipient', 100),
      subject: clamp(params.subject, 160),
      bodyPreview: clamp(params.bodyPreview, 600),
      triggerEvent: clamp(params.triggerEvent, 80),
      exhibitionName: clamp(params.exhibitionName ?? '', 140),
      status: 'Logged',
      actorUid: sanitizeId(params.actorUid),
      createdAt: serverTimestamp(),
  }
}

export async function logCentralEmail(params: NotificationInput) {
  const record=notificationRecord(params)
  const id=record.id
  try {
    await setDoc(doc(db, 'notifications', id),record)
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function listNotificationsForAdmin(): Promise<NotificationLog[]> {
  try {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as NotificationLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function listNotificationsForActor(actorUid: string): Promise<NotificationLog[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('actorUid', '==', actorUid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as NotificationLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

function createdAtMillis(value: unknown): number {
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

export function subscribeNotifications(params: {
  isAdmin: boolean;
  actorUid: string;
  recipientEmail?: string | null;
  onData: (rows: NotificationLog[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  const unsubs: Unsubscribe[] = [];
  const buckets = new Map<string, NotificationLog[]>();

  const emit = () => {
    const byId = new Map<string, NotificationLog>();
    for (const list of buckets.values()) {
      for (const item of list) {
        if (item?.id) byId.set(item.id, item);
      }
    }
    const merged = Array.from(byId.values())
      .sort((a, b) => createdAtMillis(b.createdAt) - createdAtMillis(a.createdAt))
      .slice(0, 25);
    params.onData(merged);
  };

  if (params.isAdmin) {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(25));
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          buckets.set('admin', snap.docs.map((d) => d.data() as NotificationLog));
          emit();
        },
        (error) => {
          console.error('Notifications listener error:', error);
          params.onError?.(error);
        }
      )
    );
  } else {
    const actorQ = query(
      collection(db, 'notifications'),
      where('actorUid', '==', params.actorUid),
      limit(25)
    );
    unsubs.push(
      onSnapshot(
        actorQ,
        (snap) => {
          buckets.set('actor', snap.docs.map((d) => d.data() as NotificationLog));
          emit();
        },
        (error) => {
          console.error('Actor notifications listener error:', error);
          params.onError?.(error);
        }
      )
    );
    if (params.recipientEmail) {
      const recipientQ = query(
        collection(db, 'notifications'),
        where('recipientEmail', '==', params.recipientEmail),
        limit(25)
      );
      unsubs.push(
        onSnapshot(
          recipientQ,
          (snap) => {
            buckets.set('recipient', snap.docs.map((d) => d.data() as NotificationLog));
            emit();
          },
          (error) => {
            console.error('Recipient notifications listener error:', error);
            params.onError?.(error);
          }
        )
      );
    }
  }

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

// ---------------------------------------------------------------------------
// Organiser Branding & Announcements
// ---------------------------------------------------------------------------
export async function updateExhibitionBranding(params: {
  timeZone?:string;
  exhibitionId: string;
  primaryColor: string;
  welcomeMessage: string;
  bannerTagline: string;
}): Promise<void> {
  const id = sanitizeId(params.exhibitionId);
  try {
    await updateDoc(doc(db, 'exhibitions', id), {
      ...(params.timeZone ? {timeZone:params.timeZone} : {}),
      primaryColor: /^#[0-9A-Fa-f]{6}$/.test(params.primaryColor) ? params.primaryColor : '#111315',
      welcomeMessage: clamp(params.welcomeMessage, 240),
      bannerTagline: clamp(params.bannerTagline, 140),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exhibitions/${id}`);
  }
}

export async function getExhibitionById(exhibitionId: string): Promise<ExhibitionBranding | null> {
  const id = sanitizeId(exhibitionId);
  try {
    const snap = await getDoc(doc(db, 'exhibitions', id));
    return snap.exists() ? (snap.data() as ExhibitionBranding) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `exhibitions/${id}`);
  }
}

export function sortAnnouncements(items: Announcement[]): Announcement[] {
  return [...items].sort((a, b) => {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
    return createdAtMillis(b.createdAt) - createdAtMillis(a.createdAt);
  });
}

export async function publishAnnouncement(params: {
  exhibitionId: string;
  organiserUid: string;
  title: string;
  body: string;
  pinned?: boolean;
}): Promise<void> {
  const id = sanitizeId(`ann-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'announcements', id), {
      id,
      exhibitionId: sanitizeId(params.exhibitionId),
      organiserUid: sanitizeId(params.organiserUid),
      title: clamp(params.title, 120),
      body: clamp(params.body, 600),
      pinned: Boolean(params.pinned),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Deliver to the exhibition's exhibitors and verified participating partners only.
    void (async () => {
      const [workspacesSnap, partnersSnap] = await Promise.all([
        getDocs(query(
          collection(db, 'workspaces'),
          where('exhibitionId', '==', sanitizeId(params.exhibitionId)),
          where('organiserUid', '==', sanitizeId(params.organiserUid)),
          limit(300)
        )),
        getDocs(query(collection(db, 'partners'), where('verified', '==', true), limit(100))),
      ]);
      const exhibitorUids = Array.from(new Set(
        workspacesSnap.docs
          .map((d) => (d.data() as { ownerUid?: string }).ownerUid)
          .filter((uid): uid is string => Boolean(uid) && uid !== sanitizeId(params.organiserUid))
      ));
      const partnerUids = Array.from(new Set(
        partnersSnap.docs
          .map((d) => (d.data() as { ownerUid?: string }).ownerUid)
          .filter((uid): uid is string => Boolean(uid))
      ));

      const audiences: { uids: string[]; role: 'exhibitor' | 'partner'; route: string }[] = [
        { uids: exhibitorUids, role: 'exhibitor', route: 'exhibitor/announcements' },
        { uids: partnerUids, role: 'partner', route: 'partner/announcements' },
      ];
      for (const audience of audiences) {
        if (audience.uids.length === 0) continue;
        void emitPlatformEvent({
          eventType: 'announcement_published',
          eventKey: `announcement:${id}:${audience.role}`,
          category: 'announcements',
          priority: 'informational',
          title: params.title,
          description: params.body,
          actorUid: params.organiserUid,
          actorName: 'Exhibition organiser',
          recipientUids: audience.uids,
          role: audience.role,
          exhibitionId: sanitizeId(params.exhibitionId),
          entityType: 'announcement',
          entityId: id,
          destination: {
            role: audience.role,
            route: audience.route,
            tab: 'announcements',
            entityId: id,
            exhibitionId: sanitizeId(params.exhibitionId),
          },
        });
      }
    })().catch(() => {
      // Announcement delivery must not fail the publish action.
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function listAnnouncementsForExhibition(exhibitionId: string): Promise<Announcement[]> {
  try {
    const q = query(
      collection(db, 'announcements'),
      where('exhibitionId', '==', exhibitionId),
      limit(20)
    );
    const snap = await getDocs(q);
    return sortAnnouncements(snap.docs.map((d) => d.data() as Announcement));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

export async function updateAnnouncement(params: {
  announcement: Announcement;
  title: string;
  body: string;
  pinned?: boolean;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const id = sanitizeId(params.announcement.id);
  const path = `announcements/${id}`;
  try {
    await updateDoc(doc(db, 'announcements', id), {
      title: clamp(params.title, 120),
      body: clamp(params.body, 600),
      ...(params.pinned !== undefined ? { pinned: params.pinned } : {}),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: 'Updated announcement',
      targetType: 'exhibition',
      targetId: params.announcement.exhibitionId,
      details: `${clamp(params.title, 120)} · Announcement ID: ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleAnnouncementPin(params: {
  announcement: Announcement;
  pinned: boolean;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const id = sanitizeId(params.announcement.id);
  const path = `announcements/${id}`;
  try {
    await updateDoc(doc(db, 'announcements', id), {
      pinned: params.pinned,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: params.pinned ? 'Pinned announcement' : 'Unpinned announcement',
      targetType: 'exhibition',
      targetId: params.announcement.exhibitionId,
      details: `${params.announcement.title} · Announcement ID: ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnnouncement(params: {
  announcement: Announcement;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const id = sanitizeId(params.announcement.id);
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: 'Deleted announcement',
      targetType: 'exhibition',
      targetId: params.announcement.exhibitionId,
      details: `${params.announcement.title} · Announcement ID: ${id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAnnouncements(params: {
  exhibitionId?: string;
  exhibitionIds?: string[];
  isAdmin?: boolean;
  actorUid?: string;
  onData: (rows: Announcement[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser) {
    params.onData([]);
    return () => {};
  }

  let cancelled = false;
  const unsubs: Unsubscribe[] = [];
  const buckets = new Map<string, Announcement[]>();

  const reportListenerError = (error: unknown) => {
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType: OperationType.LIST,
      path: 'announcements',
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        isAnonymous: auth.currentUser?.isAnonymous,
      },
    };
    console.error('Announcements listener error:', JSON.stringify(errInfo));
    params.onError?.(error);
  };

  const emit = () => {
    if (cancelled) return;
    const byId = new Map<string, Announcement>();
    for (const list of buckets.values()) {
      for (const item of list) {
        if (item?.id) byId.set(item.id, item);
      }
    }
    const sorted = sortAnnouncements(Array.from(byId.values())).slice(0, 50);
    params.onData(sorted);
  };

  const attachExhibitionIds = (rawIds: string[]) => {
    if (cancelled) return;
    const uniqueIds = Array.from(
      new Set(rawIds.map((id) => id.trim()).filter((id) => id.length > 0))
    ).slice(0, 60);

    if (uniqueIds.length === 0) {
      params.onData([]);
      return;
    }

    // Firestore `in` queries support up to 30 equality values and satisfy
    // `resource.data.exhibitionId is string` statically in security rules.
    for (let i = 0; i < uniqueIds.length; i += 30) {
      const chunk = uniqueIds.slice(i, i + 30);
      const bucketKey = `chunk-${i}`;
      const q =
        chunk.length === 1
          ? query(
              collection(db, 'announcements'),
              where('exhibitionId', '==', chunk[0]),
              limit(25)
            )
          : query(
              collection(db, 'announcements'),
              where('exhibitionId', 'in', chunk),
              limit(25)
            );

      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            buckets.set(
              bucketKey,
              snap.docs.map((d) => d.data() as Announcement).filter((a) => Boolean(a?.id))
            );
            emit();
          },
          reportListenerError
        )
      );
    }
  };

  const directId = params.exhibitionId?.trim();
  if (directId) {
    attachExhibitionIds([directId]);
  } else if (params.exhibitionIds) {
    attachExhibitionIds(params.exhibitionIds);
  } else {
    void (async () => {
      try {
        if (params.isAdmin) {
          const all = await listAllExhibitionsForAdmin();
          attachExhibitionIds(all.map((ex) => ex.id));
        } else {
          const results = await Promise.allSettled([
            listPublicExhibitions(),
            params.actorUid ? listOrganiserExhibitions(params.actorUid) : Promise.resolve([]),
          ]);
          const ids: string[] = [];
          for (const result of results) {
            if (result.status === 'fulfilled') {
              for (const ex of result.value) {
                if (ex?.id) ids.push(ex.id);
              }
            }
          }
          attachExhibitionIds(ids);
        }
      } catch (error) {
        if (!cancelled) reportListenerError(error);
      }
    })();
  }

  return () => {
    cancelled = true;
    for (const unsub of unsubs) unsub();
  };
}

// ---------------------------------------------------------------------------
// Organiser Licence Batches (50 per batch, $5,000 gross, 80/20 split)
// ---------------------------------------------------------------------------
export function licenceQuote(count:number){
  const batches = Math.max(1, Math.min(20, Math.round(count)));
  const licenceQuantity = batches * 50;
  const grossAmount = licenceQuantity * 100;
  const kaptShareAmount = licenceQuantity * 80;
  const organiserShareAmount = licenceQuantity * 20;
  return {batches,licenceQuantity,grossAmount,kaptShareAmount,organiserShareAmount}
}
export async function purchaseLicenceBatch(params: {
  exhibition: Exhibition;
  organiserUid: string;
  organiserName: string;
  organiserEmail: string;
  batchCount: number;
}): Promise<string> {
  const {batches,licenceQuantity,grossAmount,kaptShareAmount,organiserShareAmount} = licenceQuote(params.batchCount);
  const id = sanitizeId(`batch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
  const paymentDeadline = minusOneDay(params.exhibition.startDate);

  try {
    await setDoc(doc(db, 'licenceBatches', id), {
      id,
      exhibitionId: params.exhibition.id,
      exhibitionName: clamp(params.exhibition.name, 140),
      organiserUid: sanitizeId(params.organiserUid),
      organiserName: clamp(params.organiserName, 120),
      batchCount: batches,
      licenceQuantity,
      assignedCount: 0,
      grossAmount,
      kaptShareAmount,
      organiserShareAmount,
      invoiceNumber,
      paymentStatus: 'Issued',
      paymentDeadline,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await logCentralEmail({
      senderIdentity: senderEmail('billing'),
      recipientEmail: params.organiserEmail || 'organiser@example.com',
      recipientName: params.organiserName,
      subject: `Licence invoice ${invoiceNumber} issued for ${params.exhibition.name}`,
      bodyPreview: `${formatPlural(licenceQuantity, 'exhibitor licence')} (${formatPlural(batches, 'batch')}). Gross ${formatMoney(grossAmount)} · ${getTenantProfile().name} payable ${formatMoney(kaptShareAmount)} · Organiser 20% share ${formatMoney(organiserShareAmount)}. Settlement due by ${formatDate(paymentDeadline)}.`,
      triggerEvent: 'Licence invoice issued',
      exhibitionName: params.exhibition.name,
      actorUid: params.organiserUid,
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `licenceBatches/${id}`);
  }
}

export async function listLicenceBatchesForOrganiser(organiserUid: string): Promise<LicenceBatch[]> {
  try {
    const q = query(
      collection(db, 'licenceBatches'),
      where('organiserUid', '==', organiserUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LicenceBatch).filter(record => record.organiserUid === organiserUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'licenceBatches');
  }
}

export function subscribeLicenceBatchesForOrganiser(params: {
  organiserUid: string;
  onData: (rows: LicenceBatch[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.organiserUid) {
    params.onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'licenceBatches'),
    where('organiserUid', '==', params.organiserUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as LicenceBatch)
        .filter((record) => record.organiserUid === params.organiserUid)
        .sort((a, b) => createdAtMillis(b.createdAt) - createdAtMillis(a.createdAt));
      params.onData(rows);
    },
    (error) => {
      console.error('Organiser licence batches listener error:', error);
      params.onError?.(error);
    }
  );
}

export async function listAllLicenceBatchesForAdmin(): Promise<LicenceBatch[]> {
  try {
    const q = collection(db, 'licenceBatches');
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LicenceBatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'licenceBatches');
  }
}

export async function updateLicenceBatchPaymentStatus(params: {
  batch: LicenceBatch;
  paymentStatus: InvoicePaymentStatus;
  actorUid: string;
  actorName: string;
  /** Operator-supplied justification, recorded in the audit trail. */
  reason?: string;
}): Promise<void> {
  const id = sanitizeId(params.batch.id);
  try {
    await updateDoc(doc(db, 'licenceBatches', id), {
      paymentStatus: params.paymentStatus,
      updatedAt: serverTimestamp(),
    });

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Invoice ${params.batch.invoiceNumber} marked ${params.paymentStatus}`,
      targetType: 'licenceBatch',
      targetId: id,
      details: `${params.batch.exhibitionName} · ${formatMoney(params.batch.kaptShareAmount)} ${getTenantProfile().name} share${
        params.reason ? ` · Reason: ${params.reason}` : ''
      }`,
    });

    if (params.paymentStatus === 'Paid') {
      await logCentralEmail({
        senderIdentity: senderEmail('billing'),
        recipientEmail: `organiser@${getTenantProfile().emailDomain}`,
        recipientName: params.batch.organiserName,
        subject: `Payment confirmed for ${params.batch.invoiceNumber}`,
        bodyPreview: `Payment for ${params.batch.licenceQuantity} exhibitor licences (${params.batch.exhibitionName}) has been reconciled.`,
        triggerEvent: 'Payment confirmation',
        exhibitionName: params.batch.exhibitionName,
        actorUid: params.actorUid,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `licenceBatches/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Organiser Exhibitor Invitations & CSV Bulk Import
// ---------------------------------------------------------------------------
export async function listInvitationsForOrganiser(organiserUid: string): Promise<Invitation[]> {
  try {
    const q = query(
      collection(db, 'invitations'),
      where('organiserUid', '==', organiserUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Invitation).filter(record => record.organiserUid === organiserUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'invitations');
  }
}

export function subscribeInvitationsForOrganiser(params: {
  organiserUid: string;
  onData: (rows: Invitation[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.organiserUid) {
    params.onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'invitations'),
    where('organiserUid', '==', params.organiserUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as Invitation)
        .filter((record) => record.organiserUid === params.organiserUid)
        .sort((a, b) => createdAtMillis(b.createdAt) - createdAtMillis(a.createdAt));
      params.onData(rows);
    },
    (error) => {
      console.error('Organiser invitations listener error:', error);
      params.onError?.(error);
    }
  );
}

export async function listPendingInvitationsForEmail(email: string): Promise<Invitation[]> {
  if (!email) return [];
  try {
    const q = query(
      collection(db, 'invitations'),
      where('contactEmail', '==', email.toLowerCase()),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Invitation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'invitations');
  }
}

async function commitInvitations(
  params: { exhibition: Exhibition; organiserUid: string; batches?: LicenceBatch[] },
  records: {id: string; [field: string]: unknown}[],
  notification: NotificationInput
) {
  const {exhibition, organiserUid, batches = []} = params
  const message=notificationRecord(notification)
  const plan = allocate(batches, organiserUid, exhibition.id, records.length)
  await runTransaction(db, async transaction => {
    const refs = [...plan.keys()].map(id => doc(db, 'licenceBatches', id))
    const latest = await Promise.all(refs.map(ref => transaction.get(ref)))
    const fresh = allocate(latest.map(s => ({...s.data(), id:s.id} as LicenceBatch)), organiserUid, exhibition.id, records.length)
    for (const ref of refs) {
      const count = plan.get(ref.id)!
      if (fresh.get(ref.id) !== count) throw new Error('Licence availability changed. Refresh before retrying.')
      transaction.update(ref, { assignedCount: increment(count), updatedAt: serverTimestamp() })
    }
    transaction.set(doc(db,'notifications',message.id),message)
    for (const record of records) transaction.set(doc(db,'invitations',record.id),record)
  })
}

export async function sendExhibitorInvitation(params: {
  exhibition: Exhibition;
  organiserUid: string;
  organiserName: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  standNumber: string;
  hall?: string;
  eventDate?: string;
  standFeeUsd?: number;
  invitationType?: 'Exhibitor' | 'Co-exhibitor';
  reminder?: boolean;
  notes?: string;
  attachmentName?: string;
  batches?: LicenceBatch[];
}): Promise<string> {
  const id = sanitizeId(`inv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const emailNorm = clamp(params.contactEmail.toLowerCase(), 120);
  const optional = {
    ...(params.hall?.trim() ? { hall: clamp(params.hall, 60) } : {}),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(params.eventDate ?? '') ? { eventDate: params.eventDate } : {}),
    ...(typeof params.standFeeUsd === 'number' && Number.isFinite(params.standFeeUsd) && params.standFeeUsd >= 0 && params.standFeeUsd <= 999999999.99
      ? { standFeeUsd: Math.round(params.standFeeUsd * 100) / 100 }
      : {}),
    ...(params.invitationType === 'Exhibitor' || params.invitationType === 'Co-exhibitor'
      ? { invitationType: params.invitationType }
      : {}),
    ...(params.reminder === true ? { reminder: true } : {}),
    ...(params.notes?.trim() ? { notes: clamp(params.notes, 240) } : {}),
    ...(params.attachmentName?.trim() ? { attachmentName: clamp(params.attachmentName, 120) } : {}),
  };

  try {
    await commitInvitations(params, [{
      id,
      exhibitionId: params.exhibition.id,
      exhibitionName: clamp(params.exhibition.name, 140),
      organiserUid: sanitizeId(params.organiserUid),
      organiserName: clamp(params.organiserName, 120),
      companyName: clamp(params.companyName, 120),
      contactName: clamp(params.contactName || 'Exhibitor Team', 80),
      contactEmail: emailNorm,
      standNumber: clamp(params.standNumber, 32),
      ...optional,
      status: 'sent',
      sentCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }], {
      senderIdentity: senderEmail('exhibitors'),
      recipientEmail: emailNorm,
      recipientName: params.contactName || params.companyName,
      subject: `You're invited to your ${params.exhibition.name} exhibitor workspace`,
      bodyPreview: `${params.organiserName} has invited ${params.companyName} (Stand ${params.standNumber || 'TBD'}) to prepare for ${params.exhibition.name} on ${getTenantProfile().name}.`,
      triggerEvent: 'Exhibitor invitation',
      exhibitionName: params.exhibition.name,
      actorUid: params.organiserUid,
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invitations/${id}`);
  }
}

export async function bulkImportInvitations(params: {
  exhibition: Exhibition;
  organiserUid: string;
  organiserName: string;
  rows: { companyName: string; contactName: string; contactEmail: string; standNumber: string }[];
  batches?: LicenceBatch[];
}): Promise<number> {
  const cappedRows = params.rows.slice(0, 25);
  if (cappedRows.length === 0) return 0;

  const records = [];
  for (let i = 0; i < cappedRows.length; i++) {
    const row = cappedRows[i];
    const id = sanitizeId(`inv-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`);
    records.push({
      id,
      exhibitionId: params.exhibition.id,
      exhibitionName: clamp(params.exhibition.name, 140),
      organiserUid: sanitizeId(params.organiserUid),
      organiserName: clamp(params.organiserName, 120),
      companyName: clamp(row.companyName, 120),
      contactName: clamp(row.contactName || 'Exhibitor Contact', 80),
      contactEmail: clamp(row.contactEmail.toLowerCase(), 120),
      standNumber: clamp(row.standNumber, 32),
      status: 'sent',
      sentCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await commitInvitations(params, records, {
      senderIdentity: senderEmail('exhibitors'),
      recipientEmail: cappedRows[0].contactEmail.toLowerCase(),
      recipientName: `${cappedRows.length} exhibitors`,
      subject: `Bulk invitation dispatch for ${params.exhibition.name}`,
      bodyPreview: `Dispatched ${cappedRows.length} exhibitor workspace invitations on behalf of ${params.organiserName}.`,
      triggerEvent: 'Bulk exhibitor invitation',
      exhibitionName: params.exhibition.name,
      actorUid: params.organiserUid,
    });

    return cappedRows.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'invitations');
  }
}

export async function recordInvitationReminder(
  invitation: Invitation,
  actor: { actorUid: string; actorName: string },
): Promise<void> {
  const path = 'invitations/' + invitation.id;
  const ref = doc(db, 'invitations', invitation.id);
  try {
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      const current = snapshot.data() as Invitation | undefined;
      if (!current || current.organiserUid !== actor.actorUid ||
        current.exhibitionId !== invitation.exhibitionId || current.status !== 'sent') {
        throw new Error('This invitation can no longer be reminded. Refresh the list and review its status.');
      }
      if (current.sentCount >= 100) throw new Error('This invitation has reached its reminder limit.');
      const count = current.sentCount + 1;
      const message = notificationRecord({
        senderIdentity: senderEmail('exhibitors'),
        recipientEmail: current.contactEmail,
        recipientName: current.contactName,
        subject: 'Reminder: Activate your ' + current.exhibitionName + ' exhibitor workspace',
        bodyPreview: 'Activate your exhibitor workspace for ' + current.exhibitionName + '.',
        triggerEvent: 'Exhibitor invitation reminder',
        exhibitionName: current.exhibitionName,
        actorUid: actor.actorUid,
      });
      const audit = newAuditEntry({
        ...actor,
        action: 'Invitation reminder recorded',
        targetType: 'invitation',
        targetId: invitation.id,
        details: 'Invitations · Recorded messages: ' + current.sentCount + ' → ' + count,
      });
      transaction.update(ref, { sentCount: count, updatedAt: serverTimestamp() });
      transaction.set(doc(db, 'notifications', message.id), message);
      transaction.set(audit.ref, audit.data);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeExhibitorInvitation(
  invitation: Invitation,
  actor: { actorUid: string; actorName: string },
): Promise<void> {
  const path = 'invitations/' + invitation.id;
  const ref = doc(db, 'invitations', invitation.id);
  try {
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(ref);
      const current = snapshot.data() as Invitation | undefined;
      if (
        !current ||
        current.organiserUid !== actor.actorUid ||
        current.exhibitionId !== invitation.exhibitionId ||
        current.status !== 'sent'
      ) {
        throw new Error('Only pending invitations can be revoked. Refresh the list to verify.');
      }
      const audit = newAuditEntry({
        ...actor,
        action: 'Revoked exhibitor invitation',
        targetType: 'invitation',
        targetId: invitation.id,
        details: `${current.companyName} (${current.contactEmail}) · ${current.exhibitionName}`,
      });
      transaction.update(ref, { status: 'revoked', updatedAt: serverTimestamp() });
      transaction.set(audit.ref, audit.data);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Exhibitor Plan Module: Tasks, Budget, Team, Documents, Notes
// ---------------------------------------------------------------------------
export async function listWorkspaceTasks(workspaceId: string): Promise<WorkspaceTask[]> {
  const path = `workspaces/${workspaceId}/tasks`;
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WorkspaceTask);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeWorkspaceTasks(params: {
  workspaceId: string;
  onData: (tasks: WorkspaceTask[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.workspaceId) {
    params.onData([]);
    return () => {};
  }
  const path = `workspaces/${params.workspaceId}/tasks`;
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as WorkspaceTask)
        .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
      params.onData(rows);
    },
    (error) => {
      console.error('Workspace tasks listener error:', error);
      params.onError?.(error);
    }
  );
}

type WorkspaceAuditActor = { actorUid: string; actorName: string };

function addChecklistAudit(
  batch: ReturnType<typeof writeBatch>,
  actor: WorkspaceAuditActor,
  workspaceId: string,
  taskId: string,
  action: string,
  detail = '',
) {
  const entry = newAuditEntry({
    ...actor,
    action,
    targetType: 'workspace',
    targetId: workspaceId,
    details: 'Checklist · Task ID: ' + taskId + detail,
  });
  batch.set(entry.ref, entry.data);
}

export async function createWorkspaceTasks(
  workspaceId: string,
  additions: Omit<WorkspaceTask, 'id' | 'createdAt' | 'updatedAt'>[],
  currentTasks: WorkspaceTask[],
  actor: WorkspaceAuditActor
): Promise<void> {
  if (!additions.length) return;
  const path = `workspaces/${workspaceId}/tasks`;
  try {
    const batch = writeBatch(db);
    for (const task of additions) {
      const id = sanitizeId(`tsk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
      batch.set(doc(db, path, id), {
        id,
        title: clamp(task.title, 160),
        category: clamp(task.category, 60),
        assignee: clamp(task.assignee, 80),
        dueDate: task.dueDate,
        priority: task.priority,
        completed: task.completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addChecklistAudit(batch, actor, workspaceId, id, 'Checklist task created');
    }
    const next = [...currentTasks, ...additions];
    batch.update(doc(db, 'workspaces', workspaceId), {
      readinessPercent: Math.round(next.filter(t => t.completed).length * 100 / next.length),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleWorkspaceTask(
  workspaceId: string,
  task: WorkspaceTask,
  allTasks: WorkspaceTask[],
  actor: WorkspaceAuditActor
): Promise<number> {
  const path = `workspaces/${workspaceId}/tasks/${task.id}`;
  const nextCompleted = !task.completed;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, path), {
      completed: nextCompleted,
      updatedAt: serverTimestamp(),
    });

    addChecklistAudit(batch, actor, workspaceId, task.id, 'Checklist task status changed',
      ' · Status: ' + (task.completed ? 'Complete → Open' : 'Open → Complete'));

    const updated = allTasks.map((t) =>
      t.id === task.id ? { ...t, completed: nextCompleted } : t
    );
    const pct = updated.length
      ? Math.round((updated.filter((t) => t.completed).length / updated.length) * 100)
      : 0;
    batch.update(doc(db, 'workspaces', workspaceId), {
      readinessPercent: pct,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return pct;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkspaceTask(
  workspaceId: string,
  taskId: string,
  allTasks: WorkspaceTask[],
  actor: WorkspaceAuditActor
): Promise<number> {
  const path = `workspaces/${workspaceId}/tasks/${taskId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, path));
    addChecklistAudit(batch, actor, workspaceId, taskId, 'Checklist task deleted');
    const remaining = allTasks.filter((t) => t.id !== taskId);
    const pct = remaining.length
      ? Math.round((remaining.filter((t) => t.completed).length / remaining.length) * 100)
      : 0;
    batch.update(doc(db, 'workspaces', workspaceId), {
      readinessPercent: pct,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return pct;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listWorkspaceExpenses(workspaceId: string): Promise<WorkspaceExpense[]> {
  const path = `workspaces/${workspaceId}/expenses`;
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WorkspaceExpense);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeWorkspaceExpenses(params: {
  workspaceId: string;
  onData: (expenses: WorkspaceExpense[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.workspaceId) {
    params.onData([]);
    return () => {};
  }
  const path = `workspaces/${params.workspaceId}/expenses`;
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as WorkspaceExpense);
      params.onData(rows);
    },
    (error) => {
      console.error('Workspace expenses listener error:', error);
      params.onError?.(error);
    }
  );
}

function addExpenseAudit(
  batch: ReturnType<typeof writeBatch>,
  actor: WorkspaceAuditActor,
  workspaceId: string,
  expenseId: string,
  action: string,
) {
  const entry = newAuditEntry({
    ...actor,
    action,
    targetType: 'workspace',
    targetId: workspaceId,
    details: 'Budget · Expense ID: ' + expenseId,
  });
  batch.set(entry.ref, entry.data);
}

export async function createWorkspaceExpense(
  workspaceId: string,
  expense: Omit<WorkspaceExpense, 'id' | 'createdAt' | 'updatedAt'>,
  actor: WorkspaceAuditActor
): Promise<void> {
  const id = sanitizeId(`exp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  const path = `workspaces/${workspaceId}/expenses`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, path, id), {
      id,
      title: clamp(expense.title, 140),
      category: expense.category,
      estimatedAmount: Math.max(0, Number(expense.estimatedAmount) || 0),
      committedAmount: Math.max(0, Number(expense.committedAmount) || 0),
      actualAmount: Math.max(0, Number(expense.actualAmount) || 0),
      source: expense.source,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    addExpenseAudit(batch, actor, workspaceId, id, 'Budget expense created');
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function updateWorkspaceExpense(
  workspaceId: string,
  expenseId: string,
  updates: {
    estimatedAmount?: number;
    committedAmount?: number;
    actualAmount?: number;
  },
  actor: WorkspaceAuditActor
): Promise<void> {
  const path = `workspaces/${workspaceId}/expenses/${expenseId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, path), {
      ...(updates.estimatedAmount !== undefined
        ? { estimatedAmount: Math.max(0, Number(updates.estimatedAmount) || 0) }
        : {}),
      ...(updates.committedAmount !== undefined
        ? { committedAmount: Math.max(0, Number(updates.committedAmount) || 0) }
        : {}),
      ...(updates.actualAmount !== undefined
        ? { actualAmount: Math.max(0, Number(updates.actualAmount) || 0) }
        : {}),
      updatedAt: serverTimestamp(),
    });
    addExpenseAudit(batch, actor, workspaceId, expenseId, 'Budget expense updated');
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkspaceExpense(workspaceId: string, expenseId: string, actor: WorkspaceAuditActor): Promise<void> {
  const path = `workspaces/${workspaceId}/expenses/${expenseId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, path));
    addExpenseAudit(batch, actor, workspaceId, expenseId, 'Budget expense removed');
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateWorkspacePlanningMeta(
  workspaceId: string,
  updates: { plannedBudget?: number; teamNotes?: string; standNumber?: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      ...(updates.plannedBudget !== undefined
        ? { plannedBudget: Math.max(0, Number(updates.plannedBudget) || 0) }
        : {}),
      ...(updates.teamNotes !== undefined
        ? { teamNotes: clamp(updates.teamNotes, 1500) }
        : {}),
      ...(updates.standNumber !== undefined
        ? { standNumber: clamp(updates.standNumber, 32) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}`);
  }
}

export async function listWorkspaceTeamMembers(workspaceId: string): Promise<WorkspaceTeamMember[]> {
  const path = `workspaces/${workspaceId}/teamMembers`;
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WorkspaceTeamMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function inviteWorkspaceTeamMember(params: {
  workspaceId: string;
  exhibitionName: string;
  companyName: string;
  name: string;
  email: string;
  roleTitle: string;
  actorUid: string;
}): Promise<void> {
  const id = sanitizeId(`mbr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  const path = `workspaces/${params.workspaceId}/teamMembers`;
  try {
    await setDoc(doc(db, path, id), {
      id,
      name: clamp(params.name, 80),
      email: clamp(params.email.toLowerCase(), 120),
      roleTitle: clamp(params.roleTitle, 80),
      status: 'invited',
      createdAt: serverTimestamp(),
    });

    await logCentralEmail({
      senderIdentity: senderEmail('exhibitors'),
      recipientEmail: params.email.toLowerCase(),
      recipientName: params.name,
      subject: `Join ${params.companyName}'s team for ${params.exhibitionName}`,
      bodyPreview: `You have been invited as ${params.roleTitle} inside ${params.companyName}'s ${getTenantProfile().name} exhibitor workspace (included in the company licence).`,
      triggerEvent: 'Team member invitation',
      exhibitionName: params.exhibitionName,
      actorUid: params.actorUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function listWorkspaceDocuments(workspaceId: string): Promise<WorkspaceDocument[]> {
  const path = `workspaces/${workspaceId}/documents`;
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WorkspaceDocument);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addWorkspaceDocument(
  workspaceId: string,
  docInput: Omit<WorkspaceDocument, 'id' | 'createdAt'>
): Promise<void> {
  const id = sanitizeId(`doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  const path = `workspaces/${workspaceId}/documents`;
  try {
    await setDoc(doc(db, path, id), {
      id,
      title: clamp(docInput.title, 140),
      category: docInput.category,
      referenceUrl: clamp(docInput.referenceUrl, 300),
      approvalStatus: docInput.approvalStatus,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
  }
}

export async function updateDocumentApprovalStatus(
  workspaceId: string,
  docId: string,
  approvalStatus: WorkspaceDocument['approvalStatus']
): Promise<void> {
  const path = `workspaces/${workspaceId}/documents/${docId}`;
  try {
    await updateDoc(doc(db, path), { approvalStatus });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
