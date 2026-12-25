import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  listAllExhibitionsForAdmin,
  listOrganiserExhibitions,
  listPublicExhibitions,
  type Exhibition,
} from '../firebase/kaptService';
import {
  subscribeAnnouncements,
  subscribeNotifications,
  type Announcement,
  type NotificationLog,
} from '../firebase/phase2Service';
import type { BellNotification } from '../components/ui/bell-badge';

export const NOTIFICATION_READ_EXPIRY_MS = 5 * 60 * 1000;

export interface NotificationTarget {
  nonce: number;
  exhibitionId?: string;
  announcementId?: string;
  entityId?: string;
  conversationId?: string;
  folderId?: string;
}

export interface SyncedAnnouncement extends Announcement {
  exhibitionName: string;
  createdAtMs?: number;
  readAt?: number;
  unread: boolean;
}

function toMillis(value: unknown): number | undefined {
  if (!value) return undefined;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  if (
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return undefined;
}

function persistJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage quota limits */
  }
}

export function useSyncedNotifications({
  authReady,
  userUid,
  userEmail,
  isAdmin,
  refreshNonce = 0,
}: {
  authReady: boolean;
  userUid?: string | null;
  userEmail?: string | null;
  isAdmin: boolean;
  refreshNonce?: number;
}) {
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [readTimes, setReadTimes] = useState<Record<string, number>>({});
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());

  // Load persisted read timestamps and dismissed IDs per user; migrate legacy ID arrays.
  useEffect(() => {
    if (!userUid) {
      setReadTimes({});
      setDismissedIds([]);
      setNotifications([]);
      setAnnouncements([]);
      setExhibitions([]);
      return;
    }
    try {
      const current = Date.now();
      const rawDismissed = localStorage.getItem(`kapt.dismissedNotifications.${userUid}`);
      const parsedDismissed = rawDismissed ? JSON.parse(rawDismissed) : [];
      const dismissedSet = new Set<string>(
        Array.isArray(parsedDismissed)
          ? parsedDismissed.filter((id): id is string => typeof id === 'string')
          : []
      );

      const rawTimes = localStorage.getItem(`kapt.readNotificationTimes.${userUid}`);
      const parsedTimes = rawTimes ? JSON.parse(rawTimes) : null;
      const nextTimes: Record<string, number> = {};
      if (parsedTimes && typeof parsedTimes === 'object' && !Array.isArray(parsedTimes)) {
        for (const [id, ts] of Object.entries(parsedTimes)) {
          if (typeof ts !== 'number' || Number.isNaN(ts)) continue;
          if (current - ts >= NOTIFICATION_READ_EXPIRY_MS) {
            dismissedSet.add(id);
          } else if (!dismissedSet.has(id)) {
            nextTimes[id] = ts;
          }
        }
      }

      const rawLegacyRead = localStorage.getItem(`kapt.readNotifications.${userUid}`);
      if (rawLegacyRead) {
        const parsedLegacy = JSON.parse(rawLegacyRead);
        if (Array.isArray(parsedLegacy)) {
          for (const id of parsedLegacy) {
            if (typeof id === 'string' && !dismissedSet.has(id) && !(id in nextTimes)) {
              nextTimes[id] = current;
            }
          }
        }
        try {
          localStorage.removeItem(`kapt.readNotifications.${userUid}`);
        } catch {
          /* ignore */
        }
      }

      const nextDismissed = Array.from(dismissedSet).slice(-300);
      setReadTimes(nextTimes);
      setDismissedIds(nextDismissed);
      setNow(current);
      persistJson(`kapt.readNotificationTimes.${userUid}`, nextTimes);
      persistJson(`kapt.dismissedNotifications.${userUid}`, nextDismissed);
    } catch {
      setReadTimes({});
      setDismissedIds([]);
    }
  }, [userUid]);

  // Keep notifications and announcements live-synced with Firestore.
  useEffect(() => {
    if (!authReady || !userUid) return;
    let active = true;

    const unsubscribeNotifications = subscribeNotifications({
      isAdmin,
      actorUid: userUid,
      recipientEmail: userEmail,
      onData: setNotifications,
    });
    const unsubscribeAnnouncements = subscribeAnnouncements({
      isAdmin,
      actorUid: userUid,
      onData: setAnnouncements,
    });

    const loadExhibitions = async () => {
      try {
        if (isAdmin) {
          const all = await listAllExhibitionsForAdmin();
          if (active) setExhibitions(all);
        } else {
          const results = await Promise.allSettled([
            listPublicExhibitions(),
            listOrganiserExhibitions(userUid),
          ]);
          const byId = new Map<string, Exhibition>();
          for (const result of results) {
            if (result.status === 'fulfilled') {
              for (const ex of result.value) {
                if (ex?.id) byId.set(ex.id, ex);
              }
            }
          }
          if (active) setExhibitions(Array.from(byId.values()));
        }
      } catch {
        /* ignore lookup failure; notifications still render without exhibition labels */
      }
    };
    void loadExhibitions();

    return () => {
      active = false;
      unsubscribeNotifications();
      unsubscribeAnnouncements();
    };
  }, [authReady, userUid, userEmail, isAdmin, refreshNonce]);

  // Precisely schedule auto-removal right when the earliest read notification hits 5 minutes.
  useEffect(() => {
    if (!userUid) return;
    const entries = Object.entries(readTimes);
    if (entries.length === 0) return;

    const sweep = () => {
      const current = Date.now();
      setNow(current);
      const expiredIds: string[] = [];
      for (const [id, ts] of Object.entries(readTimes)) {
        if (current - ts >= NOTIFICATION_READ_EXPIRY_MS) expiredIds.push(id);
      }
      if (expiredIds.length === 0) return;
      const expiredSet = new Set(expiredIds);
      setReadTimes((prev) => {
        const next: Record<string, number> = {};
        for (const [id, ts] of Object.entries(prev)) {
          if (!expiredSet.has(id)) next[id] = ts;
        }
        persistJson(`kapt.readNotificationTimes.${userUid}`, next);
        return next;
      });
      setDismissedIds((prev) => {
        const next = Array.from(new Set([...prev, ...expiredIds])).slice(-300);
        persistJson(`kapt.dismissedNotifications.${userUid}`, next);
        return next;
      });
    };

    const earliestExpiryAt = Math.min(...entries.map(([, ts]) => ts + NOTIFICATION_READ_EXPIRY_MS));
    const msUntilNextExpiry = Math.max(0, earliestExpiryAt - Date.now());
    const exactTimer = window.setTimeout(sweep, msUntilNextExpiry);
    const tickTimer = window.setInterval(() => setNow(Date.now()), 15_000);

    return () => {
      window.clearTimeout(exactTimer);
      window.clearInterval(tickTimer);
    };
  }, [userUid, readTimes]);

  const markRead = useCallback(
    (ids: string[]) => {
      if (!userUid || ids.length === 0) return;
      const current = Date.now();
      setNow(current);
      setReadTimes((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const id of ids) {
          if (!(id in next)) {
            next[id] = current;
            changed = true;
          }
        }
        if (!changed) return prev;
        persistJson(`kapt.readNotificationTimes.${userUid}`, next);
        return next;
      });
    },
    [userUid]
  );

  const toggleRead = useCallback(
    (item: BellNotification) => {
      if (!userUid) return;
      const id = String(item.id);
      const current = Date.now();
      setNow(current);
      const wasDismissed = dismissedIds.includes(id);
      if (wasDismissed) {
        setDismissedIds((prev) => {
          const next = prev.filter((entry) => entry !== id);
          persistJson(`kapt.dismissedNotifications.${userUid}`, next);
          return next;
        });
      }
      setReadTimes((prev) => {
        const next = { ...prev };
        if (id in next || wasDismissed) {
          delete next[id];
        } else {
          next[id] = current;
        }
        persistJson(`kapt.readNotificationTimes.${userUid}`, next);
        return next;
      });
    },
    [userUid, dismissedIds]
  );

  const dismiss = useCallback(
    (ids: Array<string | number>) => {
      if (!userUid || ids.length === 0) return;
      const strIds = ids.map(String);
      const removeSet = new Set(strIds);
      setReadTimes((prev) => {
        const next: Record<string, number> = {};
        let changed = false;
        for (const [id, ts] of Object.entries(prev)) {
          if (removeSet.has(id)) {
            changed = true;
          } else {
            next[id] = ts;
          }
        }
        if (changed) persistJson(`kapt.readNotificationTimes.${userUid}`, next);
        return changed ? next : prev;
      });
      setDismissedIds((prev) => {
        const next = Array.from(new Set([...prev, ...strIds])).slice(-300);
        persistJson(`kapt.dismissedNotifications.${userUid}`, next);
        return next;
      });
    },
    [userUid]
  );

  const markAnnouncementsRead = useCallback(
    (announcementIds: string[]) => {
      markRead(announcementIds.map((id) => `ann:${id}`));
    },
    [markRead]
  );

  const toggleAnnouncementRead = useCallback(
    (announcementId: string) => {
      if (!userUid) return;
      const key = `ann:${announcementId}`;
      const isCurrentlyRead = key in readTimes || dismissedIds.includes(key);
      const current = Date.now();
      setNow(current);

      if (isCurrentlyRead) {
        if (dismissedIds.includes(key)) {
          setDismissedIds((prev) => {
            const next = prev.filter((entry) => entry !== key);
            persistJson(`kapt.dismissedNotifications.${userUid}`, next);
            return next;
          });
        }
        setReadTimes((prev) => {
          if (!(key in prev)) return prev;
          const next = { ...prev };
          delete next[key];
          persistJson(`kapt.readNotificationTimes.${userUid}`, next);
          return next;
        });
      } else {
        setReadTimes((prev) => {
          const next = { ...prev, [key]: current };
          persistJson(`kapt.readNotificationTimes.${userUid}`, next);
          return next;
        });
      }
    },
    [userUid, readTimes, dismissedIds]
  );

  const { exhibitionNameById, exhibitionIdByName, availableExhibitions } = useMemo(() => {
    const byId = new Map<string, string>();
    const byName = new Map<string, string>();
    const list: { id: string; name: string }[] = [];
    for (const ex of exhibitions) {
      if (ex?.id && ex?.name) {
        byId.set(ex.id, ex.name);
        byName.set(ex.name.trim().toLowerCase(), ex.id);
        list.push({ id: ex.id, name: ex.name });
      }
    }
    list.sort((a, b) => a.name.localeCompare(b.name));
    return {
      exhibitionNameById: byId,
      exhibitionIdByName: byName,
      availableExhibitions: list,
    };
  }, [exhibitions]);

  const syncedAnnouncements: SyncedAnnouncement[] = useMemo(() => {
    const dismissedSet = new Set(dismissedIds);
    return announcements
      .map((a) => {
        const key = `ann:${a.id}`;
        const readAt = readTimes[key];
        const unread = readAt === undefined && !dismissedSet.has(key);
        return {
          ...a,
          exhibitionName: exhibitionNameById.get(a.exhibitionId) || 'Exhibition update',
          createdAtMs: toMillis(a.createdAt),
          readAt,
          unread,
        };
      })
      .sort((a, b) => {
        const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        if (pinDiff !== 0) return pinDiff;
        return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
      });
  }, [announcements, exhibitionNameById, readTimes, dismissedIds]);

  const unreadAnnouncementsCount = useMemo(
    () => syncedAnnouncements.filter((a) => a.unread).length,
    [syncedAnnouncements]
  );

  const markAllAnnouncementsRead = useCallback(
    (announcementIds?: string[]) => {
      const targetIds = announcementIds ?? syncedAnnouncements.filter((a) => a.unread).map((a) => a.id);
      if (targetIds.length > 0) {
        markAnnouncementsRead(targetIds);
      }
    },
    [syncedAnnouncements, markAnnouncementsRead]
  );

  const bellItems: BellNotification[] = useMemo(() => {
    const dismissedSet = new Set(dismissedIds);

    const mappedNotifications: BellNotification[] = notifications.map((n) => {
      const readAt = readTimes[n.id];
      const matchedExhibitionId = n.exhibitionName
        ? exhibitionIdByName.get(n.exhibitionName.trim().toLowerCase())
        : undefined;
      return {
        id: n.id,
        who: n.recipientName || n.senderIdentity || 'KAPT',
        what: n.subject || n.bodyPreview || n.triggerEvent,
        meta: [n.exhibitionName, n.status].filter(Boolean).join(' · ') || undefined,
        unread: readAt === undefined,
        readAt,
        createdAt: toMillis(n.createdAt),
        source: 'notification' as const,
        triggerEvent: n.triggerEvent,
        rawTarget: n.bodyPreview,
        exhibitionId: matchedExhibitionId,
        exhibitionName: n.exhibitionName,
      };
    });

    const mappedAnnouncements: BellNotification[] = announcements.map((a) => {
      const id = `ann:${a.id}`;
      const readAt = readTimes[id];
      const exName = exhibitionNameById.get(a.exhibitionId);
      const preview = a.body ? a.body.slice(0, 72) : undefined;
      return {
        id,
        who: 'Announcement',
        what: a.title,
        meta: [exName, preview].filter(Boolean).join(' · ') || undefined,
        unread: readAt === undefined,
        readAt,
        createdAt: toMillis(a.createdAt),
        source: 'announcement' as const,
        triggerEvent: 'Announcement',
        rawTarget: a.body,
        exhibitionId: a.exhibitionId,
        exhibitionName: exName,
        announcementId: a.id,
      };
    });

    return [...mappedNotifications, ...mappedAnnouncements]
      .filter((item) => {
        const id = String(item.id);
        if (dismissedSet.has(id)) return false;
        if (item.readAt !== undefined && now - item.readAt >= NOTIFICATION_READ_EXPIRY_MS) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  }, [notifications, announcements, exhibitionNameById, exhibitionIdByName, readTimes, dismissedIds, now]);

  return {
    bellItems,
    syncedAnnouncements,
    availableExhibitions,
    unreadAnnouncementsCount,
    markRead,
    toggleRead,
    dismiss,
    markAnnouncementsRead,
    toggleAnnouncementRead,
    markAllAnnouncementsRead,
    autoRemoveMs: NOTIFICATION_READ_EXPIRY_MS,
  };
}
