import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m as motion, useAnimationControls } from 'motion/react';
import {
  Archive, ArchiveRestore, Bell, CalendarDays, Check, CheckCheck, Circle,
  CreditCard, FileText, HelpCircle, Megaphone, MessageSquare, Package,
  Search, Settings2, ShieldAlert, Users, X,
} from 'lucide-react';
import { useMotionPreference } from '@/components/motion/useMotionPreference';
import { cn } from '@/lib/utils';
import type { BellNotification } from '@/components/ui/bell-badge';
import type {
  NotificationActionStatus,
  NotificationCategory,
  NotificationDestination,
  NotificationPriority,
  NotificationRole,
  PlatformNotification,
} from '@/firebase/notificationService';

export interface CenterItem {
  id: string;
  title: string;
  description: string;
  category: NotificationCategory | 'legacy';
  priority: NotificationPriority;
  read: boolean;
  archived: boolean;
  muted: boolean;
  actionStatus: NotificationActionStatus;
  createdAtMs?: number;
  senderName?: string;
  exhibitionName?: string;
  role?: NotificationRole;
  destination?: NotificationDestination;
  platform?: PlatformNotification;
  legacy?: BellNotification;
}

export function inferLegacyCategory(item: BellNotification): NotificationCategory {
  const text = [item.triggerEvent, item.what, item.who, item.meta, item.rawTarget]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  if (/announcement|broadcast|notice/.test(text)) return 'announcements';
  if (/support|ticket|dispute|care/.test(text)) return 'support';
  if (/invoice|payment|billing|commission|payout|licence/.test(text)) return 'payments';
  if (/meeting|appoint|calendar|rsvp/.test(text)) return 'appointments';
  if (/lead|qr|scan|badge/.test(text)) return 'leads';
  if (/quot|brief|stand|builder|project|document/.test(text)) return 'projects';
  if (/order|rental|exclusive|deliver/.test(text)) return 'orders';
  if (/report|export/.test(text)) return 'reports';
  return 'messages';
}

export function platformToCenterItem(item: PlatformNotification): CenterItem {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    category: item.category,
    priority: item.priority,
    read: item.read,
    archived: item.archived,
    muted: item.muted,
    actionStatus: item.actionStatus,
    createdAtMs: item.createdAtMs,
    senderName: item.senderName,
    exhibitionName: item.exhibitionName,
    role: item.role,
    destination: item.destination,
    platform: item,
  };
}

export function legacyToCenterItem(item: BellNotification): CenterItem {
  return {
    id: String(item.id),
    title: item.what,
    description: [item.who, item.meta].filter(Boolean).join(' · '),
    category: inferLegacyCategory(item),
    priority: 'informational',
    read: !item.unread,
    archived: false,
    muted: false,
    actionStatus: 'none',
    createdAtMs: item.createdAt,
    senderName: item.who,
    exhibitionName: item.exhibitionName,
    legacy: item,
  };
}

const CATEGORY_ICONS: Record<NotificationCategory | 'legacy', typeof Bell> = {
  messages: MessageSquare,
  projects: FileText,
  leads: Users,
  payments: CreditCard,
  appointments: CalendarDays,
  announcements: Megaphone,
  support: HelpCircle,
  reports: FileText,
  orders: Package,
  system: ShieldAlert,
  legacy: Bell,
};

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  messages: 'Messages',
  projects: 'Projects',
  leads: 'Leads',
  payments: 'Payments',
  appointments: 'Appointments',
  announcements: 'Announcements',
  support: 'Support',
  reports: 'Reports',
  orders: 'Orders',
  system: 'System',
};

function formatRelativeTime(timestamp: number | undefined, now: number): string {
  if (!timestamp || timestamp <= 0) return 'Recently';
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export interface NotificationCenterProps {
  items: CenterItem[];
  categories: NotificationCategory[];
  unreadCount: number;
  actionCount: number;
  onOpenItem: (item: CenterItem) => void;
  onMarkRead: (ids: string[]) => void;
  onToggleRead?: (item: BellNotification) => void;
  onMarkAllRead: () => void;
  onArchive: (id: string, archived: boolean) => void;
  onResolveAction?: (id: string, resolved: boolean) => void;
  onOpenHistory: () => void;
  onOpenPreferences: () => void;
  showSimulate?: boolean;
  className?: string;
}

/** Consolidated notification bell + filterable, searchable notification centre. */
export function NotificationCenter({
  items,
  categories,
  unreadCount,
  actionCount,
  onOpenItem,
  onMarkRead,
  onToggleRead,
  onMarkAllRead,
  onArchive,
  onResolveAction,
  onOpenHistory,
  onOpenPreferences,
  showSimulate = false,
  className,
}: NotificationCenterProps) {
  const reducedMotion = useMotionPreference();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'unread' | 'actions'>('all');
  const [category, setCategory] = useState<NotificationCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement>(null);
  const bell = useAnimationControls();
  const badgeControls = useAnimationControls();
  const prevUnread = useRef(unreadCount);

  useEffect(() => {
    if (open) setNow(Date.now());
  }, [open]);

  useEffect(() => {
    if (unreadCount !== prevUnread.current) {
      if (unreadCount > prevUnread.current && !reducedMotion) {
        void bell.start({
          rotate: [0, -18, 14, -8, 4, 0],
          transition: { duration: 0.6, ease: 'easeInOut' },
        });
      }
      if (unreadCount > 0 && !reducedMotion) {
        void badgeControls.start({
          scale: [1, 1.24, 0.94, 1],
          transition: { duration: 0.28, ease: 'easeOut' },
        });
      }
    }
    prevUnread.current = unreadCount;
  }, [unreadCount, reducedMotion, bell, badgeControls]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (item.archived) return false;
      if (tab === 'unread' && item.read && item.actionStatus !== 'pending') return false;
      if (tab === 'actions' && item.actionStatus !== 'pending') return false;
      if (category !== 'all' && item.category !== category) return false;
      if (q && ![item.title, item.description, item.senderName, item.exhibitionName]
        .filter(Boolean).join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, tab, category, query]);

  const handleOpen = (item: CenterItem) => {
    onOpenItem(item);
    setOpen(false);
  };

  const handleToggleRead = (item: CenterItem) => {
    if (item.platform) {
      onMarkRead([item.id]);
    } else if (item.legacy) {
      onToggleRead?.(item.legacy);
    }
  };

  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div ref={containerRef} className={cn('relative inline-flex shrink-0', className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications, ${unreadCount} unread${actionCount ? `, ${actionCount} requiring action` : ''}`}
        aria-expanded={open}
        className="relative grid size-11 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
      >
        <motion.span animate={bell} style={{ originY: 0.1 }} className="grid place-items-center">
          <Bell className="size-5" aria-hidden="true" />
        </motion.span>
        <AnimatePresence initial={false}>
          {unreadCount > 0 && (
            <motion.span
              key="bell-unread"
              initial={reducedMotion ? { opacity: 1 } : { scale: 0.6, opacity: 0 }}
              animate={reducedMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' }}
              className="absolute -top-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444] px-1 text-xs font-bold leading-none text-white ring-2 ring-card tabular-nums"
            >
              <motion.span animate={badgeControls}>{badgeText}</motion.span>
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notification centre"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.97 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' }}
            style={{ originX: 1, originY: 0 }}
            className="absolute top-12 right-0 z-[120] flex max-h-[78dvh] w-[min(25rem,92vw)] flex-col overflow-hidden rounded-2xl border border-border bg-card/95 text-foreground shadow-xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">Notifications</span>
                {unreadCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444]/15 px-2 text-xs font-semibold text-[#ef4444] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  disabled={unreadCount === 0}
                  className="inline-flex items-center gap-1 rounded-md px-1 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40 cursor-pointer"
                >
                  <CheckCheck className="size-4" aria-hidden="true" /> Mark all read
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                {([
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: 'Unread' },
                  { id: 'actions', label: `Action${actionCount ? ` (${actionCount})` : ''}` },
                ] as const).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={tab === entry.id}
                    onClick={() => setTab(entry.id)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                      tab === entry.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {entry.label}
                  </button>
                ))}
                <select
                  aria-label="Filter by category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value as NotificationCategory | 'all')}
                  className="ml-auto min-h-8 max-w-36 rounded-full border border-border bg-background px-2 text-xs text-foreground"
                >
                  <option value="all">All topics</option>
                  {categories.map((entry) => (
                    <option key={entry} value={entry}>{CATEGORY_LABELS[entry]}</option>
                  ))}
                </select>
              </div>
              <label className="flex min-h-8 items-center gap-2 rounded-lg border border-border bg-background px-3">
                <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search notifications"
                  aria-label="Search notifications"
                  className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                />
              </label>
            </div>

            <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
              {visibleItems.map((item) => {
                const Icon = CATEGORY_ICONS[item.category];
                const meta = [formatRelativeTime(item.createdAtMs, now), item.exhibitionName]
                  .filter(Boolean).join(' · ');
                return (
                  <li key={item.id} className="border-b border-border/60 last:border-b-0">
                    <div className="flex items-start gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-secondary/60">
                      <button
                        type="button"
                        onClick={() => handleOpen(item)}
                        className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer"
                      >
                        <span className={cn(
                          'grid size-8 shrink-0 place-items-center rounded-xl',
                          item.priority === 'urgent' ? 'bg-destructive/15 text-destructive' : 'bg-secondary text-foreground'
                        )}>
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className={cn('text-sm', item.read ? 'font-medium text-muted-foreground' : 'font-semibold text-foreground')}>
                              {item.title}
                            </span>
                            {item.priority === 'urgent' && (
                              <span className="rounded-full bg-destructive/15 px-2 py-1 text-[11px] font-semibold text-destructive">Urgent</span>
                            )}
                            {item.actionStatus === 'pending' && (
                              <span className="rounded-full bg-warning/15 px-2 py-1 text-[11px] font-semibold text-warning">Action needed</span>
                            )}
                          </span>
                          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                            {item.description}
                          </span>
                          <span className="mt-1 block text-xs text-subtle tabular-nums">
                            {[meta, item.senderName].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        {!item.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-[#ef4444]" aria-hidden="true" />}
                      </button>
                      <div className="flex shrink-0 flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleRead(item)}
                          aria-label={item.read ? `Mark ${item.title} as unread` : `Mark ${item.title} as read`}
                          title={item.read ? 'Mark unread' : 'Mark read'}
                          className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
                        >
                          {item.read ? <Circle className="size-3" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onArchive(item.id, true)}
                          aria-label={`Archive ${item.title}`}
                          title="Archive"
                          className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
                        >
                          <Archive className="size-4" aria-hidden="true" />
                        </button>
                        {item.actionStatus === 'pending' && onResolveAction && item.platform && (
                          <button
                            type="button"
                            onClick={() => onResolveAction(item.id, true)}
                            aria-label={`Mark ${item.title} action resolved`}
                            title="Mark action resolved"
                            className="grid size-7 place-items-center rounded-lg text-warning transition-colors hover:bg-card cursor-pointer"
                          >
                            <CheckCheck className="size-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
              {visibleItems.length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                  {query || category !== 'all' || tab !== 'all'
                    ? 'No notifications match these filters.'
                    : 'You are all caught up.'}
                </li>
              )}
            </ul>

            <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
              <button
                type="button"
                onClick={() => { onOpenHistory(); setOpen(false); }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-foreground hover:bg-secondary cursor-pointer"
              >
                <Archive className="size-4" aria-hidden="true" /> Notification history
              </button>
              <button
                type="button"
                onClick={() => { onOpenPreferences(); setOpen(false); }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                <Settings2 className="size-4" aria-hidden="true" /> Preferences
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Full-page history view with search, archive restore and priority filters. */
export function NotificationHistoryList({
  items,
  categories,
  onOpenItem,
  onMarkRead,
  onArchive,
  onResolveAction,
}: {
  items: CenterItem[];
  categories: NotificationCategory[];
  onOpenItem: (item: CenterItem) => void;
  onMarkRead: (ids: string[]) => void;
  onArchive: (id: string, archived: boolean) => void;
  onResolveAction?: (id: string, resolved: boolean) => void;
}) {
  const [tab, setTab] = useState<'all' | 'unread' | 'actions' | 'archived'>('all');
  const [category, setCategory] = useState<NotificationCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const now = Date.now();

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === 'archived' ? !item.archived : item.archived) return false;
      if (tab === 'unread' && item.read && item.actionStatus !== 'pending') return false;
      if (tab === 'actions' && item.actionStatus !== 'pending') return false;
      if (category !== 'all' && item.category !== category) return false;
      if (q && ![item.title, item.description, item.senderName, item.exhibitionName]
        .filter(Boolean).join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, tab, category, query]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {([
          { id: 'all', label: 'All' },
          { id: 'unread', label: 'Unread' },
          { id: 'actions', label: 'Action required' },
          { id: 'archived', label: 'Archived' },
        ] as const).map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-pressed={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
              tab === entry.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'
            )}
          >
            {entry.label}
          </button>
        ))}
        <select
          aria-label="Filter history by topic"
          value={category}
          onChange={(event) => setCategory(event.target.value as NotificationCategory | 'all')}
          className="min-h-8 rounded-full border border-border bg-background px-3 text-xs text-foreground"
        >
          <option value="all">All topics</option>
          {categories.map((entry) => <option key={entry} value={entry}>{CATEGORY_LABELS[entry]}</option>)}
        </select>
        <label className="flex min-h-8 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search notification history"
            aria-label="Search notification history"
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <ul className="flex flex-col gap-2">
        {visible.map((item) => {
          const Icon = CATEGORY_ICONS[item.category];
          return (
            <li key={item.id} className="flex items-start gap-2 rounded-xl border border-border bg-card p-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-secondary text-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <button type="button" onClick={() => onOpenItem(item)} className="min-w-0 flex-1 text-left cursor-pointer">
                <span className="flex flex-wrap items-center gap-2">
                  <span className={cn('text-sm', item.read ? 'font-medium text-muted-foreground' : 'font-semibold text-foreground')}>
                    {item.title}
                  </span>
                  {item.priority === 'urgent' && (
                    <span className="rounded-full bg-destructive/15 px-2 py-1 text-[11px] font-semibold text-destructive">Urgent</span>
                  )}
                  {item.actionStatus === 'pending' && (
                    <span className="rounded-full bg-warning/15 px-2 py-1 text-[11px] font-semibold text-warning">Action needed</span>
                  )}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground [overflow-wrap:anywhere]">{item.description}</span>
                <span className="mt-1 block text-xs text-subtle tabular-nums">
                  {[formatRelativeTime(item.createdAtMs, now), item.exhibitionName, item.senderName].filter(Boolean).join(' · ')}
                </span>
              </button>
              <div className="flex shrink-0 gap-2">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead([item.id])}
                    aria-label={`Mark ${item.title} as read`}
                    className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                  >
                    <Check className="size-4" aria-hidden="true" />
                  </button>
                )}
                {item.actionStatus === 'pending' && onResolveAction && item.platform && (
                  <button
                    type="button"
                    onClick={() => onResolveAction(item.id, true)}
                    aria-label={`Resolve action for ${item.title}`}
                    className="grid size-8 place-items-center rounded-lg text-warning hover:bg-secondary cursor-pointer"
                  >
                    <CheckCheck className="size-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onArchive(item.id, !item.archived)}
                  aria-label={item.archived ? `Restore ${item.title}` : `Archive ${item.title}`}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                >
                  {item.archived ? <ArchiveRestore className="size-4" aria-hidden="true" /> : <Archive className="size-4" aria-hidden="true" />}
                </button>
              </div>
            </li>
          );
        })}
        {visible.length === 0 && (
          <li className="rounded-xl border border-border bg-card p-4 text-center text-sm text-muted-foreground">
            No notifications in this view.
          </li>
        )}
      </ul>
    </div>
  );
}

export default NotificationCenter;
