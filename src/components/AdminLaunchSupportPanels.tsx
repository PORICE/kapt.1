import { FilterToolbar } from '@/components/FilterToolbar'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify, useConfirm, useToast } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Lock,
  Mail,
  Rocket,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AuditLog, Exhibition, ExhibitorWorkspace, Organisation } from '../firebase/kaptService';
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
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('ticket') || '';
  });
  const [editStatus, setEditStatus] = useState<SupportTicketStatus>('In progress');
  const [editPriority, setEditPriority] = useState<SupportTicketPriority>('Normal');
  const [editTeam, setEditTeam] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showTriageForm, setShowTriageForm] = useState(false);

  const filtered = useMemo(
    () =>
      tickets.filter(
        (t) =>
          (statusFilter === 'All' || t.status === statusFilter) &&
          (priorityFilter === 'All' || t.priority === priorityFilter)
      ),
    [tickets, statusFilter, priorityFilter]
  );

  const selected = useMemo(
    () => (selectedId ? filtered.find((t) => t.id === selectedId) ?? null : null),
    [filtered, selectedId]
  );

  useEffect(()=>{
    const select=(event:Event)=>{
      const id=(event as CustomEvent<string>).detail
      if(!tickets.some(ticket=>ticket.id===id))return
      setStatusFilter('All')
      setPriorityFilter('All')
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
    }
  }, [selected?.id]);

  const handleSaveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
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
      await onMutated();
      setShowTriageForm(false);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openCount = tickets.filter((t) => t.status === 'Open').length;
  const urgentCount = tickets.filter((t) => t.priority === 'Urgent' && t.status !== 'Resolved').length;
  const slaBreachedCount = tickets.filter(
    (t) => t.status !== 'Resolved' && supportSlaState(t)?.tone === 'danger'
  ).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <SurfaceCard className={selected ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
        <CardHeader
          title="Support ticket queue"
          subtitle={`${formatNumber(openCount)} open · ${formatNumber(urgentCount)} urgent · ${formatNumber(slaBreachedCount)} SLA breached`}
        />
            <FilterToolbar active={[statusFilter !== 'All' && statusFilter, priorityFilter !== 'All' && priorityFilter]}
              reset={() => { setStatusFilter('All'); setPriorityFilter('All') }}>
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
            title="No matching support tickets"
            description="No support tickets match the active filter. Try switching status or priority filters."
            action={
              (statusFilter !== 'All' || priorityFilter !== 'All') ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setStatusFilter('All');
                    setPriorityFilter('All');
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((t) => (
              <MovingRow as="UiButton" key={t.id}>
                <UiButton variant="plain" size="custom"
                  type="button"
                  aria-pressed={selected?.id === t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left py-4 px-4 -mx-4 rounded-xl border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected?.id === t.id
                      ? 'bg-secondary border-border'
                      : 'border-transparent hover:bg-secondary/60'
                  }`}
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
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <SupportSlaBadge ticket={t} />
                    <span className="text-sm text-subtle">
                      {supportThreadMessages(t).length} message
                      {supportThreadMessages(t).length === 1 ? '' : 's'}
                    </span>
                  </div>
                </UiButton>
              </MovingRow>
            ))}
          </div>
        )}
      </SurfaceCard>

      {selected && (
        <SurfaceCard className="lg:col-span-5 space-y-4">
          <CardHeader
            title="Ticket triage & reply"
            action={
              <div className="flex flex-wrap items-center gap-2">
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
                  onClick={() => setSelectedId('')}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            }
          />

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
                    Assigned KAPT permission group / team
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
  const toast = useToast();
  const confirm = useConfirm();
  const showSuccess = (message: string) => toast.success(message, { duration: 3000 });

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
  const groupedSections = useMemo(() => {
    const groups = sectionNames.map((sec) => {
      const items = [...audit.items.filter((i) => i.section === sec)].sort(
        (a, b) => Number(a.passed) - Number(b.passed)
      );
      const passed = items.filter((i) => i.passed).length;
      return { sec, items, passed, hasPending: passed < items.length };
    });
    return groups.sort((a, b) => Number(b.hasPending) - Number(a.hasPending));
  }, [audit.items]);

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const isSectionOpen = (sec: string, hasPending: boolean) =>
    expandedSections[sec] ?? hasPending;
  const toggleSection = (sec: string, hasPending: boolean) =>
    setExpandedSections((prev) => ({
      ...prev,
      [sec]: !(prev[sec] ?? hasPending),
    }));

  return (
    <div className="space-y-6">
      {/* Row 1: Payment Reconciliation & Ledger Export (§18.2 ADM-14, §19.4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SurfaceCard className="lg:col-span-6 space-y-4">
          <CardHeader
            title="Organiser payment deadlines"
            subtitle="Due 1 day prior to exhibition opening."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  downloadCompanyFinancialLedgerCsv({
                    batches,
                    rentalOrders,
                    commissions,
                  });
                  showSuccess('Exported consolidated 3-pillar company financial ledger CSV.');
                }}
              >
                <Download className="w-3.5 h-3.5" />
                Ledger CSV
              </Button>
            }
          />

          {unpaidBatches.length === 0 ? (
            <div className="py-6 text-sm text-success flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              All issued organiser licence batch invoices are reconciled as Paid.
            </div>
          ) : (
            <div className="divide-y divide-secondary text-sm">
              {unpaidBatches.map((b) => (
                <MovingRow as="div" key={b.id}>
                  <div className="py-4 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-foreground">
                        {b.invoiceNumber} · {b.organiserName}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {b.exhibitionName} · Due {formatDate(b.paymentDeadline)} ·{' '}
                        {formatMoney(b.kaptShareAmount)} KAPT share
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyId === b.id}
                      onClick={async () => {
                        setBusyId(b.id);
                        try {
                          await sendLicencePaymentReminderAdmin({
                            batch: b,
                            actorUid,
                            actorName,
                          });
                          showSuccess(`Sent billing@kapt.com payment reminder for ${b.invoiceNumber}.`);
                          await onMutated();
                        } catch (err) {
                          notify.error(getErrorMessage(err));
                        } finally {
                          setBusyId(null);
                        }
                      }}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Remind
                    </Button>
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
      <SurfaceCard className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <Rocket className="w-5 h-5 text-foreground mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-xl font-semibold text-foreground">
                Commercial launch readiness
              </h2>
              <p className="text-sm text-muted-foreground">
                Failed checks appear first. Expand any section to review individual evidence.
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
                  <div className="px-4 pb-4 pt-2 border-t border-border/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-card">
                    {items.map((item) => (
                      <MovingRow as="div" key={item.id}>
                        <div className="flex items-start gap-2 text-sm">
                          {item.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-success mt-1 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 text-warning mt-1 shrink-0" />
                          )}
                          <div>
                            <div className="font-medium text-foreground">{item.title}</div>
                            <div className="text-sm text-subtle">{item.evidence}</div>
                          </div>
                        </div>
                      </MovingRow>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SurfaceCard>
    </div>
  );
}
