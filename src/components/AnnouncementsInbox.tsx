import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, m as motion } from 'motion/react';
import {
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Circle,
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
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [exhibitionFilter, setExhibitionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightedAnnouncementId) return;
    setFilterMode('all');
    setExhibitionFilter('all');
    setSearchQuery('');
    setExpandedIds((prev) => ({ ...prev, [highlightedAnnouncementId]: true }));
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
        setExpandedIds((prev) => ({ ...prev, [a.id]: true }));
        if (a.unread) onMarkRead([a.id]);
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

  const visibleAnnouncements = useMemo(() => {
    if (filterMode === 'unread') {
      return bySearch.filter((a) => a.unread);
    }
    return bySearch;
  }, [bySearch, filterMode]);

  const allExpanded =
    visibleAnnouncements.length > 0 &&
    visibleAnnouncements.every((a) => Boolean(expandedIds[a.id]));

  const toggleExpand = (item: SyncedAnnouncement) => {
    const nextExpanded = !expandedIds[item.id];
    setExpandedIds((prev) => ({ ...prev, [item.id]: nextExpanded }));
    if (nextExpanded && item.unread) {
      onMarkRead([item.id]);
    }
  };

  const toggleExpandAll = () => {
    if (allExpanded) {
      const next = { ...expandedIds };
      for (const a of visibleAnnouncements) {
        delete next[a.id];
      }
      setExpandedIds(next);
    } else {
      const next = { ...expandedIds };
      const unreadToMark: string[] = [];
      for (const a of visibleAnnouncements) {
        next[a.id] = true;
        if (a.unread) unreadToMark.push(a.id);
      }
      setExpandedIds(next);
      if (unreadToMark.length > 0) {
        onMarkRead(unreadToMark);
      }
    }
  };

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
              {visibleAnnouncements.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={toggleExpandAll}
                >
                  {allExpanded ? 'Collapse all' : 'Expand history'}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={scopedUnreadCount === 0}
                onClick={() => onMarkAllRead(bySearch.filter((a) => a.unread).map((a) => a.id))}
              >
                <CheckCheck className="w-4 h-4" aria-hidden="true" />
                Mark all read
              </Button>
            </div>
          }
        />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <SegmentedTabs
            value={filterMode}
            onChange={(val) => setFilterMode(val as 'all' | 'unread')}
            options={[
              { value: 'all', label: `All history (${formatNumber(bySearch.length)})` },
              { value: 'unread', label: `Unread (${formatNumber(scopedUnreadCount)})` },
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
                : exhibitionFilter !== 'all'
                ? 'No announcements for this exhibition'
                : 'No announcements yet'
            }
            description={
              normalizedQuery && filterMode === 'unread' && bySearch.length > 0
                ? 'No unread notices match your search. Switch to All history or clear the search.'
                : normalizedQuery
                ? `No announcements match “${searchQuery.trim()}”.`
                : filterMode === 'unread' && bySearch.length > 0
                ? 'Switch to All history to read past organiser updates and deadlines.'
                : exhibitionFilter !== 'all'
                ? 'Select All exhibitions to see updates across other shows.'
                : 'Organiser schedules, build-up rules, and deadlines appear here live.'
            }
            action={
              normalizedQuery ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setSearchQuery('')}
                  >
                    Clear search
                  </Button>
                  {filterMode === 'unread' && bySearch.length > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setFilterMode('all')}
                    >
                      View full history
                    </Button>
                  )}
                </div>
              ) : filterMode === 'unread' && bySearch.length > 0 ? (
                <Button type="button" variant="secondary" size="sm" onClick={() => setFilterMode('all')}>
                  View full history
                </Button>
              ) : exhibitionFilter !== 'all' ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setExhibitionFilter('all')}
                >
                  Show all exhibitions
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-border/60">
            {visibleAnnouncements.map((item) => {
              const isExpanded = Boolean(expandedIds[item.id]);
              const isHighlighted = activeHighlightId === item.id;
              const isCurrentShow = Boolean(
                scopedExhibitionId && item.exhibitionId === scopedExhibitionId
              );
              const relative = item.createdAtMs ? formatRelative(item.createdAtMs) : null;
              const formattedDate = item.createdAtMs ? formatDate(new Date(item.createdAtMs)) : null;

              return (
                <div
                  key={item.id}
                  id={`inbox-ann-${item.id}`}
                  className={`py-4 transition-colors ${
                    isHighlighted ? 'rounded-xl bg-secondary/50 px-3 -mx-3 ring-2 ring-foreground/25' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleExpand(item)}
                      className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                        <Megaphone className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {item.unread && (
                            <span
                              className="inline-block size-2 shrink-0 rounded-full bg-[#ef4444]"
                              aria-label="Unread"
                            />
                          )}
                          <span
                            className={`text-sm ${
                              item.unread
                                ? 'font-semibold text-foreground'
                                : 'font-medium text-muted-foreground'
                            }`}
                          >
                            {item.title}
                          </span>
                          {item.unread && (
                            <span className="inline-flex items-center rounded-full bg-[#ef4444]/15 px-2 py-1 text-xs font-semibold text-[#ef4444]">
                              New
                            </span>
                          )}
                          {item.pinned && (
                            <Badge
                              variant="outline"
                              className="h-auto border-border bg-card text-foreground"
                            >
                              <Pin aria-hidden="true" />
                              <span>Pinned</span>
                            </Badge>
                          )}
                          <Badge
                            variant="secondary"
                            className="h-auto max-w-full border-border bg-secondary/80 text-foreground"
                          >
                            <CalendarDays aria-hidden="true" />
                            <span className="truncate">{item.exhibitionName}</span>
                          </Badge>
                          {isCurrentShow && (
                            <SemanticStatus tone="info" label="Current show" />
                          )}
                        </div>

                        {(relative || formattedDate) && (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                            {relative && <span>{relative}</span>}
                            {relative && formattedDate && <span aria-hidden="true">·</span>}
                            {formattedDate && <span>{formattedDate}</span>}
                          </div>
                        )}

                        {!isExpanded && item.body && (
                          <p className="text-sm text-muted-foreground line-clamp-1">
                            {item.body}
                          </p>
                        )}
                      </div>
                      <span className="mt-2 shrink-0 text-muted-foreground">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label={item.unread ? `Mark "${item.title}" as read` : `Mark "${item.title}" as unread`}
                      title={item.unread ? 'Mark as read' : 'Mark as unread'}
                      onClick={() => onToggleRead(item.id)}
                      className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {item.unread ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Circle className="h-3 w-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={reducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                        animate={reducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: reducedMotion ? 0 : 0.18 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3 ml-8 rounded-xl border border-border bg-background p-4 space-y-2">
                          <p className="text-sm text-foreground whitespace-pre-line leading-relaxed">
                            {item.body || 'No additional details provided.'}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs text-muted-foreground">
                            <span>
                              {item.exhibitionName}
                              {formattedDate ? ` · Posted ${formattedDate}` : ''}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => onToggleRead(item.id)}
                            >
                              {item.unread ? 'Mark as read' : 'Mark as unread'}
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
