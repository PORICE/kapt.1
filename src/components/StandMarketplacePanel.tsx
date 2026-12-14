import {useDraft} from './useDraft'
import { ListSkeleton } from './Skeletons'
import { MovingRow } from '@/components/motion/MovingRow'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatMoney, formatMoneyCode, formatNumber, formatPlural } from '../utils/format';
import React, { useEffect, useState } from 'react';
import { Hammer, Send, CheckCircle2, Star, MapPin, ShieldCheck, Plus, FileText, Gavel, CircleDollarSign } from 'lucide-react';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import {
  acceptQuotationAndCreateProject,
  createStandBrief,
  listProjectsForExhibitor,
  listQuotationsForBriefOwner,
  listStandBriefsForOwner,
  listVerifiedPartners,
  PartnerProfile,
  Quotation,
  StandBrief,
  StandProject,
} from '../firebase/phase3Service';
import { useAuth } from '../firebase/authContext';
import { useConfirm } from '../design-system/components/Feedback';
import {
  Button,
  CardHeader,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';

export function StandMarketplacePanel({
  workspace,
  onProjectConfirmed,
}: {
  workspace: ExhibitorWorkspace;
  onProjectConfirmed: () => Promise<void>;
}) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [partners, setPartners] = useState<PartnerProfile[]>([]);
  const [briefs, setBriefs] = useState<StandBrief[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [projects, setProjects] = useState<StandProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [awardNotice, setAwardNotice] = useState<string | null>(null);

  // Brief submission form state
  const draft = useDraft('brief.'+user?.uid+'.'+workspace.id, {dimensions:'6m x 4m (Corner)',budgetRange:'$8,000 - $14,000',preferences:''})
  const [dimensions, setDimensions] = draft.field('dimensions');
  const [budgetRange, setBudgetRange] = draft.field('budgetRange');
  const [preferences, setPreferences] = draft.field('preferences');
  const [submitting, setSubmitting] = useState(false);
  const [briefFormOverride, setBriefFormOverride] = useState<boolean | null>(null);
  const showBriefForm = briefFormOverride ?? (!loading && briefs.length === 0);
  const [selectedQuote, setSelectedQuote] = useState<{ briefId: string; quoteId: string } | null>(null);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [partnerList, briefList, quoteList, projList] = await Promise.all([
        listVerifiedPartners(false),
        listStandBriefsForOwner(user.uid),
        listQuotationsForBriefOwner(user.uid),
        listProjectsForExhibitor(user.uid),
      ]);
      setPartners(partnerList);
      setBriefs(briefList);
      setQuotations(quoteList);
      setProjects(projList);
      setSelectedQuote((current) => {
        if (!current) return null;
        const quoteStillExists = quoteList.some((q) => q.id === current.quoteId && q.briefId === current.briefId);
        return quoteStillExists ? current : null;
      });
    } catch (err) {
      const message = getErrorMessage(err);
      setLoadError(message);
      notify.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [workspace.id, user?.uid]);

  const handleSubmitBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !dimensions.trim() || !preferences.trim()) return;
    setSubmitting(true);
    try {
      await createStandBrief({
        workspace,
        ownerUid: user.uid,
        standDimensions: dimensions.trim(),
        budgetRange: budgetRange.trim(),
        designPreferences: preferences.trim(),
      });
      draft.clear()
      setBriefFormOverride(false);
      await loadData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptQuote = async (brief: StandBrief, quote: Quotation, briefQuotes: Quotation[]) => {
    if (!user) return;
    setBusyId(quote.id);
    setAwardNotice(null);
    try {
      await acceptQuotationAndCreateProject({
        brief,
        selectedQuotation: quote,
        allBriefQuotations: briefQuotes,
        actorUid: user.uid,
        actorEmail: user.email || '',
      });
      setAwardNotice(
        `Contract confirmed with ${quote.partnerName} (${formatMoney(quote.amount)}) and synced to your Budget under Stand construction.`
      );
      await loadData();
      await onProjectConfirmed();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleAwardQuote = async (brief: StandBrief, quote: Quotation, briefQuotes: Quotation[]) => {
    if (!user) return;
    const commission = Math.round(quote.amount * 0.1);
    const builderNet = Math.max(0, quote.amount - commission);
    const result = await confirm({
      title: 'Award stand contract',
      description: `Award ${brief.exhibitionName} to ${quote.partnerName} for ${formatMoneyCode(quote.amount)}? KAPT commission (10%): ${formatMoneyCode(commission)}. Builder net: ${formatMoneyCode(builderNet)}. The confirmed contract will sync to Budget under Stand construction.`,
      confirmLabel: 'Confirm award',
      tone: 'danger',
    });
    if (!result.confirmed) return;
    await handleAcceptQuote(brief, quote, briefQuotes);
    setSelectedQuote(null);
  };

  const activeProject = projects[0] ?? null;
  const openBriefs = briefs.filter((b) => b.status === 'Open' || b.status === 'Quoted');
  const quotesToReview = quotations.filter((q) => q.status === 'Submitted' || q.status === 'Revised');
  const awardedValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);
  const selectedBrief = selectedQuote ? briefs.find((b) => b.id === selectedQuote.briefId) ?? null : null;
  const selectedQuotation = selectedQuote ? quotations.find((q) => q.id === selectedQuote.quoteId) ?? null : null;
  const selectedBriefQuotes = selectedBrief ? quotations.filter((q) => q.briefId === selectedBrief.id) : [];
  const canAwardSelected = !!(selectedBrief && selectedQuotation && selectedBrief.status !== 'Awarded' && selectedQuotation.status !== 'Declined');
  const selectedCommission = selectedQuotation ? Math.round(selectedQuotation.amount * 0.1) : 0;
  const selectedBuilderNet = selectedQuotation ? Math.max(0, selectedQuotation.amount - selectedCommission) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.01em] text-foreground">Stand builders</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Request quotes, compare verified builders, and confirm your stand contract.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {activeProject && (
            <span className="hidden text-xs text-subtle sm:inline">
              {activeProject.stage}
            </span>
          )}
          <Button
            type="button"
            variant={showBriefForm ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => setBriefFormOverride(!showBriefForm)}
          >
            <Plus data-open={showBriefForm} className="kapt-plus h-4 w-4" />
            {showBriefForm ? 'Close form' : briefs.length > 0 ? 'New stand brief' : 'Create stand brief'}
          </Button>
        </div>
      </div>

      {awardNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-success-soft bg-success-soft p-4 text-sm text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{awardNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Hammer className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Active project</span>
          </div>
          <div className="text-sm font-semibold text-foreground">
            {activeProject ? activeProject.stage : 'No contract awarded'}
          </div>
          <div className="text-xs text-subtle truncate">
            {activeProject ? activeProject.partnerName : 'Award a quote to start delivery'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Open briefs</span>
          </div>
          <div className="font-mono text-3xl font-semibold tabular-nums text-foreground">
            {formatNumber(openBriefs.length)}
          </div>
          <div className="text-xs text-subtle">
            {formatPlural(briefs.length, 'brief')} total
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Gavel className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Quotes to review</span>
          </div>
          <div className="font-mono text-3xl font-semibold tabular-nums text-foreground">
            {formatNumber(quotesToReview.length)}
          </div>
          <div className="text-xs text-subtle">
            {quotesToReview.length > 0 ? 'Compare and award a contract' : 'Waiting for builder responses'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-medium">Awarded value</span>
          </div>
          <div className="font-mono text-3xl font-semibold tabular-nums text-foreground">
            {formatMoney(awardedValue)}
          </div>
          <div className="text-xs text-subtle">
            {projects.length > 0 ? `${formatPlural(projects.length, 'confirmed project')}` : 'No contract awarded yet'}
          </div>
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {showBriefForm && (
            <SurfaceCard>
              <CardHeader
                title="Stand design brief"
                subtitle="Verified KAPT stand builders review your requirements and respond with quotations."
                action={
                  briefs.length > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setBriefFormOverride(false)}
                    >
                      Close
                    </Button>
                  ) : undefined
                }
              />
              <form data-reveal="" onSubmit={handleSubmitBrief} className="space-y-4">
                {draft.notice()}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-muted-foreground" htmlFor="rfq-dim">
                      Stand dimensions and configuration
                    </label>
                    <Input
                      id="rfq-dim"
                      required
                      value={dimensions}
                      onChange={(e) => setDimensions(e.target.value)}
                      placeholder="e.g. 6m x 4m (Corner)"
                      className="h-10 w-full rounded-lg border border-border bg-background px-4 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-muted-foreground" htmlFor="rfq-budget">
                      Target budget range
                    </label>
                    <Input
                      id="rfq-budget"
                      required
                      value={budgetRange}
                      onChange={(e) => setBudgetRange(e.target.value)}
                      placeholder="$5,000 - $8,000"
                      className="h-10 w-full rounded-lg border border-border bg-background px-4 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-muted-foreground" htmlFor="rfq-pref">
                    Design, structural and AV requirements
                  </label>
                  <Textarea
                    id="rfq-pref"
                    required
                    minLength={6}
                    rows={4}
                    value={preferences}
                    onChange={(e) => setPreferences(e.target.value)}
                    placeholder="Describe fascia branding, private meeting alcove, storage closet, and lighting..."
                    className="w-full rounded-lg border border-border bg-background p-4 text-sm"
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" variant="primary" loading={submitting}>
                    <Send className="h-4 w-4" />
                    {submitting ? 'Broadcasting brief...' : 'Publish stand brief'}
                  </Button>
                </div>
              </form>
            </SurfaceCard>
          )}

          <SurfaceCard>
            <CardHeader
              title="Briefs and quotations"
              subtitle="Compare quotations for each brief, review the cost breakdown, then confirm one contract."
            />
            {loadError && !loading && (
              <div className="mb-4 flex flex-col gap-2 rounded-lg border border-danger-soft bg-danger-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium text-danger">Could not load stand builder data</div>
                  <p className="mt-1 text-xs text-danger">{loadError}</p>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={() => { void loadData(); }}>Try again</Button>
              </div>
            )}
            {loading ? (
              <div className="space-y-2">
                <div className="text-xs text-subtle">Loading your briefs and quotations…</div>
                <ListSkeleton rows={3} label="Loading briefs and quotations..." />
              </div>
            ) : briefs.length === 0 ? (
              <div className="rounded-xl border border-border bg-background p-6">
                <div className="text-sm font-medium text-foreground">No stand brief yet</div>
                <p className="mt-2 max-w-[560px] text-sm leading-6 text-muted-foreground">
                  Create a brief with your stand size, budget range, and requirements. Verified stand builders can then respond with quotations.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs text-subtle">
                  <span className="rounded-full bg-card px-3 py-2 border border-border">Verified builders only</span>
                  <span className="rounded-full bg-card px-3 py-2 border border-border">Compare quotes side by side</span>
                  <span className="rounded-full bg-card px-3 py-2 border border-border">Awarding syncs to Budget</span>
                </div>
                {!showBriefForm && (
                  <div className="mt-4">
                    <Button type="button" variant="primary" size="sm" onClick={() => setBriefFormOverride(true)}>
                      <Plus className="h-4 w-4" />
                      Create stand brief
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {briefs.map((brief) => {
                  const briefQuotes = quotations.filter((q) => q.briefId === brief.id);
                  return (
                    <MovingRow as="div" key={brief.id}>
                      <div className="rounded-xl border border-border bg-background/50 p-4 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="font-display text-base font-semibold text-foreground">
                              {brief.exhibitionName}
                            </div>
                            <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground">
                              <span><span className="text-subtle">Stand:</span> {brief.standDimensions}</span>
                              <span><span className="text-subtle">Budget:</span> {brief.budgetRange}</span>
                            </div>
                            <p className="text-xs leading-5 text-subtle">{brief.designPreferences}</p>
                          </div>
                          <SemanticStatus
                            tone={
                              brief.status === 'Awarded'
                                ? 'success'
                                : brief.status === 'Quoted'
                                ? 'warning'
                                : 'neutral'
                            }
                            label={brief.status}
                          />
                        </div>
                        {brief.status === 'Awarded' && (
                          <div className="rounded-lg border border-success-soft bg-success-soft px-3 py-2 text-xs text-success">
                            Contract awarded for this brief. Quotations are shown for reference.
                          </div>
                        )}

                        {briefQuotes.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-border bg-card p-4">
                            <div className="text-sm font-medium text-foreground">Awaiting quotations</div>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">Your brief is visible to verified KAPT stand builders. Quotations will appear here when a builder responds.</p>
                            <p className="mt-2 text-xs text-subtle">No action needed right now.</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                              <div className="text-xs text-muted-foreground">{formatPlural(briefQuotes.length, 'quotation')} received</div>
                              {brief.status !== 'Awarded' && <div className="text-xs text-subtle">Select a quote to review the award summary.</div>}
                            </div>
                            <div className="hidden grid-cols-12 gap-4 px-4 text-xs font-medium uppercase tracking-[0.04em] text-subtle md:grid">
                              <div className="col-span-3">Builder</div>
                              <div className="col-span-2">Quote</div>
                              <div className="col-span-2">Turnaround</div>
                              <div className="col-span-3">Scope</div>
                              <div className="col-span-2 text-right">Action</div>
                            </div>
                            <div className="divide-y divide-secondary rounded-xl border border-border bg-card">
                              {briefQuotes.map((q) => {
                                const isAccepted = q.status === 'Accepted';
                                const isSelected = selectedQuote?.briefId === brief.id && selectedQuote?.quoteId === q.id;
                                const canAward = brief.status !== 'Awarded' && q.status !== 'Declined';
                                return (
                                  <MovingRow as="div" key={q.id}>
                                    <div className={`grid grid-cols-1 gap-2 p-4 md:grid-cols-12 md:items-start md:gap-4 border-l-2 ${isAccepted ? 'bg-success-soft/40 border-l-success' : isSelected ? 'bg-background border-l-foreground' : 'border-l-transparent'}`}>
                                      <div className="md:col-span-3 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="text-sm font-semibold text-foreground truncate">{q.partnerName}</span>
                                        </div>
                                        <div className="mt-2">
                                          <SemanticStatus
                                            tone={q.status === 'Accepted' ? 'success' : q.status === 'Declined' ? 'neutral' : 'warning'}
                                            label={q.status}
                                          />
                                        </div>
                                      </div>
                                      <div className="md:col-span-2">
                                        <div className="text-xs font-medium uppercase tracking-[0.04em] text-subtle md:hidden">Quote</div>
                                        <div className="font-mono text-base font-semibold tabular-nums text-foreground">{formatMoney(q.amount)}</div>
                                      </div>
                                      <div className="md:col-span-2">
                                        <div className="text-xs font-medium uppercase tracking-[0.04em] text-subtle md:hidden">Turnaround</div>
                                        <div className="text-sm text-muted-foreground tabular-nums">{formatPlural(q.deliveryDays, 'day')}</div>
                                      </div>
                                      <div className="md:col-span-3 min-w-0">
                                        <div className="text-xs font-medium uppercase tracking-[0.04em] text-subtle md:hidden">Scope</div>
                                        <p className="text-sm leading-relaxed text-muted-foreground">{q.scopeSummary}</p>
                                      </div>
                                      <div className="md:col-span-2 flex md:justify-end">
                                        {canAward ? (
                                          <Button
                                            variant={isSelected ? 'primary' : 'secondary'}
                                            size="sm"
                                            className="w-full md:w-auto"
                                            aria-pressed={isSelected}
                                            aria-label={isSelected ? `Selected ${q.partnerName} quote for review` : `Review ${q.partnerName} quote`}
                                            onClick={() => setSelectedQuote(isSelected ? null : { briefId: brief.id, quoteId: q.id })}
                                          >
                                            {isSelected ? 'Selected' : 'Review'}
                                          </Button>
                                        ) : isAccepted ? (
                                          <span className="inline-flex items-center gap-2 text-xs font-medium text-success">
                                            <CheckCircle2 className="h-4 w-4" />
                                            Awarded
                                          </span>
                                        ) : (
                                          <span className="text-xs text-subtle">Declined</span>
                                        )}
                                      </div>
                                    </div>
                                  </MovingRow>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </MovingRow>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        </div>

        <div className="space-y-4 lg:col-span-4 lg:sticky lg:top-6 lg:self-start">
          <SurfaceCard className={`space-y-4 ${selectedQuotation ? 'border-border' : ''}`}>
            <CardHeader
              title={selectedQuotation ? 'Award summary' : 'Confirmed project'}
              subtitle={selectedQuotation ? 'Review the selected quote before confirming the contract.' : 'Awarded stand contracts and commercial summary.'}
              action={selectedQuotation ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedQuote(null)}>Close</Button>
              ) : undefined}
            />
            {selectedBrief && selectedQuotation ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-background p-4 space-y-2">
                  <div>
                    <div className="text-xs text-muted-foreground">{selectedBrief.exhibitionName} · {selectedBrief.standDimensions}</div>
                    <div className="mt-1 text-base font-semibold text-foreground">{selectedQuotation.partnerName}</div>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{selectedQuotation.scopeSummary}</p>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Quote amount</span>
                      <span className="font-mono tabular-nums text-foreground">{formatMoney(selectedQuotation.amount)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Turnaround</span>
                      <span className="tabular-nums text-foreground">{formatPlural(selectedQuotation.deliveryDays, 'day')}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">KAPT commission (10%)</span>
                      <span className="font-mono tabular-nums text-foreground">{formatMoney(selectedCommission)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Builder net proceeds</span>
                      <span className="font-mono tabular-nums text-foreground">{formatMoney(selectedBuilderNet)}</span>
                    </div>
                    <div className="border-t border-border pt-2 flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Budget sync on award</span>
                      <span className="text-foreground">Stand construction</span>
                    </div>
                  </div>
                  <p className="text-xs leading-5 text-subtle">Confirming creates the stand contract and records the contract value in Budget. This action can’t be undone from this screen.</p>
                </div>
                {canAwardSelected ? (
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      disabled={busyId === selectedQuotation.id}
                      onClick={() => { void handleAwardQuote(selectedBrief, selectedQuotation, selectedBriefQuotes); }}
                    >
                      <Hammer className="h-4 w-4" />
                      {busyId === selectedQuotation.id ? 'Confirming...' : 'Confirm award'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setSelectedQuote(null)}>Cancel</Button>
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">This quotation cannot be awarded in its current state.</div>
                )}
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-lg border border-border bg-background p-4">
                <div className="text-sm font-medium text-foreground">No contract awarded yet</div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">Select <span className="font-medium text-foreground">Review</span> on a quotation to see the cost breakdown and confirm the award.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((proj) => (
                  <MovingRow as="div" key={proj.id}>
                    <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-foreground">
                            {proj.partnerName}
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">{proj.exhibitionName}</div>
                        </div>
                        <SemanticStatus tone="success" label={proj.stage} />
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-muted-foreground">Contract value</span>
                          <span className="font-mono tabular-nums text-foreground">{formatMoney(proj.contractValue)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-muted-foreground">KAPT commission (10%)</span>
                          <span className="font-mono tabular-nums text-foreground">{formatMoney(proj.commissionAmount)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-muted-foreground">Builder net proceeds</span>
                          <span className="font-mono tabular-nums text-foreground">{formatMoney(proj.builderNetProceeds)}</span>
                        </div>
                      </div>
                    </div>
                  </MovingRow>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <CardHeader
              title="How awarding works"
              subtitle="What happens when you confirm a stand contract."
            />
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex gap-2">
                <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-success" />
                <p>Only verified KAPT stand builders can respond to your brief.</p>
              </div>
              <div className="flex gap-2">
                <CircleDollarSign className="mt-1 h-4 w-4 shrink-0 text-foreground" />
                <p>Review the quote, then confirm the award. KAPT commission is 10% of the contract value; builder net proceeds are shown before you confirm.</p>
              </div>
              <div className="flex gap-2">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-foreground" />
                <p>After confirmation, the contract is recorded here and synced to your workspace Budget under Stand construction.</p>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </div>

      <SurfaceCard>
        <CardHeader
          title="Verified stand builders"
          subtitle="Builders available for KAPT exhibition stand projects."
        />
        {partners.length === 0 ? (
          <div className="rounded-xl border border-border bg-background p-6 text-center">
            <div className="text-sm font-medium text-foreground">No verified stand builders listed yet</div>
            <p className="mt-2 text-sm text-muted-foreground">Builders appear here once they are verified by KAPT. You can still publish a brief now.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {partners.map((p) => (
              <MovingRow as="div" key={p.id}>
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-base font-semibold text-foreground">
                      {p.companyName}
                    </div>
                    <span className="inline-flex items-center gap-2 font-mono text-xs tabular-nums text-foreground">
                      <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                      {p.rating.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{p.serviceLocations}</span>
                  </div>
                  <div className="text-xs font-medium text-foreground">{p.capabilities}</div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{p.portfolioHighlight}</p>
                  <div className="flex items-center justify-between border-t border-secondary pt-3 text-xs text-subtle tabular-nums">
                    <span className="inline-flex items-center gap-2 font-medium text-success">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified partner
                    </span>
                    <span>{formatPlural(p.completedProjects, 'completed build')}</span>
                  </div>
                </div>
              </MovingRow>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}
