import { FilterToolbar } from '@/components/FilterToolbar'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify, useConfirm, useToast } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { getTenantProfile, senderEmail } from '../tenant/tenantProfile';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  History,
  Lock,
  Mail,
  Rocket,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AuditLog, Exhibition, ExhibitorWorkspace, Organisation } from '../firebase/kaptService';
import { emitPlatformEvent, type NotificationCategory, type NotificationPriority } from '../firebase/notificationService';
import { UserProfile } from '../firebase/authContext';
import { LicenceBatch, NotificationLog } from '../firebase/phase2Service';
import {
  Commission,
  ExclusivesProduct,
  PartnerProfile,
  RentalOrder,
} from '../firebase/phase3Service';
import {
  computeCommercialLaunchReadiness,
  downloadCompanyFinancialLedgerCsv,
  expireOverdueWorkspacesAdmin,
  runExhibitionReportingTransitionAdmin,
  sendLicencePaymentReminderAdmin,
  SupportTicket,
  SupportTicketPriority,
  SupportTicketStatus,
  updateSupportTicketAdmin,
} from '../firebase/phase5Service';
import {
  Button,
  CardHeader,
  EmptyState,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  SupportComposer,
  SupportSlaBadge,
  SupportThread,
  supportSlaState,
  supportThreadMessages,
  supportTimeMillis,
} from './SupportConversation';
import { formatDate, formatMoney, formatNumber, formatPlural, formatRelative } from '../utils/format';

type LocalAdminAudit = { action: string; target: string; actor: string; at: number; ticketId?: string };

function notifyAdminEvent(params: {
  actorUid: string;
  actorName: string;
  eventType: string;
  category: NotificationCategory;
  priority?: NotificationPriority;
  title: string;
  description: string;
  entityType: string;
  entityId: string;
  recipientUid?: string;
  route?: string;
  exhibitionId?: string;
  exhibitionName?: string;
  eventKey?: string;
}) {
  if (!params.actorUid) return;
  const recipients = Array.from(new Set([params.actorUid, params.recipientUid].filter(Boolean) as string[]));
  void emitPlatformEvent({
    eventType: params.eventType,
    category: params.category,
    priority: params.priority ?? 'informational',
    title: params.title,
    description: params.description,
    actorUid: params.actorUid,
    actorName: params.actorName || 'Super Admin',
    recipientUids: recipients,
    role: 'super_admin',
    exhibitionId: params.exhibitionId,
    exhibitionName: params.exhibitionName,
    entityType: params.entityType,
    entityId: params.entityId,
    eventKey: params.eventKey,
    actionStatus: params.priority === 'urgent' || params.priority === 'action_required' ? 'pending' : 'none',
    destination: {
      role: 'super_admin',
      route: params.route || 'admin/overview',
      entityId: params.entityId,
      exhibitionId: params.exhibitionId,
    },
  }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Super Admin Support Queue (§20 & ADM-13)
// ---------------------------------------------------------------------------
export function AdminSupportPanel({
  tickets,
  actorUid,
  actorName,
  onMutated,
}: {
  tickets: SupportTicket[];
  actorUid: string;
  actorName: string;
  onMutated: () => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<'All' | SupportTicketStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | SupportTicketPriority>('All');
  const [slaOnly, setSlaOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('ticket') || '';
  });
  const [editStatus, setEditStatus] = useState<SupportTicketStatus>('In progress');
  const [editPriority, setEditPriority] = useState<SupportTicketPriority>('Normal');
  const [editTeam, setEditTeam] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [quickBusyId, setQuickBusyId] = useState<string | null>(null);
  const [showTriageForm, setShowTriageForm] = useState(false);
  const [confirmResolveId, setConfirmResolveId] = useState<string | null>(null);
  const [confirmSwitchId, setConfirmSwitchId] = useState<string | null>(null);
  const [triageAudit, setTriageAudit] = useState<LocalAdminAudit[]>([]);

  const logTicketAudit = (ticket: SupportTicket, action: string, eventType: string, priority: NotificationPriority = 'informational', description?: string) => {
    setTriageAudit((prev) => [
      { action, target: `${ticket.id} · ${ticket.subject}`, actor: actorName, at: Date.now(), ticketId: ticket.id },
      ...prev.slice(0, 49),
    ]);
    notifyAdminEvent({
      actorUid,
      actorName,
      recipientUid: ticket.requesterUid,
      eventType,
      category: 'support',
      priority,
      title: action,
      description: description || `${action} for ticket "${ticket.subject}".`,
      entityType: 'support_ticket',
      entityId: ticket.id,
      route: 'admin/support',
      exhibitionName: ticket.exhibitionName,
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (slaOnly && !(t.status !== 'Resolved' && supportSlaState(t)?.tone === 'danger')) return false;
      if (q) {
        const hay = `${t.id} ${t.subject} ${t.requesterName} ${t.requesterEmail} ${t.category} ${t.exhibitionName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, priorityFilter, slaOnly, query]);

  const selected = useMemo(
    () => (selectedId ? filtered.find((t) => t.id === selectedId) ?? null : null),
    [filtered, selectedId]
  );

  const selectedIndex = selected ? filtered.findIndex((t) => t.id === selected.id) : -1;
  const hasUnsavedEdit = Boolean(
    showTriageForm &&
    selected &&
    (editStatus !== selected.status ||
      editPriority !== selected.priority ||
      editTeam !== (selected.assignedTeam || 'Customer Support Desk') ||
      editNotes !== (selected.resolutionNotes || ''))
  );

  const requestSelectTicket = (nextId: string) => {
    if (nextId === selectedId) return;
    if (hasUnsavedEdit) {
      setConfirmSwitchId(nextId);
      return;
    }
    setConfirmResolveId(null);
    setConfirmSwitchId(null);
    setSelectedId(nextId);
  };

  useEffect(()=>{
    const select=(event:Event)=>{
      const id=(event as CustomEvent<string>).detail
      if(!tickets.some(ticket=>ticket.id===id))return
      setStatusFilter('All')
      setPriorityFilter('All')
      setSlaOnly(false)
      setQuery('')
      setSelectedId(id)
    }
    window.addEventListener('kapt:ticket',select)
    return ()=>window.removeEventListener('kapt:ticket',select)
  },[tickets])

  // Keep `?ticket=` in the URL in sync; support ticket deep links restore
  // on load; browser back/forward restores which ticket is selected.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (selected?.id) url.searchParams.set('ticket', selected.id);
    else url.searchParams.delete('ticket');
    window.history.replaceState(null, '', url.toString());
  }, [selected?.id]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const ticketId = params.get('ticket');
      if (ticketId) setSelectedId(ticketId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (selected) {
      setSelectedId(selected.id);
      setEditStatus(selected.status);
      setEditPriority(selected.priority);
      setEditTeam(selected.assignedTeam || 'Customer Support Desk');
      setEditNotes(selected.resolutionNotes || '');
      setShowTriageForm(false);
      setConfirmResolveId(null);
      setConfirmSwitchId(null);
    }
  }, [selected?.id]);

  const applyQuickTriage = async (
    ticket: SupportTicket,
    patch: { status?: SupportTicketStatus; priority?: SupportTicketPriority },
    label: string,
    notifPriority: NotificationPriority = 'informational'
  ) => {
    if (quickBusyId) return;
    setQuickBusyId(ticket.id);
    try {
      const nextStatus = patch.status ?? ticket.status;
      const nextPriority = patch.priority ?? ticket.priority;
      await updateSupportTicketAdmin({
        ticket,
        status: nextStatus,
        priority: nextPriority,
        assignedTeam: ticket.assignedTeam || 'Customer Support Desk',
        resolutionNotes: ticket.resolutionNotes || '',
        actorUid,
        actorName,
      });
      logTicketAudit(
        ticket,
        label,
        `support_ticket_${nextStatus.toLowerCase().replace(/\s+/g, '_')}`,
        notifPriority,
        `Ticket "${ticket.subject}" updated (${nextStatus} · ${nextPriority}).`
      );
      setConfirmResolveId(null);
      notify.success(label, ticket.subject);
      await onMutated();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setQuickBusyId(null);
    }
  };

  const commitSaveTicket = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateSupportTicketAdmin({
        ticket: selected,
        status: editStatus,
        priority: editPriority,
        assignedTeam: editTeam,
        resolutionNotes: editNotes,
        actorUid,
        actorName,
      });
      logTicketAudit(
        selected,
        editStatus === 'Resolved' ? 'Ticket resolved' : 'Ticket triaged',
        'support_ticket_updated',
        editPriority === 'Urgent' ? 'urgent' : editStatus === 'Resolved' ? 'informational' : 'action_required',
        `Status: ${editStatus}, Priority: ${editPriority}, Team: ${editTeam || 'Support Desk'}.`
      );
      await onMutated();
      setShowTriageForm(false);
      setConfirmResolveId(null);
      notify.success('Support ticket updated', selected.subject);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (editStatus === 'Resolved' && selected.status !== 'Resolved' && confirmResolveId !== selected.id) {
      setConfirmResolveId(selected.id);
      return;
    }
    await commitSaveTicket();
  };

  const openCount = tickets.filter((t) => t.status === 'Open').length;
  const urgentCount = tickets.filter((t) => t.priority === 'Urgent' && t.status !== 'Resolved').length;
  const slaBreachedCount = tickets.filter(
    (t) => t.status !== 'Resolved' && supportSlaState(t)?.tone === 'danger'
  ).length;
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;
  const selectedAudit = selected ? triageAudit.filter((a) => a.ticketId === selected.id) : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <SurfaceCard className={selected ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
        <CardHeader
          title="Support ticket queue"
          subtitle={`${formatNumber(openCount)} open · ${formatNumber(urgentCount)} urgent · ${formatNumber(slaBreachedCount)} SLA breached`}
        />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {[
            { label: 'Open', count: openCount, tone: openCount ? 'warning' : 'neutral', active: statusFilter === 'Open' && !slaOnly, onClick: () => { setSlaOnly(false); setStatusFilter(statusFilter === 'Open' ? 'All' : 'Open'); } },
            { label: 'Urgent', count: urgentCount, tone: urgentCount ? 'danger' : 'neutral', active: priorityFilter === 'Urgent' && !slaOnly, onClick: () => { setSlaOnly(false); setPriorityFilter(priorityFilter === 'Urgent' ? 'All' : 'Urgent'); } },
            { label: 'SLA breached', count: slaBreachedCount, tone: slaBreachedCount ? 'danger' : 'neutral', active: slaOnly, onClick: () => setSlaOnly((v) => !v) },
            { label: 'Resolved', count: resolvedCount, tone: resolvedCount ? 'success' : 'neutral', active: statusFilter === 'Resolved' && !slaOnly, onClick: () => { setSlaOnly(false); setStatusFilter(statusFilter === 'Resolved' ? 'All' : 'Resolved'); } },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-pressed={chip.active}
              onClick={chip.onClick}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                chip.active ? 'border-primary bg-secondary font-semibold text-foreground' : 'border-border bg-card hover:bg-secondary/60 text-foreground'
              }`}
            >
              <SemanticStatus tone={chip.tone as 'danger' | 'warning' | 'success' | 'neutral'} label={chip.label} />
              <strong className="tabular-nums">{formatNumber(chip.count)}</strong>
            </button>
          ))}
        </div>

            <FilterToolbar
              active={[statusFilter !== 'All' && statusFilter, priorityFilter !== 'All' && priorityFilter, slaOnly && 'SLA breached', query.trim() && `"${query.trim()}"`]}
              reset={() => { setStatusFilter('All'); setPriorityFilter('All'); setSlaOnly(false); setQuery(''); }}
              primary={
                <Input
                  type="search"
                  aria-label="Search support tickets"
                  placeholder="Search subject, ID, requester, or exhibition"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              }
            >
              <select
                aria-label="Filter tickets by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | SupportTicketStatus)}
                className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                <option value="All">All statuses</option>
                <option value="Open">Open</option>
                <option value="In progress">In progress</option>
                <option value="Resolved">Resolved</option>
              </select>
              <select
                aria-label="Filter tickets by priority"
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(e.target.value as 'All' | SupportTicketPriority)
                }
                className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                <option value="All">All priorities</option>
                <option value="Urgent">Urgent</option>
                <option value="Normal">Normal</option>
              </select>
            </FilterToolbar>


        {filtered.length === 0 ? (
          <EmptyState
            icon={<Mail className="w-6 h-6" aria-hidden="true" />}
            title={tickets.length ? 'No matching support tickets' : 'Support queue is clear'}
            description={
              tickets.length
                ? 'No support tickets match the active filters or search query.'
                : 'New exhibitor, organiser, and partner tickets will appear here for triage.'
            }
            action={
              (statusFilter !== 'All' || priorityFilter !== 'All' || slaOnly || query.trim()) ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setStatusFilter('All');
                      setPriorityFilter('All');
                      setSlaOnly(false);
                      setQuery('');
                    }}
                  >
                    Clear filters
                  </Button>
                  {slaBreachedCount > 0 && !slaOnly && (
                    <Button type="button" variant="outline" size="sm" onClick={() => { setStatusFilter('All'); setPriorityFilter('All'); setSlaOnly(true); }}>
                      Show SLA breached ({slaBreachedCount})
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((t) => (
              <MovingRow as="div" key={t.id}>
                <div
                  className={`py-4 px-4 -mx-4 rounded-xl border transition-colors duration-150 space-y-2 ${
                    selected?.id === t.id
                      ? 'bg-secondary border-border'
                      : 'border-transparent hover:bg-secondary/60'
                  }`}
                >
                  <UiButton variant="plain" size="custom"
                    type="button"
                    aria-pressed={selected?.id === t.id}
                    onClick={() => requestSelectTicket(t.id)}
                    className="w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-sm text-foreground truncate">
                        {t.subject}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {t.priority === 'Urgent' && <SemanticStatus tone="danger" label="Urgent" />}
                        <SemanticStatus
                          tone={
                            t.status === 'Resolved'
                              ? 'success'
                              : t.status === 'In progress'
                              ? 'info'
                              : 'warning'
                          }
                          label={t.status}
                        />
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {t.requesterName} ({t.requesterRole}) · {t.category} ·{' '}
                      {t.exhibitionName || 'Platform'}
                    </div>
                  </UiButton>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <SupportSlaBadge ticket={t} />
                      <span className="text-sm text-subtle">
                        {supportThreadMessages(t).length} message
                        {supportThreadMessages(t).length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {t.status === 'Open' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          loading={quickBusyId === t.id}
                          onClick={() => void applyQuickTriage(t, { status: 'In progress' }, 'Ticket started', 'informational')}
                        >
                          Start
                        </Button>
                      )}
                      {t.status !== 'Resolved' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={quickBusyId === t.id}
                          onClick={() =>
                            void applyQuickTriage(
                              t,
                              { priority: t.priority === 'Urgent' ? 'Normal' : 'Urgent' },
                              t.priority === 'Urgent' ? 'Priority set to Normal' : 'Escalated to Urgent',
                              t.priority === 'Urgent' ? 'informational' : 'urgent'
                            )
                          }
                        >
                          {t.priority === 'Urgent' ? 'Set normal' : 'Mark urgent'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </MovingRow>
            ))}
          </div>
        )}
      </SurfaceCard>

      {selected && (
        <SurfaceCard className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
          <CardHeader
            title="Ticket triage & reply"
            subtitle={filtered.length > 1 ? `Ticket ${selectedIndex + 1} of ${filtered.length}` : undefined}
            action={
              <div className="flex flex-wrap items-center gap-2">
                {filtered.length > 1 && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Previous ticket"
                      disabled={selectedIndex <= 0}
                      onClick={() => selectedIndex > 0 && requestSelectTicket(filtered[selectedIndex - 1].id)}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Next ticket"
                      disabled={selectedIndex < 0 || selectedIndex >= filtered.length - 1}
                      onClick={() => selectedIndex < filtered.length - 1 && requestSelectTicket(filtered[selectedIndex + 1].id)}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant={showTriageForm ? 'secondary' : 'primary'}
                  size="sm"
                  data-create={showTriageForm ? undefined : ''}
                  aria-expanded={showTriageForm}
                  onClick={() => setShowTriageForm((value) => !value)}
                >
                  {showTriageForm ? 'Close editor' : 'Edit ticket'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Close ticket panel"
                  onClick={() => requestSelectTicket('')}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            }
          />

          {confirmSwitchId !== null && (
            <div role="alertdialog" aria-label="Unsaved edits confirmation" className="rounded-xl border border-warning/40 bg-warning/5 p-4 space-y-2 text-sm">
              <div className="font-medium text-foreground">Discard unsaved triage edits?</div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    const target = confirmSwitchId;
                    setConfirmSwitchId(null);
                    setShowTriageForm(false);
                    setSelectedId(target);
                  }}
                >
                  Discard edits
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => setConfirmSwitchId(null)}>
                  Keep editing
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {selected.status === 'Open' && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={quickBusyId === selected.id}
                onClick={() => void applyQuickTriage(selected, { status: 'In progress' }, 'Ticket started')}
              >
                Mark in progress
              </Button>
            )}
            {selected.status !== 'Resolved' && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={quickBusyId === selected.id}
                  onClick={() => setConfirmResolveId(selected.id)}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Resolve ticket
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    logTicketAudit(selected, 'SLA alert escalated', 'support_sla_escalation', 'urgent', `Escalated "${selected.subject}" for urgent review.`);
                    notify.success('SLA alert logged', selected.subject);
                  }}
                >
                  <BellRing className="w-4 h-4" aria-hidden="true" />
                  Send SLA alert
                </Button>
              </>
            )}
          </div>

          {confirmResolveId === selected.id && (
            <div role="alertdialog" aria-label="Confirm resolve ticket" className="rounded-xl border border-border bg-secondary p-4 space-y-2 text-sm">
              <div className="flex items-start gap-2 font-medium text-foreground">
                <AlertTriangle className="w-4 h-4 text-warning mt-1 shrink-0" aria-hidden="true" />
                <span>Mark “{selected.subject}” as Resolved and notify the requester?</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  loading={saving || quickBusyId === selected.id}
                  onClick={() =>
                    showTriageForm && editStatus === 'Resolved'
                      ? void commitSaveTicket()
                      : void applyQuickTriage(selected, { status: 'Resolved' }, 'Ticket resolved')
                  }
                >
                  Confirm resolve
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => setConfirmResolveId(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="p-4 kapt-panel space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono text-sm text-subtle">{selected.id}</div>
                <SupportSlaBadge ticket={selected} />
              </div>
              <div className="text-sm font-semibold text-foreground">{selected.subject}</div>
              <div className="text-sm text-muted-foreground">
                From {selected.requesterName} ({selected.requesterRole}) · {selected.requesterEmail}
              </div>
              <div className="text-sm text-muted-foreground">
                {selected.category} · {selected.assignedTeam || 'Support Desk'} ·{' '}
                {selected.exhibitionName || 'Platform'}
              </div>
              <div className="text-sm text-subtle">
                Opened {formatRelative(supportTimeMillis(selected.createdAt) ?? Date.now())}
              </div>
            </div>

              <div>
                <div className="text-sm font-semibold text-foreground">Conversation</div>
                <div className="mt-2 max-h-[320px] overflow-y-auto pr-1">
                  <SupportThread ticket={selected} />
                </div>
              </div>

              <div className="border-t border-secondary pt-4">
                <SupportComposer
                  ticket={selected}
                  authorRole="kapt"
                  authorUid={actorUid}
                  authorName={actorName}
                  onSent={onMutated}
                />
              </div>

              {showTriageForm && (
              <form
                data-reveal=""
                onSubmit={handleSaveTicket}
                className="space-y-4 border-t border-secondary pt-4"
              >
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="adm-tkt-status">
                      Status
                    </label>
                    <select
                      id="adm-tkt-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as SupportTicketStatus)}
                      className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                    >
                      <option value="Open">Open</option>
                      <option value="In progress">In progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="adm-tkt-prio">
                      Priority
                    </label>
                    <select
                      id="adm-tkt-prio"
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as SupportTicketPriority)}
                      className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                    >
                      <option value="Normal">Normal</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="adm-tkt-team">
                    Assigned {getTenantProfile().name} permission group / team
                  </label>
                  <Input
                    id="adm-tkt-team"
                    value={editTeam}
                    onChange={(e) => setEditTeam(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="adm-tkt-notes">
                    Resolution summary
                  </label>
                  <Textarea
                    id="adm-tkt-notes"
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Summarise the outcome. This is added to the conversation when the ticket is marked Resolved."
                    className="w-full p-4 rounded-lg border border-border bg-background text-sm"
                  />
                  <p className="mt-1 text-sm text-subtle">
                    Resolving with a summary posts it to the customer thread and logs a notice in-app
                    (no external email is sent).
                  </p>
                </div>

                <Button type="submit" variant="primary" className="w-full" loading={saving}>
                  {saving ? 'Updating ticket…' : 'Update support ticket'}
                </Button>
              </form>
              )}

              <div className="border-t border-secondary pt-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <History className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                  <span>Triage audit trail</span>
                </div>
                {selectedAudit.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No triage actions logged for this ticket yet.</p>
                ) : (
                  <div className="divide-y divide-secondary text-sm">
                    {selectedAudit.slice(0, 6).map((entry, idx) => (
                      <div key={`${entry.at}-${idx}`} className="py-2 flex items-center justify-between gap-2">
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          <strong className="text-foreground">{entry.action}</strong>{' '}
                          <span className="text-muted-foreground">by {entry.actor}</span>
                        </span>
                        <span className="text-subtle shrink-0 tabular-nums">{formatRelative(entry.at)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Super Admin Financial Reconciliation, Expiration Sweep & 30-Point MVCP Audit
// ---------------------------------------------------------------------------
export function AdminLaunchReadinessPanel({
  exhibitions,
  users,
  orgs,
  workspaces,
  batches,
  products,
  rentalOrders,
  partners,
  commissions,
  notifications,
  tickets,
  auditLogs,
  bookingProfilesCount,
  engagementStatsCount,
  actorUid,
  actorName,
  onMutated,
}: {
  exhibitions: Exhibition[];
  users: UserProfile[];
  orgs: Organisation[];
  workspaces: ExhibitorWorkspace[];
  batches: LicenceBatch[];
  products: ExclusivesProduct[];
  rentalOrders: RentalOrder[];
  partners: PartnerProfile[];
  commissions: Commission[];
  notifications: NotificationLog[];
  tickets: SupportTicket[];
  auditLogs: AuditLog[];
  bookingProfilesCount: number;
  engagementStatsCount: number;
  actorUid: string;
  actorName: string;
  onMutated: () => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemindId, setConfirmRemindId] = useState<string | null>(null);
  const [confirmRemindAll, setConfirmRemindAll] = useState(false);
  const [checkFilter, setCheckFilter] = useState<'all' | 'pending' | 'passed'>('all');
  const [checkQuery, setCheckQuery] = useState('');
  const [selectedCheckId, setSelectedCheckId] = useState<string | null>(null);
  const [auditQuery, setAuditQuery] = useState('');
  const [localAudit, setLocalAudit] = useState<LocalAdminAudit[]>([]);
  const toast = useToast();
  const confirm = useConfirm();
  const showSuccess = (message: string) => toast.success(message, { duration: 3000 });

  const recordLaunchEvent = (params: {
    action: string;
    target: string;
    eventType: string;
    category: NotificationCategory;
    priority?: NotificationPriority;
    description: string;
    entityId: string;
    exhibitionId?: string;
    exhibitionName?: string;
  }) => {
    setLocalAudit((prev) => [
      { action: params.action, target: params.target, actor: actorName, at: Date.now() },
      ...prev.slice(0, 49),
    ]);
    notifyAdminEvent({
      actorUid,
      actorName,
      eventType: params.eventType,
      category: params.category,
      priority: params.priority ?? 'informational',
      title: params.action,
      description: params.description,
      entityType: 'launch_ops',
      entityId: params.entityId,
      route: 'admin/launch',
      exhibitionId: params.exhibitionId,
      exhibitionName: params.exhibitionName,
    });
  };

  const audit = useMemo(
    () =>
      computeCommercialLaunchReadiness({
        exhibitions,
        users,
        orgs,
        workspaces,
        batches,
        products,
        rentalOrders,
        partners,
        commissions,
        notifications,
        tickets,
        auditLogs,
        bookingProfilesCount,
        engagementStatsCount,
      }),
    [
      exhibitions,
      users,
      orgs,
      workspaces,
      batches,
      products,
      rentalOrders,
      partners,
      commissions,
      notifications,
      tickets,
      auditLogs,
      bookingProfilesCount,
      engagementStatsCount,
    ]
  );

  const unpaidBatches = useMemo(
    () => batches.filter((b) => b.paymentStatus !== 'Paid' && b.paymentStatus !== 'Cancelled'),
    [batches]
  );

  const sectionNames: (
    | 'Platform foundation'
    | 'Organiser operations'
    | 'Exhibitor operations'
    | 'Commercial operations'
    | 'Live exhibition'
    | 'Post-exhibition'
  )[] = [
    'Platform foundation',
    'Organiser operations',
    'Exhibitor operations',
    'Commercial operations',
    'Live exhibition',
    'Post-exhibition',
  ];

  // Prioritise sections with failed/pending checks at the top and expand them by default.
  const filteredCheckItems = useMemo(() => {
    const q = checkQuery.trim().toLowerCase();
    return audit.items.filter((i) => {
      if (checkFilter === 'pending' && i.passed) return false;
      if (checkFilter === 'passed' && !i.passed) return false;
      if (q && !`${i.title} ${i.section} ${i.evidence}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [audit.items, checkFilter, checkQuery]);

  const groupedSections = useMemo(() => {
    const groups = sectionNames
      .map((sec) => {
        const items = [...filteredCheckItems.filter((i) => i.section === sec)].sort(
          (a, b) => Number(a.passed) - Number(b.passed)
        );
        const passed = items.filter((i) => i.passed).length;
        return { sec, items, passed, hasPending: passed < items.length };
      })
      .filter((g) => g.items.length > 0);
    return groups.sort((a, b) => Number(b.hasPending) - Number(a.hasPending));
  }, [filteredCheckItems]);

  const selectedCheck = useMemo(
    () => (selectedCheckId ? audit.items.find((i) => i.id === selectedCheckId) ?? null : null),
    [audit.items, selectedCheckId]
  );

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const isSectionOpen = (sec: string, hasPending: boolean) =>
    expandedSections[sec] ?? (hasPending || checkFilter !== 'all' || Boolean(checkQuery.trim()));
  const toggleSection = (sec: string, hasPending: boolean) =>
    setExpandedSections((prev) => ({
      ...prev,
      [sec]: !(prev[sec] ?? hasPending),
    }));

  const combinedAudit = useMemo(() => {
    const mappedLogs: LocalAdminAudit[] = auditLogs.map((log) => ({
      action: log.action,
      target: log.details || log.targetId,
      actor: log.actorName || log.actorUid,
      at: supportTimeMillis(log.createdAt) ?? Date.now(),
    }));
    const q = auditQuery.trim().toLowerCase();
    return [...localAudit, ...mappedLogs]
      .sort((a, b) => b.at - a.at)
      .filter((e) => !q || `${e.action} ${e.target} ${e.actor}`.toLowerCase().includes(q));
  }, [localAudit, auditLogs, auditQuery]);

  return (
    <div className="space-y-6">
      {/* Row 1: Payment Reconciliation & Ledger Export (§18.2 ADM-14, §19.4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SurfaceCard className="lg:col-span-6 space-y-4">
          <CardHeader
            title="Organiser payment deadlines"
            subtitle="Due 1 day prior to exhibition opening."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {unpaidBatches.length > 1 && !confirmRemindAll && (
                  <Button variant="secondary" size="sm" onClick={() => setConfirmRemindAll(true)}>
                    <Mail className="w-3.5 h-3.5" />
                    Remind all ({unpaidBatches.length})
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    downloadCompanyFinancialLedgerCsv({
                      batches,
                      rentalOrders,
                      commissions,
                    });
                    recordLaunchEvent({
                      action: 'Ledger CSV exported',
                      target: `${batches.length} batches · ${rentalOrders.length} orders`,
                      eventType: 'admin_ledger_exported',
                      category: 'payments',
                      description: 'Exported consolidated 3-pillar company financial ledger CSV.',
                      entityId: 'ledger-export',
                    });
                    showSuccess('Exported consolidated 3-pillar company financial ledger CSV.');
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Ledger CSV
                </Button>
              </div>
            }
          />

          {confirmRemindAll && (
            <div role="alertdialog" aria-label="Confirm bulk payment reminders" className="rounded-xl border border-border bg-secondary p-4 space-y-2 text-sm">
              <div className="text-foreground font-medium">
                Send billing payment reminders for all {formatPlural(unpaidBatches.length, 'unpaid invoice')}?
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  loading={busyId === 'remind-all'}
                  onClick={async () => {
                    setBusyId('remind-all');
                    try {
                      for (const b of unpaidBatches) {
                        await sendLicencePaymentReminderAdmin({ batch: b, actorUid, actorName });
                        recordLaunchEvent({
                          action: 'Payment reminder sent',
                          target: `${b.invoiceNumber} · ${b.organiserName}`,
                          eventType: 'admin_payment_reminder',
                          category: 'payments',
                          priority: 'action_required',
                          description: `Sent payment reminder for ${b.invoiceNumber} (${formatMoney(b.kaptShareAmount)} ${getTenantProfile().name} share).`,
                          entityId: b.id,
                          exhibitionId: b.exhibitionId,
                          exhibitionName: b.exhibitionName,
                        });
                      }
                      setConfirmRemindAll(false);
                      showSuccess(`Sent reminders for ${formatPlural(unpaidBatches.length, 'unpaid invoice')}.`);
                      await onMutated();
                    } catch (err) {
                      notify.error(getErrorMessage(err));
                    } finally {
                      setBusyId(null);
                    }
                  }}
                >
                  Confirm send all
                </Button>
                <Button type="button" size="sm" variant="secondary" disabled={busyId === 'remind-all'} onClick={() => setConfirmRemindAll(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {unpaidBatches.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6 text-success" aria-hidden="true" />}
              title="All invoices reconciled"
              description="Every issued organiser licence batch invoice is marked Paid."
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    downloadCompanyFinancialLedgerCsv({ batches, rentalOrders, commissions });
                    showSuccess('Exported consolidated ledger CSV.');
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  Export ledger CSV
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-secondary text-sm">
              {unpaidBatches.map((b) => (
                <MovingRow as="div" key={b.id}>
                  <div className="py-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-foreground">
                          {b.invoiceNumber} · {b.organiserName}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {b.exhibitionName} · Due {formatDate(b.paymentDeadline)} ·{' '}
                          {formatMoney(b.kaptShareAmount)} {getTenantProfile().name} share
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === b.id}
                        onClick={() => setConfirmRemindId(confirmRemindId === b.id ? null : b.id)}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Remind
                      </Button>
                    </div>
                    {confirmRemindId === b.id && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary p-4 text-sm">
                        <span className="text-foreground">Send billing reminder for <strong>{b.invoiceNumber}</strong> to {b.organiserName}?</span>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            loading={busyId === b.id}
                            onClick={async () => {
                              setBusyId(b.id);
                              try {
                                await sendLicencePaymentReminderAdmin({
                                  batch: b,
                                  actorUid,
                                  actorName,
                                });
                                recordLaunchEvent({
                                  action: 'Payment reminder sent',
                                  target: `${b.invoiceNumber} · ${b.organiserName}`,
                                  eventType: 'admin_payment_reminder',
                                  category: 'payments',
                                  priority: 'action_required',
                                  description: `Sent payment reminder for ${b.invoiceNumber} (${formatMoney(b.kaptShareAmount)} ${getTenantProfile().name} share).`,
                                  entityId: b.id,
                                  exhibitionId: b.exhibitionId,
                                  exhibitionName: b.exhibitionName,
                                });
                                setConfirmRemindId(null);
                                showSuccess(`Sent ${senderEmail('billing')} payment reminder for ${b.invoiceNumber}.`);
                                await onMutated();
                              } catch (err) {
                                notify.error(getErrorMessage(err));
                              } finally {
                                setBusyId(null);
                              }
                            }}
                          >
                            Send reminder
                          </Button>
                          <Button type="button" size="sm" variant="secondary" disabled={busyId === b.id} onClick={() => setConfirmRemindId(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </MovingRow>
              ))}
            </div>
          )}
        </SurfaceCard>

        {/* Post-Exhibition 5-Day Window & Workspace Expiration Sweep (§16.5, ADM-18, ADM-19) */}
        <SurfaceCard className="lg:col-span-6 space-y-4">
          <CardHeader
            title="Workspaces ready to close"
            subtitle="Transition ended events to 5-day reporting or read-only archive."
          />

          <div className="divide-y divide-secondary text-sm max-h-[280px] overflow-y-auto pr-1">
            {exhibitions.map((ex) => {
              const linked = workspaces.filter((w) => w.exhibitionId === ex.id);
              const activeCount = linked.filter((w) => w.licenceStatus === 'active').length;
              const expiredCount = linked.filter((w) => w.licenceStatus === 'expired').length;
              return (
                <MovingRow as="div" key={ex.id}>
                  <div
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-medium text-foreground">{ex.name}</div>
                      <div className="text-sm text-muted-foreground tabular-nums">
                        Ends {formatDate(ex.endDate)} · {formatNumber(activeCount)} active /{' '}
                        {formatPlural(expiredCount, 'expired workspace')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <SemanticStatus
                        tone={
                          ex.status === 'Closed'
                            ? 'neutral'
                            : ex.status === 'Reporting'
                            ? 'warning'
                            : 'info'
                        }
                        label={ex.status}
                      />
                      {ex.status !== 'Reporting' && ex.status !== 'Closed' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyId === `rep-${ex.id}`}
                          onClick={async () => {
                            const result = await confirm({
                              title: `Open the 5-day reporting window for ${ex.name}?`,
                              description: `Exhibitors with active workspaces are notified and get 5 days to export reports before editing is locked. ${formatPlural(activeCount, 'active workspace')} will be affected.`,
                              confirmLabel: 'Open reporting',
                            });
                            if (!result.confirmed) return;
                            setBusyId(`rep-${ex.id}`);
                            try {
                              await runExhibitionReportingTransitionAdmin({
                                exhibition: ex,
                                workspaces,
                                actorUid,
                                actorName,
                              });
                              recordLaunchEvent({
                                action: 'Reporting window opened',
                                target: ex.name,
                                eventType: 'admin_reporting_opened',
                                category: 'system',
                                priority: 'action_required',
                                description: `Transitioned ${ex.name} to 5-day reporting (${formatPlural(activeCount, 'active workspace')}).`,
                                entityId: ex.id,
                                exhibitionId: ex.id,
                                exhibitionName: ex.name,
                              });
                              showSuccess(
                                `Transitioned ${ex.name} to 5-day Reporting and notified exhibitors.`
                              );
                              await onMutated();
                            } catch (err) {
                              notify.error(getErrorMessage(err));
                            } finally {
                              setBusyId(null);
                            }
                          }}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Open reporting
                        </Button>
                      )}
                      {ex.status !== 'Closed' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyId === `exp-${ex.id}`}
                          onClick={async () => {
                            const result = await confirm({
                              title: 'Close exhibition',
                              description: `Close ${ex.name} and lock ${formatPlural(activeCount, 'active workspace')} to read-only archive? Financial, rental, and contractual records are preserved. The reason is recorded in the audit log.`,
                              confirmLabel: 'Close exhibition',
                              tone: 'danger',
                              requireReason: true,
                              reasonLabel: 'Reason for closing (required)',
                              reasonPlaceholder:
                                'e.g. Reporting window elapsed; final reconciliation complete',
                            });
                            if (!result.confirmed) return;
                            setBusyId(`exp-${ex.id}`);
                            try {
                              const count = await expireOverdueWorkspacesAdmin({
                                exhibition: ex,
                                workspaces,
                                actorUid,
                                actorName,
                                reason: result.reason,
                              });
                              recordLaunchEvent({
                                action: 'Exhibition closed',
                                target: ex.name,
                                eventType: 'admin_exhibition_closed',
                                category: 'system',
                                priority: 'urgent',
                                description: `Closed ${ex.name} and locked ${formatPlural(count, 'workspace')}. Reason: ${result.reason || 'Archived'}`,
                                entityId: ex.id,
                                exhibitionId: ex.id,
                                exhibitionName: ex.name,
                              });
                              showSuccess(
                                `Closed ${ex.name} and locked ${formatPlural(count, 'workspace')} to read-only archive while preserving financial & rental records.`
                              );
                              await onMutated();
                            } catch (err) {
                              notify.error(getErrorMessage(err));
                            } finally {
                              setBusyId(null);
                            }
                          }}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Close exhibition
                        </Button>
                      )}
                    </div>
                  </div>
                </MovingRow>
              );
            })}
          </div>
        </SurfaceCard>
      </div>

      {/* Row 2: Live 30-Point MVCP Launch Readiness Audit (§28) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <SurfaceCard className={selectedCheck ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <Rocket className="w-5 h-5 text-foreground mt-1 shrink-0" />
              <div>
                <h2 className="font-display text-xl font-semibold text-foreground">
                  Commercial launch readiness
                </h2>
                <p className="text-sm text-muted-foreground">
                  Failed checks appear first. Select any item for side-by-side evidence details.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SemanticStatus
                tone={audit.passedCount === audit.totalCount ? 'success' : 'warning'}
                label={`${formatNumber(audit.passedCount)} / ${formatNumber(audit.totalCount)} verified`}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const allOpen = groupedSections.every((g) => isSectionOpen(g.sec, g.hasPending));
                  const next: Record<string, boolean> = {};
                  for (const g of groupedSections) next[g.sec] = !allOpen;
                  setExpandedSections(next);
                }}
              >
                {groupedSections.every((g) => isSectionOpen(g.sec, g.hasPending))
                  ? 'Collapse all'
                  : 'Expand all'}
              </Button>
            </div>
          </div>

          <FilterToolbar
            active={[checkFilter !== 'all' && checkFilter, checkQuery.trim() && `"${checkQuery.trim()}"`]}
            reset={() => { setCheckFilter('all'); setCheckQuery(''); }}
            primary={
              <Input
                type="search"
                aria-label="Search launch readiness checks"
                placeholder="Search checks, sections, or evidence"
                value={checkQuery}
                onChange={(e) => setCheckQuery(e.target.value)}
              />
            }
          >
            <div className="flex flex-wrap gap-2">
              {(['all', 'pending', 'passed'] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={checkFilter === mode ? 'primary' : 'secondary'}
                  onClick={() => setCheckFilter(mode)}
                >
                  {mode === 'all' ? 'All checks' : mode === 'pending' ? `Pending (${audit.totalCount - audit.passedCount})` : `Verified (${audit.passedCount})`}
                </Button>
              ))}
            </div>
          </FilterToolbar>

          {groupedSections.length === 0 ? (
            <EmptyState
              icon={<Search className="w-6 h-6" aria-hidden="true" />}
              title="No readiness checks match"
              description="Clear your search or switch back to All checks to inspect every launch pillar."
              action={
                <Button type="button" size="sm" variant="secondary" onClick={() => { setCheckFilter('all'); setCheckQuery(''); }}>
                  Show all checks
                </Button>
              }
            />
          ) : (
            <div className="space-y-2">
              {groupedSections.map(({ sec, items, passed, hasPending }) => {
                const open = isSectionOpen(sec, hasPending);
                return (
                  <div
                    key={sec}
                    className="rounded-xl border border-border bg-background/70 overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => toggleSection(sec, hasPending)}
                      className="w-full min-h-11 px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-secondary/70 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {hasPending ? (
                          <ShieldAlert className="w-4 h-4 text-warning shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                        )}
                        <span className="text-sm font-semibold text-foreground truncate">{sec}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-sm font-medium text-muted-foreground tabular-nums">
                          {formatNumber(passed)}/{formatNumber(items.length)}
                        </span>
                        {open ? (
                          <ChevronUp className="w-4 h-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>
                    {open && (
                      <div className="px-4 pb-4 pt-2 border-t border-border/70 grid grid-cols-1 md:grid-cols-2 gap-4 bg-card">
                        {items.map((item) => (
                          <MovingRow as="div" key={item.id}>
                            <button
                              type="button"
                              aria-pressed={selectedCheckId === item.id}
                              onClick={() => setSelectedCheckId(item.id)}
                              className={`w-full text-left flex items-start gap-2 text-sm rounded-lg border p-2 transition-colors cursor-pointer ${
                                selectedCheckId === item.id ? 'border-primary bg-secondary' : 'border-transparent hover:bg-secondary/60'
                              }`}
                            >
                              {item.passed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-success mt-1 shrink-0" />
                              ) : (
                                <ShieldAlert className="w-3.5 h-3.5 text-warning mt-1 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <div className="font-medium text-foreground">{item.title}</div>
                                <div className="text-sm text-subtle">{item.evidence}</div>
                              </div>
                            </button>
                          </MovingRow>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        {selectedCheck && (
          <SurfaceCard className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
            <CardHeader
              title="Check inspector"
              subtitle={selectedCheck.section}
              action={
                <Button type="button" variant="ghost" size="sm" aria-label="Close check inspector" onClick={() => setSelectedCheckId(null)}>
                  <X className="w-4 h-4" />
                </Button>
              }
            />
            <div className="p-4 kapt-panel space-y-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SemanticStatus tone={selectedCheck.passed ? 'success' : 'warning'} label={selectedCheck.passed ? 'Verified' : 'Needs attention'} />
                <span className="font-mono text-subtle">{selectedCheck.id}</span>
              </div>
              <div className="text-base font-semibold text-foreground">{selectedCheck.title}</div>
              <p className="text-muted-foreground">{selectedCheck.evidence}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!selectedCheck.passed && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    recordLaunchEvent({
                      action: 'Launch check flagged',
                      target: selectedCheck.title,
                      eventType: 'admin_launch_check_flagged',
                      category: 'system',
                      priority: 'action_required',
                      description: `Flagged pending check "${selectedCheck.title}" (${selectedCheck.section}).`,
                      entityId: selectedCheck.id,
                    });
                    showSuccess(`Flagged "${selectedCheck.title}" and logged notification.`);
                  }}
                >
                  <BellRing className="w-4 h-4" aria-hidden="true" />
                  Notify owner
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  downloadCompanyFinancialLedgerCsv({ batches, rentalOrders, commissions });
                  showSuccess('Exported consolidated ledger CSV.');
                }}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Export ledger
              </Button>
            </div>
          </SurfaceCard>
        )}
      </div>

      {/* Row 3: Operational Audit Log */}
      <SurfaceCard className="space-y-4">
        <CardHeader
          title="Launch & operations audit log"
          subtitle={`${formatNumber(combinedAudit.length)} recorded admin actions and notification events`}
        />
        <Input
          type="search"
          aria-label="Search launch audit log"
          placeholder="Search action, target, or admin actor"
          value={auditQuery}
          onChange={(e) => setAuditQuery(e.target.value)}
        />
        {combinedAudit.length === 0 ? (
          <EmptyState
            icon={<History className="w-6 h-6" aria-hidden="true" />}
            title={auditQuery.trim() ? 'No matching audit entries' : 'No launch audit activity yet'}
            description={
              auditQuery.trim()
                ? `No entries matched "${auditQuery.trim()}".`
                : 'Payment reminders, reporting transitions, closures, and readiness flags appear here automatically.'
            }
            action={
              auditQuery.trim() ? (
                <Button type="button" size="sm" variant="secondary" onClick={() => setAuditQuery('')}>
                  Clear search
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-secondary text-sm max-h-[320px] overflow-y-auto pr-1">
            {combinedAudit.slice(0, 20).map((entry, idx) => (
              <div key={`${entry.at}-${idx}`} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{entry.action}</div>
                  <div className="text-muted-foreground [overflow-wrap:anywhere]">{entry.actor} · {entry.target}</div>
                </div>
                <span className="text-subtle shrink-0 tabular-nums">{formatRelative(entry.at)}</span>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
