import {useDraft} from './useDraft'
import {useSearchSource} from '@/components/WorkspaceSearch'
import {RecordList} from '@/components/RecordList'
import {ActionQueue} from '@/components/ActionQueue'
import {useSelection} from './useSelection'
import { LoadFailure } from '@/components/LoadFailure'
import { zones, venueZone } from '../utils/venueTime'
import { monthly, asDate } from '@/utils/phase9'
import { MovingRow } from '@/components/motion/MovingRow'
import { CountUp } from '@/components/motion/CountUp'
import { ChoicePicker } from '@/components/ui/choice-picker'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import {
  formatDate,
  formatDateRange,
  formatMoney,
  formatMoneyCode,
  formatNumber,
  formatPercent,
  formatPlural,
} from '../utils/format';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Upload,
  CreditCard,
  Palette,
  Megaphone,
  RefreshCw,
  Check,
  Plus,
  BarChart3,
  ShieldCheck,
  Download,
  FileText,
  CalendarPlus,
} from 'lucide-react';
import { Exhibition, ExhibitorWorkspace } from '../firebase/kaptService';
import {
  Announcement,
  bulkImportInvitations,
  Invitation,
  LicenceBatch,
  listAnnouncementsForExhibition,
  listInvitationsForOrganiser,
  listLicenceBatchesForOrganiser,
  publishAnnouncement,
  purchaseLicenceBatch,
  resendInvitation,
  sendExhibitorInvitation,
  updateExhibitionBranding,
} from '../firebase/phase2Service';
import {
  EngagementStat,
  listEngagementStatsForExhibition,
} from '../firebase/phase4Service';
import {
  downloadOrganiserPerformanceCsv,
  downloadOrganiserPerformanceHtml,
  renewExhibitionNextEdition,
} from '../firebase/phase5Service';
import { useAuth } from '../firebase/authContext';
import { useConfirm } from '../design-system/components/Feedback';
import {
  Button,
  CardHeader,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  AtmosphericInsightCard,
  DotMatrixActivityChart,
  HatchedBreakdownCard,
  HatchedFunnelChart,
  SteppedAreaChart,
} from '../design-system/components/DataViz';

export type OrganiserTab =
  | 'overview'
  | 'exhibitions'
  | 'invitations'
  | 'licences'
  | 'analytics'
  | 'branding'
  | 'announcements';

export function OrganiserOperationsPanel({
  exhibitions,
  orgWorkspaces: portfolio,
  onExhibitionUpdated,
  activeTab,
  onTabChange,
  onNewExhibition,
}: {
  exhibitions: Exhibition[];
  orgWorkspaces: ExhibitorWorkspace[];
  onExhibitionUpdated: () => Promise<void>;
  activeTab: OrganiserTab;
  onTabChange: (tab: OrganiserTab) => void;
  onNewExhibition: () => void;
}) {
  const { user, profile, isSuperAdmin } = useAuth();
  const confirm = useConfirm();
  const [stage, setStage] = useState('')
  const [selectedExId, setSelectedExId] = useSelection(user?.uid,'organiserEvent',exhibitions.map(e=>e.id));
  const [all_invitations, setInvitations] = useState<Invitation[]>([]);
  const [all_batches, setBatches] = useState<LicenceBatch[]>([]);
  const [all_announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [all_engagementStats, setEngagementStats] = useState<EngagementStat[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Single invite state
  const inviteDraft = useDraft('invite.'+user?.uid+'.'+selectedExId, {companyName:'',contactName:'',contactEmail:'',standNumber:''})
  const [companyName, setCompanyName] = inviteDraft.field('companyName');
  const [contactName, setContactName] = inviteDraft.field('contactName');
  const [contactEmail, setContactEmail] = inviteDraft.field('contactEmail');
  const [standNumber, setStandNumber] = inviteDraft.field('standNumber');

  // CSV bulk import state
  const [csvText, setCsvText] = useState('');
  const [sending,setSending] = useState(false)
  const [showCsvBox, setShowCsvBox] = useState(false);

  // Licence purchase state
  const [batchCount, setBatchCount] = useState(1);

  // Branding state
  const selectedEx = useMemo(
    () => exhibitions.find((e) => e.id === selectedExId) ?? exhibitions[0],
    [exhibitions, selectedExId]
  );
  const currentId = selectedEx?.id
  const matchesEvent = (record: {exhibitionId: string}) => record.exhibitionId === currentId
  const invitations = all_invitations.filter(matchesEvent)
  const batchHistory = all_batches.filter(matchesEvent)
  const batches = batchHistory.filter(b => b.paymentStatus !== "Cancelled" && b.organiserUid === user?.uid)
  const announcements = all_announcements.filter(matchesEvent)
  const engagementStats = all_engagementStats.filter(matchesEvent)
  const orgWorkspaces = portfolio.filter(matchesEvent)
  const request = React.useRef(0)
  const brandDraft = useDraft('brand.'+user?.uid+'.'+currentId, {
    eventZone:venueZone(selectedEx),brandColor:selectedEx?.primaryColor || '#1D4ED8',
    welcomeMsg:(selectedEx as Exhibition & {welcomeMessage?:string})?.welcomeMessage || 'Welcome to your exhibition workspace. Prepare your stand, rentals, and visitor meetings.',
    tagline:(selectedEx as Exhibition & {bannerTagline?:string})?.bannerTagline || 'Official Exhibitor Portal'
  })
  const [eventZone,setEventZone] = brandDraft.field('eventZone');
  const [brandColor, setBrandColor] = brandDraft.field('brandColor');
  const [welcomeMsg, setWelcomeMsg] = brandDraft.field('welcomeMsg');
  const [tagline, setTagline] = brandDraft.field('tagline');

  // Announcement state
  const announcementDraft = useDraft('announcement.'+user?.uid+'.'+currentId, {annTitle:'',annBody:''})
  const [annTitle, setAnnTitle] = announcementDraft.field('annTitle');
  const [annBody, setAnnBody] = announcementDraft.field('annBody');





  const [loadError,setLoadError] = useState('')
  const loadOperations = async () => {
    if (!user) return;
    const version = ++request.current
    setLoadError('')
    setLoading(true);
    try {
      const [invList, batchList] = await Promise.all([
        listInvitationsForOrganiser(user.uid),
        listLicenceBatchesForOrganiser(user.uid),
      ]);
      if (version !== request.current) return
      setInvitations(invList);
      setBatches(batchList);

      if (selectedEx) {
        const [annList, statsList] = await Promise.all([
          listAnnouncementsForExhibition(selectedEx.id),
          listEngagementStatsForExhibition(selectedEx.id, user.uid),
        ]);
        if (version !== request.current) return
        setAnnouncements(annList);
        setEngagementStats(statsList);
      } else {
        setEngagementStats([]);
      }
    } catch (err) {
      if (version === request.current) setLoadError(getErrorMessage(err));
    } finally {
      if (version === request.current) setLoading(false);
    }
  };

  useEffect(() => {
    setCsvText('')
    setShowCsvBox(false)
    setStage('')
    setFeedback(null)
    loadOperations();
    return () => { request.current++ }
  }, [user?.uid, selectedEx?.id]);

  useSearchSource(()=>[
    {label:'New exhibition',run:onNewExhibition},
    {label:'Invite exhibitor',run:()=>onTabChange('invitations')},
    ...exhibitions.map(event=>({label:'Open exhibition · '+event.name,run:()=>{setSelectedExId(event.id); onTabChange('overview')}})),
    ...invitations.map(i=>({label:'Invitations · '+i.companyName,run:()=>onTabChange('invitations')}))
  ])
  const parsedCsvRows = useMemo(() => {
    return csvText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.toLowerCase().startsWith('companyname'))
      .map((line) => {
        const [comp = '', cName = '', cEmail = '', stand = ''] = line.split(',').map((s) => s.trim());
        return { companyName: comp, contactName: cName, contactEmail: cEmail, standNumber: stand };
      })
      .filter((r) => r.companyName.length >= 2 && r.contactEmail.includes('@'));
  }, [csvText]);

  if (!user) return null;
  const orgName = profile?.organisationName || exhibitions[0]?.organiserName || 'Organiser workspace';

  if (loadError) return <LoadFailure error={loadError} retry={loadOperations} />
  if (exhibitions.length === 0) {
    return (
      <SurfaceCard className="py-10 text-center space-y-3">
        <h2 className="font-display text-[20px] font-semibold text-[#111315]">
          No exhibitions under this organiser workspace yet
        </h2>
        <p className="text-[14px] text-[#525866] max-w-md mx-auto">
          Create your first exhibition to see the invitations, licences and announcements workspace.
        </p>
        <div className="flex justify-center">
          <Button variant="primary" size="sm" data-magnetic="" onClick={onNewExhibition}>
            <Plus className="w-4 h-4" />
            New exhibition
          </Button>
        </div>
      </SurfaceCard>
    );
  }

  const totalPurchased = batches.reduce((acc, b) => acc + b.licenceQuantity, 0);
  const totalAssigned = batches.reduce((acc, b) => acc + b.assignedCount, 0);
  const availableLicences = Math.max(0, totalPurchased - totalAssigned);
  const organiserEarnings = batches.reduce((acc, b) => acc + b.organiserShareAmount, 0);
  const inviteCount = showCsvBox ? Math.min(25, parsedCsvRows.length) : 1;
  const acceptedInvites = invitations.filter((i) => i.status === 'accepted').length;

  const target = selectedEx?.expectedExhibitors ?? 0
  const bar = (count:number) => count * 100 / Math.max(1,target,totalPurchased,invitations.length,orgWorkspaces.length)
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((label,i)=>({
    label, count: invitations.filter(inv=>asDate(inv.createdAt)?.getUTCDay() === i).length
  }))
  const peak = Math.max(...days.map(d=>d.count),1)
  const handleSendSingleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEx || !companyName.trim() || !contactEmail.trim()) return;
    setFeedback(null);
    if(sending || loading) return
    setSending(true)
    try { await sendExhibitorInvitation({
      exhibition: selectedEx,
      organiserUid: user.uid,
      organiserName: orgName,
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      contactEmail: contactEmail.trim(),
      standNumber: standNumber.trim(),
      batches,
    }) } catch (err) { notify.error(getErrorMessage(err)); return } finally {setSending(false)}
    inviteDraft.clear()
    setFeedback('Invitation recorded in KAPT. No external email was sent.');
    await loadOperations();
  };

  const handleBulkCsvSubmit = async () => {
    if (!selectedEx || parsedCsvRows.length === 0) return;
    const result = await confirm({
      title: 'Record CSV invitations',
      description: `Record ${formatPlural(parsedCsvRows.length, 'exhibitor invitation')} for ${selectedEx.name}?`,
      confirmLabel: 'Record invitations',
    });
    if (!result.confirmed) return;
    setFeedback(null);
    if(sending || loading) return
    setSending(true)
    let count: number
    try { count = await bulkImportInvitations({
      exhibition: selectedEx,
      organiserUid: user.uid,
      organiserName: orgName,
      rows: parsedCsvRows,
      batches,
    }) } catch (err) { notify.error(getErrorMessage(err)); return } finally {setSending(false)}
    setCsvText('');
    setShowCsvBox(false);
    setFeedback(`Logged ${formatPlural(count, 'exhibitor invitation')} in KAPT. No external email was sent.`);
    await loadOperations();
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handlePurchaseBatch = async () => {
    if (!selectedEx) return;
    setFeedback(null);
    const gross = batchCount * 5000;
    const result = await confirm({
      title: 'Issue licence invoice',
      description: `Issue an invoice for ${formatNumber(batchCount * 50)} licences for ${selectedEx.name}? Gross value ${formatMoneyCode(gross)}.`,
      confirmLabel: 'Issue invoice',
    });
    if (!result.confirmed) return;
    await purchaseLicenceBatch({
      exhibition: selectedEx,
      organiserUid: user.uid,
      organiserName: orgName,
      organiserEmail: user.email || '',
      batchCount,
    });
    setFeedback(`Issued invoice for ${formatNumber(batchCount * 50)} exhibitor licences via billing@kapt.com.`);
    await loadOperations();
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEx) return;
    setFeedback(null);
    await updateExhibitionBranding({
      exhibitionId: selectedEx.id,
      primaryColor: brandColor,
      timeZone:eventZone !== selectedEx.timeZone ? eventZone : undefined,
      welcomeMessage: welcomeMsg,
      bannerTagline: tagline,
    });
    await onExhibitionUpdated();
    brandDraft.clear()
    setFeedback('White-label exhibition branding updated across exhibitor workspaces.');
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEx || !annTitle.trim() || !annBody.trim()) return;
    setFeedback(null);
    await publishAnnouncement({
      exhibitionId: selectedEx.id,
      organiserUid: user.uid,
      title: annTitle.trim(),
      body: annBody.trim(),
    });
    announcementDraft.clear()
    setFeedback('Announcement published to exhibitor workspaces.');
    await loadOperations();
  };

  const totalInteractions = engagementStats.reduce((s, st) => s + st.interactionsCount, 0);
  const totalUniqueVisitors = engagementStats.reduce((s, st) => s + st.uniqueVisitorsCount, 0);
  const totalBookedMeetings = engagementStats.reduce((s, st) => s + st.appointmentsCount, 0);
  const totalQrScans = engagementStats.reduce((s, st) => s + st.qrScansCount, 0);
  const topStands = engagementStats.slice(0, 4);

  const tabHeading =
    activeTab === 'overview'
      ? 'Overview'
      : activeTab === 'exhibitions'
      ? 'Managed exhibitions'
      : activeTab === 'invitations'
      ? 'Invitations & CSV'
      : activeTab === 'licences'
      ? 'Licences & billing'
      : activeTab === 'analytics'
      ? 'Engagement analytics'
      : activeTab === 'branding'
      ? 'Exhibition branding'
      : 'Announcements';

  return (
    <div className="space-y-6">
      {/* Dashboard Page Title + Active Exhibition Selector (matches screenshot toolbar) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[13px] text-[#525866]">
            {orgName} · Organiser Portal
          </p>
          <h1 className="font-display text-[30px] font-semibold tracking-[-0.025em] text-[#111315] mt-0.5">
            {tabHeading}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ChoicePicker id="org-ex-select" label="Active exhibition" value={selectedEx?.id ?? ''} onChange={setSelectedExId}
            options={exhibitions.map(event => ({value:event.id,label:event.name}))} />
          <Button variant="primary" size="sm" data-magnetic="" onClick={onNewExhibition}>
            <Plus className="w-3.5 h-3.5" />
            New exhibition
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-[12px] bg-[#F0FDF4] border border-[#BBF7D0] text-[13px] text-[#15803D] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* TAB 0: Bento Overview Dashboard */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <ActionQueue items={[['Pending invitations',invitations.filter(i=>i.status==='sent').length,()=>onTabChange('invitations')],
            ['Open invoices',batches.filter(b=>b.paymentStatus!=='Paid').length,()=>onTabChange('licences')],
            ['Incomplete checklists',orgWorkspaces.filter(w=>w.readinessPercent<100).length,()=>{setStage('incomplete');requestAnimationFrame(()=>document.getElementById('stage-detail')?.scrollIntoView({block:'center'}))}]]} />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-8">
              <HatchedFunnelChart
                title="Exhibitor onboarding funnel"
                initialActiveId="workspaces" key={currentId} onStageSelect={setStage}
                stages={[
                  {
                    id: 'expected',
                    label: 'Target Booths',
                    valueLabel: String(target),
                    percentHeight: bar(target),
                    metricDetail: `${formatNumber(target)} expected`,
                    conversionLabel: 'Show capacity',
                    deltaLabel: selectedEx?.city || 'Global',
                  },
                  {
                    id: 'licences',
                    label: 'Licences Held',
                    valueLabel: formatNumber(totalPurchased),
                    percentHeight: bar(totalPurchased),
                    metricDetail: formatPlural(totalPurchased, 'licence'),
                    conversionLabel: formatPlural(batches.length, 'batch'),
                    deltaLabel: `${formatNumber(availableLicences)} remaining`,
                  },
                  {
                    id: 'invited',
                    label: 'Invited',
                    valueLabel: formatNumber(invitations.length),
                    percentHeight: bar(invitations.length),
                    metricDetail: `${formatNumber(invitations.length)} invited`,
                    conversionLabel: `${formatNumber(totalAssigned)} assigned`,
                    deltaLabel: 'exhibitors@kapt.com',
                  },
                  {
                    id: 'workspaces',
                    label: 'Active Portals',
                    valueLabel: formatNumber(orgWorkspaces.length),
                    percentHeight: bar(orgWorkspaces.length),
                    metricDetail: `${formatNumber(orgWorkspaces.length)} live`,
                    conversionLabel: `${formatNumber(acceptedInvites)} via invite`,
                    deltaLabel: 'Active workspaces',
                  },
                  {
                    id: 'ready',
                    label: 'Checklist complete',
                    valueLabel: formatNumber(orgWorkspaces.filter((w) => w.readinessPercent >= 100).length),
                    percentHeight: bar(orgWorkspaces.filter(w=>w.readinessPercent >= 100).length),
                    metricDetail: `${formatNumber(orgWorkspaces.filter((w) => w.readinessPercent >= 100).length)} complete`,
                    conversionLabel: '100% checklist',
                    deltaLabel: 'Checklist progress',
                  },
                ]}
              />
              {stage && <div id="stage-detail" className="mt-3 text-sm max-h-44 overflow-y-auto">
                {stage === 'expected' ? <Button variant="link" onClick={()=>onTabChange('exhibitions')}>View exhibitions</Button>
                  : stage === 'licences' || stage === 'invited' ? <Button variant="link" onClick={()=>onTabChange(stage === 'licences' ? 'licences' : 'invitations')}>View {stage === 'licences' ? 'licences' : 'invitations'}</Button>
                  : <ul>{orgWorkspaces.filter(w=>stage === 'incomplete' ? w.readinessPercent < 100 : stage !== 'ready' || w.readinessPercent >= 100).map(w=><li key={w.id}>{w.companyName} · {w.standNumber} · {w.readinessPercent}%</li>)}</ul>}
              </div>}
            </div>

            <div className="lg:col-span-4">
              <HatchedBreakdownCard
                title="Organiser 20% licence share"
                heroAmount={formatMoney(organiserEarnings)}
                deltaLabel={`${formatNumber(totalPurchased)} total licences`}
                rows={[
                  {
                    label: 'Assigned licences',
                    amountLabel: `${formatNumber(totalAssigned)} / ${formatNumber(totalPurchased)}`,
                    percent: totalPurchased ? (totalAssigned / totalPurchased) * 100 : 0,
                    hatchClass: 'kapt-hatch-emerald',
                  },
                  {
                    label: 'Available pool',
                    amountLabel: `${formatNumber(availableLicences)} licences`,
                    percent: totalPurchased ? (availableLicences / totalPurchased) * 100 : 0,
                    hatchClass: 'kapt-hatch-cobalt',
                  },
                  {
                    label: 'Verified exhibitions · all shows',
                    amountLabel: `${formatNumber(exhibitions.filter((e) => e.partnershipVerified).length)} / ${formatNumber(exhibitions.length)}`,
                    percent: exhibitions.length
                      ? (exhibitions.filter((e) => e.partnershipVerified).length / exhibitions.length) * 100
                      : 0,
                    hatchClass: 'kapt-hatch-amber',
                  },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-4">
              <SteppedAreaChart
                title="Workspace activations · 6 months"
                highlightValue={`${formatNumber(orgWorkspaces.length)} total`}
                points={monthly(orgWorkspaces.map(w=>({createdAt:w.createdAt,amount:1})),6)}
              />
            </div>

            <div className="lg:col-span-4">
              <DotMatrixActivityChart
                title="Exhibitor invitations"
                heroValue={`${formatNumber(invitations.length)}`}
                comparisonText={`${formatNumber(acceptedInvites)} accepted · ${formatNumber(invitations.filter((i) => i.status === 'sent').length)} pending`}
                peakLabel="By creation day · UTC"
                accent="emerald"
                columns={days.map(d=>({...d,dots: Math.ceil(6*d.count/peak),isPeak:d.count===peak}))}
              />
            </div>

            <div className="lg:col-span-4">
              <AtmosphericInsightCard
                slides={[
                  {
                    kicker: 'Organiser revenue',
                    metric: formatMoney(organiserEarnings),
                    headline: '20% share earned on every licence batch',
                    detail: `Each 50-licence batch (${formatMoney(5000)} gross) allocates ${formatMoney(1000)} directly to your organiser account.`,
                  },
                  {
                    kicker: 'Active exhibition',
                    metric: `${formatNumber(selectedEx?.expectedExhibitors ?? 0)}`,
                    headline: selectedEx?.name || 'Exhibition readiness',
                    detail: `${selectedEx?.venue || 'Venue'} · ${selectedEx?.startDate ? formatDate(selectedEx.startDate) : 'TBD'}`,
                  },
                  {
                    kicker: 'White-label portal',
                    metric: 'Live',
                    headline: 'Branded workspaces carry your colours',
                    detail: 'Update portal colours and announcements anytime from the Branding tab.',
                  },
                ]}
              />
            </div>
          </div>

          <SurfaceCard>
            <CardHeader
              title="Quick actions & recent invitations"
              subtitle="Jump directly into invitations, batch ordering, or branding."
              action={
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('invitations')}>
                    <Mail className="w-3.5 h-3.5" />
                    Invite exhibitors
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('licences')}>
                    <CreditCard className="w-3.5 h-3.5" />
                    Order batch
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('analytics')}>
                    <BarChart3 className="w-3.5 h-3.5" />
                    Analytics ({totalInteractions})
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('branding')}>
                    <Palette className="w-3.5 h-3.5" />
                    Branding
                  </Button>
                </div>
              }
            />
            {invitations.length === 0 ? (
              <div className="py-6 text-[13px] text-[#525866]">
                No invitations recorded. Open Invitations to add your first exhibitor.
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7] text-[13px]">
                {invitations.slice(0, 4).map((inv) => (
                  <MovingRow as="div" key={inv.id}>
                    <div className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-[#111315]">{inv.companyName}</div>
                        <div className="text-[12px] text-[#525866]">
                          {inv.contactEmail} · Stand {inv.standNumber || 'TBD'}
                        </div>
                      </div>
                      <SemanticStatus
                        tone={inv.status === 'accepted' ? 'success' : 'warning'}
                        label={inv.status === 'accepted' ? 'Activated' : 'Invited'}
                      />
                    </div>
                  </MovingRow>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      )}

      {/* TAB: Managed Exhibitions */}
      {activeTab === 'exhibitions' && (
        <SurfaceCard>
          <CardHeader
            title="Managed exhibitions"
            subtitle="Track verification status, capacity, and dates across your portfolio."
            action={
              <Button variant="primary" size="sm" data-magnetic="" onClick={onNewExhibition}>
                <Plus className="w-3.5 h-3.5" />
                Create exhibition
              </Button>
            }
          />
          <div className="divide-y divide-[#F2F4F7]">
            {exhibitions.map((ex) => (
              <MovingRow as="div" key={ex.id}>
                <div
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-[14px] font-semibold text-[#111315]">{ex.name}</div>
                    <div className="text-[12px] text-[#525866] mt-0.5 tabular-nums">
                      {formatDateRange(ex.startDate, ex.endDate)} · {ex.venue}, {ex.city}, {ex.country} ·{' '}
                      {formatNumber(ex.expectedExhibitors)} expected
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <SemanticStatus
                      tone={
                        ex.partnershipVerified
                          ? 'success'
                          : ex.status === 'Cancelled'
                          ? 'danger'
                          : 'warning'
                      }
                      label={ex.status}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        setFeedback(null);
                        const newId = await renewExhibitionNextEdition({
                          exhibition: ex,
                          organiserUid: user.uid,
                          actorName: orgName,
                          asAdmin: isSuperAdmin,
                        });
                        setSelectedExId(newId);
                        setFeedback(`Created next-year edition for ${ex.name} preserving branding and venue.`);
                        await onExhibitionUpdated();
                      }}
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Renew +1 yr
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedExId(ex.id);
                        onTabChange('branding');
                      }}
                    >
                      Configure
                    </Button>
                  </div>
                </div>
              </MovingRow>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* TAB 1: Invitations & CSV Import */}
      {activeTab === 'invitations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard className="lg:col-span-5 space-y-5">
            <CardHeader
              title="Invite exhibitor"
              subtitle="Send an individual workspace invitation or bulk import via CSV."
              action={
                <Button variant="secondary" size="sm" onClick={() => setShowCsvBox((v) => !v)}>
                  <Upload className="w-3.5 h-3.5" />
                  {showCsvBox ? 'Single invite' : 'CSV import'}
                </Button>
              }
            />

            <p role="status" className="mb-3 text-sm text-muted-foreground">
              Invitations are logged in KAPT without external email. {availableLicences} licences available for {selectedEx?.name}. {Math.min(availableLicences, inviteCount)} of {inviteCount} invitations covered.
              {inviteCount > availableLicences && ' Uncovered invitations will be recorded without a licence allocation.'}
            </p>
            {showCsvBox ? (
              <div className="space-y-4">
                <div className="text-[12px] text-[#525866]">
                  Format: <code className="font-mono text-[#111315]">companyName,contactName,contactEmail,standNumber</code>
                </div>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  aria-label="Upload exhibitor CSV"
                  className="block w-full text-[12px] text-[#525866] file:mr-3 file:py-1.5 file:px-3 file:rounded-[8px] file:border file:border-[#E5E7EB] file:bg-white file:text-[12px] file:font-medium file:text-[#111315]"
                />
                <Textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={'Company Name,Contact Name,contact@example.com,Stand\nExample Company,Example Person,example@example.com,C01'}
                  className="w-full p-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[12px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[#525866] tabular-nums">
                    {formatPlural(parsedCsvRows.length, 'valid row')} detected {parsedCsvRows.length > 25 && '· Split into groups of 25 or fewer.'}
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={sending} disabled={loading || parsedCsvRows.length === 0 || parsedCsvRows.length > 25}
                    onClick={handleBulkCsvSubmit}
                  >
                    Review invitations ({formatNumber(parsedCsvRows.length)})
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSendSingleInvite} className="space-y-3.5">
                {inviteDraft.notice()}
                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="inv-comp">
                    Exhibiting company
                  </label>
                  <Input
                    id="inv-comp"
                    required
                    minLength={2}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Global Aviation Ltd"
                    className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="inv-cname">
                      Contact person
                    </label>
                    <Input
                      id="inv-cname"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="James Morgan"
                      className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="inv-stand">
                      Stand number
                    </label>
                    <Input
                      id="inv-stand"
                      value={standNumber}
                      onChange={(e) => setStandNumber(e.target.value)}
                      placeholder="Stand B12"
                      className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="inv-email">
                    Business email
                  </label>
                  <Input
                    id="inv-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="exhibitor@company.com"
                    className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                  />
                </div>
                <Button type="submit" disabled={loading} loading={sending} variant="primary" className="w-full">
                  <Mail className="w-4 h-4" />
                  Record invitation
                </Button>
              </form>
            )}
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-7">
            <CardHeader
              title="Recorded invitations & activation tracking"
              subtitle="Log reminders for exhibitors who have not yet activated their workspace."
            />
            {loading ? (
              <div className="py-6 text-[13px] text-[#525866]">Loading invitations...</div>
            ) : invitations.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#525866]">
                No invitations recorded yet. Use the invitation form to add an exhibitor.
              </div>
            ) : (
              <RecordList label="invitations" rows={invitations} name={r=>[r.companyName,r.contactEmail,r.standNumber].join(' ')} status={r=>r.status}>
              {visible=><div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                      <th className="py-2 pr-3">Company</th>
                      <th className="py-2 px-3">Stand</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F7] text-[13px]">
                    {visible.map((inv) => (
                      <MovingRow as="tr" key={inv.id}>
                        <tr className="h-[46px]">
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-[#111315]">{inv.companyName}</div>
                            <div className="text-[12px] text-[#5B6270]">{inv.contactEmail}</div>
                          </td>
                          <td className="py-2.5 px-3 text-[#525866]">{inv.standNumber || 'TBD'}</td>
                          <td className="py-2.5 px-3">
                            <SemanticStatus
                              tone={inv.status === 'accepted' ? 'success' : 'warning'}
                              label={
                                inv.status === 'accepted'
                                  ? 'Activated'
                                  : `Logged (${formatNumber(inv.sentCount)}×)`
                              }
                            />
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            {inv.status === 'sent' && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={async () => {
                                  await resendInvitation(inv, user.uid);
                                  setFeedback(`Reminder logged for ${inv.contactEmail}.`);
                                  await loadOperations();
                                }}
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                Resend
                              </Button>
                            )}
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
        </div>
      )}

      {/* TAB 2: Licences & Billing (Batches of 50) */}
      {activeTab === 'licences' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard className="lg:col-span-5 space-y-5">
            <CardHeader
              title="Order exhibitor licence batch"
              subtitle="Standard batches of 50 licences ($5,000 gross · 80% KAPT / 20% Organiser)."
            />
            <div className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="batch-qty">
                  Number of 50-licence batches
                </label>
                <Input
                  id="batch-qty"
                  type="number"
                  min={1}
                  max={20}
                  value={batchCount}
                  onChange={(e) => setBatchCount(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[14px] font-mono tabular-nums"
                />
              </div>

              <div className="p-4 rounded-[14px] bg-[#F6F7F9] border border-[#E5E7EB]/80 space-y-2 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#525866]">Total licences</span>
                  <span className="font-mono font-semibold text-[#111315] tabular-nums">
                    {formatNumber(batchCount * 50)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525866]">Gross value ($100 each)</span>
                  <span className="font-mono text-[#111315] tabular-nums">
                    {formatMoney(batchCount * 5000)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#525866]">KAPT payable (80%)</span>
                  <span className="font-mono font-semibold text-[#111315] tabular-nums">
                    {formatMoney(batchCount * 4000)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E5E7EB]">
                  <span className="text-[#15803D] font-medium">Organiser earnings (20%)</span>
                  <span className="font-mono font-semibold text-[#15803D] tabular-nums">
                    {formatMoney(batchCount * 1000)}
                  </span>
                </div>
              </div>

              <Button variant="primary" className="w-full" onClick={handlePurchaseBatch}>
                <CreditCard className="w-4 h-4" />
                Issue licence invoice
              </Button>
            </div>
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-7">
            <CardHeader
              title="Licence batches & invoices"
              subtitle="All outstanding invoices must be settled 1 day before the exhibition opens."
            />
            {batchHistory.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#525866]">
                No licence batches purchased yet.
              </div>
            ) : (
              <RecordList label="licence batches" rows={batchHistory} name={r=>r.invoiceNumber} status={r=>r.paymentStatus}>
              {visible=><div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                      <th className="py-2 pr-3">Invoice</th>
                      <th className="py-2 px-3">Licences</th>
                      <th className="py-2 px-3">Deadline</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 pl-3 text-right">KAPT Payable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F7] text-[13px]">
                    {visible.map((b) => (
                      <MovingRow as="tr" key={b.id}>
                        <tr className="h-[46px]">
                          <td className="py-2.5 pr-3">
                            <div className="font-mono font-medium text-[#111315]">{b.invoiceNumber}</div>
                            <div className="text-[12px] text-[#5B6270]">{b.exhibitionName}</div>
                          </td>
                          <td className="py-2.5 px-3 tabular-nums text-[#525866]">
                            {formatNumber(b.assignedCount)} / {formatNumber(b.licenceQuantity)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[13px] text-[#525866] tabular-nums">
                            {formatDate(b.paymentDeadline)}
                          </td>
                          <td className="py-2.5 px-3">
                            <SemanticStatus
                              tone={
                                b.paymentStatus === 'Paid'
                                  ? 'success'
                                  : b.paymentStatus === 'Overdue'
                                  ? 'danger'
                                  : 'warning'
                              }
                              label={b.paymentStatus}
                            />
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono font-semibold text-[#111315] tabular-nums">
                            {formatMoney(b.kaptShareAmount)}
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
        </div>
      )}

      {/* TAB 3: White-Label Exhibition Branding (§21.1) */}
      {activeTab === 'branding' && selectedEx && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard className="lg:col-span-6">
            <CardHeader
              title="Exhibition workspace branding"
              subtitle="Customise exhibitor portals on the shared KAPT platform without separate codebases."
            />
            <form onSubmit={handleSaveBranding} className="space-y-4">
              {brandDraft.notice()}
              <label className="block text-sm">Venue time zone
                <select required className="block w-full rounded-lg border p-2" value={eventZone} onChange={e=>setEventZone(e.target.value)}>
                  <option value="">Confirm venue time zone</option>
                  {zones.map(z=><option key={z}>{z}</option>)}
                </select>
              </label>
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="br-color">
                  Primary exhibition colour
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="br-color"
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="h-10 w-14 rounded-[8px] border border-[#E5E7EB] bg-white p-1 cursor-pointer"
                  />
                  <span className="font-mono text-[13px] text-[#111315]">{brandColor}</span>
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="br-tag">
                  Portal subtitle
                </label>
                <Input
                  id="br-tag"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="br-msg">
                  Exhibitor welcome message
                </label>
                <Textarea
                  id="br-msg"
                  rows={3}
                  value={welcomeMsg}
                  onChange={(e) => setWelcomeMsg(e.target.value)}
                  className="w-full p-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <Button type="submit" variant="primary">
                <Palette className="w-4 h-4" />
                Save branding
              </Button>
            </form>
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-6 space-y-4">
            <CardHeader
              title="Live exhibitor workspace preview"
              subtitle="Includes Powered by KAPT branding."
            />
            <div className="rounded-[16px] overflow-hidden border border-[#E5E7EB]">
              <div style={{ backgroundColor: brandColor }} className="p-6 text-white">
                <div className="flex items-center justify-between text-[12px] text-white/80">
                  <span>{tagline}</span>
                  <span>Powered by KAPT</span>
                </div>
                <h4 className="font-display text-[22px] font-semibold mt-3">
                  {selectedEx.name}
                </h4>
                <p className="text-[13px] text-white/90 mt-1.5 leading-relaxed">{welcomeMsg}</p>
              </div>
              <div className="bg-white p-4 flex items-center justify-between text-[12px] text-[#525866]">
                <span>{selectedEx.venue}, {selectedEx.city}</span>
                <span className="font-mono tabular-nums">{formatDate(selectedEx.startDate)}</span>
              </div>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 4: Announcements (ORG-11) */}
      {activeTab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard className="lg:col-span-5">
            <CardHeader
              title="Publish announcement"
              subtitle="Broadcast operational deadlines and shipping updates to all exhibitors."
            />
            <form onSubmit={handlePublishAnnouncement} className="space-y-3.5">
              {announcementDraft.notice()}
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="ann-title">
                  Headline
                </label>
                <Input
                  id="ann-title"
                  required
                  minLength={2}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Build-up pass collection schedule"
                  className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="ann-body">
                  Message
                </label>
                <Textarea
                  id="ann-body"
                  rows={4}
                  required
                  minLength={2}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Loading bay slots open 48 hours prior to opening..."
                  className="w-full p-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                />
              </div>
              <Button type="submit" variant="primary" className="w-full">
                <Megaphone className="w-4 h-4" />
                Publish announcement
              </Button>
            </form>
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-7">
            <CardHeader
              title="Published announcements"
              subtitle="Displayed inside every linked exhibitor workspace."
            />
            {announcements.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#525866]">
                No announcements published for this exhibition yet.
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7]">
                {announcements.map((a) => (
                  <MovingRow as="div" key={a.id}>
                    <div className="py-3.5">
                      <div className="font-display text-[15px] font-semibold text-[#111315]">
                        {a.title}
                      </div>
                      <p className="text-[13px] text-[#525866] mt-1">{a.body}</p>
                    </div>
                  </MovingRow>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      )}

      {/* TAB 5: Aggregate Engagement Analytics (§9.3, ORG-09, ORG-10) */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <SurfaceCard padding="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                <div className="text-[13px] text-[#525866]">
                  <span className="font-semibold text-[#111315]">Privacy boundary enforced: </span>
                  Organisers see aggregate interaction volumes, QR check-in counts, and stand appointment totals only. Confidential exhibitor leads, contact PII, budgets, and builder quotes remain strictly private.
                </div>
              </div>
              {selectedEx && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      downloadOrganiserPerformanceCsv({
                        exhibition: selectedEx,
                        orgWorkspaces,
                        batches,
                        engagementStats,
                      });
                      setFeedback(`Exported non-PII CSV report for ${selectedEx.name}.`);
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      downloadOrganiserPerformanceHtml({
                        exhibition: selectedEx,
                        orgWorkspaces,
                        batches,
                        engagementStats,
                      });
                      setFeedback(`Downloaded aggregate HTML report for ${selectedEx.name}.`);
                    }}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Performance report
                  </Button>
                </div>
              )}
            </div>
          </SurfaceCard>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SurfaceCard padding="p-4">
              <div className="text-[12px] text-[#525866]">Recorded visitor interactions</div>
              <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-1.5">
                <CountUp>{formatNumber(totalInteractions)}</CountUp>
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1 tabular-nums">
                {formatNumber(totalQrScans)} QR + {formatNumber(totalBookedMeetings)} bookings
              </div>
            </SurfaceCard>

            <SurfaceCard padding="p-4">
              <div className="text-[12px] text-[#525866]">Unique recorded visitors</div>
              <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-1.5">
                <CountUp>{formatNumber(totalUniqueVisitors)}</CountUp>
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1">
                Deduplicated per stand visit
              </div>
            </SurfaceCard>

            <SurfaceCard padding="p-4">
              <div className="text-[12px] text-[#525866]">Appointments booked</div>
              <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-1.5">
                <CountUp>{formatNumber(totalBookedMeetings)}</CountUp>
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1">
                Scheduled floor meetings
              </div>
            </SurfaceCard>

            <SurfaceCard padding="p-4">
              <div className="text-[12px] text-[#525866]">Active engaged stands</div>
              <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-1.5">
                <CountUp>{formatNumber(engagementStats.length)}</CountUp>
              </div>
              <div className="text-[12px] text-[#5B6270] mt-1 truncate">
                {selectedEx?.name}
              </div>
            </SurfaceCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-6">
              <HatchedBreakdownCard
                title="Most engaged exhibition stands"
                heroAmount={`${formatNumber(totalInteractions)}`}
                deltaLabel={`${formatNumber(engagementStats.length)} stands active`}
                rows={
                  topStands.length > 0
                    ? topStands.map((st, idx) => ({
                        label: `Stand ${st.standNumber} · ${st.companyName}`,
                        amountLabel: `${formatNumber(st.interactionsCount)} interactions`,
                        percent: totalInteractions ? (st.interactionsCount / totalInteractions) * 100 : 0,
                        hatchClass:
                          idx === 0
                            ? 'kapt-hatch-emerald'
                            : idx === 1
                            ? 'kapt-hatch-cobalt'
                            : idx === 2
                            ? 'kapt-hatch-amber'
                            : 'kapt-hatch-rose',
                      }))
                    : [
                        {
                          label: 'No stand activity recorded yet',
                          amountLabel: '0 interactions',
                          percent: 0,
                          hatchClass: 'kapt-hatch-cobalt',
                        },
                      ]
                }
              />
            </div>

            <div className="lg:col-span-6">
              <DotMatrixActivityChart
                title="Channel engagement mix"
                heroValue={`${formatNumber(totalUniqueVisitors)}`}
                comparisonText={`${formatNumber(totalQrScans)} QR scans · ${formatNumber(totalBookedMeetings)} appointments`}
                peakLabel={topStands[0] ? `Top: Stand ${topStands[0].standNumber}` : 'No activity yet'}
                accent="cobalt"
                columns={
                  topStands.length > 0
                    ? topStands.map((st, idx) => {
                        const maxInt = Math.max(...topStands.map((s) => s.interactionsCount), 1);
                        return {
                          label: st.standNumber,
                          count: st.interactionsCount,
                          dots: Math.max(1, Math.min(6, Math.round((st.interactionsCount / maxInt) * 6))),
                          isPeak: idx === 0 && st.interactionsCount > 0,
                        };
                      })
                    : [
                        { label: 'QR', count: 0, dots: 1 },
                        { label: 'Book', count: 0, dots: 1 },
                        { label: 'Unique', count: 0, dots: 1 },
                      ]
                }
              />
            </div>
          </div>

          <SurfaceCard>
            <CardHeader
              title="Stand performance"
              subtitle="Non-PII interaction counts across participating exhibitors in this exhibition."
            />
            {engagementStats.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#525866]">
                No stand engagement counts recorded for this exhibition yet. Visitors connecting via Stand QR or public booking links will appear here automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                      <th className="py-2 pr-3">Stand</th>
                      <th className="py-2 px-3">Exhibitor</th>
                      <th className="py-2 px-3 text-right">Unique visitors</th>
                      <th className="py-2 px-3 text-right">QR scans</th>
                      <th className="py-2 px-3 text-right">Appointments</th>
                      <th className="py-2 pl-3 text-right">Total interactions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F7] text-[13px]">
                    {engagementStats.map((st) => (
                      <MovingRow as="tr" key={st.id}>
                        <tr className="h-[46px]">
                          <td className="py-2.5 pr-3 font-mono font-semibold text-[#111315]">
                            {st.standNumber}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#111315]">{st.companyName}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#525866]">
                            {formatNumber(st.uniqueVisitorsCount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#525866]">
                            {formatNumber(st.qrScansCount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#525866]">
                            {formatNumber(st.appointmentsCount)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono font-semibold tabular-nums text-[#111315]">
                            {formatNumber(st.interactionsCount)}
                          </td>
                        </tr>
                      </MovingRow>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}
