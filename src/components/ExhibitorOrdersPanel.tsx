import {dashboardDesign} from '../design-system/rollout';
import './workspace-shop.css';
import React, { useMemo, useState } from 'react';
import { getTenantProfile } from '../tenant/tenantProfile';
import { CountUp } from '@/components/motion/CountUp';
import { Button, CardHeader, EmptyState, SegmentedTabs, SemanticStatus, SurfaceCard } from '@/design-system/components/Primitives';
import { formatDateRange, formatMoney, formatNumber, formatPlural } from '@/utils/format';
import { getErrorMessage } from '@/utils/errors';
import { AlertTriangle, ArrowUpRight, BellRing, CheckCircle2, Clock, Hammer, History, Package, RefreshCw, ShoppingBag, Truck } from 'lucide-react';
import type { RentalOrder } from '@/firebase/phase3Service';
import type { ExhibitorWorkspace } from '@/firebase/kaptService';

type QuoteLike = { id: string; partnerName: string; status: string; totalAmount?: number; submittedAt?: unknown };
type ProjectLike = { id: string; partnerName: string; stage: string; agreedAmount?: number; expectedCompletion?: string };
type BriefLike = { id: string; status: string };
export type OrderAuditEntry = { action: string; target: string; actor: string; at: number };

function toMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis?: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function toneFor(value: string): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  const v = value.toLowerCase();
  if (['delivered', 'in use', 'closed', 'completed', 'accepted', 'approved', 'won'].some((k) => v.includes(k))) return 'success';
  if (['cancelled', 'rejected', 'lost', 'declined'].some((k) => v.includes(k))) return 'danger';
  if (['quoted', 'submitted', 'pending', 'processing', 'reserved', 'dispatched', 'in transit', 'planned', 'in progress'].some((k) => v.includes(k))) return 'warning';
  return 'neutral';
}

function OrderStart({build=false,open}:{build?:boolean;open:()=>void}) {
  const Icon=build?Hammer:Package
  return <article className="activity-link">
    <img src={build?'/assets/services/expo.jpg':'/assets/packages/pkg-business.jpg'} alt=""/>
    <div className="activity-copy">
      <h2><Icon size={20} aria-hidden/>{build?'Stand builds':'Equipment rentals'}</h2>
      <p>{build?'Send a brief to builders, compare quotes and track installation.':'Rent furniture and equipment, then track delivery to your stand.'}</p>
      <button type="button" onClick={open}><span>{build?'Request stand quotes':'Browse Exclusives'}<ArrowUpRight size={17} aria-hidden/></span></button>
    </div>
  </article>
}

export function ExhibitorOrdersPanel({
  workspace,
  rentals,
  quotes,
  briefs,
  activeProject,
  onOpenExclusives,
  onOpenBuilders,
  onConfirmReceipt,
  onEscalateOrder,
  onRefresh,
  lastSyncedAt,
  refreshing,
  auditEntries = [],
}: {
  workspace: ExhibitorWorkspace;
  rentals: RentalOrder[];
  quotes: QuoteLike[];
  briefs: BriefLike[];
  activeProject: ProjectLike | null;
  onOpenExclusives: () => void;
  onOpenBuilders: () => void;
  onConfirmReceipt?: (order: RentalOrder) => Promise<void>;
  onEscalateOrder?: (order: RentalOrder) => Promise<void>;
  onRefresh?: () => Promise<void> | void;
  lastSyncedAt?: number;
  refreshing?: boolean;
  auditEntries?: OrderAuditEntry[];
}) {
  const [orderFilter, setOrderFilter] = useState<'all' | 'needs_action' | 'active' | 'completed'>('all');
  const [confirmReceiptId, setConfirmReceiptId] = useState<string | null>(null);
  const [confirmEscalateId, setConfirmEscalateId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [escalatingId, setEscalatingId] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  const activeRentals = useMemo(() => rentals.filter((r) => r.status !== 'Cancelled'), [rentals]);
  const delivered = activeRentals.filter((r) => r.status === 'Delivered' || r.status === 'In use' || r.status === 'Closed').length;
  const openQuotes = quotes.filter((q) => !['Rejected', 'Cancelled', 'Declined'].includes(q.status)).length;
  const pendingActions = activeRentals.filter((r) => r.status === 'Delivered').length;

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const soonIso = useMemo(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), []);
  const nowMs = Date.now();

  const getOrderSla = (ord: RentalOrder): { label: string; tone: 'danger' | 'warning' } | null => {
    if (ord.status === 'Delivered') {
      return { label: 'Receipt due', tone: 'warning' };
    }
    if ((ord.status === 'Confirmed' || ord.status === 'In transit') && ord.startDate) {
      if (ord.startDate <= todayIso) {
        return { label: 'Show active — dispatch overdue', tone: 'danger' };
      }
      if (ord.startDate <= soonIso) {
        return { label: 'Dispatch due soon', tone: 'warning' };
      }
    }
    return null;
  };

  const getQuoteSla = (q: QuoteLike): { label: string; tone: 'danger' | 'warning' } | null => {
    const s = q.status.toLowerCase();
    if (!['submitted', 'quoted', 'pending'].some((k) => s.includes(k))) return null;
    const submittedMs = toMillis(q.submittedAt);
    if (!submittedMs) return null;
    const ageDays = (nowMs - submittedMs) / 86400000;
    if (ageDays >= 3) return { label: `Review overdue · ${Math.floor(ageDays)}d`, tone: 'danger' };
    if (ageDays >= 1) return { label: 'Decision due soon', tone: 'warning' };
    return null;
  };

  const projectSla = useMemo((): { label: string; tone: 'danger' | 'warning' } | null => {
    if (!activeProject?.expectedCompletion) return null;
    const stageLower = activeProject.stage.toLowerCase();
    if (['complete', 'closed', 'handed over'].some((k) => stageLower.includes(k))) return null;
    if (activeProject.expectedCompletion < todayIso) {
      return { label: 'Completion overdue', tone: 'danger' };
    }
    if (activeProject.expectedCompletion <= soonIso) {
      return { label: 'Completion due soon', tone: 'warning' };
    }
    return null;
  }, [activeProject, todayIso, soonIso]);

  const overdueDispatchCount = useMemo(
    () =>
      activeRentals.filter(
        (ord) =>
          (ord.status === 'Confirmed' || ord.status === 'In transit') &&
          Boolean(ord.startDate && ord.startDate <= soonIso)
      ).length,
    [activeRentals, soonIso]
  );

  const quoteSlaCount = useMemo(
    () => quotes.filter((q) => Boolean(getQuoteSla(q))).length,
    [quotes, nowMs]
  );

  const filteredRentals = useMemo(() => {
    if (orderFilter === 'needs_action') {
      return activeRentals.filter((ord) => ord.status === 'Delivered' || Boolean(getOrderSla(ord)));
    }
    if (orderFilter === 'active') {
      return activeRentals.filter((ord) =>
        ['Confirmed', 'In transit', 'Delivered', 'In use'].includes(ord.status)
      );
    }
    if (orderFilter === 'completed') {
      return activeRentals.filter((ord) => ['Returned', 'Closed'].includes(ord.status));
    }
    return activeRentals;
  }, [activeRentals, orderFilter]);

  const handleConfirm = async (order: RentalOrder) => {
    if (!onConfirmReceipt || confirmingId) return;
    setConfirmingId(order.id);
    setReceiptError(null);
    try {
      await onConfirmReceipt(order);
      setConfirmReceiptId(null);
    } catch (error) {
      setReceiptError(getErrorMessage(error));
    } finally {
      setConfirmingId(null);
    }
  };

  const handleEscalate = async (order: RentalOrder) => {
    if (!onEscalateOrder || escalatingId) return;
    setEscalatingId(order.id);
    setReceiptError(null);
    try {
      await onEscalateOrder(order);
      setConfirmEscalateId(null);
    } catch (error) {
      setReceiptError(getErrorMessage(error));
    } finally {
      setEscalatingId(null);
    }
  };

  const current = dashboardDesign === 'current';
  const hasBuild = Boolean(briefs.length || quotes.length || activeProject);
  const syncedTimeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '';

  return (
    <div className={current?'shop-activity order-board':'space-y-4'}>
      {!current && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-medium text-foreground">Live orders queue</span>
          {syncedTimeLabel && <span>· Updated {syncedTimeLabel}</span>}
        </div>
        {onRefresh && (
          <Button type="button" size="sm" variant="ghost" loading={refreshing} onClick={() => void onRefresh()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        )}
      </div>}

      {(pendingActions > 0 || overdueDispatchCount > 0 || quoteSlaCount > 0 || projectSla) && (
        <SurfaceCard padding="p-4" className="border-warning/40 bg-warning/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2 text-sm">
              <AlertTriangle className={`h-4 w-4 mt-1 shrink-0 ${projectSla?.tone === 'danger' ? 'text-danger' : 'text-warning'}`} aria-hidden="true" />
              <div className="space-y-2">
                <div className="font-semibold text-foreground">
                  {pendingActions > 0
                    ? `${formatPlural(pendingActions, 'delivered rental')} awaiting receipt confirmation`
                    : overdueDispatchCount > 0
                    ? `${formatPlural(overdueDispatchCount, 'rental order')} approaching or past show start`
                    : projectSla
                    ? `Stand project · ${projectSla.label}`
                    : `${formatPlural(quoteSlaCount, 'builder quote')} awaiting review`}
                </div>
                <p className="text-muted-foreground">
                  {pendingActions > 0
                    ? 'Confirm stand delivery so items transition to In use and log receipt on your workspace.'
                    : overdueDispatchCount > 0
                    ? 'Review upcoming dispatch dates or send an escalation alert ahead of stand build-up.'
                    : 'Review pending stand builder decisions to keep installation on schedule.'}
                </p>
              </div>
            </div>
            {(pendingActions > 0 || overdueDispatchCount > 0) && orderFilter !== 'needs_action' && (
              <Button type="button" size="sm" variant="secondary" onClick={() => setOrderFilter('needs_action')}>
                Show action items
              </Button>
            )}
          </div>
        </SurfaceCard>
      )}

      {!current && <div className="kapt-tiles kapt-metrics grid gap-4">
        <SurfaceCard className="kapt-featured" padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Rental orders</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"><Package className="h-4 w-4" aria-hidden="true" /></span>
          </div>
          <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground"><CountUp>{formatNumber(activeRentals.length)}</CountUp></div>
          <div className="mt-1 text-sm text-subtle">{formatNumber(delivered)} delivered/in use</div>
        </SurfaceCard>
        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Builder quotes</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"><Hammer className="h-4 w-4" aria-hidden="true" /></span>
          </div>
          <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground"><CountUp>{formatNumber(quotes.length)}</CountUp></div>
          <div className="mt-1 text-sm text-subtle">{formatNumber(openQuotes)} open · {formatNumber(briefs.length)} briefs</div>
        </SurfaceCard>
        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Active stand project</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"><ShoppingBag className="h-4 w-4" aria-hidden="true" /></span>
          </div>
          <div className="mt-2 font-display text-xl font-semibold text-foreground [overflow-wrap:anywhere]">{activeProject ? activeProject.stage : 'No active project'}</div>
          <div className="mt-1 text-sm text-subtle">{activeProject ? activeProject.partnerName : 'Compare quotes to appoint a builder'}</div>
        </SurfaceCard>
        <SurfaceCard padding="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">Needs action</span>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${pendingActions > 0 ? 'bg-warning/10 text-warning' : 'bg-secondary text-muted-foreground'}`}><Truck className="h-4 w-4" aria-hidden="true" /></span>
          </div>
          <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground"><CountUp>{formatNumber(pendingActions)}</CountUp></div>
          <div className="mt-1 text-sm text-subtle">{pendingActions > 0 ? 'Delivered rentals awaiting receipt confirmation' : 'No pending delivery confirmations'}</div>
        </SurfaceCard>
      </div>}

      <div className={current?'order-sections':'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'}>
        {current && !activeRentals.length ? <OrderStart open={onOpenExclusives}/> :
        <SurfaceCard className="lg:col-span-7 space-y-4">
          <CardHeader
            title={current?'Equipment rentals':`${getTenantProfile().name} Exclusives rental orders`}
            subtitle={current?undefined:`Rental equipment ordered for ${workspace.companyName} · Stand ${workspace.standNumber || 'TBD'}.`}
            action={<Button variant="secondary" size="sm" onClick={onOpenExclusives}>Open Exclusives <ArrowUpRight size={16} aria-hidden="true" /></Button>}
          />

          {activeRentals.length > 0 && (
            <SegmentedTabs
              ariaLabel="Filter rental orders"
              value={orderFilter}
              onChange={setOrderFilter}
              options={[
                { value: 'all', label: `All (${activeRentals.length})` },
                { value: 'needs_action', label: `Needs action (${pendingActions + overdueDispatchCount})` },
                { value: 'active', label: 'Active' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
          )}

          {receiptError && (
            <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
              {receiptError}
            </div>
          )}

          {activeRentals.length === 0 ? (
            <EmptyState
              icon={<Package className="w-6 h-6" aria-hidden="true" />}
              title="No rental orders yet"
              description={`Confirmed ${getTenantProfile().name} Exclusives orders will appear here with live delivery status, SLA alerts, and totals.`}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button type="button" variant="primary" size="sm" onClick={onOpenExclusives}>
                    Browse Exclusives <ArrowUpRight size={16} aria-hidden="true" />
                  </Button>
                  {briefs.length === 0 && (
                    <Button type="button" variant="secondary" size="sm" onClick={onOpenBuilders}>
                      Request stand quotes
                    </Button>
                  )}
                </div>
              }
            />
          ) : filteredRentals.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6" aria-hidden="true" />}
              title="No rental orders match this filter"
              description="Switch back to All to inspect every equipment order for this workspace."
              action={
                <Button type="button" variant="secondary" size="sm" onClick={() => setOrderFilter('all')}>
                  Show all orders
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-secondary text-sm">
              {filteredRentals.map((ord) => {
                const sla = getOrderSla(ord);
                const isConfirming = confirmReceiptId === ord.id;
                const isEscalating = confirmEscalateId === ord.id;
                const canConfirm = ord.status === 'Delivered' && Boolean(onConfirmReceipt);
                const canEscalate =
                  Boolean(onEscalateOrder) &&
                  (ord.status === 'Confirmed' || ord.status === 'In transit') &&
                  Boolean(sla);
                return (
                <div key={ord.id} className="py-4 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-foreground">{ord.orderNumber}</span>
                        {ord.packageName && <span className="text-sm text-muted-foreground">· {ord.packageName}</span>}
                        {sla && <SemanticStatus tone={sla.tone} label={sla.label} />}
                      </div>
                      <div className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{ord.itemSummary}</div>
                      <div className="text-sm text-subtle tabular-nums">Stand {ord.standNumber} · {formatDateRange(ord.startDate, ord.endDate)}</div>
                      {ord.conditionNotes && <div className="text-sm text-subtle">Condition: {ord.conditionNotes}</div>}
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-start gap-4">
                        <div className="text-right">
                          <div className="font-mono font-semibold text-foreground tabular-nums">{formatMoney(ord.totalAmount)}</div>
                          <div className="text-sm text-subtle tabular-nums">incl. {formatMoney(ord.depositAmount)} deposit</div>
                        </div>
                        <SemanticStatus tone={toneFor(ord.status)} label={ord.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {canEscalate && !isEscalating && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setReceiptError(null);
                              setConfirmEscalateId(ord.id);
                            }}
                          >
                            <BellRing className="h-4 w-4" aria-hidden="true" />
                            Send SLA alert
                          </Button>
                        )}
                        {canConfirm && !isConfirming && (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setReceiptError(null);
                              setConfirmReceiptId(ord.id);
                            }}
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Confirm receipt
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                  {isEscalating && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background p-4 text-sm">
                      <span className="text-foreground">
                        Log an SLA escalation alert for <span className="font-mono font-medium">{ord.orderNumber}</span> ({sla?.label})?
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={escalatingId === ord.id}
                          onClick={() => setConfirmEscalateId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          loading={escalatingId === ord.id}
                          onClick={() => { void handleEscalate(ord); }}
                        >
                          Send alert
                        </Button>
                      </div>
                    </div>
                  )}
                  {isConfirming && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background p-4 text-sm">
                      <span className="text-foreground">
                        Confirm Stand <span className="font-medium">{ord.standNumber}</span> received order{' '}
                        <span className="font-mono font-medium">{ord.orderNumber}</span> in good condition?
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={confirmingId === ord.id}
                          onClick={() => setConfirmReceiptId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          loading={confirmingId === ord.id}
                          onClick={() => { void handleConfirm(ord); }}
                        >
                          Confirm receipt
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>}

        {current && !hasBuild ? <OrderStart build open={onOpenBuilders}/> :
        <SurfaceCard className="lg:col-span-5 space-y-4">
          <CardHeader
            title={current?'Stand builds':'Stand build quotes'}
            subtitle={current?formatPlural(quotes.length,'quote'):'Quotes and project status for your stand construction briefs.'}
            action={<Button variant="secondary" size="sm" onClick={onOpenBuilders}>Open builders <ArrowUpRight size={16} aria-hidden="true" /></Button>}
          />
          {quotes.length === 0 && !activeProject && !(current && briefs.length) ? (
            <EmptyState
              icon={<Hammer className="w-6 h-6" aria-hidden="true" />}
              title="No stand build orders yet"
              description="Briefs, quotes, and awarded stand projects will appear here."
              action={
                <Button type="button" variant="primary" size="sm" onClick={onOpenBuilders}>
                  Request stand quotes <ArrowUpRight size={16} aria-hidden="true" />
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {current && briefs.map((brief,index)=><div key={brief.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>Stand brief{briefs.length>1?' '+(index+1):''}</span>
                <SemanticStatus tone={toneFor(brief.status)} label={brief.status}/>
              </div>)}
              {activeProject && (
                <div className="rounded-xl border border-border bg-background p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-foreground">Active project</div>
                    <div className="flex items-center gap-2">
                      {projectSla && <SemanticStatus tone={projectSla.tone} label={projectSla.label} />}
                      <SemanticStatus tone={toneFor(activeProject.stage)} label={activeProject.stage} />
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">{activeProject.partnerName}</div>
                  {activeProject.expectedCompletion && (
                    <div className="text-sm text-subtle tabular-nums">Target completion: {activeProject.expectedCompletion}</div>
                  )}
                  {typeof activeProject.agreedAmount === 'number' && <div className="font-mono text-sm tabular-nums text-foreground">{formatMoney(activeProject.agreedAmount)}</div>}
                </div>
              )}
              <div className="divide-y divide-secondary text-sm">
                {quotes.slice(0, 8).map((q) => {
                  const qSla = getQuoteSla(q);
                  return (
                    <div key={q.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 space-y-2">
                        <div className="font-medium text-foreground truncate">{q.partnerName}</div>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <span>Stand build quote</span>
                          {qSla && <SemanticStatus tone={qSla.tone} label={qSla.label} />}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        {typeof q.totalAmount === 'number' && <span className="font-mono text-sm tabular-nums text-foreground">{formatMoney(q.totalAmount)}</span>}
                        <SemanticStatus tone={toneFor(q.status)} label={q.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </SurfaceCard>}
      </div>

      {(!current || auditEntries.length>0) && <SurfaceCard className="space-y-4">
        <CardHeader
          title={current?'Recent activity':'Order & quote activity log'}
          subtitle={current?undefined:'Recent receipt confirmations, SLA escalations, and builder updates for this workspace.'}
        />
        {auditEntries.length === 0 ? (
          <EmptyState
            icon={<History className="w-6 h-6" aria-hidden="true" />}
            title="No order activity recorded yet"
            description="Confirming deliveries or sending SLA escalation alerts automatically logs notifications and audit entries here."
          />
        ) : (
          <div className="divide-y divide-secondary text-sm">
            {auditEntries.slice(0, 10).map((entry, idx) => (
              <div key={`${entry.at}-${idx}`} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{entry.action}</div>
                  <div className="text-muted-foreground [overflow-wrap:anywhere]">{entry.actor} · {entry.target}</div>
                </div>
                <span className="text-muted-foreground shrink-0 tabular-nums">
                  {new Date(entry.at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>}
      {current && syncedTimeLabel && <small className="text-muted-foreground">Updated {syncedTimeLabel}</small>}
    </div>
  );
}
