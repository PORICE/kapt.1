import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, m as motion, useAnimationControls } from "motion/react";
import { Bell, Check, CheckCheck, Circle, Megaphone, Plus, Trash2 } from "lucide-react";
import { useMotionPreference } from "@/components/motion/useMotionPreference";
import { cn } from "@/lib/utils";

export const DEFAULT_AUTO_REMOVE_MS = 5 * 60 * 1000;

export interface BellNotification {
  id: string | number;
  who: string;
  what: string;
  unread: boolean;
  meta?: string;
  createdAt?: number;
  readAt?: number;
  source?: "notification" | "announcement";
  triggerEvent?: string;
  rawTarget?: string;
  exhibitionId?: string;
  exhibitionName?: string;
  announcementId?: string;
}

const SAMPLE: Omit<BellNotification, "id" | "unread">[] = [
  { who: "Ayesha", what: "booked Tuesday 5:00 pm", meta: "Demo preview" },
  { who: "Stripe", what: "paid invoice #1042", meta: "Demo preview" },
  { who: "Omar", what: "left a 5-star review", meta: "Demo preview" },
  { who: "Sana", what: "asked about pricing", meta: "Demo preview" },
  { who: "Bilal", what: "cancelled Friday 11:30", meta: "Demo preview" },
];

function formatRelativeTime(timestamp: number | undefined, now: number): string | null {
  if (!timestamp || timestamp <= 0) return null;
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatRemovalCountdown(
  readAt: number | undefined,
  autoRemoveMs: number,
  now: number
): string | null {
  if (!readAt || autoRemoveMs <= 0) return null;
  const remainingMs = autoRemoveMs - (now - readAt);
  if (remainingMs <= 0) return "Removing soon";
  if (remainingMs < 60_000) return "Read · removes in <1m";
  const remainingMin = Math.ceil(remainingMs / 60_000);
  return `Read · removes in ${remainingMin}m`;
}

export interface BellBadgeProps {
  /** Unread count to start with in standalone mode. */
  initial?: number;
  /** Controlled real notifications list (e.g. from Firestore). */
  items?: BellNotification[];
  /** Auto-remove delay for read notifications in ms (defaults to 5 minutes). */
  autoRemoveMs?: number;
  /** Toggle read/unread state for an item while keeping the panel open. */
  onToggleRead?: (item: BellNotification) => void;
  /** Navigation action triggered when clicking a notification row (marks read & navigates). */
  onOpenItem?: (item: BellNotification) => void;
  /** Called when "Mark all read" is clicked in controlled mode. */
  onMarkAllRead?: () => void;
  /** Called when "Clear read" is clicked in controlled mode. */
  onClearRead?: (ids: Array<string | number>) => void;
  /** Called when "Clear all" is clicked in controlled mode. */
  onClearAll?: (ids: Array<string | number>) => void;
  /** Presentation style: standalone card demo or compact top-bar button. */
  variant?: "card" | "topbar";
  /** Show the button to trigger a local test notification (for standalone or demo mode). */
  showSimulate?: boolean;
  /** Accessible label for the trigger button. */
  label?: string;
  /** Empty state message shown when no notifications exist. */
  emptyMessage?: string;
  className?: string;
}

/**
 * A notification bell with a bright red unread counter badge: the bell swings when
 * something new lands, the badge pops and rolls with bouncy spring physics, clicking
 * a row marks it read and navigates directly to its relevant page, and read items
 * auto-remove after 5 minutes.
 */
export function BellBadge({
  initial = 2,
  items: controlledItems,
  autoRemoveMs = DEFAULT_AUTO_REMOVE_MS,
  onToggleRead,
  onOpenItem,
  onMarkAllRead,
  onClearRead,
  onClearAll,
  variant = "card",
  showSimulate = variant === "card",
  label = "Notifications",
  emptyMessage = "You are all caught up.",
  className,
}: BellBadgeProps) {
  const reducedMotion = useMotionPreference();
  const isControlled = controlledItems !== undefined;

  const [localItems, setLocalItems] = useState<BellNotification[]>(() => {
    if (isControlled) return [];
    const now = Date.now();
    return SAMPLE.slice(0, initial).map((s, i) => ({
      ...s,
      id: i,
      unread: true,
      createdAt: now - (i + 1) * 5 * 60_000,
    }));
  });
  const [testItems, setTestItems] = useState<BellNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [now, setNow] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement>(null);
  const sampleIndexRef = useRef(isControlled ? 0 : initial);
  const bell = useAnimationControls();
  const badgeControls = useAnimationControls();

  // Refresh relative timestamps when opening the panel.
  useEffect(() => {
    if (open) setNow(Date.now());
  }, [open]);

  // Clear local test notifications if simulate mode is turned off.
  useEffect(() => {
    if (!showSimulate && testItems.length > 0) {
      setTestItems([]);
    }
  }, [showSimulate, testItems.length]);

  const items = useMemo(
    () => (isControlled ? [...testItems, ...controlledItems] : localItems),
    [isControlled, testItems, controlledItems, localItems]
  );

  const hasReadWithTimer = items.some((i) => !i.unread && typeof i.readAt === "number");

  // Keep relative timestamps and 5-minute removal countdowns fresh, and auto-prune expired local/test items precisely.
  useEffect(() => {
    if (!open && !hasReadWithTimer) return;
    const pruneLocal = () => {
      const current = Date.now();
      setNow(current);
      if (autoRemoveMs <= 0) return;
      if (isControlled) {
        setTestItems((list) =>
          list.some((item) => !item.unread && item.readAt && current - item.readAt >= autoRemoveMs)
            ? list.filter((item) => item.unread || !item.readAt || current - item.readAt < autoRemoveMs)
            : list
        );
      } else {
        setLocalItems((list) =>
          list.some((item) => !item.unread && item.readAt && current - item.readAt >= autoRemoveMs)
            ? list.filter((item) => item.unread || !item.readAt || current - item.readAt < autoRemoveMs)
            : list
        );
      }
    };

    const timedLocal = (isControlled ? testItems : localItems).filter(
      (item): item is BellNotification & { readAt: number } =>
        !item.unread && typeof item.readAt === "number"
    );
    const exactTimer =
      autoRemoveMs > 0 && timedLocal.length > 0
        ? window.setTimeout(
            pruneLocal,
            Math.max(0, Math.min(...timedLocal.map((item) => item.readAt + autoRemoveMs)) - Date.now())
          )
        : undefined;
    const timer = window.setInterval(pruneLocal, 15_000);
    return () => {
      if (exactTimer !== undefined) window.clearTimeout(exactTimer);
      window.clearInterval(timer);
    };
  }, [open, hasReadWithTimer, autoRemoveMs, isControlled, testItems, localItems]);

  const unread = items.filter((i) => i.unread).length;
  const readCount = items.length - unread;
  const visibleItems = useMemo(
    () => (filter === "unread" ? items.filter((i) => i.unread) : items),
    [items, filter]
  );

  const prevUnreadRef = useRef(unread);

  const ring = () => {
    if (reducedMotion) return;
    void bell.start({
      rotate: [0, -22, 18, -12, 8, -4, 0],
      transition: { duration: 0.8, ease: "easeInOut" },
    });
  };

  // Swing the bell on new arrivals and pop the badge pill on every unread count change.
  useEffect(() => {
    if (unread !== prevUnreadRef.current) {
      if (unread > prevUnreadRef.current) {
        ring();
      }
      if (unread > 0 && !reducedMotion) {
        void badgeControls.start({
          scale: [1, 1.28, 0.94, 1],
          transition: { duration: 0.36, ease: "easeOut" },
        });
      }
    }
    prevUnreadRef.current = unread;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread, reducedMotion]);

  const simulate = () => {
    const next = SAMPLE[sampleIndexRef.current % SAMPLE.length];
    sampleIndexRef.current += 1;
    const timestamp = Date.now();
    const entry: BellNotification = {
      ...next,
      id: `test-${timestamp}-${sampleIndexRef.current}`,
      unread: true,
      createdAt: timestamp,
    };
    setNow(timestamp);
    if (isControlled) {
      setTestItems((list) => [entry, ...list].slice(0, 6));
    } else {
      setLocalItems((list) => [entry, ...list].slice(0, 6));
    }
    ring();
  };

  const isTestId = (id: string | number) => typeof id === "string" && id.startsWith("test-");

  const handleMarkAllRead = () => {
    const timestamp = Date.now();
    setNow(timestamp);
    if (isControlled) {
      if (testItems.length > 0) {
        setTestItems((list) =>
          list.map((item) => (item.unread ? { ...item, unread: false, readAt: timestamp } : item))
        );
      }
      onMarkAllRead?.();
    } else {
      setLocalItems((list) =>
        list.map((item) => (item.unread ? { ...item, unread: false, readAt: timestamp } : item))
      );
    }
  };

  const handleToggleRow = (item: BellNotification) => {
    const timestamp = Date.now();
    setNow(timestamp);
    if (isControlled) {
      if (isTestId(item.id)) {
        setTestItems((list) =>
          list.map((entry) => {
            if (entry.id !== item.id) return entry;
            const nextUnread = !entry.unread;
            return { ...entry, unread: nextUnread, readAt: nextUnread ? undefined : timestamp };
          })
        );
      } else {
        onToggleRead?.(item);
      }
    } else {
      setLocalItems((list) =>
        list.map((entry) => {
          if (entry.id !== item.id) return entry;
          const nextUnread = !entry.unread;
          return { ...entry, unread: nextUnread, readAt: nextUnread ? undefined : timestamp };
        })
      );
    }
  };

  const handlePrimaryClick = (item: BellNotification) => {
    const timestamp = Date.now();
    setNow(timestamp);
    if (isControlled) {
      if (isTestId(item.id)) {
        setTestItems((list) =>
          list.map((entry) =>
            entry.id === item.id && entry.unread
              ? { ...entry, unread: false, readAt: timestamp }
              : entry
          )
        );
        if (onOpenItem) {
          onOpenItem(item);
          setOpen(false);
        }
      } else {
        onOpenItem?.(item);
        if (onOpenItem) {
          setOpen(false);
        } else {
          onToggleRead?.(item);
        }
      }
    } else {
      setLocalItems((list) =>
        list.map((entry) => {
          if (entry.id !== item.id) return entry;
          const nextUnread = !entry.unread;
          return { ...entry, unread: nextUnread, readAt: nextUnread ? undefined : timestamp };
        })
      );
    }
  };

  const handleClearRead = () => {
    if (isControlled) {
      setTestItems((list) => list.filter((item) => item.unread));
      const realReadIds = controlledItems.filter((item) => !item.unread).map((item) => item.id);
      if (realReadIds.length > 0) onClearRead?.(realReadIds);
    } else {
      setLocalItems((list) => list.filter((item) => item.unread));
    }
  };

  const handleClearAll = () => {
    if (isControlled) {
      setTestItems([]);
      const realIds = controlledItems.map((item) => item.id);
      if (realIds.length > 0) onClearAll?.(realIds);
    } else {
      setLocalItems([]);
    }
  };

  // Close the popover on outside click or Escape key.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const badgeTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 720, damping: 12, mass: 0.7 };
  const badgeExitTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 520, damping: 18, mass: 0.6 };
  const numberTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 680, damping: 14, mass: 0.65 };
  const panelTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 420, damping: 30 };
  const dotTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 640, damping: 16, mass: 0.6 };

  const badge = (badgeClass: string, ringClass: string) => (
    <AnimatePresence>
      {unread > 0 && (
        <motion.span
          key="unread-badge"
          initial={reducedMotion ? { opacity: 1 } : { scale: 0, y: 4, opacity: 0 }}
          animate={reducedMotion ? { opacity: 1 } : { scale: 1, y: 0, opacity: 1 }}
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { scale: 0, y: -4, opacity: 0, transition: badgeExitTransition }
          }
          transition={badgeTransition}
          className={cn(badgeClass)}
        >
          <motion.span
            animate={badgeControls}
            className={cn(
              "flex h-full min-w-full items-center justify-center overflow-hidden rounded-full bg-[#ef4444] px-1 text-xs font-bold leading-none text-white ring-2",
              ringClass
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={unread}
                initial={reducedMotion ? { opacity: 1 } : { y: 14, scale: 0.45, opacity: 0 }}
                animate={reducedMotion ? { opacity: 1 } : { y: 0, scale: 1, opacity: 1 }}
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : { y: -14, scale: 0.55, opacity: 0, transition: badgeExitTransition }
                }
                transition={numberTransition}
                className="tabular-nums"
              >
                {unread > 9 ? "9+" : unread}
              </motion.span>
            </AnimatePresence>
          </motion.span>
        </motion.span>
      )}
    </AnimatePresence>
  );

  const panel = (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label={label}
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.96 }}
          animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
          transition={panelTransition}
          style={{ originX: variant === "topbar" ? 1 : 0.5, originY: 0 }}
          className={cn(
            "absolute z-[120] w-80 max-w-[92vw] rounded-2xl border border-border bg-card p-2 text-foreground shadow-xl",
            variant === "topbar" ? "top-12 right-0" : "top-16 left-1/2 -translate-x-1/2"
          )}
        >
          <div className="flex items-center justify-between px-2 py-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{label}</span>
              <AnimatePresence>
                {unread > 0 && (
                  <motion.span
                    key="header-unread-pill"
                    initial={reducedMotion ? { opacity: 1 } : { scale: 0, opacity: 0 }}
                    animate={reducedMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { scale: 0, opacity: 0, transition: badgeExitTransition }
                    }
                    transition={badgeTransition}
                    className="inline-flex h-5 min-w-5 items-center justify-center overflow-hidden rounded-full bg-[#ef4444]/15 px-2 text-xs font-semibold text-[#ef4444] tabular-nums"
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={unread}
                        initial={reducedMotion ? { opacity: 1 } : { y: 10, scale: 0.6, opacity: 0 }}
                        animate={reducedMotion ? { opacity: 1 } : { y: 0, scale: 1, opacity: 1 }}
                        exit={
                          reducedMotion
                            ? { opacity: 0 }
                            : { y: -10, scale: 0.6, opacity: 0, transition: badgeExitTransition }
                        }
                        transition={numberTransition}
                      >
                        {unread}
                      </motion.span>
                    </AnimatePresence>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={!unread}
              className="inline-flex items-center gap-1 rounded-md! px-1 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40 cursor-pointer"
            >
              <CheckCheck className="size-4" aria-hidden="true" /> Mark all read
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Filter notifications"
            className="mx-1 mb-2 flex rounded-xl bg-muted p-1"
          >
            {(
              [
                { id: "all", text: `All (${items.length})` },
                { id: "unread", text: `Unread (${unread})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "relative flex-1 rounded-lg! px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="bell-filter-tab"
                      transition={panelTransition}
                      className="absolute inset-0 rounded-lg bg-card shadow-sm"
                    />
                  )}
                  <span className="relative z-10 tabular-nums">{tab.text}</span>
                </button>
              );
            })}
          </div>

          <ul className="max-h-72 overflow-auto">
            <AnimatePresence initial={false}>
              {visibleItems.map((n) => {
                const relative = formatRelativeTime(n.createdAt, now);
                const countdown = !n.unread
                  ? formatRemovalCountdown(n.readAt, autoRemoveMs, now)
                  : null;
                const metaLine = [relative, n.meta, countdown].filter(Boolean).join(" · ");
                const isAnnouncement = n.source === "announcement";
                return (
                  <motion.li
                    key={n.id}
                    layout={!reducedMotion}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                    animate={reducedMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-start gap-1 rounded-xl px-1 py-1 transition-colors hover:bg-muted">
                      <button
                        type="button"
                        onClick={() => handlePrimaryClick(n)}
                        title={onOpenItem ? "Open related page" : n.unread ? "Mark as read" : "Mark as unread"}
                        aria-label={`${n.who} ${n.what}.${onOpenItem ? " Click to open related page." : n.unread ? " Unread, click to mark read." : " Read, click to mark unread."}`}
                        className="flex min-w-0 flex-1 items-start gap-2 rounded-xl! px-1 py-1 text-left text-sm cursor-pointer"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-foreground">
                          {isAnnouncement ? (
                            <Megaphone className="size-4" aria-hidden="true" />
                          ) : (
                            (n.who || "K").charAt(0).toUpperCase()
                          )}
                        </span>
                        <span className="min-w-0 flex-1 break-words">
                          <span className={cn("font-medium", n.unread ? "text-foreground" : "text-muted-foreground")}>
                            {n.who}
                          </span>{" "}
                          <span className="text-muted-foreground">{n.what}</span>
                          {metaLine && (
                            <span className="mt-1 block text-xs text-muted-foreground tabular-nums">
                              {metaLine}
                            </span>
                          )}
                        </span>
                        <motion.span
                          animate={{ scale: n.unread ? 1 : 0, opacity: n.unread ? 1 : 0 }}
                          transition={dotTransition}
                          className="mt-2 size-2 shrink-0 rounded-full bg-[#ef4444]"
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={n.unread ? `Mark ${n.who} as read` : `Mark ${n.who} as unread`}
                        title={n.unread ? "Mark as read" : "Mark as unread"}
                        onClick={(event) => {
                          event.stopPropagation();
                          handleToggleRow(n);
                        }}
                        className="mt-1 grid size-8 shrink-0 place-items-center rounded-lg! text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
                      >
                        {n.unread ? (
                          <Check className="size-4" aria-hidden="true" />
                        ) : (
                          <Circle className="size-3" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
            {visibleItems.length === 0 && (
              <li className="px-2 py-6 text-center text-sm text-muted-foreground">
                {filter === "unread" && items.length > 0 ? "No unread notifications." : emptyMessage}
              </li>
            )}
          </ul>

          {(items.length > 0 || (variant === "topbar" && showSimulate)) && (
            <div className="mt-1 space-y-2 border-t border-border pt-2">
              {items.length > 0 && (
                <div className="flex items-center justify-between gap-2 px-1">
                  <button
                    type="button"
                    onClick={handleClearRead}
                    disabled={readCount === 0}
                    className="inline-flex items-center gap-1 rounded-md! px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 cursor-pointer"
                  >
                    Clear read
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1 rounded-md! px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                    Clear all
                  </button>
                </div>
              )}
              {variant === "topbar" && showSimulate && (
                <button
                  type="button"
                  onClick={simulate}
                  className="flex w-full items-center justify-center gap-1 rounded-xl! border border-border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Send a test notification
                </button>
              )}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (variant === "topbar") {
    return (
      <div ref={containerRef} className={cn("relative inline-flex shrink-0", className)}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={`${label}, ${unread} unread`}
          aria-expanded={open}
          className="relative grid size-11 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <motion.span animate={bell} style={{ originY: 0.1 }} className="grid place-items-center">
            <Bell className="size-5" aria-hidden="true" />
          </motion.span>
          {badge("absolute -top-1 -right-1 h-5 min-w-5", "ring-card")}
        </button>
        {panel}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col items-center gap-6", className)}>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={`${label}, ${unread} unread`}
          aria-expanded={open}
          className="relative grid size-14 place-items-center rounded-2xl border border-border bg-card shadow-sm transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <motion.span animate={bell} style={{ originY: 0.1 }} className="grid place-items-center">
            <Bell className="size-6" aria-hidden="true" />
          </motion.span>
          {badge("absolute -top-1 -right-1 h-6 min-w-6", "ring-background")}
        </button>
        {panel}
      </div>

      {showSimulate && (
        <button
          type="button"
          onClick={simulate}
          className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent cursor-pointer"
        >
          Send a test notification
        </button>
      )}
    </div>
  );
}

export default BellBadge;
