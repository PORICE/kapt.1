import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  markAllPlatformNotificationsRead,
  markPlatformNotificationsRead,
  resolvePlatformNotificationAction,
  setPlatformNotificationArchived,
  subscribePlatformNotifications,
  type NotificationCategory,
  type NotificationPreferences,
  type NotificationRole,
  type PlatformNotification,
} from '../firebase/notificationService';

export interface SidebarNotificationCounts {
  byNavId: Record<string, number>;
  urgentByNavId: Record<string, number>;
  unread: number;
  actionRequired: number;
  urgent: number;
}

export const ROLE_NOTIFICATION_CATEGORIES: Record<NotificationRole, NotificationCategory[]> = {
  exhibitor: ['messages', 'projects', 'leads', 'appointments', 'orders', 'payments', 'announcements', 'support', 'reports'],
  organiser: ['messages', 'projects', 'leads', 'appointments', 'payments', 'announcements', 'support', 'reports'],
  partner: ['messages', 'projects', 'orders', 'payments', 'announcements', 'support', 'reports'],
  super_admin: ['messages', 'projects', 'leads', 'payments', 'announcements', 'support', 'reports', 'system'],
  sales: ['messages', 'leads', 'payments', 'announcements', 'system'],
  care: ['messages', 'support', 'announcements', 'system'],
  visitor: ['appointments', 'messages', 'announcements'],
};

const CATEGORY_TO_NAV: Record<NotificationRole, Partial<Record<NotificationCategory, string[]>>> = {
  exhibitor: {
    leads: ['leads'],
    messages: ['builders', 'leads'],
    projects: ['builders'],
    appointments: ['tasks'],
    orders: ['orders', 'exclusives'],
    payments: ['budget'],
    announcements: ['announcements'],
    support: ['help'],
    reports: ['reports'],
    system: ['overview'],
  },
  organiser: {
    leads: ['analytics'],
    messages: ['exhibitions'],
    projects: ['exhibitions'],
    appointments: ['invitations'],
    payments: ['licences'],
    announcements: ['announcements'],
    support: ['support', 'help'],
    reports: ['analytics'],
    system: ['overview'],
  },
  partner: {
    leads: ['enquiries'],
    messages: ['enquiries', 'projects'],
    projects: ['projects'],
    orders: ['service_quotes'],
    payments: ['commissions'],
    announcements: ['announcements'],
    support: ['help'],
    reports: ['overview'],
    system: ['overview'],
  },
  super_admin: {
    leads: ['accounts'],
    messages: ['communications'],
    projects: ['exhibitions'],
    appointments: ['exhibitions'],
    orders: ['marketplace', 'exclusives'],
    payments: ['billing', 'commissions'],
    announcements: ['communications'],
    support: ['support', 'help'],
    reports: ['audit'],
    system: ['overview', 'audit'],
  },
  sales: {
    leads: ['clients'],
    messages: ['messages'],
    payments: ['commissions'],
    announcements: ['announcements'],
    system: ['sales'],
  },
  care: {
    messages: ['tickets'],
    support: ['tickets', 'escalations'],
    announcements: ['announcements'],
    system: ['tickets'],
  },
  visitor: {
    appointments: ['meetings'],
    messages: ['messages'],
    announcements: ['announcements'],
  },
};

export function categoryNavIds(category: NotificationCategory, role: NotificationRole): string[] {
  return CATEGORY_TO_NAV[role]?.[category] ?? [];
}

/** Maps one notification to the sidebar destinations it should count toward. */
export function notificationNavIds(item: PlatformNotification, role: NotificationRole): string[] {
  const ids = new Set<string>();
  const destTab = item.destination?.tab || (item.destination?.route?.split('/')[1] ?? item.destination?.route);
  if (item.destination?.role === role && destTab) {
    ids.add(destTab);
  }
  for (const navId of categoryNavIds(item.category, role)) {
    ids.add(navId);
  }
  return Array.from(ids);
}

/** Builds sidebar counts for legacy email-log and pre-migration announcements. */
export function buildLegacySidebarCounts(
  items: { category: NotificationCategory | 'legacy'; read: boolean; archived: boolean }[],
  role: NotificationRole
): Record<string, number> {
  const byNavId: Record<string, number> = {};
  for (const item of items) {
    if (item.read || item.archived || item.category === 'legacy') continue;
    for (const navId of categoryNavIds(item.category, role)) {
      byNavId[navId] = (byNavId[navId] ?? 0) + 1;
    }
  }
  return byNavId;
}

export function usePlatformNotifications({
  uid,
  role,
  authReady = true,
}: {
  uid?: string | null;
  role: NotificationRole;
  authReady?: boolean;
}) {
  const [items, setItems] = useState<PlatformNotification[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    uid: uid ?? '',
  });
  const [loadError, setLoadError] = useState<unknown>(null);

  useEffect(() => {
    if (!authReady || !uid) {
      setItems([]);
      return;
    }
    return subscribePlatformNotifications({
      uid,
      role,
      onData: setItems,
      onError: setLoadError,
    });
  }, [authReady, uid, role]);

  const activeItems = useMemo(
    () => items.filter((item) => item.destination?.role === role || !item.destination?.role),
    [items, role]
  );
  const archivedItems = useMemo(
    () => items.filter((item) => item.archived && (item.destination?.role === role || !item.destination?.role)),
    [items, role]
  );
  const audibleItems = useMemo(() => activeItems.filter((item) => !item.muted), [activeItems]);

  const counts: SidebarNotificationCounts = useMemo(() => {
    const byNavId: Record<string, number> = {};
    const urgentByNavId: Record<string, number> = {};
    let unread = 0;
    let actionRequired = 0;
    let urgent = 0;
    for (const item of audibleItems) {
      const isUnread = !item.read;
      const isAction = item.actionStatus === 'pending';
      const isUrgent = item.priority === 'urgent' && (isUnread || isAction);
      if (isUnread) unread += 1;
      if (isAction) actionRequired += 1;
      if (isUrgent) urgent += 1;
      if (!isUnread && !isAction) continue;
      for (const navId of notificationNavIds(item, role)) {
        byNavId[navId] = (byNavId[navId] ?? 0) + 1;
        if (isUrgent) urgentByNavId[navId] = (urgentByNavId[navId] ?? 0) + 1;
      }
    }
    return { byNavId, urgentByNavId, unread, actionRequired, urgent };
  }, [audibleItems, role]);

  const categories = ROLE_NOTIFICATION_CATEGORIES[role];
  const roleItems = activeItems;

  const markRead = useCallback((ids: string[]) => {
    void markPlatformNotificationsRead(ids).catch(() => {});
  }, []);

  const markAllRead = useCallback(() => {
    const unreadIds = activeItems.filter((item) => !item.read).map((item) => item.id);
    if (unreadIds.length > 0) {
      void markAllPlatformNotificationsRead(unreadIds).catch(() => {});
    }
  }, [activeItems]);

  const archive = useCallback((id: string, archived: boolean) => {
    void setPlatformNotificationArchived(id, archived).catch(() => {});
  }, []);

  const resolveAction = useCallback((id: string, resolved: boolean) => {
    void resolvePlatformNotificationAction(id, resolved).catch(() => {});
  }, []);

  const open = useCallback(
    (item: PlatformNotification) => {
      if (!item.read) markRead([item.id]);
      return item.destination;
    },
    [markRead]
  );

  return {
    items: activeItems,
    archivedItems,
    roleItems,
    counts,
    categories,
    preferences,
    loadError,
    markRead,
    markAllRead,
    archive,
    resolveAction,
    open,
  };
}
