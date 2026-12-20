import { ValidatedForm, FormField } from './ValidatedForm'
import { DashboardHeader, pagePurpose } from '@/design-system/components/DashboardHeader'
import {defaultExhibitionColor} from '../design-system/tokens'
import {useDraft} from './useDraft'
import {useSearchSource} from '@/components/WorkspaceSearch'
import {RecordList} from '@/components/RecordList'
import {useSelection} from './useSelection'
import { LoadFailure } from '@/components/LoadFailure'
import { zones, venueZone } from '../utils/venueTime'
import { monthly, asDate } from '@/utils/phase9'
import { MovingRow } from '@/components/motion/MovingRow'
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
import { useExportSource } from '../utils/viewExport';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Upload,
  CreditCard,
  Palette,
  Megaphone,
  RefreshCw,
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
  recordInvitationReminder,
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
import { useConfirm, useToast } from '../design-system/components/Feedback';
import {
  Button,
  CardHeader,
  EmptyState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import { TableSkeleton, WorkspaceSkeleton } from './Skeletons';
import {
  DotMatrixActivityChart,
  HatchedBreakdownCard,
  HatchedFunnelChart,
  SteppedAreaChart,
} from '../design-system/components/DataViz';

const invitationStatuses = {
  sent: { tone: 'warning', label: 'Awaiting acceptance' },
  accepted: { tone: 'success', label: 'Activated' },
  revoked: { tone: 'neutral', label: 'Revoked' },
} as const satisfies Record<Invitation['status'], React.ComponentProps<typeof SemanticStatus>>;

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
  const toast = useToast();
  const showSuccess = (message: string, description?: string) =>
    toast.success(message, { description, duration: 3000 });
  const [stage, setStage] = useState('')
  const [selectedExId, setSelectedExId] = useSelection(user?.uid,'organiserEvent',exhibitions.map(e=>e.id));
  const [all_invitations, setInvitations] = useState<Invitation[]>([]);
  const [all_batches, setBatches] = useState<LicenceBatch[]>([]);
  const [all_announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [all_engagementStats, setEngagementStats] = useState<EngagementStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [remindingId, setRemindingId] = useState<string>();
  const [exhibitionStatusFilter, setExhibitionStatusFilter] = useState<string>('All');
  const [exhibitionLocationFilter, setExhibitionLocationFilter] = useState<string>('All');

  const availableLocations = useMemo(() => {
    const locs = new Set<string>();
    exhibitions.forEach(e => {
      if (e.city) locs.add(e.city);
      if (e.country) locs.add(e.country);
    });
    return Array.from(locs);
  }, [exhibitions]);

  const filteredExhibitions = useMemo(() => {
    return exhibitions.filter(ex => {
      const matchesStatus = exhibitionStatusFilter === 'All' || 
        (exhibitionStatusFilter === 'Verified' ? ex.partnershipVerified : ex.status === exhibitionStatusFilter);
      const matchesLocation = exhibitionLocationFilter === 'All' || 
        ex.city.toLowerCase() === exhibitionLocationFilter.toLowerCase() || 
        ex.country.toLowerCase() === exhibitionLocationFilter.toLowerCase();
      return matchesStatus && matchesLocation;
    });
  }, [exhibitions, exhibitionStatusFilter, exhibitionLocationFilter]);

  // Single invite state
  const inviteDraft = useDraft('invite.'+user?.uid+'.'+selectedExId, {companyName:'',contactName:'',contactEmail:'',standNumber:''})
  const [companyName, setCompanyName] = inviteDraft.field('companyName');
  const [contactName, setContactName] = inviteDraft.field('contactName');
  const [contactEmail, setContactEmail] = inviteDraft.field('contactEmail');
  const [standNumber, setStandNumber] = inviteDraft.field('standNumber');

  // CSV bulk import state
  const [csvText, setCsvText] = useState('');
  const [sending,setSending] = useState(false)
  const [invitePanelOverride, setInvitePanelOverride] = useState<boolean | null>(null);
  const [inviteMode, setInviteMode] = useState<'single' | 'csv'>('single');
  const showCsvBox = inviteMode === 'csv';

  // Licence purchase state
  const [batchCount, setBatchCount] = useState(1);
  const [showBatchForm, setShowBatchForm] = useState(false);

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
    eventZone:venueZone(selectedEx),brandColor:selectedEx?.primaryColor || defaultExhibitionColor,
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
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);





  const [loadError,setLoadError] = useState('')
  const loadOperations = async (showLoading = true) => {
    if (!user) return;
    const version = ++request.current
    setLoadError('')
    if (showLoading) setLoading(true);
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
    setInviteMode('single')
    setInvitePanelOverride(null)
    setShowBatchForm(false)
    setShowAnnouncementForm(false)
    setStage('')
    loadOperations();
    return () => { request.current++ }
  }, [user?.uid, selectedEx?.id]);

  useSearchSource(()=>[
    {label:'New exhibition',run:onNewExhibition},
    {label:'Invite exhibitor',run:()=>onTabChange('invitations')},
    ...exhibitions.map(event=>({label:'Open exhibition · '+event.name,run:()=>{setSelectedExId(event.id); onTabChange('overview')}})),
    ...portfolio.filter(workspace => workspace.organiserUid === user?.uid &&
      exhibitions.some(event => event.id === workspace.exhibitionId)).map(workspace => ({
      label: ['Exhibitors', workspace.companyName, workspace.exhibitionName, 'Stand ' + workspace.standNumber].join(' · '),
      run: () => { setSelectedExId(workspace.exhibitionId); onTabChange('overview'); },
    })),
    ...invitations.map(i=>({label:'Invitations · '+i.companyName,run:()=>onTabChange('invitations')}))
  ])

  const canExportTab = activeTab === 'analytics' || activeTab === 'licences';
  useExportSource(() => {
    if (!canExportTab) return null;
    const eventLabel = selectedEx?.name || 'All exhibitions';

    if (activeTab === 'licences') {
      return {
        title: `Licence Batches — ${eventLabel}`,
        subtitle: formatPlural(batchHistory.length, 'licence batch'),
        filename: `kapt-licence-batches-${eventLabel}`,
        summary: [
          { label: 'Total batches', value: formatNumber(batchHistory.length) },
          { label: 'Paid batches', value: formatNumber(batchHistory.filter((b) => b.paymentStatus === 'Paid').length) },
          { label: 'Total organiser share', value: formatMoney(batches.reduce((s, b) => s + b.organiserShareAmount, 0)) },
        ],
        columns: ['Invoice', 'Exhibition', 'Licences assigned', 'Licences total', 'Gross', 'Organiser 20%', 'KAPT 80%', 'Payment deadline', 'Status'],
        rows: batchHistory.map((b) => [
          b.invoiceNumber,
          b.exhibitionName,
          b.assignedCount,
          b.licenceQuantity,
          b.grossAmount,
          b.organiserShareAmount,
          b.kaptShareAmount,
          b.paymentDeadline,
          b.paymentStatus,
        ]),
      };
    }

    const totalInteractions = engagementStats.reduce((s, st) => s + st.interactionsCount, 0);
    const totalUnique = engagementStats.reduce((s, st) => s + st.uniqueVisitorsCount, 0);
    const totalAppointments = engagementStats.reduce((s, st) => s + st.appointmentsCount, 0);
    const totalQr = engagementStats.reduce((s, st) => s + st.qrScansCount, 0);
    return {
      title: `Engagement Analytics — ${eventLabel}`,
      subtitle: formatPlural(engagementStats.length, 'participating stand'),
      filename: `kapt-organiser-analytics-${eventLabel}`,
      summary: [
        { label: 'Interactions', value: formatNumber(totalInteractions) },
        { label: 'Unique visitors', value: formatNumber(totalUnique) },
        { label: 'Appointments', value: formatNumber(totalAppointments) },
        { label: 'QR check-ins', value: formatNumber(totalQr) },
      ],
      columns: ['Company', 'Stand', 'Total interactions', 'Unique visitors', 'Appointments', 'QR check-ins'],
      rows: engagementStats.map((st) => [
        st.companyName,
        st.standNumber,
        st.interactionsCount,
        st.uniqueVisitorsCount,
        st.appointmentsCount,
        st.qrScansCount,
      ]),
    };
  }, 2, canExportTab);

  const { rows: parsedCsvRows, skippedLines } = useMemo(() => {
    const rows: { companyName: string; contactName: string; contactEmail: string; standNumber: string }[] = [];
    const skippedLines: number[] = [];
    csvText.split('\n').forEach((rawLine, index) => {
      const line = rawLine.trim();
      if (!line || line.toLowerCase().startsWith('companyname')) return;
      const [companyName = '', contactName = '', contactEmail = '', standNumber = ''] = line.split(',').map((cell) => cell.trim());
      if (companyName.length < 2 || !contactEmail.includes('@')) {
        skippedLines.push(index + 1);
        return;
      }
      rows.push({ companyName, contactName, contactEmail, standNumber });
    });
    return { rows, skippedLines };
  }, [csvText]);

  if (!user) return null;
  const orgName = profile?.organisationName || exhibitions[0]?.organiserName || 'Organiser workspace';

  if (loadError) return <LoadFailure operation="organiser records" error={loadError} retry={loadOperations} />
  if (exhibitions.length === 0) {
    return (
      <SurfaceCard className="py-6 text-center space-y-2">
        <h2 className="font-display text-xl font-semibold text-foreground">
          No exhibitions under this organiser workspace yet
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          Create your first exhibition to see the invitations, licences and announcements workspace.
        </p>
        <div className="flex justify-center">
          <Button variant="primary" size="sm" data-magnetic="" data-create="" onClick={onNewExhibition}>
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
  const incomplete = orgWorkspaces.filter(w=>w.readinessPercent<100)
  const openInvoices = batches.filter(b=>b.paymentStatus!=='Paid').length
  const activations = monthly(orgWorkspaces.map(w=>({createdAt:w.createdAt,amount:1})),6)
  const handleSendSingleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEx || !companyName.trim() || !contactEmail.trim()) return;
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
    setInvitePanelOverride(false)
    showSuccess('Invitation recorded in KAPT. No external email was sent.');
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
    setInviteMode('single');
    setInvitePanelOverride(false);
    showSuccess(`Logged ${formatPlural(count, 'exhibitor invitation')} in KAPT. No external email was sent.`);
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
    setShowBatchForm(false);
    showSuccess(`Issued invoice for ${formatNumber(batchCount * 50)} exhibitor licences via billing@kapt.com.`);
    await loadOperations();
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEx) return;
    await updateExhibitionBranding({
      exhibitionId: selectedEx.id,
      primaryColor: brandColor,
      timeZone:eventZone !== selectedEx.timeZone ? eventZone : undefined,
      welcomeMessage: welcomeMsg,
      bannerTagline: tagline,
    });
    await onExhibitionUpdated();
    brandDraft.clear()
    showSuccess('White-label exhibition branding updated across exhibitor workspaces.');
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEx || !annTitle.trim() || !annBody.trim()) return;
    await publishAnnouncement({
      exhibitionId: selectedEx.id,
      organiserUid: user.uid,
      title: annTitle.trim(),
      body: annBody.trim(),
    });
    announcementDraft.clear()
    setShowAnnouncementForm(false);
    showSuccess('Announcement published to exhibitor workspaces.');
    await loadOperations();
  };

  const totalInteractions = engagementStats.reduce((s, st) => s + st.interactionsCount, 0);
  const totalUniqueVisitors = engagementStats.reduce((s, st) => s + st.uniqueVisitorsCount, 0);
  const totalBookedMeetings = engagementStats.reduce((s, st) => s + st.appointmentsCount, 0);
  const totalQrScans = engagementStats.reduce((s, st) => s + st.qrScansCount, 0);
  const topStands = engagementStats.slice(0, 4);

  const logReminder = async (invitation: Invitation) => {
    if (!user || remindingId) return;
    setRemindingId(invitation.id);
    try {
      await recordInvitationReminder(invitation, {
        actorUid: user.uid,
        actorName: user.displayName || 'Organiser',
      });
      showSuccess('Reminder recorded in KAPT', 'No external email was sent.');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      try { await loadOperations(false); }
      finally { setRemindingId(undefined); }
    }
  };

  const showInvitePanel = invitePanelOverride ?? (!loading && invitations.length === 0);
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
      <DashboardHeader title={tabHeading} purpose={pagePurpose.organiser[activeTab]} context={orgName} selection={selectedEx?.name}>
        {activeTab === 'exhibitions' && (
          <Button variant="primary" size="sm" data-create="" onClick={onNewExhibition}><Plus />New exhibition</Button>
        )}
        {activeTab === 'invitations' && invitations.length > 0 && (
          <Button variant={showInvitePanel ? 'secondary' : 'primary'} data-create="" size="sm" aria-expanded={showInvitePanel}
            onClick={() => setInvitePanelOverride(!showInvitePanel)}>
            <Plus data-open={showInvitePanel} className="kapt-plus" />
            {showInvitePanel ? 'Close invite form' : 'Invite exhibitor'}
          </Button>
        )}
        {activeTab === 'licences' && (
          <Button variant={showBatchForm ? 'secondary' : 'primary'} data-create="" size="sm" aria-expanded={showBatchForm}
            onClick={() => setShowBatchForm(v => !v)}>
            <CreditCard />{showBatchForm ? 'Close order' : 'Order licence batch'}
          </Button>
        )}
        {activeTab === 'announcements' && (
          <Button variant={showAnnouncementForm ? 'secondary' : 'primary'} data-create="" size="sm" aria-expanded={showAnnouncementForm}
            onClick={() => setShowAnnouncementForm(v => !v)}>
            <Plus data-open={showAnnouncementForm} className="kapt-plus" />
            {showAnnouncementForm ? 'Close' : 'New announcement'}
          </Button>
        )}
      </DashboardHeader>

      {/* TAB 0: Bento Overview Dashboard */}
      {activeTab === 'overview' && (
        loading ? (
          <WorkspaceSkeleton label="Loading exhibition overview…" />
        ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8">
              <HatchedFunnelChart
                title="Exhibitor onboarding funnel"
                initialActiveId="workspaces"
                key={currentId}
                onStageSelect={setStage}
                headerAction={
                  incomplete.length > 0 ? (
                    <Button
                      size="sm"
                      variant="link"
                      aria-expanded={stage === 'incomplete'}
                      onClick={() => setStage(stage === 'incomplete' ? '' : 'incomplete')}
                    >
                      Incomplete checklists ({incomplete.length})
                    </Button>
                  ) : undefined
                }
                detailPanel={
                  stage ? (
                    <div id="stage-detail" className="text-sm max-h-44 overflow-y-auto">
                      {stage === 'expected' ? (
                        <Button size="sm" variant="link" onClick={() => onTabChange('exhibitions')}>
                          View exhibitions
                        </Button>
                      ) : stage === 'licences' || stage === 'invited' ? (
                        <Button
                          size="sm"
                          variant="link"
                          onClick={() => onTabChange(stage === 'licences' ? 'licences' : 'invitations')}
                        >
                          View {stage === 'licences' ? 'licences' : 'invitations'}
                        </Button>
                      ) : (() => {
                        const filteredWorkspaces = orgWorkspaces.filter((w) =>
                          stage === 'incomplete'
                            ? w.readinessPercent < 100
                            : stage !== 'ready' || w.readinessPercent >= 100
                        );
                        if (filteredWorkspaces.length === 0) {
                          return (
                            <p className="text-subtle">
                              {stage === 'ready'
                                ? 'No exhibitors have reached 100% checklist readiness yet.'
                                : 'No active exhibitor portals yet.'}
                            </p>
                          );
                        }
                        return (
                          <ul className="divide-y divide-border">
                            {filteredWorkspaces.map((w) => (
                              <li key={w.id} className="flex items-center justify-between gap-2 py-1">
                                <span className="text-foreground font-medium truncate">
                                  {w.companyName}
                                  {w.standNumber ? (
                                    <span className="font-normal text-subtle"> · Stand {w.standNumber}</span>
                                  ) : null}
                                </span>
                                <span className="text-muted-foreground font-medium tabular-nums shrink-0">
                                  {w.readinessPercent}%
                                </span>
                              </li>
                            ))}
                          </ul>
                        );
                      })()}
                    </div>
                  ) : undefined
                }
                stages={[
                  {
                    id: 'expected',
                    label: 'Target Booths',
                    compactLabel: 'Target',
                    valueLabel: String(target),
                    percentHeight: bar(target),
                    metricDetail: `${formatNumber(target)} expected`,
                    conversionLabel: 'Show capacity',
                    deltaLabel: selectedEx?.city || 'Global',
                  },
                  {
                    id: 'licences',
                    label: 'Licences Held',
                    compactLabel: 'Held',
                    valueLabel: formatNumber(totalPurchased),
                    percentHeight: bar(totalPurchased),
                    metricDetail: formatPlural(totalPurchased, 'licence'),
                    conversionLabel: formatPlural(batches.length, 'batch'),
                    deltaLabel: `${formatNumber(availableLicences)} remaining`,
                  },
                  {
                    id: 'invited',
                    label: 'Invited',
                    compactLabel: 'Invited',
                    valueLabel: formatNumber(invitations.length),
                    percentHeight: bar(invitations.length),
                    metricDetail: `${formatNumber(invitations.length)} invited`,
                    conversionLabel: `${formatNumber(totalAssigned)} assigned`,
                    deltaLabel: 'exhibitors@kapt.com',
                  },
                  {
                    id: 'workspaces',
                    label: 'Active Portals',
                    compactLabel: 'Active',
                    valueLabel: formatNumber(orgWorkspaces.length),
                    percentHeight: bar(orgWorkspaces.length),
                    metricDetail: `${formatNumber(orgWorkspaces.length)} live`,
                    conversionLabel: `${formatNumber(acceptedInvites)} via invite`,
                    deltaLabel: 'Active workspaces',
                  },
                  {
                    id: 'ready',
                    label: 'Checklist complete',
                    compactLabel: 'Ready',
                    valueLabel: formatNumber(orgWorkspaces.filter((w) => w.readinessPercent >= 100).length),
                    percentHeight: bar(orgWorkspaces.filter((w) => w.readinessPercent >= 100).length),
                    metricDetail: `${formatNumber(orgWorkspaces.filter((w) => w.readinessPercent >= 100).length)} complete`,
                    conversionLabel: '100% checklist',
                    deltaLabel: 'Checklist progress',
                  },
                ]}
              />
            </div>

            <div className="lg:col-span-4">
              <HatchedBreakdownCard
                title="Organiser 20% licence share"
                action={openInvoices > 0 && <Button variant="link" size="sm" onClick={()=>onTabChange('licences')}>
                  Open invoices ({openInvoices})
                </Button>}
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6">
              {activations.some(point=>point.value>0) ? (
                <SteppedAreaChart
                  title="Workspace activations · 6 months"
                  highlightValue={formatNumber(activations.reduce((sum,point)=>sum+point.value,0))}
                  points={activations}
                />
              ) : (
                <SurfaceCard className="h-full">
                  <h3 className="font-display font-semibold">Workspace activations · 6 months</h3>
                  <p className="mt-4 text-sm text-muted-foreground">No dated activations in this period.</p>
                </SurfaceCard>
              )}
            </div>

            <div className="lg:col-span-6">
              <DotMatrixActivityChart
                title="Exhibitor invitations"
                heroValue={`${formatNumber(invitations.length)}`}
                comparisonText={`${formatNumber(acceptedInvites)} accepted · ${formatNumber(invitations.filter((i) => i.status === 'sent').length)} pending`}
                peakLabel="By creation day · UTC"
                accent="emerald"
                columns={days.map(d=>({...d,dots: Math.ceil(6*d.count/peak),isPeak:d.count===peak}))}
              />
            </div>

          </div>

          <SurfaceCard>
            <CardHeader
              title="Quick actions & recent invitations"
              subtitle={[selectedEx?.venue, selectedEx?.startDate && formatDate(selectedEx.startDate)].filter(Boolean).join(' · ')}
              action={
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => onTabChange('invitations')}>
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
              <div className="space-y-2 rounded-xl bg-secondary p-4 text-base leading-6 text-foreground">
                <p className="font-semibold">No invitations recorded.</p>
                <p>Open <span className="font-medium">Invitations</span> to add your first exhibitor.</p>
              </div>
            ) : (
              <div className="divide-y divide-secondary text-sm">
                {invitations.slice(0, 4).map((inv) => (
                  <MovingRow as="div" key={inv.id}>
                    <div className="py-4 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium text-foreground">{inv.companyName}</div>
                        <div className="text-sm text-muted-foreground">
                          {inv.contactEmail} · Stand {inv.standNumber || 'TBD'}
                        </div>
                      </div>
                      <SemanticStatus {...invitationStatuses[inv.status]} />
                    </div>
                  </MovingRow>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
        )
      )}

      {/* TAB: Managed Exhibitions */}
      {activeTab === 'exhibitions' && (
        <SurfaceCard>
          <p className="text-sm text-muted-foreground mb-4">
            Track verification status, capacity, and dates across your portfolio.
          </p>

          <div className="flex flex-wrap items-center gap-4 mb-6 p-4 rounded-xl bg-secondary border border-border">
            <div className="flex items-center gap-2">
              <label htmlFor="org-ex-status" className="text-sm font-medium text-muted-foreground">Status:</label>
              <select
                id="org-ex-status"
                value={exhibitionStatusFilter}
                onChange={(e) => setExhibitionStatusFilter(e.target.value)}
                className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                <option value="All">All statuses</option>
                <option value="Preparing">Preparing</option>
                <option value="Live">Live / Active</option>
                <option value="Reporting">Reporting</option>
                <option value="Verified">Partnership Verified</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="org-ex-loc" className="text-sm font-medium text-muted-foreground">Location:</label>
              <select
                id="org-ex-loc"
                value={exhibitionLocationFilter}
                onChange={(e) => setExhibitionLocationFilter(e.target.value)}
                className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                <option value="All">All locations</option>
                {availableLocations.map(loc => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            {(exhibitionStatusFilter !== 'All' || exhibitionLocationFilter !== 'All') && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => { setExhibitionStatusFilter('All'); setExhibitionLocationFilter('All'); }}
                className="ml-auto"
              >
                Clear filters
              </Button>
            )}
          </div>

          <div className="divide-y divide-border/60">
            {filteredExhibitions.length === 0 ? (
              <EmptyState
                icon={<CalendarPlus className="w-6 h-6" aria-hidden="true" />}
                title="No matching exhibitions"
                description="No exhibitions found matching the selected status or location filter."
                action={
                  (exhibitionStatusFilter !== 'All' || exhibitionLocationFilter !== 'All') ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => { setExhibitionStatusFilter('All'); setExhibitionLocationFilter('All'); }}
                    >
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              filteredExhibitions.map((ex) => (
              <MovingRow as="div" key={ex.id}>
                <div
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-semibold text-foreground">{ex.name}</div>
                    <div className="text-sm text-muted-foreground mt-1 tabular-nums">
                      {formatDateRange(ex.startDate, ex.endDate)} · {ex.venue}, {ex.city}, {ex.country} ·{' '}
                      {formatNumber(ex.expectedExhibitors)} expected
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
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
                        const newId = await renewExhibitionNextEdition({
                          exhibition: ex,
                          organiserUid: user.uid,
                          actorName: orgName,
                          asAdmin: isSuperAdmin,
                        });
                        setSelectedExId(newId);
                        showSuccess(`Created next-year edition for ${ex.name} preserving branding and venue.`);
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
              ))
            )}
          </div>
        </SurfaceCard>
      )}

      {/* TAB 1: Invitations & CSV Import */}
      {activeTab === 'invitations' && (() => {
        return (
          <div className="space-y-6">
            {showInvitePanel && (
              <SurfaceCard className="space-y-4">
                <CardHeader
                  title="Invite exhibitors"
                  subtitle="Record an individual invitation or import a CSV batch from one flow."
                  action={
                    <div className="flex items-center gap-2">
                      <SegmentedTabs
                        value={inviteMode}
                        onChange={setInviteMode}
                        options={[
                          { value: 'single', label: 'Individual' },
                          { value: 'csv', label: 'CSV import' },
                        ]}
                      />
                    </div>
                  }
                />

                <p role="status" className="text-sm text-muted-foreground">
                  {inviteCount > availableLicences
                    ? `${formatNumber(availableLicences)} licences remaining — ${formatNumber(inviteCount - availableLicences)} of ${formatNumber(inviteCount)} will be recorded without a licence allocation.`
                    : `${formatNumber(availableLicences)} of ${formatNumber(totalPurchased)} licences remaining for ${selectedEx?.name}. Recorded locally in KAPT.`}
                </p>

                {showCsvBox ? (
                  <div className="space-y-4">
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleCsvFileUpload}
                      aria-label="Upload exhibitor CSV"
                      className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border file:border-border file:bg-card file:text-sm file:font-medium file:text-foreground"
                    />
                    <div className="space-y-2">
                      <label htmlFor="inv-csv" className="block text-sm font-medium text-foreground">Paste invitation CSV</label>
                      <Textarea
                        id="inv-csv" data-create="" aria-describedby={skippedLines.length > 0 ? 'inv-csv-help inv-csv-skipped' : 'inv-csv-help'}
                        rows={4}
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        placeholder={'Company Name,Contact Name,contact@example.com,Stand\nExample Company,Example Person,example@example.com,C01'}
                        className="w-full p-4 rounded-lg border border-border bg-background font-mono text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <p id="inv-csv-help" className="text-sm text-muted-foreground">
                        Enter one exhibitor per line in the order <code className="break-all font-mono text-foreground">companyName,contactName,contactEmail,standNumber</code>.
                        Leave the stand number blank if unassigned. Record up to 25 invitations at a time.
                      </p>
                      {skippedLines.length > 0 && (
                        <p id="inv-csv-skipped" className="text-sm text-danger">
                          Skipped {skippedLines.length === 1 ? 'line' : 'lines'} {skippedLines.slice(0, 5).join(', ')}
                          {skippedLines.length > 5 && ` and ${formatPlural(skippedLines.length - 5, 'more line')}`}.
                          Use a company name of at least 2 characters and an email address containing @.
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {formatPlural(parsedCsvRows.length, 'valid row')} detected {parsedCsvRows.length > 25 && '· Split into groups of 25 or fewer.'}
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={sending}
                        disabled={loading || parsedCsvRows.length === 0 || parsedCsvRows.length > 25}
                        onClick={handleBulkCsvSubmit}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Record invitations ({formatNumber(parsedCsvRows.length)})
                      </Button>
                    </div>
                  </div>
                ) : (
                  <ValidatedForm onSubmit={handleSendSingleInvite} className="max-w-2xl space-y-4">
                    {inviteDraft.notice()}
                    <div className="grid grid-cols-1 gap-4">
                      <FormField label="Exhibiting company">
                        <Input
                          id="inv-comp" data-create=""
                          required
                          minLength={2}
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="Global Aviation Ltd"
                          className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </FormField>
                      <FormField label="Contact person">
                        <Input
                          id="inv-cname"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="James Morgan"
                          className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </FormField>
                      <FormField label="Business email" hint="Use the address the exhibitor signs in with.">
                        <Input
                          id="inv-email"
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="exhibitor@company.com"
                          className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </FormField>
                      <FormField label="Stand number" hint="Optional. Leave blank if the stand has not been assigned.">
                        <Input
                          id="inv-stand"
                          value={standNumber}
                          onChange={(e) => setStandNumber(e.target.value)}
                          placeholder="Stand B12"
                          className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </FormField>
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" disabled={loading} loading={sending} variant="primary" size="sm">
                        <Mail className="w-3.5 h-3.5" />
                        Record invitation
                      </Button>
                    </div>
                  </ValidatedForm>
                )}
              </SurfaceCard>
            )}

            <SurfaceCard>
              <CardHeader
                title="Recorded invitations & activation tracking"
                subtitle={`${formatNumber(availableLicences)} of ${formatNumber(totalPurchased)} licences remaining · Log reminders for pending workspaces.`}
              />
              {loading ? (
                <TableSkeleton label="Loading invitations…" />
              ) : invitations.length === 0 ? (
                <EmptyState
                  icon={<Mail className="w-6 h-6" aria-hidden="true" />}
                  title="No invitations recorded yet"
                  description="Add an individual exhibitor or CSV batch above to start tracking activations."
                />
              ) : (
                <RecordList preset={{label:"Awaiting acceptance",status:"sent"}} label="invitations" rows={invitations} name={r=>[r.companyName,r.contactEmail,r.standNumber].join(' ')} status={r=>r.status}
                  statusLabel={r=>invitationStatuses[r.status].label}>
                {visible=><div className="kapt-table max-h-[70dvh] overflow-auto" tabIndex={0} role="region" aria-label="Table results">
                  <table role="table" className="w-full text-left border-collapse">
                    <thead>
                      <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                        <th role="columnheader" scope="col" className="py-2 pr-4">Company</th>
                        <th role="columnheader" scope="col" className="py-2 px-4">Stand</th>
                        <th role="columnheader" scope="col" className="py-2 px-4">Status</th>
                        <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary text-sm">
                      {visible.map((inv) => (
                        <MovingRow as="tr" key={inv.id}>
                          <tr role="row" className="h-[46px]">
                            <td role="cell" data-field="Company" className="py-2 pr-4">
                              <div className="font-medium text-foreground">{inv.companyName}</div>
                              <div className="text-sm text-subtle">{inv.contactEmail}</div>
                            </td>
                            <td role="cell" data-field="Stand" className="py-2 px-4 text-muted-foreground">{inv.standNumber || 'TBD'}</td>
                            <td role="cell" data-field="Status" className="py-2 px-4">
                              <SemanticStatus {...invitationStatuses[inv.status]} />
                              <p className="text-sm text-muted-foreground">{formatPlural(inv.sentCount, 'message')} recorded</p>
                            </td>
                            <td role="cell" data-field="Action" className="py-2 pl-4 text-right">
                              {inv.status === 'sent' && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  aria-label={'Log reminder for ' + inv.companyName}
                                  loading={remindingId === inv.id}
                                  disabled={Boolean(remindingId) || inv.sentCount >= 100}
                                  onClick={() => void logReminder(inv)}
                                >
                                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                  Log reminder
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
        );
      })()}

      {/* TAB 2: Licences & Billing (Batches of 50) */}
      {activeTab === 'licences' && (
        <div className="space-y-6">
          {showBatchForm && (
            <SurfaceCard className="space-y-4">
              <CardHeader
                title="Order exhibitor licence batch"
                subtitle="Standard batches of 50 licences ($5,000 gross · 80% KAPT / 20% Organiser)."
                action={
                  <Button variant="ghost" size="sm" onClick={() => setShowBatchForm(false)}>
                    Close
                  </Button>
                }
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="batch-qty">
                      Number of 50-licence batches
                    </label>
                    <Input
                      id="batch-qty" data-create=""
                      type="number"
                      min={1}
                      max={20}
                      value={batchCount}
                      onChange={(e) => setBatchCount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm font-mono tabular-nums"
                    />
                  </div>
                  <Button variant="primary" className="w-full" onClick={handlePurchaseBatch}>
                    <CreditCard className="w-4 h-4" />
                    Issue licence invoice
                  </Button>
                </div>

                <div className="p-4 kapt-panel space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total licences</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatNumber(batchCount * 50)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Gross value ($100 each)</span>
                    <span className="font-mono text-foreground tabular-nums">
                      {formatMoney(batchCount * 5000)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">KAPT payable (80%)</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatMoney(batchCount * 4000)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-border">
                    <span className="text-success font-medium">Organiser earnings (20%)</span>
                    <span className="font-mono font-semibold text-success tabular-nums">
                      {formatMoney(batchCount * 1000)}
                    </span>
                  </div>
                </div>
              </div>
            </SurfaceCard>
          )}

          <SurfaceCard>
            <CardHeader
              title="Licence batches & invoices"
              subtitle="All outstanding invoices must be settled 1 day before the exhibition opens."
            />
            {batchHistory.length === 0 ? (
              <EmptyState
                icon={<CreditCard className="w-6 h-6" aria-hidden="true" />}
                title="No licence batches yet"
                description="No licence batches purchased yet. Select Order licence batch to issue an invoice."
              />
            ) : (
              <RecordList preset={{label:"Overdue invoices",status:"Overdue"}} label="licence batches" rows={batchHistory} name={r=>r.invoiceNumber} status={r=>r.paymentStatus}>
              {visible=><div className="kapt-table max-h-[70dvh] overflow-auto" tabIndex={0} role="region" aria-label="Table results">
                <table role="table" className="w-full text-left border-collapse">
                  <thead>
                    <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                      <th role="columnheader" scope="col" className="py-2 pr-4">Invoice</th>
                      <th role="columnheader" scope="col" className="py-2 px-4">Licences</th>
                      <th role="columnheader" scope="col" className="py-2 px-4">Deadline</th>
                      <th role="columnheader" scope="col" className="py-2 px-4">Status</th>
                      <th role="columnheader" scope="col" className="py-2 pl-4 text-right">KAPT Payable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary text-sm">
                    {visible.map((b) => (
                      <MovingRow as="tr" key={b.id}>
                        <tr role="row" className="h-[46px]">
                          <td role="cell" data-field="Invoice" className="py-2 pr-4">
                            <div className="font-mono font-medium text-foreground">{b.invoiceNumber}</div>
                            <div className="text-sm text-subtle">{b.exhibitionName}</div>
                          </td>
                          <td role="cell" data-field="Licences" className="py-2 px-4 tabular-nums text-muted-foreground">
                            {formatNumber(b.assignedCount)} / {formatNumber(b.licenceQuantity)}
                          </td>
                          <td role="cell" data-field="Deadline" className="py-2 px-4 font-mono text-sm text-muted-foreground tabular-nums">
                            {formatDate(b.paymentDeadline)}
                          </td>
                          <td role="cell" data-field="Status" className="py-2 px-4">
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
                          <td role="cell" data-field="KAPT Payable" className="py-2 pl-4 text-right font-mono font-semibold text-foreground tabular-nums">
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
              subtitle="Customise portal accent colour, subtitle, and venue time zone across exhibitor workspaces."
            />
            <form onSubmit={handleSaveBranding} className="space-y-4">
              {brandDraft.notice()}
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="br-zone">
                  Venue time zone
                </label>
                <select
                  id="br-zone"
                  required
                  className="block w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                  value={eventZone}
                  onChange={e=>setEventZone(e.target.value)}
                >
                  <option value="">Confirm venue time zone</option>
                  {zones.map(z=><option key={z}>{z}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="br-color">
                  Primary exhibition colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="br-color"
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="h-10 w-14 rounded-md border border-border bg-card p-1 cursor-pointer"
                  />
                  <span className="font-mono text-sm text-foreground">{brandColor}</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="br-tag">
                  Portal subtitle
                </label>
                <Input
                  id="br-tag"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="br-msg">
                  Public exhibition welcome note
                </label>
                <Textarea
                  id="br-msg"
                  rows={3}
                  value={welcomeMsg}
                  onChange={(e) => setWelcomeMsg(e.target.value)}
                  className="w-full p-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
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
              subtitle="Reflects the active light exhibitor layout and accent colour."
            />
            <div className="kapt-panel overflow-hidden p-4 flex gap-4">
              <div className="w-10 shrink-0 rounded-lg bg-foreground p-2 flex flex-col items-center justify-between">
                <span
                  style={{ backgroundColor: brandColor }}
                  className="w-5 h-5 rounded-full border border-white/20"
                  aria-hidden="true"
                />
                <span className="text-sm font-mono text-background">KAPT</span>
              </div>

              <div className="min-w-0 flex-1 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm text-muted-foreground truncate">
                      Example Exhibitor Ltd · Stand B12 · Organiser invited
                    </div>
                    <h4 className="font-display text-xl font-semibold text-foreground mt-1 truncate">
                      {selectedEx.name}
                    </h4>
                  </div>
                  <span
                    style={{ borderColor: brandColor, color: brandColor }}
                    className="rounded-full border bg-card px-3 py-1 text-xs font-medium shrink-0"
                  >
                    {tagline || 'Official Exhibitor Portal'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="rounded-lg border border-border bg-card p-3 space-y-2">
                    <div className="flex items-center justify-between text-sm font-semibold text-foreground">
                      <span>Preparation milestones</span>
                      <span className="font-mono tabular-nums">63%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div
                        style={{ backgroundColor: brandColor, width: '63%' }}
                        className="h-full rounded-full"
                      />
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-card p-3 space-y-2">
                    <div className="text-sm font-semibold text-foreground">Committed expenditure</div>
                    <div className="font-mono text-sm font-semibold text-foreground tabular-nums">
                      $16,000 / $25,000
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm text-muted-foreground pt-2 border-t border-border">
                  <span className="truncate">{selectedEx.venue}, {selectedEx.city}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {formatDate(selectedEx.startDate)} · Powered by KAPT
                  </span>
                </div>
              </div>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 4: Announcements (ORG-11) */}
      {activeTab === 'announcements' && (
        <div className="space-y-6">
          {showAnnouncementForm && (
            <SurfaceCard>
              <CardHeader
                title="Publish announcement"
                subtitle="Broadcast operational deadlines and shipping updates to all exhibitors."
                action={
                  <Button variant="ghost" size="sm" onClick={() => setShowAnnouncementForm(false)}>
                    Close
                  </Button>
                }
              />
              <ValidatedForm data-reveal="" onSubmit={handlePublishAnnouncement} className="max-w-2xl space-y-4">
                {announcementDraft.notice()}
                <FormField label="Headline">
                  <Input
                    id="ann-title" data-create=""
                    required
                    minLength={2}
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Build-up pass collection schedule"
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </FormField>
                <FormField label="Message" hint="Include the date, location and any action exhibitors should take.">
                  <Textarea
                    id="ann-body"
                    rows={3}
                    required
                    minLength={2}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Loading bay slots open 48 hours prior to opening..."
                    className="w-full p-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </FormField>
                <div className="flex justify-end">
                  <Button type="submit" variant="primary" size="sm">
                    <Megaphone className="w-3.5 h-3.5" />
                    Publish announcement
                  </Button>
                </div>
              </ValidatedForm>
            </SurfaceCard>
          )}

          <SurfaceCard>
            <CardHeader
              title="Published announcements"
              subtitle="Displayed inside every linked exhibitor workspace."
            />
            {announcements.length === 0 ? (
              <EmptyState
                icon={<Megaphone className="w-6 h-6" aria-hidden="true" />}
                title="No announcements published"
                description="No announcements published for this exhibition yet. Post logistics or deadline updates for exhibitors."
              />
            ) : (
              <div className="divide-y divide-secondary">
                {announcements.map((a) => (
                  <MovingRow as="div" key={a.id}>
                    <div className="py-4">
                      <div className="font-display text-base font-semibold text-foreground">
                        {a.title}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{a.body}</p>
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-success shrink-0" />
                <span className="text-sm text-muted-foreground">
                  Aggregate totals only — exhibitor leads, PII, budgets, and quotes remain private.
                </span>
              </div>
              {selectedEx && (
                <div className="flex flex-wrap items-center gap-2">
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
                      showSuccess(`Exported non-PII CSV report for ${selectedEx.name}.`);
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
                      showSuccess(`Downloaded aggregate HTML report for ${selectedEx.name}.`);
                    }}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Performance report
                  </Button>
                </div>
              )}
            </div>
          </SurfaceCard>

          {engagementStats.length === 0 ? (
            <SurfaceCard padding="p-6" className="text-center space-y-2">
              <div className="text-sm font-semibold text-foreground">
                No stand engagement recorded yet
              </div>
              <p className="text-sm text-muted-foreground">
                Aggregate QR scans, appointment totals, and stand breakdowns will appear here automatically once visitors interact with participating stands.
              </p>
            </SurfaceCard>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-6">
                  <HatchedBreakdownCard
                    title="Most engaged exhibition stands"
                    heroAmount={`${formatNumber(totalInteractions)}`}
                    deltaLabel={`${formatNumber(engagementStats.length)} active stands`}
                    rows={topStands.map((st, idx) => ({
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
                    }))}
                  />
                </div>

                <div className="lg:col-span-6">
                  <DotMatrixActivityChart
                    title="Channel engagement mix"
                    heroValue={`${formatNumber(totalUniqueVisitors)}`}
                    comparisonText={`${formatNumber(totalQrScans)} QR scans · ${formatNumber(totalBookedMeetings)} appointments`}
                    peakLabel={topStands[0] ? `Top: Stand ${topStands[0].standNumber}` : 'Active stands'}
                    accent="cobalt"
                    columns={(() => {
                      const channels = [
                        { label: 'QR', count: totalQrScans },
                        { label: 'Bookings', count: totalBookedMeetings },
                        { label: 'Unique', count: totalUniqueVisitors },
                      ];
                      const maxVal = Math.max(...channels.map((c) => c.count), 1);
                      return channels.map((c) => ({
                        label: c.label,
                        count: c.count,
                        dots: Math.max(1, Math.min(6, Math.round((c.count / maxVal) * 6))),
                        isPeak: c.count > 0 && c.count === maxVal,
                      }));
                    })()}
                  />
                </div>
              </div>

              <SurfaceCard>
                <CardHeader
                  title="Stand performance"
                  subtitle="Non-PII interaction counts across participating exhibitors in this exhibition."
                />
                <div className="kapt-table overflow-auto max-h-[70dvh]" tabIndex={0} role="region" aria-label="Table results">
                  <table role="table" className="w-full text-left border-collapse">
                    <thead>
                      <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                        <th role="columnheader" scope="col" className="py-2 pr-4">Stand</th>
                        <th role="columnheader" scope="col" className="py-2 px-4">Exhibitor</th>
                        <th role="columnheader" scope="col" className="py-2 px-4 text-right">Unique visitors</th>
                        <th role="columnheader" scope="col" className="py-2 px-4 text-right">QR scans</th>
                        <th role="columnheader" scope="col" className="py-2 px-4 text-right">Appointments</th>
                        <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Total interactions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary text-sm">
                      {engagementStats.map((st) => (
                        <MovingRow as="tr" key={st.id}>
                          <tr role="row" className="h-[46px]">
                            <td role="cell" data-field="Stand" className="py-2 pr-4 font-mono font-semibold text-foreground">
                              {st.standNumber}
                            </td>
                            <td role="cell" data-field="Exhibitor" className="py-2 px-4 font-medium text-foreground">{st.companyName}</td>
                            <td role="cell" data-field="Unique visitors" className="py-2 px-4 text-right font-mono tabular-nums text-muted-foreground">
                              {formatNumber(st.uniqueVisitorsCount)}
                            </td>
                            <td role="cell" data-field="QR scans" className="py-2 px-4 text-right font-mono tabular-nums text-muted-foreground">
                              {formatNumber(st.qrScansCount)}
                            </td>
                            <td role="cell" data-field="Appointments" className="py-2 px-4 text-right font-mono tabular-nums text-muted-foreground">
                              {formatNumber(st.appointmentsCount)}
                            </td>
                            <td role="cell" data-field="Total interactions" className="py-2 pl-4 text-right font-mono font-semibold tabular-nums text-foreground">
                              {formatNumber(st.interactionsCount)}
                            </td>
                          </tr>
                        </MovingRow>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SurfaceCard>
            </>
          )}
        </div>
      )}
    </div>
  );
}
