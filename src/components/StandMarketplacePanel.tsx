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
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-[24px] font-semibold tracking-[-0.01em] text-[#111315]">Stand builders</h2>
          <p className="mt-2 text-[13px] text-[#525866]">
            Request quotes, compare verified builders, and confirm your stand contract.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {activeProject && (
            <span className="hidden text-[12px] text-[#5B6270] sm:inline">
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
        <div className="flex items-center gap-2 rounded-[14px] border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-[13px] text-[#15803D]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{awardNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-[#525866]">
            <Hammer className="h-4 w-4" aria-hidden="true" />
            <span className="text-[12px] font-medium">Active project</span>
          </div>
          <div className="text-[14px] font-semibold text-[#111315]">
            {activeProject ? activeProject.stage : 'No contract awarded'}
          </div>
          <div className="text-[12px] text-[#5B6270] truncate">
            {activeProject ? activeProject.partnerName : 'Award a quote to start delivery'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-[#525866]">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span className="text-[12px] font-medium">Open briefs</span>
          </div>
          <div className="font-mono text-[24px] font-semibold tabular-nums text-[#111315]">
            {formatNumber(openBriefs.length)}
          </div>
          <div className="text-[12px] text-[#5B6270]">
            {formatPlural(briefs.length, 'brief')} total
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-[#525866]">
            <Gavel className="h-4 w-4" aria-hidden="true" />
            <span className="text-[12px] font-medium">Quotes to review</span>
          </div>
          <div className="font-mono text-[24px] font-semibold tabular-nums text-[#111315]">
            {formatNumber(quotesToReview.length)}
          </div>
          <div className="text-[12px] text-[#5B6270]">
            {quotesToReview.length > 0 ? 'Compare and award a contract' : 'Waiting for builder responses'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-[#525866]">
            <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
            <span className="text-[12px] font-medium">Awarded value</span>
          </div>
          <div className="font-mono text-[24px] font-semibold tabular-nums text-[#111315]">
            {formatMoney(awardedValue)}
          </div>
          <div className="text-[12px] text-[#5B6270]">
            {projects.length > 0 ? `${formatPlural(projects.length, 'confirmed project')}` : 'No contract awarded yet'}
          </div>
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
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
                    <label className="mb-2 block text-[13px] font-medium text-[#525866]" htmlFor="rfq-dim">
                      Stand dimensions and configuration
                    </label>
                    <Input
                      id="rfq-dim"
                      required
                      value={dimensions}
                      onChange={(e) => setDimensions(e.target.value)}
                      placeholder="e.g. 6m x 4m (Corner)"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] px-4 text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-[13px] font-medium text-[#525866]" htmlFor="rfq-budget">
                      Target budget range
                    </label>
                    <Input
                      id="rfq-budget"
                      required
                      value={budgetRange}
                      onChange={(e) => setBudgetRange(e.target.value)}
                      placeholder="$5,000 - $8,000"
                      className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] px-4 text-[13px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-[13px] font-medium text-[#525866]" htmlFor="rfq-pref">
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
                    className="w-full rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] p-4 text-[13px]"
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
              <div className="mb-4 flex flex-col gap-3 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-[13px] font-medium text-[#B91C1C]">Could not load stand builder data</div>
                  <p className="mt-1 text-[12px] text-[#7F1D1D]">{loadError}</p>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={() => { void loadData(); }}>Try again</Button>
              </div>
            )}
            {loading ? (
              <div className="space-y-3">
                <div className="text-[12px] text-[#5B6270]">Loading your briefs and quotations…</div>
                <ListSkeleton rows={3} label="Loading briefs and quotations..." />
              </div>
            ) : briefs.length === 0 ? (
              <div className="rounded-[14px] border border-[#E5E7EB] bg-[#F6F7F9] p-6">
                <div className="text-[14px] font-medium text-[#111315]">No stand brief yet</div>
                <p className="mt-2 max-w-[560px] text-[13px] leading-6 text-[#525866]">
                  Create a brief with your stand size, budget range, and requirements. Verified stand builders can then respond with quotations.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-[12px] text-[#5B6270]">
                  <span className="rounded-full bg-white px-3 py-2 border border-[#E5E7EB]">Verified builders only</span>
                  <span className="rounded-full bg-white px-3 py-2 border border-[#E5E7EB]">Compare quotes side by side</span>
                  <span className="rounded-full bg-white px-3 py-2 border border-[#E5E7EB]">Awarding syncs to Budget</span>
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
              <div className="space-y-6">
                {briefs.map((brief) => {
                  const briefQuotes = quotations.filter((q) => q.briefId === brief.id);
                  return (
                    <MovingRow as="div" key={brief.id}>
                      <div className="rounded-[16px] border border-[#E5E7EB] bg-[#F6F7F9]/50 p-4 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="font-display text-[16px] font-semibold text-[#111315]">
                              {brief.exhibitionName}
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#525866]">
                              <span><span className="text-[#5B6270]">Stand:</span> {brief.standDimensions}</span>
                              <span><span className="text-[#5B6270]">Budget:</span> {brief.budgetRange}</span>
                            </div>
                            <p className="text-[12px] leading-5 text-[#5B6270]">{brief.designPreferences}</p>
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
                          <div className="rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#15803D]">
                            Contract awarded for this brief. Quotations are shown for reference.
                          </div>
                        )}

                        {briefQuotes.length === 0 ? (
                          <div className="rounded-[12px] border border-dashed border-[#D1D5DB] bg-white p-4">
                            <div className="text-[13px] font-medium text-[#111315]">Awaiting quotations</div>
                            <p className="mt-1 text-[12px] leading-5 text-[#525866]">Your brief is visible to verified KAPT stand builders. Quotations will appear here when a builder responds.</p>
                            <p className="mt-2 text-[12px] text-[#5B6270]">No action needed right now.</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                              <div className="text-[12px] text-[#525866]">{formatPlural(briefQuotes.length, 'quotation')} received</div>
                              {brief.status !== 'Awarded' && <div className="text-[12px] text-[#5B6270]">Select a quote to review the award summary.</div>}
                            </div>
                            <div className="hidden grid-cols-12 gap-4 px-4 text-[11px] font-medium uppercase tracking-[0.04em] text-[#5B6270] md:grid">
                              <div className="col-span-3">Builder</div>
                              <div className="col-span-2">Quote</div>
                              <div className="col-span-2">Turnaround</div>
                              <div className="col-span-3">Scope</div>
                              <div className="col-span-2 text-right">Action</div>
                            </div>
                            <div className="divide-y divide-[#F2F4F7] rounded-[14px] border border-[#E5E7EB] bg-white">
                              {briefQuotes.map((q) => {
                                const isAccepted = q.status === 'Accepted';
                                const isSelected = selectedQuote?.briefId === brief.id && selectedQuote?.quoteId === q.id;
                                const canAward = brief.status !== 'Awarded' && q.status !== 'Declined';
                                return (
                                  <MovingRow as="div" key={q.id}>
                                    <div className={`grid grid-cols-1 gap-3 p-4 md:grid-cols-12 md:items-start md:gap-4 border-l-2 ${isAccepted ? 'bg-[#F0FDF4]/40 border-l-[#16A34A]' : isSelected ? 'bg-[#F6F7F9] border-l-[#111315]' : 'border-l-transparent'}`}>
                                      <div className="md:col-span-3 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="text-[13px] font-semibold text-[#111315] truncate">{q.partnerName}</span>
                                        </div>
                                        <div className="mt-2">
                                          <SemanticStatus
                                            tone={q.status === 'Accepted' ? 'success' : q.status === 'Declined' ? 'neutral' : 'warning'}
                                            label={q.status}
                                          />
                                        </div>
                                      </div>
                                      <div className="md:col-span-2">
                                        <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5B6270] md:hidden">Quote</div>
                                        <div className="font-mono text-[16px] font-semibold tabular-nums text-[#111315]">{formatMoney(q.amount)}</div>
                                      </div>
                                      <div className="md:col-span-2">
                                        <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5B6270] md:hidden">Turnaround</div>
                                        <div className="text-[13px] text-[#525866] tabular-nums">{formatPlural(q.deliveryDays, 'day')}</div>
                                      </div>
                                      <div className="md:col-span-3 min-w-0">
                                        <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#5B6270] md:hidden">Scope</div>
                                        <p className="text-[13px] leading-relaxed text-[#525866]">{q.scopeSummary}</p>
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
                                          <span className="inline-flex items-center gap-2 text-[12px] font-medium text-[#15803D]">
                                            <CheckCircle2 className="h-4 w-4" />
                                            Awarded
                                          </span>
                                        ) : (
                                          <span className="text-[12px] text-[#5B6270]">Declined</span>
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

        <div className="space-y-6 lg:col-span-4 lg:sticky lg:top-6 lg:self-start">
          <SurfaceCard className={`space-y-4 ${selectedQuotation ? 'border-[#D1D5DB]' : ''}`}>
            <CardHeader
              title={selectedQuotation ? 'Award summary' : 'Confirmed project'}
              subtitle={selectedQuotation ? 'Review the selected quote before confirming the contract.' : 'Awarded stand contracts and commercial summary.'}
              action={selectedQuotation ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedQuote(null)}>Close</Button>
              ) : undefined}
            />
            {selectedBrief && selectedQuotation ? (
              <div className="space-y-4">
                <div className="rounded-[14px] border border-[#E5E7EB] bg-[#F6F7F9] p-4 space-y-3">
                  <div>
                    <div className="text-[12px] text-[#525866]">{selectedBrief.exhibitionName} · {selectedBrief.standDimensions}</div>
                    <div className="mt-1 text-[16px] font-semibold text-[#111315]">{selectedQuotation.partnerName}</div>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[#525866]">{selectedQuotation.scopeSummary}</p>
                  <div className="space-y-2 text-[12px]">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#525866]">Quote amount</span>
                      <span className="font-mono tabular-nums text-[#111315]">{formatMoney(selectedQuotation.amount)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#525866]">Turnaround</span>
                      <span className="tabular-nums text-[#111315]">{formatPlural(selectedQuotation.deliveryDays, 'day')}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#525866]">KAPT commission (10%)</span>
                      <span className="font-mono tabular-nums text-[#111315]">{formatMoney(selectedCommission)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#525866]">Builder net proceeds</span>
                      <span className="font-mono tabular-nums text-[#111315]">{formatMoney(selectedBuilderNet)}</span>
                    </div>
                    <div className="border-t border-[#E5E7EB] pt-2 flex items-center justify-between gap-4">
                      <span className="text-[#525866]">Budget sync on award</span>
                      <span className="text-[#111315]">Stand construction</span>
                    </div>
                  </div>
                  <p className="text-[11px] leading-5 text-[#5B6270]">Confirming creates the stand contract and records the contract value in Budget. This action can’t be undone from this screen.</p>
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
                  <div className="text-[12px] text-[#525866]">This quotation cannot be awarded in its current state.</div>
                )}
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F6F7F9] p-4">
                <div className="text-[13px] font-medium text-[#111315]">No contract awarded yet</div>
                <p className="mt-1 text-[12px] leading-5 text-[#525866]">Select <span className="font-medium text-[#111315]">Review</span> on a quotation to see the cost breakdown and confirm the award.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((proj) => (
                  <MovingRow as="div" key={proj.id}>
                    <div className="rounded-[14px] border border-[#E5E7EB] bg-white p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-[#111315]">
                            {proj.partnerName}
                          </div>
                          <div className="mt-1 text-[12px] text-[#525866]">{proj.exhibitionName}</div>
                        </div>
                        <SemanticStatus tone="success" label={proj.stage} />
                      </div>
                      <div className="space-y-2 text-[12px]">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[#525866]">Contract value</span>
                          <span className="font-mono tabular-nums text-[#111315]">{formatMoney(proj.contractValue)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[#525866]">KAPT commission (10%)</span>
                          <span className="font-mono tabular-nums text-[#111315]">{formatMoney(proj.commissionAmount)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[#525866]">Builder net proceeds</span>
                          <span className="font-mono tabular-nums text-[#111315]">{formatMoney(proj.builderNetProceeds)}</span>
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
            <div className="space-y-3 text-[13px] text-[#525866]">
              <div className="flex gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                <p>Only verified KAPT stand builders can respond to your brief.</p>
              </div>
              <div className="flex gap-3">
                <CircleDollarSign className="mt-0.5 h-4 w-4 shrink-0 text-[#111315]" />
                <p>Review the quote, then confirm the award. KAPT commission is 10% of the contract value; builder net proceeds are shown before you confirm.</p>
              </div>
              <div className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#111315]" />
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
          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#F6F7F9] p-6 text-center">
            <div className="text-[14px] font-medium text-[#111315]">No verified stand builders listed yet</div>
            <p className="mt-2 text-[13px] text-[#525866]">Builders appear here once they are verified by KAPT. You can still publish a brief now.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {partners.map((p) => (
              <MovingRow as="div" key={p.id}>
                <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-[15px] font-semibold text-[#111315]">
                      {p.companyName}
                    </div>
                    <span className="inline-flex items-center gap-2 font-mono text-[12px] tabular-nums text-[#111315]">
                      <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
                      {p.rating.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[12px] text-[#525866]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{p.serviceLocations}</span>
                  </div>
                  <div className="text-[12px] font-medium text-[#111315]">{p.capabilities}</div>
                  <p className="text-[13px] leading-relaxed text-[#525866]">{p.portfolioHighlight}</p>
                  <div className="flex items-center justify-between border-t border-[#F2F4F7] pt-3 text-[12px] text-[#5B6270] tabular-nums">
                    <span className="inline-flex items-center gap-2 font-medium text-[#15803D]">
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
