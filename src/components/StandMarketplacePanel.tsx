import { ValidatedForm, FormField } from './ValidatedForm'
import { getTenantProfile } from '../tenant/tenantProfile'
import {useDraft} from './useDraft'
import { CardGridSkeleton, ListSkeleton } from './Skeletons'
import { MovingRow } from '@/components/motion/MovingRow'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatMoney, formatMoneyCode, formatNumber, formatPlural } from '../utils/format';
import { useCurrencyConverter, notifyCurrencyConversionUpdate } from '../utils/currencyConverter';
import { CurrencyConverterBar } from './CurrencyConverterBar';
import React, { useEffect, useMemo, useState } from 'react';
import { Hammer, Send, CheckCircle2, Star, MapPin, ShieldCheck, Plus, FileText, Gavel, CircleDollarSign, Columns2, ArrowRight, ArrowLeft, Search, X } from 'lucide-react';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import {
  acceptQuotationAndCreateProject,
  cancelStandBrief,
  createStandBrief,
  listProjectsForExhibitor,
  listQuotationsForBriefOwner,
  listStandBriefsForOwner,
  listVerifiedPartners,
  PartnerProfile,
  Quotation,
  StandBrief,
  StandProject,
  subscribeProjectsForExhibitor,
  subscribeQuotationsForBriefOwner,
  subscribeStandBriefsForOwner,
} from '../firebase/phase3Service';
import { useAuth } from '../firebase/authContext';
import {
  Button,
  CardHeader,
  EmptyState,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';

const STAND_SIZE_PRESETS = [
  '3m x 3m (Inline)',
  '6m x 4m (Corner)',
  '6m x 6m (Peninsula)',
  '9m x 6m (Island)',
];

const STAND_BUDGET_PRESETS = [
  '$3,500 - $6,000',
  '$8,000 - $14,000',
  '$15,000 - $28,000',
];

const DESIGN_SPEC_CHIPS = [
  'Backlit fascia branding',
  'Private meeting alcove',
  'Lockable storage closet',
  'LED screen & AV mount',
];

export function StandMarketplacePanel({
  workspace,
  onProjectConfirmed,
}: {
  workspace: ExhibitorWorkspace;
  onProjectConfirmed: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [partners, setPartners] = useState<PartnerProfile[]>([]);
  const [briefs, setBriefs] = useState<StandBrief[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [projects, setProjects] = useState<StandProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [awardNotice, setAwardNotice] = useState<string | null>(null);

  // Brief submission form state (Guided 3-step workflow)
  const draft = useDraft('brief.'+user?.uid+'.'+workspace.id, {dimensions:'6m x 4m (Corner)',budgetRange:'$8,000 - $14,000',preferences:''})
  const [dimensions, setDimensions] = draft.field('dimensions');
  const [budgetRange, setBudgetRange] = draft.field('budgetRange');
  const [preferences, setPreferences] = draft.field('preferences');
  const [submitting, setSubmitting] = useState(false);
  const openBriefButton = React.useRef<HTMLButtonElement>(null);
  const [briefFormOverride, setBriefFormOverride] = useState<boolean | null>(null);
  const showBriefForm = briefFormOverride ?? false;
  const [briefStep, setBriefStep] = useState<1 | 2 | 3>(1);
  const [briefStepError, setBriefStepError] = useState<string | null>(null);
  const [selectedQuote, setSelectedQuote] = useState<{ briefId: string; quoteId: string } | null>(null);
  const [confirmAwardInline, setConfirmAwardInline] = useState(false);
  const [confirmCancelBriefId, setConfirmCancelBriefId] = useState<string | null>(null);
  const [cancellingBriefId, setCancellingBriefId] = useState<string | null>(null);
  const [compareQuotesBriefId, setCompareQuotesBriefId] = useState<string | null>(null);
  const [builderSearch, setBuilderSearch] = useState('');
  const { displayCurrency, formatConverted, convertRange } = useCurrencyConverter();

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

  useEffect(() => {
    if (!user?.uid) return;
    const unsubBriefs = subscribeStandBriefsForOwner({
      ownerUid: user.uid,
      onData: setBriefs,
    });
    const unsubQuotes = subscribeQuotationsForBriefOwner({
      briefOwnerUid: user.uid,
      onData: (rows) => {
        setQuotations(rows);
        setSelectedQuote((current) => {
          if (!current) return null;
          return rows.some((q) => q.id === current.quoteId && q.briefId === current.briefId) ? current : null;
        });
      },
    });
    const unsubProjects = subscribeProjectsForExhibitor({
      exhibitorUid: user.uid,
      onData: setProjects,
    });
    return () => {
      unsubBriefs();
      unsubQuotes();
      unsubProjects();
    };
  }, [user?.uid]);

  useEffect(() => {
    setConfirmAwardInline(false);
  }, [selectedQuote?.quoteId, selectedQuote?.briefId]);

  const filteredPartners = useMemo(() => {
    const q = builderSearch.trim().toLowerCase();
    if (!q) return partners;
    return partners.filter(
      (p) =>
        p.companyName.toLowerCase().includes(q) ||
        p.serviceLocations.toLowerCase().includes(q) ||
        p.capabilities.toLowerCase().includes(q) ||
        p.portfolioHighlight.toLowerCase().includes(q)
    );
  }, [partners, builderSearch]);

  const openGuidedBrief = (initialNote?: string) => {
    setBriefStepError(null);
    setBriefStep(1);
    if (initialNote && !preferences.includes(initialNote)) {
      setPreferences(preferences.trim() ? `${preferences.trim()}\n${initialNote}` : initialNote);
    }
    setBriefFormOverride(true);
    requestAnimationFrame(() => document.getElementById('rfq-dim')?.focus());
  };

  const advanceBriefStep = () => {
    setBriefStepError(null);
    if (briefStep === 1) {
      if (dimensions.trim().length < 3) {
        setBriefStepError('Enter stand dimensions and configuration (at least 3 characters) to continue.');
        return;
      }
      setBriefStep(2);
      requestAnimationFrame(() => document.getElementById('rfq-budget')?.focus());
      return;
    }
    if (briefStep === 2) {
      if (budgetRange.trim().length < 3) {
        setBriefStepError('Enter your target budget range to continue.');
        return;
      }
      if (preferences.trim().length < 12) {
        setBriefStepError('Describe your design, structural, or AV needs in at least 12 characters so builders can quote accurately.');
        return;
      }
      setBriefStep(3);
    }
  };

  const handleSubmitBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submitting) return;
    if (briefStep < 3) {
      advanceBriefStep();
      return;
    }
    if (dimensions.trim().length < 3 || budgetRange.trim().length < 3 || preferences.trim().length < 12) {
      setBriefStep(1);
      setBriefStepError('Check your dimensions, budget, and design notes before publishing.');
      return;
    }
    setSubmitting(true);
    try {
      await createStandBrief({
        workspace,
        ownerUid: user.uid,
        standDimensions: dimensions.trim(),
        budgetRange: budgetRange.trim(),
        designPreferences: preferences.trim(),
      });
      draft.clear();
      setBriefFormOverride(false);
      setBriefStep(1);
      setBriefStepError(null);
      notify.success('Stand brief published', 'Verified stand builders have been notified and the brief was logged.');
      await loadData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBrief = async (brief: StandBrief, briefQuotes: Quotation[]) => {
    if (!user || cancellingBriefId) return;
    setCancellingBriefId(brief.id);
    try {
      await cancelStandBrief({
        brief,
        quotations: briefQuotes,
        actorUid: user.uid,
        actorName: workspace.companyName,
      });
      setConfirmCancelBriefId(null);
      if (selectedQuote?.briefId === brief.id) setSelectedQuote(null);
      notify.success('Stand brief cancelled', 'Audit log updated and quoted builders notified.');
      await loadData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setCancellingBriefId(null);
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
        `Contract confirmed with ${quote.partnerName} (${formatMoney(quote.amount)}), synced to Budget under Stand construction, and logged to audit & notification trails.`
      );
      setConfirmAwardInline(false);
      setSelectedQuote(null);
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
    if (!confirmAwardInline) {
      setConfirmAwardInline(true);
      return;
    }
    await handleAcceptQuote(brief, quote, briefQuotes);
  };

  const activeProject = projects[0] ?? null;
  const openBriefs = briefs.filter((b) => b.status === 'Open' || b.status === 'Quoted');
  const quotesToReview = quotations.filter((q) => q.status === 'Submitted' || q.status === 'Revised');
  const awardedValue = projects.reduce((sum, p) => sum + (p.contractValue || 0), 0);
  const selectedBrief = selectedQuote ? briefs.find((b) => b.id === selectedQuote.briefId) ?? null : null;
  const selectedQuotation = selectedQuote ? quotations.find((q) => q.id === selectedQuote.quoteId) ?? null : null;
  const selectedBriefQuotes = selectedBrief ? quotations.filter((q) => q.briefId === selectedBrief.id) : [];
  const canAwardSelected = !!(selectedBrief && selectedQuotation && selectedBrief.status !== 'Awarded' && selectedBrief.status !== 'Cancelled' && selectedQuotation.status !== 'Declined');
  const selectedCommission = selectedQuotation ? Math.round(selectedQuotation.amount * 0.1) : 0;
  const selectedBuilderNet = selectedQuotation ? Math.max(0, selectedQuotation.amount - selectedCommission) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.01em] text-foreground">Stand builders</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Request quotes in 3 guided steps, compare verified builders side by side, and confirm your stand contract.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {activeProject && (
            <span className="hidden text-sm text-subtle sm:inline">
              {activeProject.stage}
            </span>
          )}
          {!showBriefForm && (
            <Button ref={openBriefButton} type="button" variant="primary" size="sm" data-create=""
              onClick={() => openGuidedBrief()}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {briefs.length > 0 ? 'New stand brief' : 'Create stand brief'}
            </Button>
          )}
        </div>
      </div>

      {awardNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-success-soft bg-success-soft p-4 text-sm text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{awardNotice}</span>
        </div>
      )}

      <CurrencyConverterBar
        contextLabel="Stand briefs & builder quotations"
        defaultCalcAmount="8000"
        onUseUsdAmount={(usdFormatted) => {
          setBudgetRange(usdFormatted);
          setBriefStepError(null);
          setBriefFormOverride(true);
          setBriefStep(2);
          notifyCurrencyConversionUpdate({ source: 'amount', label: 'Budget updated from calculator' });
          requestAnimationFrame(() => document.getElementById('rfq-budget')?.focus());
        }}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Hammer className="h-4 w-4" aria-hidden="true" />
            <span className="text-sm font-medium">Active project</span>
          </div>
          <div className="text-sm font-semibold text-foreground">
            {activeProject ? activeProject.stage : 'No contract awarded'}
          </div>
          <div className="text-sm text-subtle truncate">
            {activeProject ? activeProject.partnerName : 'Award a quote to start delivery'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span className="text-sm font-medium">Open briefs</span>
          </div>
          <div className="font-mono text-3xl font-semibold tabular-nums text-foreground">
            {formatNumber(openBriefs.length)}
          </div>
          <div className="text-sm text-subtle">
            {formatPlural(briefs.length, 'brief')} total
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Gavel className="h-4 w-4" aria-hidden="true" />
            <span className="text-sm font-medium">Quotes to review</span>
          </div>
          <div className="font-mono text-3xl font-semibold tabular-nums text-foreground">
            {formatNumber(quotesToReview.length)}
          </div>
          <div className="text-sm text-subtle">
            {quotesToReview.length > 0 ? 'Compare and award a contract' : 'Waiting for builder responses'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4" className="space-y-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
            <span className="text-sm font-medium">Awarded value</span>
          </div>
          <div className="font-mono text-3xl font-semibold tabular-nums text-foreground">
            {formatMoney(awardedValue)}
          </div>
          {awardedValue > 0 && formatConverted(awardedValue, 'USD') && (
            <div className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
              {formatConverted(awardedValue, 'USD')}
            </div>
          )}
          <div className="text-sm text-subtle">
            {projects.length > 0 ? `${formatPlural(projects.length, 'confirmed project')}` : 'No contract awarded yet'}
          </div>
        </SurfaceCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {showBriefForm && (
            <SurfaceCard className="space-y-4">
              <CardHeader
                title="Guided stand design brief"
                subtitle={`Verified ${getTenantProfile().name} stand builders review your validated brief and respond with binding quotations.`}
                action={<SemanticStatus tone={briefStep === 3 ? 'success' : 'info'} label={`Step ${briefStep} of 3`} />}
              />
              <div className="grid grid-cols-3 gap-2 text-xs font-medium">
                {[
                  { num: 1, label: '1. Footprint & size' },
                  { num: 2, label: '2. Budget & specs' },
                  { num: 3, label: '3. Review & publish' },
                ].map((s) => (
                  <button
                    key={s.num}
                    type="button"
                    disabled={submitting || (s.num > briefStep && s.num === 3 && (dimensions.trim().length < 3 || preferences.trim().length < 12))}
                    onClick={() => {
                      if (s.num < briefStep) {
                        setBriefStepError(null);
                        setBriefStep(s.num as 1 | 2 | 3);
                      } else if (s.num === 2 && dimensions.trim().length >= 3) {
                        setBriefStepError(null);
                        setBriefStep(2);
                      }
                    }}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      briefStep === s.num
                        ? 'border-primary bg-primary/10 text-foreground font-semibold'
                        : briefStep > s.num
                        ? 'border-success/40 bg-success-soft/40 text-success cursor-pointer'
                        : 'border-border bg-background text-muted-foreground'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <ValidatedForm data-reveal="" onSubmit={handleSubmitBrief} className="max-w-2xl space-y-4">
                {draft.notice()}
                {briefStep === 1 && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Footprint quick presets
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {STAND_SIZE_PRESETS.map((preset) => (
                          <Button
                            key={preset}
                            type="button"
                            size="sm"
                            variant={dimensions === preset ? 'primary' : 'secondary'}
                            onClick={() => {
                              setDimensions(preset);
                              setBriefStepError(null);
                            }}
                          >
                            {preset}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <FormField label="Stand dimensions and configuration" hint="Include the width, depth, and whether the stand is inline, corner, peninsula, or island.">
                      <Input
                        id="rfq-dim"
                        data-create=""
                        required
                        minLength={3}
                        value={dimensions}
                        onChange={(e) => {
                          setDimensions(e.target.value);
                          setBriefStepError(null);
                        }}
                        placeholder="e.g. 6m x 4m (Corner)"
                        className="min-h-11 w-full rounded-lg border border-border bg-background px-4 text-sm"
                      />
                    </FormField>
                  </div>
                )}

                {briefStep === 2 && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Target budget presets
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {STAND_BUDGET_PRESETS.map((preset) => (
                          <Button
                            key={preset}
                            type="button"
                            size="sm"
                            variant={budgetRange === preset ? 'primary' : 'secondary'}
                            onClick={() => {
                              setBudgetRange(preset);
                              setBriefStepError(null);
                              notifyCurrencyConversionUpdate({ source: 'amount', label: 'Stand budget preset applied' });
                            }}
                          >
                            {preset}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <FormField label="Target budget range" hint="Include the currency and both ends of your budget range.">
                        <Input
                          id="rfq-budget"
                          required
                          minLength={3}
                          value={budgetRange}
                          onChange={(e) => {
                            setBudgetRange(e.target.value);
                            setBriefStepError(null);
                            notifyCurrencyConversionUpdate({ source: 'amount', label: 'Stand budget updated' });
                          }}
                          placeholder="$8,000 - $14,000"
                          className="min-h-11 w-full rounded-lg border border-border bg-background px-4 text-sm"
                        />
                      </FormField>
                      {displayCurrency !== 'USD' && convertRange(budgetRange, 'USD') && (
                        <p className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                          Live {displayCurrency} equivalent: {convertRange(budgetRange, 'USD')}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Add requirement tags
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {DESIGN_SPEC_CHIPS.map((chip) => (
                          <Button
                            key={chip}
                            type="button"
                            size="sm"
                            variant={preferences.includes(chip) ? 'primary' : 'secondary'}
                            onClick={() => {
                              setBriefStepError(null);
                              if (preferences.includes(chip)) return;
                              setPreferences(preferences.trim() ? `${preferences.trim()}, ${chip}` : chip);
                            }}
                          >
                            + {chip}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <FormField label="Design, structural and AV requirements" hint="Provide at least 12 characters describing fascia branding, meeting space, storage, and AV.">
                      <Textarea
                        id="rfq-pref"
                        required
                        minLength={12}
                        rows={4}
                        value={preferences}
                        onChange={(e) => {
                          setPreferences(e.target.value);
                          setBriefStepError(null);
                        }}
                        placeholder="Describe fascia branding, private meeting alcove, storage closet, and lighting..."
                        className="w-full rounded-lg border border-border bg-background p-4 text-sm"
                      />
                    </FormField>
                  </div>
                )}

                {briefStep === 3 && (
                  <div className="space-y-4 text-sm">
                    <div className="rounded-xl border border-border bg-background p-4 space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Stand brief broadcast summary
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Exhibition</span>
                        <span className="font-semibold text-foreground">{workspace.exhibitionName}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Stand dimensions</span>
                        <span className="font-mono text-foreground">{dimensions.trim()}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Target budget</span>
                        <span className="text-right font-mono font-semibold text-foreground">
                          {budgetRange.trim()}
                          {convertRange(budgetRange, 'USD') && (
                            <span className="block text-xs font-normal text-muted-foreground tabular-nums">
                              {convertRange(budgetRange, 'USD')}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="border-t border-border pt-2">
                        <div className="text-xs text-muted-foreground">Design &amp; AV specifications</div>
                        <p className="mt-1 text-foreground whitespace-pre-wrap">{preferences.trim()}</p>
                      </div>
                    </div>
                    <p className="flex items-start gap-2 rounded-lg bg-secondary/50 p-3 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                      <span>Publishing broadcasts this brief to {formatPlural(partners.length, 'verified stand builder')}, triggers builder notifications, and records an audit log entry.</span>
                    </p>
                  </div>
                )}

                {briefStepError && (
                  <p role="alert" className="text-sm text-danger">
                    {briefStepError}
                  </p>
                )}

                <div className="flex flex-wrap justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    {briefStep > 1 && (
                      <Button type="button" variant="secondary" disabled={submitting} onClick={() => {
                        setBriefStepError(null);
                        setBriefStep((s) => (s === 3 ? 2 : 1));
                      }}>
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Back
                      </Button>
                    )}
                    <Button type="button" variant="ghost" disabled={submitting} onClick={() => {
                      setBriefFormOverride(false);
                      setBriefStep(1);
                      setBriefStepError(null);
                      requestAnimationFrame(() => openBriefButton.current?.focus());
                    }}>
                      Close form
                    </Button>
                  </div>
                  {briefStep < 3 ? (
                    <Button type="button" variant="primary" onClick={advanceBriefStep}>
                      Next: {briefStep === 1 ? 'Budget & specs' : 'Review & publish'}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <Button type="submit" variant="primary" loading={submitting}>
                      <Send className="h-4 w-4" />
                      {submitting ? 'Broadcasting brief...' : 'Confirm & publish brief'}
                    </Button>
                  )}
                </div>
              </ValidatedForm>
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
                  <p className="mt-1 text-sm text-danger">{loadError}</p>
                </div>
                <Button type="button" variant="secondary" size="sm" onClick={() => { void loadData(); }}>Try again</Button>
              </div>
            )}
            {loading ? (
              <div className="space-y-2">
                <div className="text-sm text-subtle">Loading your briefs and quotations…</div>
                <ListSkeleton rows={3} label="Loading briefs and quotations..." />
              </div>
            ) : briefs.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" aria-hidden="true" />}
                title="No stand brief yet"
                description="Create a guided 3-step stand brief with your dimensions, budget target, and AV needs to receive competitive quotes from verified builders."
                action={
                  !showBriefForm ? (
                    <Button type="button" variant="primary" size="sm" onClick={() => openGuidedBrief()}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Create stand brief
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-4">
                {briefs.map((brief) => {
                  const briefQuotes = quotations.filter((q) => q.briefId === brief.id);
                  const canCancelBrief = brief.status === 'Open' || brief.status === 'Quoted';
                  const isCancelPending = confirmCancelBriefId === brief.id;
                  return (
                    <MovingRow as="div" key={brief.id}>
                      <div className="rounded-xl border border-border bg-background/50 p-4 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="font-display text-base font-semibold text-foreground">
                              {brief.exhibitionName}
                            </div>
                            <div className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
                              <span><span className="text-subtle">Stand:</span> {brief.standDimensions}</span>
                              <span>
                                <span className="text-subtle">Budget:</span> {brief.budgetRange}
                                {convertRange(brief.budgetRange, 'USD') && (
                                  <span className="ml-1 font-mono text-xs text-subtle tabular-nums">
                                    ({convertRange(brief.budgetRange, 'USD')})
                                  </span>
                                )}
                              </span>
                            </div>
                            <p className="text-sm leading-5 text-subtle">{brief.designPreferences}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <SemanticStatus
                              tone={
                                brief.status === 'Awarded'
                                  ? 'success'
                                  : brief.status === 'Quoted'
                                  ? 'warning'
                                  : brief.status === 'Cancelled'
                                  ? 'danger'
                                  : 'neutral'
                              }
                              label={brief.status}
                            />
                            {canCancelBrief && !isCancelPending && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={Boolean(cancellingBriefId)}
                                onClick={() => setConfirmCancelBriefId(brief.id)}
                              >
                                Cancel brief
                              </Button>
                            )}
                          </div>
                        </div>
                        {isCancelPending && (
                          <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning bg-warning-soft p-4 text-sm">
                            <span className="font-medium text-foreground">
                              Cancel this {brief.standDimensions} stand brief? {briefQuotes.length > 0 ? `${formatPlural(briefQuotes.length, 'quoted builder')} will be notified` : 'Builders will no longer see this brief'} and an audit entry will be recorded.
                            </span>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button type="button" size="sm" variant="secondary" disabled={cancellingBriefId === brief.id} onClick={() => setConfirmCancelBriefId(null)}>
                                Keep brief
                              </Button>
                              <Button type="button" size="sm" variant="danger" loading={cancellingBriefId === brief.id} onClick={() => { void handleCancelBrief(brief, briefQuotes); }}>
                                Confirm cancel
                              </Button>
                            </div>
                          </div>
                        )}
                        {brief.status === 'Awarded' && (
                          <div className="rounded-lg border border-success-soft bg-success-soft px-3 py-2 text-sm text-success">
                            Contract awarded for this brief. Quotations are shown for reference.
                          </div>
                        )}
                        {brief.status === 'Cancelled' && (
                          <div className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm text-muted-foreground">
                            This stand brief was cancelled. Create a new brief anytime to request updated quotes.
                          </div>
                        )}

                        {briefQuotes.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-border bg-card p-4">
                            <div className="text-sm font-medium text-foreground">Awaiting quotations</div>
                            <p className="mt-1 text-sm leading-5 text-muted-foreground">Your brief is visible to verified {getTenantProfile().name} stand builders. Quotations appear here live when a builder responds.</p>
                          </div>
                        ) : (() => {
                          const isComparing = compareQuotesBriefId === brief.id && briefQuotes.length >= 2;
                          const comparableQuotes = briefQuotes.filter((q) => q.status !== 'Declined');
                          const lowestAmount = comparableQuotes.length
                            ? Math.min(...comparableQuotes.map((q) => q.amount))
                            : Math.min(...briefQuotes.map((q) => q.amount));
                          const fastestDays = comparableQuotes.length
                            ? Math.min(...comparableQuotes.map((q) => q.deliveryDays))
                            : Math.min(...briefQuotes.map((q) => q.deliveryDays));
                          return (
                            <div className="space-y-2">
                              <div className="flex flex-col gap-1 px-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                                <div className="text-sm text-muted-foreground">{formatPlural(briefQuotes.length, 'quotation')} received</div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {brief.status !== 'Awarded' && brief.status !== 'Cancelled' && (
                                    <span className="text-sm text-subtle">Select a quote to review the award summary.</span>
                                  )}
                                  {briefQuotes.length >= 2 && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={isComparing ? 'primary' : 'secondary'}
                                      aria-pressed={isComparing}
                                      onClick={() => setCompareQuotesBriefId(isComparing ? null : brief.id)}
                                    >
                                      <Columns2 className="h-4 w-4" aria-hidden="true" />
                                      {isComparing ? 'Table view' : 'Compare side by side'}
                                    </Button>
                                  )}
                                </div>
                              </div>

                              {isComparing ? (
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                                  {briefQuotes.map((q) => {
                                    const isAccepted = q.status === 'Accepted';
                                    const isSelected = selectedQuote?.briefId === brief.id && selectedQuote?.quoteId === q.id;
                                    const canAward = brief.status !== 'Awarded' && brief.status !== 'Cancelled' && q.status !== 'Declined';
                                    const partnerInfo = partners.find((p) => p.ownerUid === q.partnerUid);
                                    const commission = Math.round(q.amount * 0.1);
                                    const builderNet = Math.max(0, q.amount - commission);
                                    const isLowest = q.status !== 'Declined' && q.amount === lowestAmount;
                                    const isFastest = q.status !== 'Declined' && q.deliveryDays === fastestDays;

                                    return (
                                      <div
                                        key={q.id}
                                        className={`flex flex-col justify-between gap-4 rounded-xl border p-4 ${
                                          isAccepted
                                            ? 'border-success bg-success-soft/40'
                                            : isSelected
                                            ? 'border-foreground bg-background'
                                            : 'border-border bg-card'
                                        }`}
                                      >
                                        <div className="space-y-2">
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                              <div className="text-sm font-semibold text-foreground truncate">{q.partnerName}</div>
                                              {partnerInfo && (
                                                <div className="mt-1 flex items-center gap-2 text-xs text-subtle">
                                                  <span className="inline-flex items-center gap-1 tabular-nums text-foreground">
                                                    <Star className="h-3 w-3 fill-warning text-warning" />
                                                    {partnerInfo.rating.toFixed(1)}
                                                  </span>
                                                  <span>· {formatPlural(partnerInfo.completedProjects, 'build')}</span>
                                                </div>
                                              )}
                                            </div>
                                            <SemanticStatus
                                              tone={q.status === 'Accepted' ? 'success' : q.status === 'Declined' ? 'neutral' : 'warning'}
                                              label={q.status}
                                            />
                                          </div>

                                          <div className="border-t border-border pt-2 space-y-2 text-sm">
                                            <div className="flex items-baseline justify-between gap-2">
                                              <span className="text-muted-foreground">Quote</span>
                                              <div className="text-right">
                                                <span className="font-mono text-base font-semibold tabular-nums text-foreground">
                                                  {formatMoney(q.amount)}
                                                </span>
                                                {formatConverted(q.amount, 'USD') && (
                                                  <div className="font-mono text-xs text-muted-foreground tabular-nums">
                                                    {formatConverted(q.amount, 'USD')}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                            <div className="flex items-baseline justify-between gap-2">
                                              <span className="text-muted-foreground">Turnaround</span>
                                              <span className="tabular-nums text-foreground">{formatPlural(q.deliveryDays, 'day')}</span>
                                            </div>
                                            <div className="flex items-baseline justify-between gap-2 text-xs text-subtle">
                                              <span>{getTenantProfile().name} 10% / Net</span>
                                              <span className="font-mono tabular-nums">
                                                {formatMoney(commission)} / {formatMoney(builderNet)}
                                              </span>
                                            </div>
                                            {(isLowest || isFastest) && (
                                              <div className="flex flex-wrap gap-2 text-xs font-medium text-success">
                                                {isLowest && <span>Lowest quote</span>}
                                                {isLowest && isFastest && <span>·</span>}
                                                {isFastest && <span>Fastest delivery</span>}
                                              </div>
                                            )}
                                          </div>

                                          <p className="border-t border-border pt-2 text-sm leading-relaxed text-muted-foreground">
                                            {q.scopeSummary}
                                          </p>
                                        </div>

                                        <div>
                                          {canAward ? (
                                            <Button
                                              type="button"
                                              variant={isSelected ? 'primary' : 'secondary'}
                                              size="sm"
                                              className="w-full"
                                              aria-pressed={isSelected}
                                              onClick={() => setSelectedQuote(isSelected ? null : { briefId: brief.id, quoteId: q.id })}
                                            >
                                              {isSelected ? 'Selected for award' : 'Select for award'}
                                            </Button>
                                          ) : isAccepted ? (
                                            <span className="inline-flex items-center gap-2 text-sm font-medium text-success">
                                              <CheckCircle2 className="h-4 w-4" />
                                              Awarded
                                            </span>
                                          ) : (
                                            <span className="text-sm text-subtle">Declined</span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <>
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
                                      const canAward = brief.status !== 'Awarded' && brief.status !== 'Cancelled' && q.status !== 'Declined';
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
                                              {formatConverted(q.amount, 'USD') && (
                                                <div className="font-mono text-xs text-muted-foreground tabular-nums">{formatConverted(q.amount, 'USD')}</div>
                                              )}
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
                                                <span className="inline-flex items-center gap-2 text-sm font-medium text-success">
                                                  <CheckCircle2 className="h-4 w-4" />
                                                  Awarded
                                                </span>
                                              ) : (
                                                <span className="text-sm text-subtle">Declined</span>
                                              )}
                                            </div>
                                          </div>
                                        </MovingRow>
                                      );
                                    })}
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })()}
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
                <div className="kapt-panel p-4 space-y-2">
                  <div>
                    <div className="text-sm text-muted-foreground">{selectedBrief.exhibitionName} · {selectedBrief.standDimensions}</div>
                    <div className="mt-1 text-base font-semibold text-foreground">{selectedQuotation.partnerName}</div>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{selectedQuotation.scopeSummary}</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Quote amount</span>
                      <span className="text-right font-mono tabular-nums text-foreground">
                        {formatMoney(selectedQuotation.amount)}
                        {formatConverted(selectedQuotation.amount, 'USD') && (
                          <span className="block text-xs text-muted-foreground">{formatConverted(selectedQuotation.amount, 'USD')}</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Turnaround</span>
                      <span className="tabular-nums text-foreground">{formatPlural(selectedQuotation.deliveryDays, 'day')}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">{getTenantProfile().name} commission (10%)</span>
                      <span className="text-right font-mono tabular-nums text-foreground">
                        {formatMoney(selectedCommission)}
                        {formatConverted(selectedCommission, 'USD') && (
                          <span className="block text-xs text-muted-foreground">{formatConverted(selectedCommission, 'USD')}</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Builder net proceeds</span>
                      <span className="text-right font-mono tabular-nums text-foreground">
                        {formatMoney(selectedBuilderNet)}
                        {formatConverted(selectedBuilderNet, 'USD') && (
                          <span className="block text-xs text-muted-foreground">{formatConverted(selectedBuilderNet, 'USD')}</span>
                        )}
                      </span>
                    </div>
                    <div className="border-t border-border pt-2 flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Budget sync on award</span>
                      <span className="text-foreground">Stand construction</span>
                    </div>
                  </div>
                  <p className="text-sm leading-5 text-subtle">Confirming creates the stand contract, notifies {selectedQuotation.partnerName}, logs an audit entry, and syncs Budget.</p>
                </div>
                {canAwardSelected ? (
                  confirmAwardInline ? (
                    <div role="alert" className="rounded-xl border border-warning bg-warning-soft p-4 space-y-2 text-sm">
                      <div className="font-medium text-foreground">
                        Award {selectedBrief.exhibitionName} to {selectedQuotation.partnerName} for{' '}
                        <span className="font-mono font-semibold tabular-nums">{formatMoneyCode(selectedQuotation.amount)}</span>?
                      </div>
                      <p className="text-muted-foreground">
                        10% {getTenantProfile().name} commission ({formatMoneyCode(selectedCommission)}), builder net {formatMoneyCode(selectedBuilderNet)}. Other competing quotes will be declined.
                      </p>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busyId === selectedQuotation.id}
                          onClick={() => setConfirmAwardInline(false)}
                        >
                          Review
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={busyId === selectedQuotation.id}
                          onClick={() => { void handleAwardQuote(selectedBrief, selectedQuotation, selectedBriefQuotes); }}
                        >
                          <Hammer className="h-4 w-4" />
                          Confirm &amp; award
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        disabled={busyId === selectedQuotation.id}
                        onClick={() => { void handleAwardQuote(selectedBrief, selectedQuotation, selectedBriefQuotes); }}
                      >
                        <Hammer className="h-4 w-4" />
                        Confirm award
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setSelectedQuote(null)}>Cancel</Button>
                    </div>
                  )
                ) : (
                  <div className="text-sm text-muted-foreground">This quotation cannot be awarded in its current state.</div>
                )}
              </div>
            ) : projects.length === 0 ? (
              <EmptyState
                icon={<Hammer className="h-6 w-6" aria-hidden="true" />}
                title="No contract awarded yet"
                description="Select Review on a builder quotation to inspect the 90/10 split and confirm your contract."
                action={
                  briefs.length === 0 && !showBriefForm ? (
                    <Button type="button" size="sm" variant="secondary" onClick={() => openGuidedBrief()}>
                      Start a stand brief
                    </Button>
                  ) : undefined
                }
              />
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
                          <div className="mt-1 text-sm text-muted-foreground">{proj.exhibitionName}</div>
                        </div>
                        <SemanticStatus tone="success" label={proj.stage} />
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-muted-foreground">Contract value</span>
                          <span className="text-right font-mono tabular-nums text-foreground">
                            {formatMoney(proj.contractValue)}
                            {formatConverted(proj.contractValue, 'USD') && (
                              <span className="block text-xs text-muted-foreground">{formatConverted(proj.contractValue, 'USD')}</span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-muted-foreground">{getTenantProfile().name} commission (10%)</span>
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
                <p>Only verified {getTenantProfile().name} stand builders can respond to your brief.</p>
              </div>
              <div className="flex gap-2">
                <CircleDollarSign className="mt-1 h-4 w-4 shrink-0 text-foreground" />
                <p>Review the quote, then confirm the award. {getTenantProfile().name} commission is 10% of the contract value; builder net proceeds are shown before you confirm.</p>
              </div>
              <div className="flex gap-2">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-foreground" />
                <p>After confirmation, the contract is recorded here and synced to your workspace Budget under Stand construction.</p>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </div>

      <SurfaceCard className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardHeader
            title={`Verified stand builders (${formatNumber(partners.length)})`}
            subtitle={`Builders verified for ${getTenantProfile().name} exhibition stand projects.`}
          />
          {partners.length > 0 && (
            <div className="relative min-w-0 sm:w-72">
              <Search className="w-3.5 h-3.5 text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <Input
                value={builderSearch}
                onChange={(e) => setBuilderSearch(e.target.value)}
                placeholder="Search builder, city, or capability..."
                aria-label="Search verified stand builders"
                className="h-10 pl-8 pr-8 w-full rounded-lg border border-border bg-background text-sm"
              />
              {builderSearch && (
                <button
                  type="button"
                  aria-label="Clear builder search"
                  onClick={() => setBuilderSearch('')}
                  className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
        {loading ? (
          <CardGridSkeleton count={3} label="Loading verified stand builders…" className="lg:grid-cols-2 xl:grid-cols-3" />
        ) : partners.length === 0 && loadError ? (
          <p className="text-sm text-muted-foreground">Builder availability could not be checked. Use Try again under Briefs and quotations.</p>
        ) : partners.length === 0 ? (
          <EmptyState
            icon={<Hammer className="h-6 w-6" aria-hidden="true" />}
            title="No verified stand builders listed yet"
            description={`Builders appear here once they are verified by ${getTenantProfile().name}. Publish a brief now so verified builders receive it immediately.`}
            action={
              !showBriefForm ? (
                <Button type="button" size="sm" variant="secondary" onClick={() => openGuidedBrief()}>
                  Publish a stand brief
                </Button>
              ) : undefined
            }
          />
        ) : filteredPartners.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" aria-hidden="true" />}
            title="No matching stand builders"
            description={`Clear your location or capability filter to view all verified ${getTenantProfile().name} stand builders.`}
            action={
              <Button type="button" size="sm" variant="secondary" onClick={() => setBuilderSearch('')}>
                Clear search
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPartners.map((p) => (
              <MovingRow as="div" key={p.id}>
                <div className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display text-base font-semibold text-foreground">
                      {p.companyName}
                    </div>
                    <span className="inline-flex items-center gap-2 font-mono text-sm tabular-nums text-foreground">
                      <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                      {p.rating.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{p.serviceLocations}</span>
                  </div>
                  <div className="text-sm font-medium text-foreground">{p.capabilities}</div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{p.portfolioHighlight}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-secondary pt-3 text-sm text-subtle tabular-nums">
                    <span className="inline-flex items-center gap-2 font-medium text-success">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified · {formatPlural(p.completedProjects, 'build')}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => openGuidedBrief(`Preferred builder note: invite ${p.companyName}`)}
                    >
                      Invite via brief
                    </Button>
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

