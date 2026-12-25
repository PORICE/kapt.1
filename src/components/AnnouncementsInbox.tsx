import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Megaphone,
  Pin,
  Search,
  X,
} from 'lucide-react';
import type { SyncedAnnouncement } from '@/hooks/useSyncedNotifications';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useMotionPreference } from '@/components/motion/useMotionPreference';
import { useSearchSource } from '@/components/WorkspaceSearch';
import {
  Button,
  CardHeader,
  EmptyState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '@/design-system/components/Primitives';
import { formatDate, formatNumber, formatPlural, formatRelative } from '@/utils/format';

interface InboxActivityEntry {
  id: string;
  action: string;
  title: string;
  exhibitionName: string;
  at: number;
}

export function AnnouncementsInbox({
  announcements,
  availableExhibitions = [],
  onMarkRead,
  onToggleRead,
  onMarkAllRead,
  scopedExhibitionId,
  scopedExhibitionName,
  highlightedAnnouncementId,
  highlightNonce,
  onSelectExhibitionInbox,
}: {
  announcements: SyncedAnnouncement[];
  availableExhibitions?: { id: string; name: string }[];
  onMarkRead: (ids: string[]) => void;
  onToggleRead: (id: string) => void;
  onMarkAllRead: (ids?: string[]) => void;
  scopedExhibitionId?: string;
  scopedExhibitionName?: string;
  highlightedAnnouncementId?: string | null;
  highlightNonce?: number;
  onSelectExhibitionInbox?: () => void;
}) {
  const reducedMotion = useMotionPreference();
  const [filterMode, setFilterMode] = useState<'all' | 'unread' | 'pinned'>('all');
  const [exhibitionFilter, setExhibitionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [confirmMarkAll, setConfirmMarkAll] = useState(false);
  const [activityLog, setActivityLog] = useState<InboxActivityEntry[]>([]);
  const [showActivityLog, setShowActivityLog] = useState(false);

  const pushActivity = (action: string, item: Pick<SyncedAnnouncement, 'id' | 'title' | 'exhibitionName'>) => {
    setActivityLog((prev) => [
      {
        id: `${item.id}-${Date.now()}`,
        action,
        title: item.title,
        exhibitionName: item.exhibitionName,
        at: Date.now(),
      },
      ...prev.slice(0, 29),
    ]);
  };

  useEffect(() => {
    if (!highlightedAnnouncementId) return;
    setFilterMode('all');
    setExhibitionFilter('all');
    setSearchQuery('');
    setSelectedId(highlightedAnnouncementId);
    setActiveHighlightId(highlightedAnnouncementId);
    const scrollTimer = window.setTimeout(() => {
      document
        .getElementById(`inbox-ann-${highlightedAnnouncementId}`)
        ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    }, 80);
    const clearTimer = window.setTimeout(() => setActiveHighlightId(null), 3500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightedAnnouncementId, highlightNonce, reducedMotion]);

  useSearchSource(() =>
    announcements.map((a) => ({
      label: `Announcements · ${a.title} · ${a.exhibitionName}`,
      run: () => {
        setSelectedId(a.id);
        if (a.unread) {
          onMarkRead([a.id]);
          pushActivity('Marked read from search', a);
        }
        onSelectExhibitionInbox?.();
      },
    }))
  );

  const { exhibitionOptions, countByExhibition } = useMemo(() => {
    const map = new Map<string, string>();
    const counts = new Map<string, number>();
    for (const ex of availableExhibitions) {
      if (ex?.id && ex?.name) {
        map.set(ex.id, ex.name);
      }
    }
    if (scopedExhibitionId && scopedExhibitionName) {
      map.set(scopedExhibitionId, scopedExhibitionName);
    }
    for (const a of announcements) {
      if (a.exhibitionId) {
        counts.set(a.exhibitionId, (counts.get(a.exhibitionId) ?? 0) + 1);
        if (!map.has(a.exhibitionId)) {
          map.set(a.exhibitionId, a.exhibitionName);
        }
      }
    }
    const options = Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { exhibitionOptions: options, countByExhibition: counts };
  }, [announcements, availableExhibitions, scopedExhibitionId, scopedExhibitionName]);

  const byExhibition = useMemo(() => {
    if (exhibitionFilter === 'all') return announcements;
    if (exhibitionFilter === 'current' && scopedExhibitionId) {
      return announcements.filter((a) => a.exhibitionId === scopedExhibitionId);
    }
    return announcements.filter((a) => a.exhibitionId === exhibitionFilter);
  }, [announcements, exhibitionFilter, scopedExhibitionId]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const bySearch = useMemo(() => {
    if (!normalizedQuery) return byExhibition;
    return byExhibition.filter(
      (a) =>
        a.title.toLowerCase().includes(normalizedQuery) ||
        a.body.toLowerCase().includes(normalizedQuery) ||
        a.exhibitionName.toLowerCase().includes(normalizedQuery)
    );
  }, [byExhibition, normalizedQuery]);

  const unreadCount = useMemo(
    () => announcements.filter((a) => a.unread).length,
    [announcements]
  );

  const scopedUnreadCount = useMemo(
    () => bySearch.filter((a) => a.unread).length,
    [bySearch]
  );

  const scopedPinnedCount = useMemo(
    () => bySearch.filter((a) => Boolean(a.pinned)).length,
    [bySearch]
  );

  const visibleAnnouncements = useMemo(() => {
    if (filterMode === 'unread') {
      return bySearch.filter((a) => a.unread);
    }
    if (filterMode === 'pinned') {
      return bySearch.filter((a) => Boolean(a.pinned));
    }
    return bySearch;
  }, [bySearch, filterMode]);

  useEffect(() => {
    if (visibleAnnouncements.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !visibleAnnouncements.some((a) => a.id === selectedId)) {
      setSelectedId(visibleAnnouncements[0].id);
    }
  }, [visibleAnnouncements, selectedId]);

  const selectedIndex = useMemo(
    () => (selectedId ? visibleAnnouncements.findIndex((a) => a.id === selectedId) : -1),
    [visibleAnnouncements, selectedId]
  );

  const selectedItem = selectedIndex >= 0 ? visibleAnnouncements[selectedIndex] : null;

  const handleSelectAnnouncement = (item: SyncedAnnouncement) => {
    setSelectedId(item.id);
    if (item.unread) {
      onMarkRead([item.id]);
      pushActivity('Opened & marked read', item);
    }
  };

  const handleStep = (delta: number) => {
    if (selectedIndex < 0) return;
    const next = visibleAnnouncements[selectedIndex + delta];
    if (!next) return;
    handleSelectAnnouncement(next);
  };

  const handleToggleItemRead = (item: SyncedAnnouncement) => {
    const nextAction = item.unread ? 'Marked as read' : 'Marked as unread';
    onToggleRead(item.id);
    pushActivity(nextAction, item);
  };

  const handleConfirmMarkAll = () => {
    const ids = bySearch.filter((a) => a.unread).map((a) => a.id);
    if (ids.length === 0) {
      setConfirmMarkAll(false);
      return;
    }
    onMarkAllRead(ids);
    pushActivity(`Marked ${formatPlural(ids.length, 'notice')} read`, {
      id: 'bulk',
      title: `${formatNumber(ids.length)} notices acknowledged`,
      exhibitionName:
        exhibitionFilter === 'all'
          ? 'All exhibitions'
          : exhibitionOptions.find((o) => o.id === exhibitionFilter)?.name || 'Current view',
    });
    setConfirmMarkAll(false);
  };

  const hasFilters = Boolean(normalizedQuery) || filterMode !== 'all' || exhibitionFilter !== 'all';

  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-4">
        <CardHeader
          title="Announcement inbox"
          subtitle={
            unreadCount > 0
              ? `${formatPlural(unreadCount, 'unread announcement')} across ${formatPlural(
                  exhibitionOptions.length || 1,
                  'exhibition'
                )}.`
              : `${formatPlural(announcements.length, 'announcement')} in history · all read.`
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {unreadCount > 0 ? (
                <span
                  aria-label={`${unreadCount} unread announcements`}
                  className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[#ef4444] px-2 text-xs font-bold text-white tabular-nums"
                >
                  {formatNumber(unreadCount)} unread
                </span>
              ) : (
                <SemanticStatus tone="success" label="All caught up" />
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowActivityLog((prev) => !prev)}
              >
                <Clock className="w-4 h-4" aria-hidden="true" />
                Activity ({formatNumber(activityLog.length)})
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={scopedUnreadCount === 0}
                onClick={() => {
                  if (scopedUnreadCount > 1) {
                    setConfirmMarkAll((prev) => !prev);
                  } else {
                    handleConfirmMarkAll();
                  }
                }}
              >
                <CheckCheck className="w-4 h-4" aria-hidden="true" />
                Mark all read
              </Button>
            </div>
          }
        />

        {confirmMarkAll && scopedUnreadCount > 0 && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning-soft p-4"
          >
            <span className="text-sm font-medium text-foreground">
              Mark {formatPlural(scopedUnreadCount, 'unread announcement')} in this view as read?
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmMarkAll(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleConfirmMarkAll}
              >
                Confirm mark read
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <SegmentedTabs
            value={filterMode}
            onChange={(val) => setFilterMode(val as 'all' | 'unread' | 'pinned')}
            options={[
              { value: 'all', label: `All (${formatNumber(bySearch.length)})` },
              { value: 'unread', label: `Unread (${formatNumber(scopedUnreadCount)})` },
              { value: 'pinned', label: `Pinned (${formatNumber(scopedPinnedCount)})` },
            ]}
          />

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 lg:flex-1 lg:justify-end">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="text"
                role="searchbox"
                aria-label="Search announcements by title or content"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or content…"
                className="min-h-11 w-full bg-card pl-8 pr-8 text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear announcement search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter announcements by exhibition"
              value={exhibitionFilter}
              onChange={(e) => setExhibitionFilter(e.target.value)}
              className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
            >
              <option value="all">All exhibitions ({formatNumber(announcements.length)})</option>
              {scopedExhibitionId && (
                <option value="current">
                  Current workspace{scopedExhibitionName ? ` · ${scopedExhibitionName}` : ''} (
                  {formatNumber(countByExhibition.get(scopedExhibitionId) ?? 0)})
                </option>
              )}
              {exhibitionOptions
                .filter((opt) => opt.id !== scopedExhibitionId)
                .map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name} ({formatNumber(countByExhibition.get(opt.id) ?? 0)})
                  </option>
                ))}
            </select>

            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setFilterMode('all');
                  setExhibitionFilter('all');
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        {visibleAnnouncements.length === 0 ? (
          <EmptyState
            icon={<Megaphone className="w-6 h-6" aria-hidden="true" />}
            title={
              normalizedQuery
                ? 'No matching announcements'
                : filterMode === 'unread' && bySearch.length > 0
                ? 'No unread announcements'
                : filterMode === 'pinned' && bySearch.length > 0
                ? 'No pinned announcements'
                : exhibitionFilter !== 'all'
                ? 'No announcements for this exhibition'
                : 'No announcements yet'
            }
            description={
              normalizedQuery && filterMode !== 'all' && bySearch.length > 0
                ? `No ${filterMode} notices match your search. Switch to All or clear the search.`
                : normalizedQuery
                ? `No announcements match “${searchQuery.trim()}”.`
                : filterMode === 'unread' && bySearch.length > 0
                ? 'Switch to All to read past organiser updates and deadlines.'
                : filterMode === 'pinned' && bySearch.length > 0
                ? 'Organiser-pinned notices will appear here. Switch to All to browse every update.'
                : exhibitionFilter !== 'all'
                ? 'Select All exhibitions to see updates across other shows.'
                : 'Organiser schedules, build-up rules, and deadlines appear here live.'
            }
            action={
              hasFilters ? (
                <div className="flex flex-wrap items-center gap-2">
                  {normalizedQuery && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setSearchQuery('')}
                    >
                      Clear search
                    </Button>
                  )}
                  {filterMode !== 'all' && bySearch.length > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setFilterMode('all')}
                    >
                      View full history
                    </Button>
                  )}
                  {exhibitionFilter !== 'all' && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setExhibitionFilter('all')}
                    >
                      Show all exhibitions
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5 divide-y divide-border/60 rounded-xl border border-border bg-background overflow-hidden">
              {visibleAnnouncements.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const isHighlighted = activeHighlightId === item.id;
                const relative = item.createdAtMs ? formatRelative(item.createdAtMs) : null;

                return (
                  <div
                    key={item.id}
                    id={`inbox-ann-${item.id}`}
                    className={`p-4 transition-colors ${
                      isSelected
                        ? 'bg-card ring-1 ring-inset ring-foreground/20'
                        : 'hover:bg-secondary/40'
                    } ${isHighlighted ? 'ring-2 ring-inset ring-foreground/40 bg-secondary/50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleSelectAnnouncement(item)}
                        className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                          <Megaphone className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {item.unread && (
                              <span
                                className="inline-block size-2 shrink-0 rounded-full bg-[#ef4444]"
                                aria-label="Unread"
                              />
                            )}
                            <span
                              className={`text-sm truncate ${
                                item.unread
                                  ? 'font-semibold text-foreground'
                                  : 'font-medium text-muted-foreground'
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                            {item.pinned && (
                              <Badge
                                variant="outline"
                                className="h-auto border-border bg-card text-foreground"
                              >
                                <Pin aria-hidden="true" />
                                <span>Pinned</span>
                              </Badge>
                            )}
                            <span className="truncate">{item.exhibitionName}</span>
                            {relative && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{relative}</span>
                              </>
                            )}
                          </div>
                          {item.body && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {item.body}
                            </p>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={item.unread ? `Mark "${item.title}" as read` : `Mark "${item.title}" as unread`}
                        title={item.unread ? 'Mark as read' : 'Mark as unread'}
                        onClick={() => handleToggleItemRead(item)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {item.unread ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Circle className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-7 lg:sticky lg:top-4">
              {selectedItem ? (
                <div className="rounded-xl border border-border bg-background p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border/60">
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedItem.unread ? (
                        <SemanticStatus tone="warning" label="Unread" />
                      ) : (
                        <SemanticStatus tone="success" label="Read" />
                      )}
                      {selectedItem.pinned && (
                        <Badge
                          variant="outline"
                          className="h-auto border-border bg-card text-foreground"
                        >
                          <Pin aria-hidden="true" />
                          <span>Pinned</span>
                        </Badge>
                      )}
                      {scopedExhibitionId && selectedItem.exhibitionId === scopedExhibitionId && (
                        <SemanticStatus tone="info" label="Current show" />
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-label="Previous announcement"
                        disabled={selectedIndex <= 0}
                        onClick={() => handleStep(-1)}
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        Prev
                      </Button>
                      <span className="px-2 text-xs text-muted-foreground tabular-nums">
                        {formatNumber(selectedIndex + 1)} / {formatNumber(visibleAnnouncements.length)}
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-label="Next announcement"
                        disabled={selectedIndex >= visibleAnnouncements.length - 1}
                        onClick={() => handleStep(1)}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      {selectedItem.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      <Badge
                        variant="secondary"
                        className="h-auto max-w-full border-border bg-secondary/80 text-foreground"
                      >
                        <CalendarDays aria-hidden="true" />
                        <span className="truncate">{selectedItem.exhibitionName}</span>
                      </Badge>
                      {selectedItem.createdAtMs && (
                        <span>Posted {formatDate(new Date(selectedItem.createdAtMs))}</span>
                      )}
                      {selectedItem.createdAtMs && (
                        <span>({formatRelative(selectedItem.createdAtMs)})</span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <p className="text-sm text-foreground whitespace-pre-line leading-relaxed">
                      {selectedItem.body || 'No additional details provided.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                    <span className="text-xs text-muted-foreground">
                      Viewing announcement {formatNumber(selectedIndex + 1)} of {formatNumber(visibleAnnouncements.length)} in current filter.
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant={selectedItem.unread ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => handleToggleItemRead(selectedItem)}
                      >
                        {selectedItem.unread ? (
                          <>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Mark as read
                          </>
                        ) : (
                          <>
                            <Circle className="h-3 w-3" aria-hidden="true" />
                            Mark as unread
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={<Megaphone className="w-6 h-6" aria-hidden="true" />}
                  title="Select an announcement"
                  description="Choose a notice on the left to inspect its full instructions and deadline details."
                />
              )}
            </div>
          </div>
        )}
      </SurfaceCard>

      {showActivityLog && (
        <SurfaceCard className="space-y-4">
          <CardHeader
            title="Inbox triage activity"
            subtitle="Read and acknowledgement actions recorded during this session."
            action={
              activityLog.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActivityLog([])}
                >
                  Clear log
                </Button>
              ) : undefined
            }
          />
          {activityLog.length === 0 ? (
            <EmptyState
              icon={<Clock className="w-6 h-6" aria-hidden="true" />}
              title="No triage activity yet"
              description="Open an announcement or toggle its read state to log acknowledgements here."
            />
          ) : (
            <div className="divide-y divide-border/60 text-sm">
              {activityLog.map((entry) => (
                <div key={entry.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-medium text-foreground">{entry.action}</span>
                    <span className="text-muted-foreground"> · {entry.title}</span>
                    <span className="text-xs text-muted-foreground"> ({entry.exhibitionName})</span>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                    {formatRelative(entry.at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      )}
    </div>
  );
}
