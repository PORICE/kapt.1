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
import { getTenantProfile } from '../tenant/tenantProfile';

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
  role,
  isAdmin,
  refreshNonce = 0,
}: {
  authReady: boolean;
  userUid?: string | null;
  role?: string;
  userEmail?: string | null;
  isAdmin: boolean;
  refreshNonce?: number;
}) {
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [readTimes, setReadTimes] = useState<Record<string, number>>({});
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const scope = role ? userUid + '.' + role : userUid;
  const [loadedScope, setLoadedScope] = useState<string | null>();

  // Load persisted read timestamps and dismissed IDs per user; migrate legacy ID arrays.
  useEffect(() => {
    setLoadedScope(scope);
    setAnnouncements([]);
    setNotifications([]);
    setExhibitions([]);
    if (!userUid) {
      setReadTimes({});
      setDismissedIds([]);
      return;
    }
    try {
      const current = Date.now();
      const rawDismissed = localStorage.getItem(`kapt.dismissedNotifications.${scope}`) ?? localStorage.getItem(`kapt.dismissedNotifications.${userUid}`);
      const parsedDismissed = rawDismissed ? JSON.parse(rawDismissed) : [];
      const dismissedSet = new Set<string>(
        Array.isArray(parsedDismissed)
          ? parsedDismissed.filter((id): id is string => typeof id === 'string')
          : []
      );

      const rawTimes = localStorage.getItem(`kapt.readNotificationTimes.${scope}`) ?? localStorage.getItem(`kapt.readNotificationTimes.${userUid}`);
      const parsedTimes = rawTimes ? JSON.parse(rawTimes) : null;
      const nextTimes: Record<string, number> = {};
      if (parsedTimes && typeof parsedTimes === 'object' && !Array.isArray(parsedTimes)) {
        for (const [id, ts] of Object.entries(parsedTimes)) {
          if (typeof ts !== 'number' || Number.isNaN(ts)) continue;
          if (!dismissedSet.has(id)) {
            nextTimes[id] = ts;
          }
        }
      }

      const rawLegacyRead = rawTimes ? null : localStorage.getItem(`kapt.readNotifications.${userUid}`);
      if (rawLegacyRead) {
        const parsedLegacy = JSON.parse(rawLegacyRead);
        if (Array.isArray(parsedLegacy)) {
          for (const id of parsedLegacy) {
            if (typeof id === 'string' && !dismissedSet.has(id) && !(id in nextTimes)) {
              nextTimes[id] = current;
            }
          }
        }
      }

      const nextDismissed = Array.from(dismissedSet).slice(-300);
      setReadTimes(nextTimes);
      setDismissedIds(nextDismissed);
      persistJson(`kapt.readNotificationTimes.${scope}`, nextTimes);
      persistJson(`kapt.dismissedNotifications.${scope}`, nextDismissed);
    } catch {
      setReadTimes({});
      setDismissedIds([]);
    }
  }, [userUid, scope]);

  // Keep notifications and announcements live-synced with Firestore.
  useEffect(() => {
    if (!authReady || !userUid) return;
    let active = true;

    const unsubscribeNotifications = subscribeNotifications({
      isAdmin,
      actorUid: userUid,
      recipientEmail: userEmail,
      onData: rows => { if (active) setNotifications(rows); },
    });
    const unsubscribeAnnouncements = subscribeAnnouncements({
      isAdmin,
      actorUid: userUid,
      onData: rows => { if (active) setAnnouncements(rows); },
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
  }, [authReady, userUid, userEmail, isAdmin, refreshNonce, scope]);

  // Reading preserves history. Only explicit dismissals hide legacy items.
  const markRead = useCallback(
    (ids: string[]) => {
      if (!userUid || ids.length === 0) return;
      const current = Date.now();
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
        persistJson(`kapt.readNotificationTimes.${scope}`, next);
        return next;
      });
    },
    [userUid, scope]
  );

  const toggleRead = useCallback(
    (item: BellNotification) => {
      if (!userUid) return;
      const id = String(item.id);
      const current = Date.now();
      const wasDismissed = dismissedIds.includes(id);
      if (wasDismissed) {
        setDismissedIds((prev) => {
          const next = prev.filter((entry) => entry !== id);
          persistJson(`kapt.dismissedNotifications.${scope}`, next);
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
        persistJson(`kapt.readNotificationTimes.${scope}`, next);
        return next;
      });
    },
    [userUid, scope, dismissedIds]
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
        if (changed) persistJson(`kapt.readNotificationTimes.${scope}`, next);
        return changed ? next : prev;
      });
      setDismissedIds((prev) => {
        const next = Array.from(new Set([...prev, ...strIds])).slice(-300);
        persistJson(`kapt.dismissedNotifications.${scope}`, next);
        return next;
      });
    },
    [userUid, scope]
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

      if (isCurrentlyRead) {
        if (dismissedIds.includes(key)) {
          setDismissedIds((prev) => {
            const next = prev.filter((entry) => entry !== key);
            persistJson(`kapt.dismissedNotifications.${scope}`, next);
            return next;
          });
        }
        setReadTimes((prev) => {
          if (!(key in prev)) return prev;
          const next = { ...prev };
          delete next[key];
          persistJson(`kapt.readNotificationTimes.${scope}`, next);
          return next;
        });
      } else {
        setReadTimes((prev) => {
          const next = { ...prev, [key]: current };
          persistJson(`kapt.readNotificationTimes.${scope}`, next);
          return next;
        });
      }
    },
    [userUid, scope, readTimes, dismissedIds]
  );

  const { exhibitionNameById, exhibitionIdByName, availableExhibitions } = useMemo(() => {
    const byId = new Map<string, string>();
    const byName = new Map<string, string>();
    const list: { id: string; name: string; status?: Exhibition['status']; startDate?: string; endDate?: string }[] = [];
    for (const ex of exhibitions) {
      if (ex?.id && ex?.name) {
        byId.set(ex.id, ex.name);
        const name = ex.name.trim().toLowerCase();
        // Never attribute a name-only log to the wrong edition.
        byName.set(name, byName.has(name) && byName.get(name) !== ex.id ? '' : ex.id);
        list.push({ id: ex.id, name: ex.name, status: ex.status, startDate: ex.startDate, endDate: ex.endDate });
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

    if (!authReady || loadedScope !== scope) return [];
    const mappedNotifications: BellNotification[] = notifications.map((n) => {
      const readAt = readTimes[n.id];
      const matchedExhibitionId = n.exhibitionName
        ? exhibitionIdByName.get(n.exhibitionName.trim().toLowerCase())
        : undefined;
      return {
        id: n.id,
        who: n.recipientName || n.senderIdentity || getTenantProfile().name,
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
        return true;
      })
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  }, [notifications, announcements, exhibitionNameById, exhibitionIdByName, readTimes, dismissedIds, loadedScope, scope, authReady]);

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
    autoRemoveMs: 0,
  };
}
