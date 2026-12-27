import { createContext, useContext, useLayoutEffect, useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  markAllPlatformNotificationsRead,
  resolvePlatformNotificationAction,
  setPlatformNotificationArchived,
  subscribePlatformNotifications,
  type NotificationCategory,
  type NotificationPreferences,
  type NotificationRole,
  type PlatformNotification,
} from '../firebase/notificationService';

export const ROLE_NOTIFICATION_CATEGORIES: Record<NotificationRole, NotificationCategory[]> = {
  exhibitor: ['messages', 'projects', 'leads', 'appointments', 'orders', 'payments', 'announcements', 'support', 'reports'],
  organiser: ['messages', 'projects', 'leads', 'appointments', 'payments', 'announcements', 'support', 'reports'],
  partner: ['messages', 'projects', 'orders', 'payments', 'announcements', 'support', 'reports'],
  super_admin: ['messages', 'projects', 'leads', 'payments', 'announcements', 'support', 'reports', 'system'],
  sales: ['messages', 'leads', 'appointments', 'reports', 'payments', 'announcements', 'system'],
  care: ['messages', 'support', 'announcements', 'system'],
  visitor: ['appointments', 'messages', 'announcements'],
};

const CATEGORY_TO_NAV: Record<NotificationRole, Partial<Record<NotificationCategory, string[]>>> = {
  exhibitor: {
    leads: ['leads'],
    messages: ['builders'],
    projects: ['builders'],
    appointments: ['leads'],
    orders: ['orders'],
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
    support: ['help'],
    reports: ['analytics'],
    system: ['overview'],
  },
  partner: {
    leads: ['enquiries'],
    messages: ['enquiries'],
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
    orders: ['marketplace'],
    payments: ['billing'],
    announcements: ['communications'],
    support: ['support'],
    reports: ['audit'],
    system: ['overview'],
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
    support: ['tickets'],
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
  const dest = item.destination;
  if ((dest?.role ?? item.role) !== role || dest?.explanation) return [];
  const tab = dest?.tab || dest?.route?.split('/')[1];
  if (tab === 'support' && role !== 'super_admin') return ['help'];
  if (role === 'exhibitor' && tab === 'connect') return ['leads'];
  if (role === 'exhibitor' && tab === 'services') return ['exclusives'];
  return tab && tab !== 'operations' ? [tab] : categoryNavIds(item.category, role);
}

// Only mounted workspace pages can acknowledge event-scoped notices.
export const NotificationPage = createContext<(page: { tab: string; event: string } | null) => void>(() => {});
export function useNotificationPage(tab: string, event?: string) {
  const report = useContext(NotificationPage);
  useLayoutEffect(() => {
    if (!event) return;
    report({ tab, event });
    return () => report(null);
  }, [report, tab, event]);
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
    uid: '',
  });
  const [loadError, setLoadError] = useState<unknown>(null);

  useEffect(() => {
    setLoadError(null);
    setItems([]);
    if (!authReady || !uid) return;
    return subscribePlatformNotifications({
      uid,
      role,
      onData: setItems,
      onPreferences: setPreferences,
      onError: setLoadError,
    });
  }, [authReady, uid, role]);

  const activeItems = useMemo(
    () => items.filter(item => authReady && item.recipientUid === uid && !item.archived && (item.destination?.role ?? item.role) === role),
    [items, role, uid, authReady]
  );
  const archivedItems = useMemo(
    () => items.filter((item) => authReady && item.recipientUid === uid && item.archived && (item.destination?.role ?? item.role) === role),
    [items, role, uid, authReady]
  );
  const categories = ROLE_NOTIFICATION_CATEGORIES[role];
  const roleItems = activeItems;

  const markRead = useCallback((ids: string[], read = true) => {
    void markAllPlatformNotificationsRead(ids, read).catch(setLoadError);
  }, []);

  const markAllRead = useCallback(() => {
    const unreadIds = activeItems.filter((item) => !item.read).map((item) => item.id);
    if (unreadIds.length > 0) markRead(unreadIds);
  }, [activeItems, markRead]);

  const archive = useCallback((id: string, archived: boolean) => {
    void setPlatformNotificationArchived(id, archived).catch(setLoadError);
  }, []);

  const resolveAction = useCallback((id: string, resolved: boolean) => {
    void resolvePlatformNotificationAction(id, resolved).catch(setLoadError);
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
