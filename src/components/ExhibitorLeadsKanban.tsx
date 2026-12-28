import React, { useMemo, useRef, useState } from 'react';
import { LayoutGroup, m as motion } from 'motion/react';
import {
  Check,
  Crown,
  Flame,
  GripVertical,
  StickyNote,
} from 'lucide-react';
import {
  LeadPriorityTag,
  LeadRating,
  LeadTag,
  normalizeLeadPriorityTag,
  WorkspaceLead,
} from '../firebase/phase4Service';
import { formatDate, formatMoney, formatNumber } from '../utils/format';
import { useMotionPreference } from './motion/useMotionPreference';
import { Button, SemanticStatus } from '../design-system/components/Primitives';

const KANBAN_STAGES: readonly {
  rating: LeadRating;
  title: string;
  tone: 'neutral' | 'warning' | 'danger';
  hint: string;
  activeDropClass: string;
}[] = [
  {
    rating: 'Cold',
    title: 'Cold',
    tone: 'neutral',
    hint: 'Early conversations & awareness',
    activeDropClass: 'border-foreground bg-secondary/80',
  },
  {
    rating: 'Warm',
    title: 'Warm',
    tone: 'warning',
    hint: 'Active interest & follow-ups',
    activeDropClass: 'border-warning bg-warning-soft/50',
  },
  {
    rating: 'Hot',
    title: 'Hot',
    tone: 'danger',
    hint: 'High intent & ready for quote',
    activeDropClass: 'border-danger bg-danger-soft/40',
  },
];

export function ExhibitorLeadsKanban({
  leads,
  selectedLeadId,
  selectedLeadIds,
  triagingLeadId,
  updatingDetail,
  today,
  onSelectLead,
  onToggleBulkSelect,
  onMoveLeadStage,
  onToggleVip,
  onOpenQuickNote,
  renderPriorityBadge,
  renderTagChip,
}: {
  leads: WorkspaceLead[];
  selectedLeadId: string | null;
  selectedLeadIds: string[];
  triagingLeadId: string | null;
  updatingDetail: boolean;
  today: string;
  onSelectLead: (leadId: string) => void;
  onToggleBulkSelect: (leadId: string) => void;
  onMoveLeadStage: (lead: WorkspaceLead, nextRating: LeadRating) => void;
  onToggleVip: (lead: WorkspaceLead, isVip: boolean) => void;
  onOpenQuickNote: (lead: WorkspaceLead) => void;
  renderPriorityBadge: (tag?: LeadPriorityTag) => React.ReactNode;
  renderTagChip: (tag: LeadTag) => React.ReactNode;
}) {
  const reduced = useMotionPreference();
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadRating | null>(null);
  const [justMovedLeadId, setJustMovedLeadId] = useState<string | null>(null);
  const [optimisticStageMap, setOptimisticStageMap] = useState<Record<string, LeadRating>>({});
  const clearHighlightTimer = useRef<number | null>(null);

  const leadsByStage = useMemo(() => {
    const grouped: Record<LeadRating, WorkspaceLead[]> = {
      Cold: [],
      Warm: [],
      Hot: [],
    };
    for (const lead of leads) {
      const effectiveStage = optimisticStageMap[lead.id] ?? lead.rating;
      if (effectiveStage === 'Hot') grouped.Hot.push(lead);
      else if (effectiveStage === 'Warm') grouped.Warm.push(lead);
      else grouped.Cold.push(lead);
    }
    return grouped;
  }, [leads, optimisticStageMap]);

  const markMoved = (leadId: string) => {
    setJustMovedLeadId(leadId);
    if (clearHighlightTimer.current !== null) {
      window.clearTimeout(clearHighlightTimer.current);
    }
    clearHighlightTimer.current = window.setTimeout(() => {
      setJustMovedLeadId((prev) => (prev === leadId ? null : prev));
    }, 900);
  };

  const commitStageMove = (lead: WorkspaceLead, nextStage: LeadRating) => {
    const currentStage = optimisticStageMap[lead.id] ?? lead.rating;
    if (currentStage === nextStage) return;

    setOptimisticStageMap((prev) => ({ ...prev, [lead.id]: nextStage }));
    markMoved(lead.id);
    onMoveLeadStage(lead, nextStage);

    window.setTimeout(() => {
      setOptimisticStageMap((prev) => {
        if (!(lead.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[lead.id];
        return copy;
      });
    }, 1200);
  };

  const handleDropOnStage = (stage: LeadRating) => {
    setDragOverStage(null);
    if (!draggedLeadId) return;
    const lead = leads.find((item) => item.id === draggedLeadId);
    setDraggedLeadId(null);
    if (!lead || triagingLeadId === lead.id || updatingDetail) return;
    commitStageMove(lead, stage);
  };

  return (
    <LayoutGroup id="exhibitor-leads-kanban">
      <div
        className="lead-pipeline grid grid-cols-1 md:grid-cols-3 gap-4 items-start"
        role="region"
        aria-label="Lead pipeline kanban board"
      >
        {KANBAN_STAGES.map((stage) => {
          const columnLeads = leadsByStage[stage.rating];
          const columnValue = columnLeads.reduce(
            (sum, lead) => sum + (lead.estimatedValue || 0),
            0
          );
          const isDropTarget = dragOverStage === stage.rating && draggedLeadId !== null;

          return (
            <motion.section
              key={stage.rating}
              data-rating={stage.rating.toLowerCase()}
              layout={!reduced}
              aria-label={`${stage.title} stage (${columnLeads.length})`}
              onDragOver={(event) => {
                if (!draggedLeadId) return;
                event.preventDefault();
                if (dragOverStage !== stage.rating) {
                  setDragOverStage(stage.rating);
                }
              }}
              onDragLeave={(event) => {
                const next = event.relatedTarget as Node | null;
                if (!next || !event.currentTarget.contains(next)) {
                  setDragOverStage((prev) => (prev === stage.rating ? null : prev));
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                handleDropOnStage(stage.rating);
              }}
              transition={{
                layout: reduced ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 34 },
              }}
              className={`rounded-2xl border p-4 space-y-4 transition-colors duration-150 ${
                isDropTarget
                  ? `${stage.activeDropClass} ring-2 ring-ring/40`
                  : 'border-border bg-secondary/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-border/60">
                <div className="min-w-0 space-y-2">
                  <div className="flex items-center gap-2">
                    <SemanticStatus tone={stage.tone} label={stage.title} />
                    <span
                      key={columnLeads.length}
                      className="kapt-badge-in inline-flex items-center justify-center rounded-md bg-card border border-border px-2 py-1 text-xs font-semibold tabular-nums text-foreground"
                    >
                      {formatNumber(columnLeads.length)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{stage.hint}</p>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-foreground shrink-0">
                  {formatMoney(columnValue)}
                </span>
              </div>

              <div className="space-y-2 min-h-24">
                {columnLeads.length === 0 ? (
                  <div
                    className={`rounded-xl border border-dashed p-4 text-center text-xs transition-colors duration-150 ${
                      isDropTarget
                        ? 'border-foreground bg-card text-foreground font-medium'
                        : 'border-border text-subtle'
                    }`}
                  >
                    {isDropTarget
                      ? `Release to move lead to ${stage.title}`
                      : `Drag a lead here to mark ${stage.title}`}
                  </div>
                ) : (
                  columnLeads.map((lead) => {
                    const active = selectedLeadId === lead.id;
                    const checked = selectedLeadIds.includes(lead.id);
                    const overdue = !!lead.followUpDate && lead.followUpDate < today;
                    const dueToday = !!lead.followUpDate && lead.followUpDate === today;
                    const isVip = normalizeLeadPriorityTag(lead.priorityTag) === 'VIP';
                    const rowBusy = triagingLeadId === lead.id;
                    const isDragging = draggedLeadId === lead.id;
                    const justMoved = justMovedLeadId === lead.id;
                    const effectiveStage = optimisticStageMap[lead.id] ?? lead.rating;
                    const leadTags = lead.tags ?? [];
                    const visibleTags = leadTags.slice(0, 3);
                    const extraTags = leadTags.length - visibleTags.length;

                    return (
                      <motion.article
                        key={lead.id}
                        layout={!reduced}
                        layoutId={`kanban-lead-${lead.id}`}
                        initial={reduced ? false : { opacity: 0, scale: 0.96 }}
                        animate={{
                          opacity: isDragging ? 0.55 : 1,
                          scale: isDragging ? 0.98 : 1,
                        }}
                        transition={{
                          layout: reduced
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 },
                          opacity: { duration: reduced ? 0 : 0.18 },
                          scale: { duration: reduced ? 0 : 0.18 },
                        }}
                        draggable={!rowBusy && !updatingDetail}
                        onDragStart={() => {
                          setDraggedLeadId(lead.id);
                          setDragOverStage(null);
                        }}
                        onDragEnd={() => {
                          setDraggedLeadId(null);
                          setDragOverStage(null);
                        }}
                        aria-label={`Lead card ${lead.fullName} in ${effectiveStage}`}
                        className={`rounded-xl border bg-card p-4 space-y-2 transition-colors duration-150 ${
                          !rowBusy && !updatingDetail ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          justMoved
                            ? 'border-foreground ring-2 ring-ring/40'
                            : active
                            ? 'border-foreground bg-secondary/40'
                            : 'border-border hover:border-foreground/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleBulkSelect(lead.id)}
                              aria-label={`Select ${lead.fullName} for bulk actions`}
                              className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-foreground cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() => onSelectLead(lead.id)}
                              className="min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                            >
                              <div className="text-sm font-semibold text-foreground truncate">
                                {lead.fullName}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                {lead.company}
                                {lead.jobTitle ? ` · ${lead.jobTitle}` : ''}
                              </div>
                            </button>
                          </div>
                          <GripVertical
                            className="w-4 h-4 text-subtle shrink-0 mt-1"
                            aria-hidden="true"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {renderPriorityBadge(lead.priorityTag)}
                            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                              {formatMoney(lead.estimatedValue || 0)}
                            </span>
                          </div>
                          <span
                            className={`text-xs tabular-nums ${
                              overdue ? 'text-danger font-medium' : 'text-subtle'
                            }`}
                          >
                            {lead.followUpDate
                              ? `${overdue ? 'Overdue ·' : dueToday ? 'Due today ·' : 'Follow up'} ${formatDate(lead.followUpDate)}`
                              : `Captured ${formatDate(lead.captureDay)}`}
                          </span>
                        </div>

                        {visibleTags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            {visibleTags.map((tag) => (
                              <React.Fragment key={`${tag.label}:${tag.color}`}>
                                {renderTagChip(tag)}
                              </React.Fragment>
                            ))}
                            {extraTags > 0 && (
                              <span
                                key={extraTags}
                                className="kapt-badge-in text-xs font-medium text-subtle"
                              >
                                +{extraTags} more
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
                          <div
                            className="flex flex-wrap items-center gap-2"
                            role="group"
                            aria-label={`Move ${lead.fullName} stage`}
                          >
                            {(['Cold', 'Warm', 'Hot'] as LeadRating[]).map((target) => {
                              const current = effectiveStage === target;
                              return (
                                <button
                                  key={target}
                                  type="button"
                                  disabled={rowBusy || updatingDetail}
                                  aria-pressed={current}
                                  onClick={() => {
                                    if (!current) commitStageMove(lead, target);
                                  }}
                                  className={`kapt-chip-transition inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                                    current
                                      ? 'border-foreground bg-foreground text-background'
                                      : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                                  }`}
                                >
                                  {current && target === 'Hot' ? (
                                    <Flame className="w-3 h-3" aria-hidden="true" />
                                  ) : current ? (
                                    <Check className="w-3 h-3" aria-hidden="true" />
                                  ) : null}
                                  <span>{target}</span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={isVip ? 'primary' : 'ghost'}
                              aria-pressed={isVip}
                              disabled={rowBusy || updatingDetail}
                              onClick={() => onToggleVip(lead, isVip)}
                            >
                              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                              VIP
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={rowBusy || updatingDetail}
                              aria-label={`Quick note for ${lead.fullName}`}
                              onClick={() => onOpenQuickNote(lead)}
                            >
                              <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })
                )}
              </div>
            </motion.section>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
