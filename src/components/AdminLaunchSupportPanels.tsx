import { MovingRow } from '@/components/motion/MovingRow'
import { CountUp } from '@/components/motion/CountUp'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Mail,
  MessageSquare,
  Rocket,
  ShieldAlert,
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
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import { useConfirm } from '../design-system/components/Feedback';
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
    if (typeof window === 'undefined') return tickets[0]?.id ?? '';
    const fromUrl = new URLSearchParams(window.location.search).get('ticket');
    return fromUrl || (tickets[0]?.id ?? '');
  });
  const [editStatus, setEditStatus] = useState<SupportTicketStatus>('In progress');
  const [editPriority, setEditPriority] = useState<SupportTicketPriority>('Normal');
  const [editTeam, setEditTeam] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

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
    () => filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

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
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Total support tickets</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-1">
            <CountUp>{formatNumber(tickets.length)}</CountUp>
          </div>
        </SurfaceCard>
        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Open queue</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-1">
            <CountUp>{openCount}</CountUp>
          </div>
        </SurfaceCard>
        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Urgent live requests</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#B42318] mt-1">
            <CountUp>{urgentCount}</CountUp>
          </div>
        </SurfaceCard>
        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">SLA breached</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#B42318] mt-1">
            <CountUp>{slaBreachedCount}</CountUp>
          </div>
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SurfaceCard className="lg:col-span-7 space-y-4">
          <CardHeader
            title="Customer support ticket queue"
            subtitle="Triage urgent live exhibition requests from organisers, exhibitors, and partners."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter tickets by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | SupportTicketStatus)}
                  className="min-h-11 px-3 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px]"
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
                  className="min-h-11 px-3 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px]"
                >
                  <option value="All">All priorities</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Normal">Normal</option>
                </select>
              </div>
            }
          />

          {filtered.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#525866]">
              No support tickets match the active filter.
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {filtered.map((t) => (
                <MovingRow as="UiButton" key={t.id}>
                  <UiButton variant="plain" size="custom"
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left py-3.5 px-3 -mx-3 rounded-[12px] transition-colors cursor-pointer ${
                      selected?.id === t.id ? 'bg-[#F6F7F9]' : 'hover:bg-[#F6F7F9]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-[13px] text-[#111315] truncate">
                        {t.subject}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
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
                    <div className="text-[12px] text-[#525866] mt-1">
                      {t.requesterName} ({t.requesterRole}) · {t.category} ·{' '}
                      {t.exhibitionName || 'Platform'}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <SupportSlaBadge ticket={t} />
                      <span className="text-[12px] text-[#5B6270]">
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

        <SurfaceCard className="lg:col-span-5 space-y-4">
          <CardHeader
            title="Ticket triage & resolution"
            subtitle="Reply in the conversation, assign specialist teams, and record the outcome. Notices are written to the in-app log — no external email is sent."
          />

          {!selected ? (
            <div className="py-12 text-center text-[13px] text-[#5B6270] space-y-2">
              <MessageSquare className="w-6 h-6 mx-auto" />
              <div>Select a support ticket to inspect details and respond.</div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-[12px] bg-[#F6F7F9] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[12px] text-[#5B6270]">{selected.id}</div>
                  <SupportSlaBadge ticket={selected} />
                </div>
                <div className="text-[14px] font-semibold text-[#111315]">{selected.subject}</div>
                <div className="text-[12px] text-[#525866]">
                  From {selected.requesterName} ({selected.requesterRole}) · {selected.requesterEmail}
                </div>
                <div className="text-[12px] text-[#525866]">
                  {selected.category} · {selected.assignedTeam || 'Support Desk'} ·{' '}
                  {selected.exhibitionName || 'Platform'}
                </div>
                <div className="text-[12px] text-[#5B6270]">
                  Opened {formatRelative(supportTimeMillis(selected.createdAt) ?? Date.now())}
                </div>
              </div>

              <div>
                <div className="text-[13px] font-semibold text-[#111315]">Conversation</div>
                <div className="mt-2 max-h-[320px] overflow-y-auto pr-1">
                  <SupportThread ticket={selected} />
                </div>
              </div>

              <div className="border-t border-[#F2F4F7] pt-3">
                <SupportComposer
                  ticket={selected}
                  authorRole="kapt"
                  authorUid={actorUid}
                  authorName={actorName}
                  onSent={onMutated}
                />
              </div>

              <form
                onSubmit={handleSaveTicket}
                className="space-y-4 border-t border-[#F2F4F7] pt-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="adm-tkt-status">
                      Status
                    </label>
                    <select
                      id="adm-tkt-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as SupportTicketStatus)}
                      className="w-full h-9 px-2.5 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                    >
                      <option value="Open">Open</option>
                      <option value="In progress">In progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="adm-tkt-prio">
                      Priority
                    </label>
                    <select
                      id="adm-tkt-prio"
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as SupportTicketPriority)}
                      className="w-full h-9 px-2.5 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                    >
                      <option value="Normal">Normal</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="adm-tkt-team">
                    Assigned KAPT permission group / team
                  </label>
                  <Input
                    id="adm-tkt-team"
                    value={editTeam}
                    onChange={(e) => setEditTeam(e.target.value)}
                    className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="adm-tkt-notes">
                    Resolution summary
                  </label>
                  <Textarea
                    id="adm-tkt-notes"
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Summarise the outcome. This is added to the conversation when the ticket is marked Resolved."
                    className="w-full p-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                  <p className="mt-1 text-[13px] text-[#5B6270]">
                    Resolving with a summary posts it to the customer thread and logs a notice in-app
                    (no external email is sent).
                  </p>
                </div>

                <Button type="submit" variant="primary" className="w-full" loading={saving}>
                  {saving ? 'Updating ticket…' : 'Update support ticket'}
                </Button>
              </form>
            </div>
          )}
        </SurfaceCard>
      </div>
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
  const [feedback, setFeedback] = useState<string | null>(null);
  const confirm = useConfirm();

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

  const sections: (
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

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3.5 rounded-[12px] bg-[#F0FDF4] border border-[#BBF7D0] text-[13px] text-[#15803D]">
          {feedback}
        </div>
      )}

      {/* Row 1: Payment Reconciliation & Ledger Export (§18.2 ADM-14, §19.4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SurfaceCard className="lg:col-span-6 space-y-4">
          <CardHeader
            title="Organiser payment deadlines"
            subtitle="Invoices must settle at least 1 day prior to exhibition opening without abruptly disrupting exhibitor access."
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
                  setFeedback('Exported consolidated 3-pillar company financial ledger CSV.');
                }}
              >
                <Download className="w-3.5 h-3.5" />
                Ledger CSV
              </Button>
            }
          />

          {unpaidBatches.length === 0 ? (
            <div className="py-6 text-[13px] text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              All issued organiser licence batch invoices are reconciled as Paid.
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7] text-[13px]">
              {unpaidBatches.map((b) => (
                <MovingRow as="div" key={b.id}>
                  <div className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium text-[#111315]">
                        {b.invoiceNumber} · {b.organiserName}
                      </div>
                      <div className="text-[12px] text-[#525866]">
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
                          setFeedback(`Sent billing@kapt.com payment reminder for ${b.invoiceNumber}.`);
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
            subtitle="Open the 5-day reporting period after an exhibition ends, or lock expired workspaces to read-only archive while preserving financial & rental records."
          />

          <div className="divide-y divide-[#F2F4F7] text-[13px] max-h-[280px] overflow-y-auto pr-1">
            {exhibitions.map((ex) => {
              const linked = workspaces.filter((w) => w.exhibitionId === ex.id);
              const activeCount = linked.filter((w) => w.licenceStatus === 'active').length;
              const expiredCount = linked.filter((w) => w.licenceStatus === 'expired').length;
              return (
                <MovingRow as="div" key={ex.id}>
                  <div
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div>
                      <div className="font-medium text-[#111315]">{ex.name}</div>
                      <div className="text-[12px] text-[#525866] tabular-nums">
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
                              setFeedback(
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
                              setFeedback(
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
      <SurfaceCard className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Rocket className="w-5 h-5 text-[#111315] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[#111315]">
                Commercial launch readiness
              </h2>
              <p className="text-[13px] text-[#525866]">
                Automated verification across all 6 roadmap pillars and live Firestore collections.
              </p>
            </div>
          </div>
          <SemanticStatus
            tone={audit.passedCount === audit.totalCount ? 'success' : 'warning'}
            label={`${formatNumber(audit.passedCount)} / ${formatNumber(audit.totalCount)} verified`}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sections.map((sec) => {
            const items = audit.items.filter((i) => i.section === sec);
            const passed = items.filter((i) => i.passed).length;
            return (
              <div
                key={sec}
                className="p-4 rounded-[14px] border border-[#E5E7EB] bg-[#F6F7F9]/70 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-semibold text-[#111315]">{sec}</div>
                  <span className="font-mono text-[12px] font-medium text-[#525866] tabular-nums">
                    {formatNumber(passed)}/{formatNumber(items.length)}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((item) => (
                    <MovingRow as="div" key={item.id}>
                      <div className="flex items-start gap-2 text-[12px]">
                        {item.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] mt-0.5 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5 text-[#C96A09] mt-0.5 shrink-0" />
                        )}
                        <div>
                          <div className="font-medium text-[#111315]">{item.title}</div>
                          <div className="text-[12px] text-[#5B6270]">{item.evidence}</div>
                        </div>
                      </div>
                    </MovingRow>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </SurfaceCard>
    </div>
  );
}
