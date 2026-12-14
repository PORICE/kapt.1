import {useDraft} from './useDraft'
import { ListSkeleton } from './Skeletons'
import { MovingRow } from '@/components/motion/MovingRow'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatMoney, formatMoneyCode, formatPlural } from '../utils/format';
import React, { useEffect, useState } from 'react';
import { Hammer, Send, CheckCircle2, Star, MapPin, ShieldCheck, Plus } from 'lucide-react';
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
  const [busyId, setBusyId] = useState<string | null>(null);
  const [awardNotice, setAwardNotice] = useState<string | null>(null);

  // Brief submission form state
  const draft = useDraft('brief.'+user?.uid+'.'+workspace.id, {dimensions:'6m × 4m (Corner)',budgetRange:'$8,000 – $14,000',preferences:''})
  const [dimensions, setDimensions] = draft.field('dimensions');
  const [budgetRange, setBudgetRange] = draft.field('budgetRange');
  const [preferences, setPreferences] = draft.field('preferences');
  const [submitting, setSubmitting] = useState(false);
  const [briefFormOverride, setBriefFormOverride] = useState<boolean | null>(null);
  const showBriefForm = briefFormOverride ?? (!loading && briefs.length === 0);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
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
    } catch (err) {
      notify.error(getErrorMessage(err));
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
    const result = await confirm({
      title: 'Award stand contract',
      description: `Confirm the stand contract with ${quote.partnerName} for ${brief.exhibitionName} at ${formatMoneyCode(quote.amount)}?`,
      confirmLabel: 'Award contract',
      tone: 'danger',
    });
    if (!result.confirmed) return;
    await handleAcceptQuote(brief, quote, briefQuotes);
  };

  return (
    <div className="space-y-6">
      {awardNotice && (
        <div className="rounded-[14px] bg-[#F0FDF4] border border-[#BBF7D0] p-4 text-[13px] text-[#15803D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{awardNotice}</span>
        </div>
      )}

      {/* Active Projects */}
      {projects.length > 0 && (
        <SurfaceCard>
          <CardHeader
            title="Confirmed stand construction projects"
            subtitle="10% KAPT commercial protection · Automatic budget sync active."
          />
          <div className="divide-y divide-[#F2F4F7] text-[13px]">
            {projects.map((proj) => (
              <MovingRow as="div" key={proj.id}>
                <div
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-[#111315]">
                      {proj.partnerName} · {proj.exhibitionName}
                    </div>
                    <div className="text-[12px] text-[#525866] mt-1 tabular-nums">
                      Contract {formatMoney(proj.contractValue)} · Builder net{' '}
                      {formatMoney(proj.builderNetProceeds)} · KAPT commission (10%){' '}
                      {formatMoney(proj.commissionAmount)}
                    </div>
                  </div>
                  <SemanticStatus tone="success" label={proj.stage} />
                </div>
              </MovingRow>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* Brief Submission Form (auto-open only when no brief exists yet) */}
      {showBriefForm && (
        <SurfaceCard>
          <CardHeader
            title="Submit stand design brief (RFQ)"
            subtitle="Verified KAPT stand builders review your dimensions and respond with binding quotations."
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="rfq-dim">
                  Stand dimensions & configuration
                </label>
                <Input
                  id="rfq-dim"
                  required
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder="e.g. 6m × 4m (Corner)"
                  className="w-full h-10 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="rfq-budget">
                  Target budget range
                </label>
                <Input
                  id="rfq-budget"
                  required
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  placeholder="$5,000 – $8,000"
                  className="w-full h-10 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="rfq-pref">
                Design, structural & AV requirements
              </label>
              <Textarea
                id="rfq-pref"
                required
                minLength={6}
                rows={4}
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder="Describe fascia branding, private meeting alcove, storage closet, and lighting..."
                className="w-full p-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" loading={submitting}>
                <Send className="w-4 h-4" />
                {submitting ? 'Broadcasting brief...' : 'Publish stand brief to builders'}
              </Button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* Briefs & Quotation Comparison */}
      <SurfaceCard>
        <CardHeader
          title="Your stand briefs & quotation comparisons"
          subtitle="Compare verified stand builder quotations side-by-side and confirm your contractor."
          action={
            briefs.length > 0 ? (
              <Button
                type="button"
                variant={showBriefForm ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => setBriefFormOverride(!showBriefForm)}
              >
                <Plus data-open={showBriefForm} className="kapt-plus w-3.5 h-3.5" />
                {showBriefForm ? 'Close form' : 'New stand brief'}
              </Button>
            ) : undefined
          }
        />
        {loading ? (
          <ListSkeleton rows={3} label="Loading briefs and quotations…" />
        ) : briefs.length === 0 ? (
          <div className="py-6 text-center text-[13px] text-[#525866]">
            No stand briefs submitted yet. Publish a stand brief above to request quotes.
          </div>
        ) : (
          <div className="space-y-6">
                {briefs.map((brief) => {
                  const briefQuotes = quotations.filter((q) => q.briefId === brief.id);
                  return (
                    <MovingRow as="div" key={brief.id}>
                      <div
                        className="rounded-[16px] border border-[#E5E7EB] p-4 space-y-4 bg-[#F6F7F9]/50"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="font-display text-[16px] font-semibold text-[#111315]">
                              {brief.exhibitionName} · {brief.standDimensions}
                            </div>
                            <div className="text-[12px] text-[#525866] mt-1">
                              Budget {brief.budgetRange} · {brief.designPreferences}
                            </div>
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

                        {briefQuotes.length === 0 ? (
                          <div className="rounded-[12px] bg-white border border-[#E5E7EB]/80 p-4 text-[12px] text-[#525866]">
                            Awaiting quotations from verified stand builders. Partners can submit a quote against this brief in their dashboard.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            {briefQuotes.map((q) => {
                              const isAccepted = q.status === 'Accepted';
                              return (
                                <MovingRow as="div" key={q.id}><div
                                  className={`rounded-[14px] border p-4 bg-white flex flex-col justify-between gap-2 ${
                                    isAccepted ? 'border-[#16A34A]' : 'border-[#E5E7EB]'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[13px] font-semibold text-[#111315]">
                                        {q.partnerName}
                                      </span>
                                      <SemanticStatus
                                        tone={
                                          q.status === 'Accepted'
                                            ? 'success'
                                            : q.status === 'Declined'
                                            ? 'neutral'
                                            : 'warning'
                                        }
                                        label={q.status}
                                      />
                                    </div>
                                    <div className="font-mono text-[22px] font-semibold text-[#111315] tabular-nums mt-2">
                                      {formatMoney(q.amount)}
                                    </div>
                                    <div className="text-[12px] font-mono text-[#5B6270] tabular-nums">
                                      {formatPlural(q.deliveryDays, 'day')} turnaround
                                    </div>
                                    <p className="text-[13px] text-[#525866] mt-2 leading-relaxed">
                                      {q.scopeSummary}
                                    </p>
                                  </div>

                                  {brief.status !== 'Awarded' && (
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      className="w-full"
                                      disabled={busyId === q.id}
                                      onClick={() => {
                                        void handleAwardQuote(brief, q, briefQuotes);
                                      }}
                                    >
                                      <Hammer className="w-3.5 h-3.5" />
                                      {busyId === q.id ? 'Confirming...' : 'Award contract'}
                                    </Button>
                                  )}
                                </div>
                    </MovingRow>
                            );
                          })}
                        </div>
                      )}
                    </div></MovingRow>
                  );
                })}
              </div>
            )}
      </SurfaceCard>

      {/* Verified Stand Builders Directory */}
      <SurfaceCard>
        <CardHeader
          title="Verified Stand Builders"
          subtitle="Zero registration fees for builders · 10% commission applied only on awarded contracts."
        />
        {partners.length === 0 ? (
          <div className="py-6 text-center text-[13px] text-[#525866]">
            No verified stand builders listed yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {partners.map((p) => (
              <MovingRow as="div" key={p.id}>
                <div
                  className="rounded-[16px] border border-[#E5E7EB] p-4 space-y-2 bg-white"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-[15px] font-semibold text-[#111315]">
                      {p.companyName}
                    </div>
                    <span className="inline-flex items-center gap-2 text-[12px] font-mono text-[#111315] tabular-nums">
                      <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                      {p.rating.toFixed(1)}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#525866] flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{p.serviceLocations}</span>
                  </div>
                  <div className="text-[12px] text-[#111315] font-medium">{p.capabilities}</div>
                  <p className="text-[13px] text-[#525866] leading-relaxed">{p.portfolioHighlight}</p>
                  <div className="pt-2 border-t border-[#F2F4F7] flex items-center justify-between text-[12px] text-[#5B6270] tabular-nums">
                    <span className="inline-flex items-center gap-2 text-[#15803D] font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verified Partner
                    </span>
                    <span>{p.completedProjects} completed builds</span>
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
