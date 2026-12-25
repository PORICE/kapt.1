import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';

export type NotificationCategory =
  | 'messages'
  | 'projects'
  | 'leads'
  | 'payments'
  | 'appointments'
  | 'announcements'
  | 'support'
  | 'reports'
  | 'orders'
  | 'system';

export type NotificationPriority = 'informational' | 'action_required' | 'urgent';
export type NotificationActionStatus = 'none' | 'pending' | 'resolved';
export type NotificationRole = 'exhibitor' | 'organiser' | 'partner' | 'super_admin' | 'sales' | 'care' | 'visitor';

export interface NotificationDestination {
  /** Dashboard the notification belongs to when a user holds multiple roles. */
  role?: NotificationRole;
  /** Hash route without the leading '#', e.g. `exhibitor/leads`. */
  route: string;
  tab?: string;
  entityId?: string;
  exhibitionId?: string;
  folderId?: string;
  conversationId?: string;
  /** Shown when the linked record is no longer available. */
  explanation?: string;
}

export interface NotificationEvent {
  id: string;
  eventKey: string;
  eventType: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  description: string;
  senderUid: string;
  senderName: string;
  role: NotificationRole;
  exhibitionId?: string;
  exhibitionName?: string;
  entityType?: string;
  entityId?: string;
  destination: NotificationDestination;
  actionStatus: NotificationActionStatus;
  recipientUids: string[];
  createdAt?: unknown;
}

export interface PlatformNotification extends Omit<NotificationEvent, 'recipientUids' | 'senderUid' | 'senderName'> {
  recipientUid: string;
  eventId: string;
  senderUid: string;
  senderName: string;
  read: boolean;
  archived: boolean;
  muted: boolean;
  readAt?: unknown;
  archivedAt?: unknown;
  resolvedAt?: unknown;
  createdAtMs?: number;
}

export interface NotificationChannelPreferences {
  inApp: boolean;
  email: boolean;
  push: boolean;
}

export interface NotificationPreferences {
  uid: string;
  channels: NotificationChannelPreferences;
  categories: Record<NotificationCategory, boolean>;
  quietHours: { enabled: boolean; start: string; end: string };
  mutedConversations: string[];
  updatedAt?: unknown;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  uid: '',
  channels: { inApp: true, email: true, push: false },
  categories: {
    messages: true,
    projects: true,
    leads: true,
    payments: true,
    appointments: true,
    announcements: true,
    support: true,
    reports: true,
    orders: true,
    system: true,
  },
  quietHours: { enabled: false, start: '22:00', end: '07:00' },
  mutedConversations: [],
};

const MANDATORY_CATEGORIES: NotificationCategory[] = ['announcements', 'system', 'support'];

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
}

function clamp(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function toMillis(value: unknown): number {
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

function isDuplicateFailure(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  return code === 'permission-denied' || code === 'already-exists';
}

export interface EmitPlatformEventParams {
  eventType: string;
  category: NotificationCategory;
  title: string;
  description: string;
  actorUid: string;
  actorName?: string;
  recipientUids: string[];
  role: NotificationRole;
  /** Stable key identifying the underlying activity; prevents duplicate notifications. */
  eventKey?: string;
  priority?: NotificationPriority;
  exhibitionId?: string;
  exhibitionName?: string;
  entityType?: string;
  entityId?: string;
  destination: NotificationDestination;
  actionStatus?: NotificationActionStatus;
}

/**
 * Writes one immutable event shared by all recipients. Each recipient materialises
 * their own inbox document from this event, so read/archived state stays private
 * and synchronises across their devices.
 */
export async function emitPlatformEvent(params: EmitPlatformEventParams): Promise<string | null> {
  const actorUid = sanitizeId(params.actorUid);
  const recipients = Array.from(
    new Set(params.recipientUids.map(sanitizeId).filter((uid) => uid.length > 0))
  ).slice(0, 50);
  if (!actorUid || recipients.length === 0) return null;

  const dayBucket = new Date().toISOString().slice(0, 10);
  const rawKey = `${params.eventKey || `${params.eventType}:${params.entityId || ''}:${actorUid}`}:${dayBucket}`;
  const eventKey = sanitizeId(rawKey).slice(0, 110);
  const id = sanitizeId(`evt-${eventKey}`);
  const ref = doc(db, 'notificationEvents', id);

  const record: Omit<NotificationEvent, 'createdAt'> & { createdAt: ReturnType<typeof serverTimestamp> } = {
    id,
    eventKey,
    eventType: clamp(params.eventType, 80),
    category: params.category,
    priority: params.priority ?? 'informational',
    title: clamp(params.title, 160),
    description: clamp(params.description, 600),
    senderUid: actorUid,
    senderName: clamp(params.actorName || 'KAPT', 100),
    role: params.role,
    ...(params.exhibitionId ? { exhibitionId: sanitizeId(params.exhibitionId) } : {}),
    ...(params.exhibitionName ? { exhibitionName: clamp(params.exhibitionName, 140) } : {}),
    ...(params.entityType ? { entityType: clamp(params.entityType, 60) } : {}),
    ...(params.entityId ? { entityId: sanitizeId(params.entityId) } : {}),
    destination: params.destination,
    actionStatus: params.actionStatus ?? 'none',
    recipientUids: recipients,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, record);
    return id;
  } catch (error) {
    if (isDuplicateFailure(error)) {
      const existing = await getDoc(ref);
      return existing.exists() ? id : null;
    }
    if (import.meta.env.DEV) {
      console.warn('Platform notification event could not be recorded:', error);
    }
    return null;
  }
}

export function isQuietHours(quietHours: NotificationPreferences['quietHours']): boolean {
  if (!quietHours.enabled) return false;
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const parse = (value: string) => {
    const [h, m] = value.split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : 0;
  };
  const start = parse(quietHours.start);
  const end = parse(quietHours.end);
  return start <= end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

function personalDocId(recipientUid: string, eventId: string): string {
  return sanitizeId(`${recipientUid}__${eventId}`);
}

function shouldDeliverInApp(event: NotificationEvent, prefs: NotificationPreferences): boolean {
  if (event.priority === 'urgent' || MANDATORY_CATEGORIES.includes(event.category)) return true;
  if (!prefs.channels.inApp) return false;
  return prefs.categories[event.category] !== false;
}

/**
 * Subscribes to a user's private notification inbox and materialises any new
 * events addressed to them. Returns both the live inbox and the raw events for
 * the notification centre's cross-role context.
 */
export function subscribePlatformNotifications(params: {
  uid: string;
  role: NotificationRole;
  onData: (rows: PlatformNotification[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  const uid = sanitizeId(params.uid);
  if (!uid) {
    params.onData([]);
    return () => {};
  }

  let cancelled = false;
  let preferences = DEFAULT_NOTIFICATION_PREFERENCES;
  let knownEventIds = new Set<string>();
  let inbox: PlatformNotification[] = [];
  let events: NotificationEvent[] = [];

  const emit = () => {
    if (cancelled) return;
    const byId = new Map<string, PlatformNotification>();
    for (const item of inbox) if (item?.id) byId.set(item.id, item);
    for (const event of events) {
      if (byId.has(personalDocId(uid, event.id))) continue;
      if (!shouldDeliverInApp(event, preferences)) continue;
      const muted = Boolean(
        isQuietHours(preferences.quietHours) &&
          event.priority !== 'urgent' &&
          !MANDATORY_CATEGORIES.includes(event.category)
      );
      byId.set(personalDocId(uid, event.id), {
        id: personalDocId(uid, event.id),
        recipientUid: uid,
        eventId: event.id,
        eventKey: event.eventKey,
        eventType: event.eventType,
        category: event.category,
        priority: event.priority,
        title: event.title,
        description: event.description,
        senderUid: event.senderUid,
        senderName: event.senderName,
        role: event.role,
        ...(event.exhibitionId ? { exhibitionId: event.exhibitionId } : {}),
        ...(event.exhibitionName ? { exhibitionName: event.exhibitionName } : {}),
        ...(event.entityType ? { entityType: event.entityType } : {}),
        ...(event.entityId ? { entityId: event.entityId } : {}),
        destination: event.destination,
        actionStatus: event.actionStatus,
        read: false,
        archived: false,
        muted,
        createdAtMs: toMillis(event.createdAt),
      });
    }
    const merged = Array.from(byId.values())
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))
      .slice(0, 200);
    params.onData(merged);
  };

  const unsubscribePrefs = onSnapshot(
    doc(db, 'notificationPreferences', uid),
    (snap) => {
      if (cancelled) return;
      preferences = snap.exists()
        ? { ...DEFAULT_NOTIFICATION_PREFERENCES, ...(snap.data() as Partial<NotificationPreferences>), uid }
        : { ...DEFAULT_NOTIFICATION_PREFERENCES, uid };
      emit();
    },
    (error) => params.onError?.(error)
  );

  const unsubscribeInbox = onSnapshot(
    query(collection(db, 'userNotifications'), where('recipientUid', '==', uid)),
    (snap) => {
      if (cancelled) return;
      inbox = snap.docs.map((d) => {
        const data = d.data() as PlatformNotification;
        return { ...data, createdAtMs: toMillis(data.createdAt) || data.createdAtMs };
      });
      knownEventIds = new Set(inbox.map((item) => item.eventId));
      emit();
    },
    (error) => params.onError?.(error)
  );

  const unsubscribeEvents = onSnapshot(
    query(collection(db, 'notificationEvents'), where('recipientUids', 'array-contains', uid)),
    (snap) => {
      if (cancelled) return;
      events = snap.docs.map((d) => {
        const data = d.data() as NotificationEvent;
        return { ...data, createdAt: data.createdAt ?? null };
      });
      for (const event of events) {
        if (knownEventIds.has(event.id)) continue;
        if (!shouldDeliverInApp(event, preferences)) continue;
        const muted = Boolean(
          isQuietHours(preferences.quietHours) &&
            event.priority !== 'urgent' &&
            !MANDATORY_CATEGORIES.includes(event.category)
        );
        const docId = personalDocId(uid, event.id);
        const payload = {
          id: docId,
          recipientUid: uid,
          eventId: event.id,
          eventKey: event.eventKey,
          eventType: event.eventType,
          category: event.category,
          priority: event.priority,
          title: event.title,
          description: event.description,
          senderUid: event.senderUid,
          senderName: event.senderName,
          role: event.role,
          ...(event.exhibitionId ? { exhibitionId: event.exhibitionId } : {}),
          ...(event.exhibitionName ? { exhibitionName: event.exhibitionName } : {}),
          ...(event.entityType ? { entityType: event.entityType } : {}),
          ...(event.entityId ? { entityId: event.entityId } : {}),
          destination: event.destination,
          actionStatus: event.actionStatus,
          read: false,
          archived: false,
          muted,
          createdAt: event.createdAt ?? serverTimestamp(),
        };
        void setDoc(doc(db, 'userNotifications', docId), payload).catch((error) => {
          if (!isDuplicateFailure(error) && import.meta.env.DEV) {
            console.warn('Could not materialise notification:', error);
          }
        });
      }
      emit();
    },
    (error) => params.onError?.(error)
  );

  return () => {
    cancelled = true;
    unsubscribePrefs();
    unsubscribeInbox();
    unsubscribeEvents();
  };
}

export async function markPlatformNotificationsRead(ids: string[]): Promise<void> {
  const valid = ids.map(sanitizeId).filter(Boolean);
  if (valid.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of valid) {
      batch.update(doc(db, 'userNotifications', id), { read: true, readAt: serverTimestamp() });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'userNotifications');
  }
}

export async function markAllPlatformNotificationsRead(ids: string[]): Promise<void> {
  // Only flips `read`; unresolved `actionStatus: 'pending'` stays visible.
  for (let i = 0; i < ids.length; i += 400) {
    await markPlatformNotificationsRead(ids.slice(i, i + 400));
  }
}

export async function setPlatformNotificationArchived(id: string, archived: boolean): Promise<void> {
  const cleanId = sanitizeId(id);
  if (!cleanId) return;
  try {
    await updateDoc(doc(db, 'userNotifications', cleanId), {
      archived,
      archivedAt: archived ? serverTimestamp() : null,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userNotifications/${cleanId}`);
  }
}

export async function resolvePlatformNotificationAction(id: string, resolved: boolean): Promise<void> {
  const cleanId = sanitizeId(id);
  if (!cleanId) return;
  try {
    await updateDoc(doc(db, 'userNotifications', cleanId), {
      actionStatus: resolved ? 'resolved' : 'pending',
      resolvedAt: resolved ? serverTimestamp() : null,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userNotifications/${cleanId}`);
  }
}

export async function listNotificationPreferences(uid: string): Promise<NotificationPreferences> {
  const cleanUid = sanitizeId(uid);
  try {
    const snap = await getDoc(doc(db, 'notificationPreferences', cleanUid));
    return snap.exists()
      ? { ...DEFAULT_NOTIFICATION_PREFERENCES, ...(snap.data() as Partial<NotificationPreferences>), uid: cleanUid }
      : { ...DEFAULT_NOTIFICATION_PREFERENCES, uid: cleanUid };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `notificationPreferences/${cleanUid}`);
  }
}

export async function saveNotificationPreferences(preferences: NotificationPreferences): Promise<void> {
  const cleanUid = sanitizeId(preferences.uid);
  if (!cleanUid) return;
  try {
    await setDoc(doc(db, 'notificationPreferences', cleanUid), {
      uid: cleanUid,
      channels: preferences.channels,
      categories: preferences.categories,
      quietHours: preferences.quietHours,
      mutedConversations: preferences.mutedConversations.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `notificationPreferences/${cleanUid}`);
  }
}

export async function toggleMutedConversation(uid: string, conversationId: string, muted: boolean): Promise<void> {
  const current = await listNotificationPreferences(uid);
  const next = new Set(current.mutedConversations);
  if (muted) next.add(conversationId);
  else next.delete(conversationId);
  await saveNotificationPreferences({ ...current, mutedConversations: Array.from(next) });
}

export async function listNotificationHistory(uid: string, limit = 100): Promise<PlatformNotification[]> {
  const q = query(collection(db, 'userNotifications'), where('recipientUid', '==', sanitizeId(uid)));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => {
      const data = d.data() as PlatformNotification;
      return { ...data, createdAtMs: toMillis(data.createdAt) || data.createdAtMs };
    })
    .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))
    .slice(0, limit);
}
