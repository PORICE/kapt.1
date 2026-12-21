import {AmountInput} from '@/components/AmountInput'
import { ValidatedForm, FormField } from './ValidatedForm'
import { DashboardHeader, pagePurpose } from '@/design-system/components/DashboardHeader'
import { AvatarPresenceGroup } from '@/components/ui/avatar-presence-group'
import { asDate } from '@/utils/phase9'
import {Confirmation} from './motion/feedback'
import {useDraft} from './useDraft'
import {useSearchSource} from '@/components/WorkspaceSearch'
import {RecordList} from '@/components/RecordList'
import { LoadFailure } from '@/components/LoadFailure'
import { ListSkeleton, TableSkeleton, WorkspaceSkeleton } from '@/components/Skeletons'
import { MovingRow } from '@/components/motion/MovingRow'
import { StaggerGroup } from '@/components/motion/CardReveal'
import { CountUp } from '@/components/motion/CountUp'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify, useToast } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { LockKeyhole } from 'lucide-react';
import { EmptyState } from '../design-system/components/Primitives';
import { formatMoney, formatNumber, formatPercent, formatPlural } from '../utils/format';
import { useExportSource } from '../utils/viewExport';
import React, { useEffect, useState } from 'react';
import { Hammer, Send, Save, Receipt, ArrowRight, Plus } from 'lucide-react';
import { useAuth } from '../firebase/authContext';
import {
  Commission,
  listCommissionsForPartner,
  listMyPartnerProfiles,
  listOpenStandBriefsForPartners,
  listProjectsForPartner,
  listQuotationsForPartner,
  PartnerProfile,
  ProjectStage,
  Quotation,
  StandBrief,
  StandProject,
  submitOrReviseQuotation,
  subscribeOpenStandBriefsForPartners,
  subscribeQuotationsForPartner,
  updateProjectStage,
  upsertPartnerProfile,
} from '../firebase/phase3Service';
import type { NotificationTarget, SyncedAnnouncement } from '../hooks/useSyncedNotifications';
import { AnnouncementsInbox } from './AnnouncementsInbox';
import {
  Button,
  CardHeader,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  PulseActivityChart,
  PulseBreakdownCard,
} from '../design-system/components/DataViz';

import { ProviderServiceQuotes } from './ServiceMarketplacePanel';

export type PartnerTab = 'overview' | 'enquiries' | 'quotations' | 'service_quotes' | 'projects' | 'commissions' | 'announcements' | 'profile';

const PROJECT_STAGES: ProjectStage[] = [
  'Contract confirmed',
  'Design approval',
  'Fabrication',
  'Installation',
  'Completed',
];

export function PartnerDashboardPanel({
  isDemoMode = false,
  activeTab,
  onTabChange,
  refreshNonce = 0,
  syncedAnnouncements = [],
  availableExhibitions = [],
  unreadAnnouncementsCount = 0,
  onMarkAnnouncementsRead,
  onToggleAnnouncementRead,
  onMarkAllAnnouncementsRead,
  notificationTarget = null,
}: {
  isDemoMode?: boolean;
  activeTab: PartnerTab;
  onTabChange: (tab: PartnerTab) => void;
  refreshNonce?: number;
  syncedAnnouncements?: SyncedAnnouncement[];
  availableExhibitions?: { id: string; name: string }[];
  unreadAnnouncementsCount?: number;
  onMarkAnnouncementsRead?: (ids: string[]) => void;
  onToggleAnnouncementRead?: (id: string) => void;
  onMarkAllAnnouncementsRead?: (ids?: string[]) => void;
  notificationTarget?: NotificationTarget | null;
}) {
  const { user, profile, isSuperAdmin } = useAuth();
  const toast = useToast();
  const [myPartners, setMyPartners] = useState<PartnerProfile[]>([]);
  const [briefs, setBriefs] = useState<StandBrief[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [projects, setProjects] = useState<StandProject[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Selected brief to quote
  const [selectedBrief, setSelectedBrief] = useState<StandBrief | null>(null);
  const quotationOpener = React.useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (selectedBrief && activeTab === 'enquiries' && !loading) document.getElementById('q-amt')?.focus();
  }, [selectedBrief, activeTab, loading]);
  const activePartner = myPartners[0];
  const existingQuotation = selectedBrief && activePartner
    ? quotations.find((quote) => quote.briefId === selectedBrief.id && quote.partnerId === activePartner.id)
    : undefined;
  const [savingQuotation, setSavingQuotation] = useState(false);
  const standDraft = useDraft('offer.' + user?.uid + '.' + selectedBrief?.id, {
    quoteAmount: existingQuotation ? String(existingQuotation.amount) : '5400',
    quoteDays: existingQuotation ? String(existingQuotation.deliveryDays) : '14',
    quoteScope: existingQuotation?.scopeSummary ?? 'Custom structural framing, tension fabric graphics, lighting rig, installation and teardown.',
  });
  const [quoteAmount, setQuoteAmount] = standDraft.field('quoteAmount');
  const [quoteDays, setQuoteDays] = standDraft.field('quoteDays');
  const [quoteScope, setQuoteScope] = standDraft.field('quoteScope');

  // Partner profile edit state
  const [companyName, setCompanyName] = useState('');
  const [locations, setLocations] = useState('Kenya · UAE · South Africa');
  const [capabilities, setCapabilities] = useState(
    'Custom double-deck stands · Modular aluminium · LED integration'
  );
  const [portfolio, setPortfolio] = useState(
    'Turnkey exhibition design & engineering across major international convention centres.'
  );
  const [savedProfileMsg, setSavedProfileMsg] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const isServiceQuotesTab = activeTab === 'service_quotes';

  const [loadError,setLoadError] = useState('')
  const loadData = async () => {
    if (!user) return;
    setLoadError('')
    setLoading(true);
    try {
      const [partnerList, openBriefs, myQuotes, myProjs, myComms] = await Promise.all([
        listMyPartnerProfiles(user.uid),
        listOpenStandBriefsForPartners(),
        listQuotationsForPartner(user.uid),
        listProjectsForPartner(user.uid),
        listCommissionsForPartner(user.uid),
      ]);
      setMyPartners(partnerList);
      setBriefs(openBriefs);
      setQuotations(myQuotes);
      setProjects(myProjs);
      setCommissions(myComms);

      const primary = partnerList[0];
      if (primary) {
        setCompanyName(primary.companyName);
        setLocations(primary.serviceLocations);
        setCapabilities(primary.capabilities);
        setPortfolio(primary.portfolioHighlight);
      } else if (profile) {
        setCompanyName(profile.organisationName);
      }
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isServiceQuotesTab) loadData();
  }, [user?.uid, refreshNonce, isServiceQuotesTab]);

  useEffect(() => {
    if (!user?.uid || isServiceQuotesTab) return;
    const unsubBriefs = subscribeOpenStandBriefsForPartners({
      onData: setBriefs,
    });
    const unsubQuotes = subscribeQuotationsForPartner({
      partnerUid: user.uid,
      onData: setQuotations,
    });
    return () => {
      unsubBriefs();
      unsubQuotes();
    };
  }, [user?.uid, isServiceQuotesTab]);

  useSearchSource(()=>[...quotations.map(q=>({label:"Quotes · "+q.scopeSummary+" · "+q.status,run:()=>onTabChange("quotations")})), ...briefs.map(b=>({label:'Stand brief · '+b.companyName+' · '+b.exhibitionName,run:()=>{
    setSelectedBrief(b); onTabChange('enquiries')
  }}))])

  const canExportTab = !!user && !loading && !loadError &&
    (activeTab === 'projects' || activeTab === 'commissions');
  useExportSource(() => {
    if (!canExportTab || !user) return null;
    const ownedProjects = projects.filter(project => project.partnerUid === user.uid);
    const ownedCommissions = commissions.filter(commission => commission.partnerUid === user.uid);
    const partnerLabel = myPartners[0]?.companyName || profile?.organisationName || 'Service Partner';

    if (activeTab === 'projects') {
      return {
        title: `Stand Delivery Projects — ${partnerLabel}`,
        subtitle: formatPlural(ownedProjects.length, 'project'),
        filename: 'kapt-partner-projects',
        summary: [
          { label: 'Projects', value: formatNumber(ownedProjects.length) },
          { label: 'Contract value', value: formatMoney(ownedProjects.reduce((s, p) => s + p.contractValue, 0)) },
          { label: 'Net proceeds', value: formatMoney(ownedProjects.reduce((s, p) => s + p.builderNetProceeds, 0)) },
        ],
        columns: ['Exhibition', 'Exhibitor', 'Contract value', 'KAPT commission', 'Net proceeds', 'Stage'],
        rows: ownedProjects.map((p) => [
          p.exhibitionName,
          p.exhibitorCompany,
          p.contractValue,
          p.commissionAmount,
          p.builderNetProceeds,
          p.stage,
        ]),
      };
    }

    return {
      title: `Partner Commissions — ${partnerLabel}`,
      subtitle: formatPlural(ownedCommissions.length, 'commission statement'),
      filename: 'kapt-partner-commissions',
      summary: [
        { label: 'Total commission', value: formatMoney(ownedCommissions.reduce((s, c) => s + c.commissionAmount, 0)) },
        { label: 'Open items', value: formatNumber(ownedCommissions.filter((c) => c.paymentStatus !== 'Paid').length) },
      ],
      columns: ['Invoice', 'Exhibition', 'Contract value', 'Rate %', 'Commission', 'Payment status'],
      rows: ownedCommissions.map((c) => [
        c.invoiceNumber,
        c.exhibitionName,
        c.contractValue,
        c.commissionRatePercent,
        c.commissionAmount,
        c.paymentStatus,
      ]),
    };
  }, 2, canExportTab);

  if (!user) return null;
  if (isServiceQuotesTab) {
    const providerLabel = myPartners[0]?.companyName || profile?.organisationName || 'Service provider';
    const isVerifiedProvider = Boolean(user.emailVerified && profile?.role === 'partner' && profile.verificationStatus === 'verified');
    return (
      <section className="space-y-6">
        <DashboardHeader title="Service quote requests" purpose={pagePurpose.partner.service_quotes}
          context={[providerLabel, myPartners[0]?.serviceLocations].filter(Boolean).join(' · ')}>
          <div className="flex flex-wrap items-center gap-2">
            <SemanticStatus
              tone={isVerifiedProvider ? 'success' : 'warning'}
              label={isVerifiedProvider ? 'Verified Provider' : 'Pending verification'}
            />
          </div>
        </DashboardHeader>
        {isVerifiedProvider ? (
          <ProviderServiceQuotes key={user.uid} userId={user.uid} />
        ) : (
          <EmptyState icon={<LockKeyhole size={36} aria-hidden />} title="Verified partner access" description="Service quote requests are available to verified partner accounts." />
        )}
      </section>
    );
  }

  const isVerifiedPartner =
    Boolean(activePartner?.verified) ||
    profile?.verificationStatus === 'verified' ||
    isSuperAdmin ||
    isDemoMode;

  const openQuotation = (brief: StandBrief, trigger: HTMLButtonElement) => {
    quotationOpener.current = trigger;
    setSelectedBrief(brief);
    if (activeTab !== 'enquiries') onTabChange('enquiries');
  };

  const closeQuotation = () => {
    const briefId = selectedBrief?.id;
    setSelectedBrief(null);
    requestAnimationFrame(() => {
      const opener = quotationOpener.current;
      const target = opener?.isConnected ? opener : document.getElementById('quote-brief-' + briefId);
      target?.focus();
    });
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrief || !activePartner || savingQuotation) return;
    setSavingQuotation(true);
    try {
      await submitOrReviseQuotation({
        existingQuotationId: existingQuotation?.id,
        brief: selectedBrief,
        partner: activePartner,
        partnerUid: user.uid,
        amount: Number(quoteAmount) || 5000,
        scopeSummary: quoteScope,
        deliveryDays: Number(quoteDays) || 14,
      });
      standDraft.clear();
      toast.success(existingQuotation ? 'Quotation revised' : 'Quotation submitted', { duration: 3000 });
      await loadData();
      closeQuotation();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSavingQuotation(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    setBusyId('save-profile');
    try {
      await upsertPartnerProfile({
        id: activePartner?.id,
        ownerUid: user.uid,
        companyName: companyName.trim(),
        serviceLocations: locations.trim(),
        capabilities: capabilities.trim(),
        portfolioHighlight: portfolio.trim(),
        verified: isSuperAdmin,
        isAdmin: isSuperAdmin,
      });
      setSavedProfileMsg(true);
      setTimeout(() => setSavedProfileMsg(false), 1800);
      await loadData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const openCommissions = commissions.filter(c=>c.paymentStatus!=='Paid').length
  const activeBuilds = projects.filter(project=>project.stage!=='Completed').length
  const revised = quotations.filter(q=>q.status==='Revised').length
  const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(label=>({label,count:0}))
  for (const quote of quotations) {
    const date = asDate(quote.createdAt)
    if (date) weekdays[date.getUTCDay()].count++
  }
  const peak = Math.max(...weekdays.map(day=>day.count))
  const undated = quotations.length - weekdays.reduce((sum,day)=>sum+day.count,0)
  const totalContractValue = projects.reduce((s, p) => s + p.contractValue, 0);
  const totalCommissionDue = commissions.reduce((s, c) => s + c.commissionAmount, 0);
  const netBuilderRevenue = projects.reduce((s, p) => s + p.builderNetProceeds, 0);

  return (
    <div className="space-y-6">
      <DashboardHeader
        title={{ overview: 'Overview', enquiries: 'Stand briefs', quotations: 'Stand quotations', projects: 'Projects', commissions: 'Commissions', announcements: 'Announcements', profile: 'Profile' }[activeTab]}
        purpose={pagePurpose.partner[activeTab]}
        context={[activePartner?.companyName || profile?.organisationName || 'Service provider', activePartner?.serviceLocations].filter(Boolean).join(' · ')}>
        <div className="flex flex-wrap items-center gap-2">
          <SemanticStatus
            tone={isVerifiedPartner ? 'success' : 'warning'}
            label={isVerifiedPartner ? 'Verified Stand Builder' : 'Pending verification'}
          />
          {activeTab === 'overview' && unreadAnnouncementsCount > 0 && (
            <Button variant="secondary" size="sm" onClick={() => onTabChange('announcements')}>
              Announcements ({formatNumber(unreadAnnouncementsCount)} unread)
            </Button>
          )}
          {activeTab === 'overview' && (
            <Button variant="primary" size="sm" onClick={()=>onTabChange('quotations')}>
              View quotations
            </Button>
          )}
        </div>
      </DashboardHeader>

      {!activePartner && activeTab !== 'profile' && (
        <SurfaceCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-foreground">
              Offer stand construction services
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              Add your construction capabilities to respond to stand building enquiries.
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={() => onTabChange('profile')}>
            Set up builder profile
          </Button>
        </SurfaceCard>
      )}

      {loadError ? <LoadFailure operation="partner records" error={loadError} retry={loadData} /> : loading ? (
        activeTab === 'projects' || activeTab === 'enquiries' ? (
          <SurfaceCard><ListSkeleton rows={3} label={activeTab === 'projects' ? 'Loading stand projects…' : 'Loading stand briefs…'} /></SurfaceCard>
        ) : activeTab === 'quotations' || activeTab === 'commissions' ? (
          <SurfaceCard><TableSkeleton columns={activeTab === 'quotations' ? 5 : 4} label={activeTab === 'quotations' ? 'Loading quotations…' : 'Loading commissions…'} /></SurfaceCard>
        ) : <WorkspaceSkeleton label="Loading Stand Builder Partner dashboard…" />
      ) : activeTab === 'overview' ? (
        <StaggerGroup className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="min-w-0">
              {peak ? (
                <PulseActivityChart
                  title="Quotation activity · UTC"
                  heroValue={formatPlural(quotations.length, 'quote')}
                  comparisonText={formatNumber(revised)+' revised'+(undated ? ' · '+undated+' undated' : '')}
                  peakLabel={weekdays.filter(day=>day.count===peak).map(day=>day.label).join(', ')}
                  columns={weekdays}
                />
              ) : (
                <SurfaceCard className="space-y-2">
                  <h2 className="font-display font-semibold">Quotation activity</h2>
                  <p className="text-sm text-muted-foreground">{quotations.length
                    ? formatPlural(quotations.length,'quote')+' · '+revised+' revised. No submission dates recorded.'
                    : 'No quotations yet. Open a stand brief to prepare your first quote.'}</p>
                </SurfaceCard>
              )}
            </div>

            <SurfaceCard>
              <CardHeader
                title={'Stand briefs ('+formatNumber(briefs.length)+')'}
                subtitle="Respond to exhibitor stand briefs with competitive pricing and delivery timelines."
                action={
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('enquiries')}>
                    All stand briefs
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                }
              />
              {briefs.length === 0 ? (
                <EmptyState
                  icon={<Hammer className="w-6 h-6" aria-hidden="true" />}
                  title="No open briefs yet"
                  description="Keep your service locations and portfolio current while exhibitor stand briefs arrive."
                  action={
                    <Button size="sm" variant="secondary" onClick={() => onTabChange('profile')}>
                      Review profile
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-secondary text-sm">
                  {briefs.slice(0, 4).map((b) => (
                    <MovingRow as="div" key={b.id}>
                      <div className="py-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">
                            {b.companyName} · {b.exhibitionName}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {b.standDimensions} · {b.budgetRange}
                          </div>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!activePartner || !isVerifiedPartner || savingQuotation}
                          onClick={(event) => openQuotation(b, event.currentTarget)}
                        >
                          Quote brief
                        </Button>
                      </div>
                    </MovingRow>
                  ))}
                </div>
              )}
            </SurfaceCard>

          </div>
          <div className="lg:col-span-5 space-y-4">
            <div className="min-w-0">
              <PulseBreakdownCard
                title="Partner revenue split (90 / 10)"
                action={openCommissions > 0 && <Button size="sm" variant="link" onClick={()=>onTabChange('commissions')}>
                  {openCommissions} unpaid
                </Button>}
                heroAmount={formatMoney(netBuilderRevenue)}
                deltaLabel={`${formatMoney(totalContractValue)} total contracts`}
                rows={[
                  {
                    label: 'Builder net proceeds (90%)',
                    amountLabel: formatMoney(netBuilderRevenue),
                    percent: totalContractValue ? (netBuilderRevenue / totalContractValue) * 100 : 0,
                  },
                  {
                    label: 'KAPT commission (10%)',
                    amountLabel: formatMoney(totalCommissionDue),
                    percent: totalContractValue ? (totalCommissionDue / totalContractValue) * 100 : 0,
                  },
                ]}
              />
            </div>
            <SurfaceCard className="kapt-featured space-y-4">
              <CardHeader title="Active builds" action={
                <Button variant="secondary" size="sm" onClick={()=>onTabChange('projects')}>Projects <ArrowRight size={16}/></Button>
              }/>
              <div className="font-display text-3xl font-semibold tabular-nums">
                <CountUp>{formatNumber(activeBuilds)}</CountUp>
              </div>
              {activePartner && <div className="text-sm text-muted-foreground">
                {formatPlural(activePartner.completedProjects ?? projects.filter(p=>p.stage==='Completed').length,'completed build')}
                {activePartner.rating != null && ' · '+activePartner.rating.toFixed(1)+' rating'}
              </div>}
            </SurfaceCard>
          </div>
        </StaggerGroup>
      ) : activeTab === 'enquiries' ? (
        <div className="space-y-6">
          {selectedBrief && (
            <SurfaceCard>
              <CardHeader
                title={`${existingQuotation ? 'Revise quotation' : 'Quote'} for ${selectedBrief.companyName}`}
                subtitle={`${selectedBrief.exhibitionName} · ${selectedBrief.standDimensions} · Target ${selectedBrief.budgetRange}`}
                action={
                  <Button variant="ghost" size="sm" onClick={closeQuotation} disabled={savingQuotation}>
                    Close
                  </Button>
                }
              />
              <ValidatedForm key={selectedBrief.id} data-reveal="" onSubmit={handleSubmitQuote} className="max-w-2xl space-y-4">
                {standDraft.notice()}
                <div className="grid grid-cols-1 gap-4">
                  <FormField label="Contract amount (USD)" hint="Enter a whole USD amount from 100 to 5,000,000.">
                    <AmountInput
                      id="q-amt" disabled={savingQuotation}
                      type="number"
                      min={100} max={5000000}
                      step={1}
                      required
                      value={quoteAmount}
                      onChange={(e) => setQuoteAmount(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm tabular-nums"
                    />
                  </FormField>
                  <FormField label="Turnaround (days)" hint="Enter 1 to 365 days.">
                    <Input
                      id="q-days" disabled={savingQuotation}
                      type="number"
                      min={1}
                      max={365}
                      required
                      value={quoteDays}
                      onChange={(e) => setQuoteDays(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm tabular-nums"
                    />
                  </FormField>
                </div>
                <FormField label="Deliverables & scope summary" hint="Describe what the quotation includes in up to 300 characters.">
                  <Textarea
                    id="q-scope" disabled={savingQuotation}
                    rows={3}
                    maxLength={300}
                    required
                    value={quoteScope}
                    onChange={(e) => setQuoteScope(e.target.value)}
                    className="w-full p-4 rounded-lg border border-border bg-background text-sm"
                  />
                </FormField>
                <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-4 kapt-panel p-4 text-sm text-muted-foreground">
                  <div>
                    Estimated builder net (90%):{' '}
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatMoney(Math.round((Number(quoteAmount) || 0) * 0.9))}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button variant="secondary" size="sm" onClick={closeQuotation} disabled={savingQuotation}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      loading={savingQuotation}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {existingQuotation ? 'Save revision' : 'Submit quotation'}
                    </Button>
                  </div>
                </div>
              </ValidatedForm>
            </SurfaceCard>
          )}

          <SurfaceCard>
            <CardHeader
              title="Open & quoted stand construction briefs"
              subtitle="Review exhibitor dimensions and budget targets to submit or revise a binding quotation."
            />
            {briefs.length === 0 ? (
              <EmptyState
                icon={<Hammer className="w-6 h-6" aria-hidden="true" />}
                title="No open briefs yet"
                description="Keep your service locations and portfolio current while you wait."
                action={
                  <Button size="sm" variant="secondary" onClick={() => onTabChange('profile')}>
                    Review profile
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-border/60 text-sm">
                {briefs.map((b) => {
                  const existingQuote = activePartner
                    ? quotations.find((q) => q.briefId === b.id && q.partnerId === activePartner.id)
                    : undefined;
                  const isSelected = selectedBrief?.id === b.id;
                  return (
                    <MovingRow as="div" key={b.id}>
                      <div
                        className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors duration-150 ${
                          isSelected ? 'bg-secondary border border-border -mx-4 px-4 rounded-xl' : 'border border-transparent'
                        }`}
                      >
                        <div className="space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {b.companyName} · {b.exhibitionName}
                            </span>
                            {existingQuote && (
                              <SemanticStatus
                                tone={existingQuote.status === 'Accepted' ? 'success' : existingQuote.status === 'Declined' ? 'neutral' : 'info'}
                                label={`Quoted ${formatMoney(existingQuote.amount)}`}
                              />
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {b.standDimensions} · Target {b.budgetRange}
                          </div>
                          <div className="text-sm text-subtle">{b.designPreferences}</div>
                        </div>
                        <Button
                          variant={existingQuote ? 'secondary' : 'primary'}
                          size="sm"
                          disabled={!activePartner || !isVerifiedPartner || savingQuotation}
                          id={'quote-brief-' + b.id}
                          aria-expanded={isSelected}
                          onClick={(event) => isSelected ? closeQuotation() : openQuotation(b, event.currentTarget)}
                          className="shrink-0"
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          {isSelected ? 'Close quote editor' : existingQuote ? 'Revise quote' : 'Quote brief'}
                        </Button>
                      </div>
                    </MovingRow>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        </div>
      ) : activeTab === 'quotations' ? (
        <SurfaceCard>
          {quotations.length === 0 ? (
            <EmptyState
              icon={<Send className="w-6 h-6" aria-hidden="true" />}
              title="No quotations yet"
              description="Open a stand brief to prepare and submit your first offer."
              action={
                <Button size="sm" variant="secondary" onClick={() => onTabChange('enquiries')}>
                  View stand briefs
                </Button>
              }
            />
          ) : (
            <RecordList preset={{label:"Accepted quotes",status:"Accepted"}} label="quotations" rows={quotations} name={r => {
              const brief = briefs.find((b) => b.id === r.briefId);
              return [brief?.companyName, brief?.exhibitionName, r.partnerName, r.scopeSummary].filter(Boolean).join(' ');
            }} status={r=>r.status}>
              {visible=><div className="kapt-table max-h-[70dvh] overflow-auto" tabIndex={0} role="region" aria-label="Table results">
              <table role="table" className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                    <th role="columnheader" scope="col" className="py-2 pr-4">Exhibitor & Scope</th>
                    <th role="columnheader" scope="col" className="py-2 px-4">Turnaround</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">Amount</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">Status</th>
                    <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary">
                  {visible.map((q) => {
                    const matchedBrief = briefs.find((b) => b.id === q.briefId);
                    const canRevise = Boolean(matchedBrief && activePartner && isVerifiedPartner && (q.status === 'Submitted' || q.status === 'Revised'));
                    return (
                      <MovingRow as="tr" key={q.id}>
                        <tr role="row" className="h-[52px]">
                          <td role="cell" data-field="Exhibitor & Scope" className="py-4 pr-4">
                            <div className="font-medium text-foreground">
                              {matchedBrief ? `${matchedBrief.companyName} · ${matchedBrief.exhibitionName}` : q.partnerName}
                            </div>
                            <div className="text-sm text-muted-foreground">{q.scopeSummary}</div>
                          </td>
                          <td role="cell" data-field="Turnaround" className="py-4 px-4 font-mono text-sm tabular-nums text-muted-foreground">
                            {formatPlural(q.deliveryDays, 'day')}
                          </td>
                          <td role="cell" data-field="Amount" className="py-4 px-4 text-right font-mono font-semibold text-foreground tabular-nums">
                            {formatMoney(q.amount)}
                          </td>
                          <td role="cell" data-field="Status" className="py-4 px-4 text-right">
                            <SemanticStatus
                              tone={
                                q.status === 'Accepted'
                                  ? 'success'
                                  : q.status === 'Declined'
                                  ? 'danger'
                                  : 'warning'
                              }
                              label={q.status}
                            />
                          </td>
                          <td role="cell" data-field="Action" className="py-4 pl-4 text-right">
                            {canRevise && matchedBrief && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={savingQuotation}
                                onClick={(event) => openQuotation(matchedBrief, event.currentTarget)}
                              >
                                Revise
                              </Button>
                            )}
                          </td>
                        </tr>
                      </MovingRow>
                    );
                  })}
                </tbody>
              </table>
            </div>}
            </RecordList>
          )}
        </SurfaceCard>
      ) : activeTab === 'projects' ? (
        <SurfaceCard>
          {projects.length > 0 && (
            <div className="mb-4 space-y-2">
              <AvatarPresenceGroup
                size="sm"
                max={6}
                ringClassName="ring-card"
                className="items-start"
                summaryLabel={`${formatNumber(activeBuilds)} active · ${formatNumber(projects.length - activeBuilds)} completed`}
                people={projects.slice(0, 12).map((p) => ({
                  name: p.exhibitorCompany,
                  role: p.exhibitionName,
                  status: p.stage === 'Completed' ? 'online' : 'away',
                  statusLabel: p.stage,
                }))}
              />
            </div>
          )}
          {projects.length === 0 ? (
            <EmptyState
              icon={<Hammer className="w-6 h-6" aria-hidden="true" />}
              title="No stand projects yet"
              description="A stand project starts when an exhibitor awards one of your quotations. Check your submitted quotes for updates."
              action={
                <Button size="sm" variant="secondary" onClick={() => onTabChange('quotations')}>
                  Review quotations
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-secondary text-sm">
              {[...projects].sort((a, b) => Number(a.stage === 'Completed') - Number(b.stage === 'Completed')).map((p) => (
                <MovingRow as="div" key={p.id}>
                  <div
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {p.exhibitorCompany} · {p.exhibitionName}
                        </span>
                        <SemanticStatus
                          tone={p.stage === 'Completed' ? 'success' : 'info'}
                          label={p.stage}
                        />
                      </div>
                      <div className="text-sm text-muted-foreground mt-1 tabular-nums">
                        Contract {formatMoney(p.contractValue)} · Net proceeds{' '}
                        {formatMoney(p.builderNetProceeds)} · KAPT commission{' '}
                        {formatMoney(p.commissionAmount)}
                      </div>
                    </div>

                    <select
                      aria-label={`Project stage for ${p.exhibitorCompany}`}
                      disabled={busyId === p.id}
                      value={p.stage}
                      onChange={async (e) => {
                        setBusyId(p.id);
                        try {
                          const stage = e.target.value as ProjectStage;
                          await updateProjectStage({
                            project: p,
                            stage,
                            actorUid: user.uid,
                            actorName: user.displayName || p.partnerName,
                          });
                          setProjects(current => current.map(project => project.id === p.id ? { ...project, stage } : project));
                          notify.success('Project stage updated');
                        } catch (err) {
                          notify.error(getErrorMessage(err));
                          await loadData();
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                    >
                      {PROJECT_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </MovingRow>
              ))}
            </div>
          )}
        </SurfaceCard>
      ) : activeTab === 'commissions' ? (
        <SurfaceCard>
          {commissions.length > 0 && (
            <p className="text-sm text-muted-foreground mb-4 tabular-nums">
              {formatMoney(totalCommissionDue)} total KAPT commission · {formatNumber(openCommissions)} awaiting settlement
            </p>
          )}
          {commissions.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
              title="No commission statements yet"
              description="Statements appear automatically after an exhibitor awards a stand contract."
              action={
                <Button size="sm" variant="secondary" onClick={() => onTabChange('projects')}>
                  View stand projects
                </Button>
              }
            />
          ) : (
            <RecordList preset={{label:"Overdue commissions",status:"Overdue"}} label="commissions" rows={commissions} name={r=>r.invoiceNumber} status={r=>r.paymentStatus}>
              {visible=><div className="kapt-table max-h-[70dvh] overflow-auto" tabIndex={0} role="region" aria-label="Table results">
              <table role="table" className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                    <th role="columnheader" scope="col" className="py-2 pr-4">Invoice & Exhibition</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">Contract Value</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">10% Commission</th>
                    <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary">
                  {visible.map((c) => (
                    <MovingRow as="tr" key={c.id}>
                      <tr role="row" className="h-[52px]">
                        <td role="cell" data-field="Invoice & Exhibition" className="py-4 pr-4">
                          <div className="font-mono font-medium text-foreground flex items-center gap-2">
                            <Receipt className="w-3.5 h-3.5 text-muted-foreground" />
                            {c.invoiceNumber}
                          </div>
                          <div className="text-sm text-subtle">{c.exhibitionName}</div>
                        </td>
                        <td role="cell" data-field="Contract Value" className="py-4 px-4 text-right font-mono tabular-nums text-muted-foreground">
                          {formatMoney(c.contractValue)}
                        </td>
                        <td role="cell" data-field="10% Commission" className="py-4 px-4 text-right font-mono font-semibold text-foreground tabular-nums">
                          {formatMoney(c.commissionAmount)}
                        </td>
                        <td role="cell" data-field="Settlement" className="py-4 pl-4 text-right">
                          <SemanticStatus
                            tone={
                              c.paymentStatus === 'Paid'
                                ? 'success'
                                : c.paymentStatus === 'Overdue' || c.paymentStatus === 'Disputed'
                                ? 'danger'
                                : 'warning'
                            }
                            label={c.paymentStatus}
                          />
                        </td>
                      </tr>
                    </MovingRow>
                  ))}
                </tbody>
              </table>
            </div>}
            </RecordList>
          )}
        </SurfaceCard>
      ) : activeTab === 'announcements' ? (
        <AnnouncementsInbox
          announcements={syncedAnnouncements}
          availableExhibitions={availableExhibitions}
          onMarkRead={(ids) => onMarkAnnouncementsRead?.(ids)}
          onToggleRead={(id) => onToggleAnnouncementRead?.(id)}
          onMarkAllRead={(ids) => onMarkAllAnnouncementsRead?.(ids)}
          highlightedAnnouncementId={notificationTarget?.announcementId}
          highlightNonce={notificationTarget?.nonce}
          onSelectExhibitionInbox={() => onTabChange('announcements')}
        />
      ) : (
        <SurfaceCard>
          <CardHeader
            title="Company profile & portfolio"
            subtitle={
              isVerifiedPartner
                ? 'Verified directory listing · Exhibitors can view your locations, capabilities, and completed builds.'
                : 'Profile updates save immediately; stand quoting and directory visibility activate once verified.'
            }
            action={
              !showProfileForm ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  data-create=""
                  aria-expanded={false}
                  onClick={() => setShowProfileForm(true)}
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit profile
                </Button>
              ) : undefined
            }
          />
          {showProfileForm && (
          <ValidatedForm data-reveal="" onSubmit={handleSaveProfile} className="max-w-2xl grid grid-cols-1 gap-4">
            <FormField label="Company name">
              <Input
                id="p-comp"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
              />
            </FormField>
            <FormField label="Service locations">
              <Input
                id="p-loc"
                required
                value={locations}
                onChange={(e) => setLocations(e.target.value)}
                className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
              />
            </FormField>
            <FormField label="Core capabilities">
              <Input
                id="p-cap"
                required
                value={capabilities}
                onChange={(e) => setCapabilities(e.target.value)}
                className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm"
              />
            </FormField>
            <FormField label="Portfolio highlight">
              <Textarea
                id="p-port"
                rows={3}
                required
                value={portfolio}
                onChange={(e) => setPortfolio(e.target.value)}
                className="w-full p-4 rounded-lg border border-border bg-background text-sm"
              />
            </FormField>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setShowProfileForm(false)}>
                Cancel
              </Button>
              <span className="text-sm text-success">
                {savedProfileMsg ? 'Partner profile updated' : ''}
              </span>
              <Button type="submit" variant="primary" disabled={busyId === 'save-profile'}>
                <Confirmation done={savedProfileMsg && !busyId} icon={Save} success="Profile saved">{busyId === "save-profile" ? "Saving…" : "Save partner profile"}</Confirmation>
              </Button>
            </div>
          </ValidatedForm>
          )}
        </SurfaceCard>
      )}
    </div>
  );
}
