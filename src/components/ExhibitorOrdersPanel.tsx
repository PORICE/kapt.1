import { CountUp } from '@/components/motion/CountUp';
import { Button } from '@/design-system/components/Primitives';
import { CardHeader, EmptyState, SemanticStatus, SurfaceCard } from '@/design-system/components/Primitives';
import { formatDateRange, formatMoney, formatNumber, formatPlural } from '@/utils/format';
import { ArrowUpRight, Package, Hammer, ShoppingBag, Truck } from 'lucide-react';
import type { RentalOrder } from '@/firebase/phase3Service';
import type { ExhibitorWorkspace } from '@/firebase/kaptService';

type QuoteLike = { id: string; partnerName: string; status: string; totalAmount?: number; submittedAt?: unknown };
type ProjectLike = { id: string; partnerName: string; stage: string; agreedAmount?: number; expectedCompletion?: string };
type BriefLike = { id: string; status: string };

function toneFor(value: string): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
  const v = value.toLowerCase();
  if (['delivered', 'in use', 'closed', 'completed', 'accepted', 'approved', 'won'].some((k) => v.includes(k))) return 'success';
  if (['cancelled', 'rejected', 'lost', 'declined'].some((k) => v.includes(k))) return 'danger';
  if (['quoted', 'submitted', 'pending', 'processing', 'reserved', 'dispatched', 'planned', 'in progress'].some((k) => v.includes(k))) return 'warning';
  return 'neutral';
}

export function ExhibitorOrdersPanel({
  workspace,
  rentals,
  quotes,
  briefs,
  activeProject,
  onOpenExclusives,
  onOpenBuilders,
}: {
  workspace: ExhibitorWorkspace;
  rentals: RentalOrder[];
  quotes: QuoteLike[];
  briefs: BriefLike[];
  activeProject: ProjectLike | null;
  onOpenExclusives: () => void;
  onOpenBuilders: () => void;
}) {
  const activeRentals = rentals.filter((r) => r.status !== 'Cancelled');
  const delivered = activeRentals.filter((r) => r.status === 'Delivered' || r.status === 'In use' || r.status === 'Closed').length;
  const openQuotes = quotes.filter((q) => !['Rejected', 'Cancelled', 'Declined'].includes(q.status)).length;
  const pendingActions = rentals.filter((r) => r.status === 'Delivered').length;

  return (
    <div className="space-y-4">
      <div className="kapt-tiles kapt-metrics grid gap-4">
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
          <div className={`mt-2 font-display text-3xl font-semibold tabular-nums ${pendingActions > 0 ? 'text-foreground' : 'text-foreground'}`}><CountUp>{formatNumber(pendingActions)}</CountUp></div>
          <div className="mt-1 text-sm text-subtle">{pendingActions > 0 ? 'Delivered rentals awaiting receipt confirmation' : 'No pending delivery confirmations'}</div>
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <SurfaceCard className="lg:col-span-7 space-y-4">
          <CardHeader
            title="KAPT Exclusives rental orders"
            subtitle={`Rental equipment ordered for ${workspace.companyName} · Stand ${workspace.standNumber || 'TBD'}.`}
            action={<Button variant="secondary" size="sm" onClick={onOpenExclusives}>Open Exclusives <ArrowUpRight size={16} aria-hidden="true" /></Button>}
          />
          {activeRentals.length === 0 ? (
            <EmptyState icon={<Package className="w-6 h-6" aria-hidden="true" />} title="No rental orders yet" description="Confirmed KAPT Exclusives orders will appear here with status and totals." />
          ) : (
            <div className="divide-y divide-secondary text-sm">
              {activeRentals.map((ord) => (
                <div key={ord.id} className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-foreground">{ord.orderNumber}</span>
                      {ord.packageName && <span className="text-sm text-muted-foreground">· {ord.packageName}</span>}
                    </div>
                    <div className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{ord.itemSummary}</div>
                    <div className="text-sm text-subtle tabular-nums">Stand {ord.standNumber} · {formatDateRange(ord.startDate, ord.endDate)}</div>
                    {ord.conditionNotes && <div className="text-sm text-subtle">Condition: {ord.conditionNotes}</div>}
                  </div>
                  <div className="flex items-start gap-4 shrink-0">
                    <div className="text-right">
                      <div className="font-mono font-semibold text-foreground tabular-nums">{formatMoney(ord.totalAmount)}</div>
                      <div className="text-sm text-subtle tabular-nums">incl. {formatMoney(ord.depositAmount)} deposit</div>
                    </div>
                    <SemanticStatus tone={toneFor(ord.status)} label={ord.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-5 space-y-4">
          <CardHeader
            title="Stand build quotes"
            subtitle="Quotes and project status for your stand construction briefs."
            action={<Button variant="secondary" size="sm" onClick={onOpenBuilders}>Open builders <ArrowUpRight size={16} aria-hidden="true" /></Button>}
          />
          {quotes.length === 0 && !activeProject ? (
            <EmptyState icon={<Hammer className="w-6 h-6" aria-hidden="true" />} title="No stand build orders yet" description="Briefs, quotes, and awarded stand projects will appear here." />
          ) : (
            <div className="space-y-4">
              {activeProject && (
                <div className="rounded-xl border border-border bg-background p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-foreground">Active project</div>
                    <SemanticStatus tone={toneFor(activeProject.stage)} label={activeProject.stage} />
                  </div>
                  <div className="text-sm text-muted-foreground">{activeProject.partnerName}</div>
                  {typeof activeProject.agreedAmount === 'number' && <div className="font-mono text-sm tabular-nums text-foreground">{formatMoney(activeProject.agreedAmount)}</div>}
                </div>
              )}
              <div className="divide-y divide-secondary text-sm">
                {quotes.slice(0, 8).map((q) => (
                  <div key={q.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-medium text-foreground truncate">{q.partnerName}</div>
                      <div className="text-sm text-muted-foreground">Stand build quote</div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      {typeof q.totalAmount === 'number' && <span className="font-mono text-sm tabular-nums text-foreground">{formatMoney(q.totalAmount)}</span>}
                      <SemanticStatus tone={toneFor(q.status)} label={q.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
