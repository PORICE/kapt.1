import { FilterToolbar } from '@/components/FilterToolbar'
import { ValidatedForm, FormField } from './ValidatedForm'
import { DashboardHeader, pagePurpose } from '@/design-system/components/DashboardHeader'
import { AvatarPresenceGroup } from '@/components/ui/avatar-presence-group'
import {defaultExhibitionColor} from '../design-system/tokens'
import {useDraft} from './useDraft'
import {useSearchSource} from '@/components/WorkspaceSearch'
import {RecordList} from '@/components/RecordList'
import {useSelection} from './useSelection'
import { LoadFailure } from '@/components/LoadFailure'
import { zones, venueZone } from '../utils/venueTime'
import { monthly, asDate } from '@/utils/phase9'
import { MovingRow } from '@/components/motion/MovingRow'
import { StaggerGroup } from '@/components/motion/CardReveal'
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
  CalendarDays,
  Pencil,
  Pin,
  PinOff,
  Search,
  Trash2,
  X,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Send,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Exhibition,
  ExhibitorWorkspace,
  submitExhibitionForVerification,
} from '../firebase/kaptService';
import {
  Announcement,
  bulkImportInvitations,
  deleteAnnouncement,
  Invitation,
  LicenceBatch,
  listAnnouncementsForExhibition,
  listInvitationsForOrganiser,
  listLicenceBatchesForOrganiser,
  publishAnnouncement,
  purchaseLicenceBatch,
  recordInvitationReminder,
  revokeExhibitorInvitation,
  sendExhibitorInvitation,
  sortAnnouncements,
  subscribeAnnouncements,
  subscribeInvitationsForOrganiser,
  subscribeLicenceBatchesForOrganiser,
  toggleAnnouncementPin,
  updateAnnouncement,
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
import { useToast } from '../design-system/components/Feedback';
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
  PulseActivityChart,
  PulseBreakdownCard,
  PulseFunnelChart,
  PulsePeriodChart,
} from '../design-system/components/DataViz';

const INVITATION_SLA_DAYS = 5;
const INVOICE_DUE_SOON_DAYS = 7;

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

function invitationAgeDays(inv: Invitation, nowMs = Date.now()): number {
  const dt = asDate(inv.createdAt);
  if (!dt) return 0;
  return Math.max(0, Math.floor((nowMs - dt.getTime()) / 86400000));
}

function isInvitationOverdue(inv: Invitation, nowMs = Date.now()): boolean {
  return inv.status === 'sent' && invitationAgeDays(inv, nowMs) >= INVITATION_SLA_DAYS;
}

function isBatchOverdue(batch: LicenceBatch, todayIso: string): boolean {
  if (batch.paymentStatus === 'Paid' || batch.paymentStatus === 'Cancelled') return false;
  if (batch.paymentStatus === 'Overdue') return true;
  return Boolean(batch.paymentDeadline) && batch.paymentDeadline < todayIso;
}

function isBatchDueSoon(batch: LicenceBatch, todayIso: string): boolean {
  if (batch.paymentStatus === 'Paid' || batch.paymentStatus === 'Cancelled') return false;
  if (isBatchOverdue(batch, todayIso) || !batch.paymentDeadline) return false;
  const diff = daysBetweenIso(todayIso, batch.paymentDeadline);
  return diff >= 0 && diff <= INVOICE_DUE_SOON_DAYS;
}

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
  notificationTarget = null,
}: {
  exhibitions: Exhibition[];
  orgWorkspaces: ExhibitorWorkspace[];
  onExhibitionUpdated: () => Promise<void>;
  activeTab: OrganiserTab;
  onTabChange: (tab: OrganiserTab) => void;
  onNewExhibition: () => void;
  notificationTarget?: { nonce: number; exhibitionId?: string; announcementId?: string } | null;
}) {
  const { user, profile, isSuperAdmin } = useAuth();
  const toast = useToast();
  const showSuccess = (message: string, description?: string) =>
    toast.success(message, { description, duration: 3000 });
  const [stage, setStage] = useState('')
  const [selectedExId, setSelectedExId] = useSelection(user?.uid,'organiserEvent',exhibitions.map(e=>e.id));
  const [announcementExFilter, setAnnouncementExFilter] = useState<string>('all');
  const [announcementSearch, setAnnouncementSearch] = useState('');
  const [highlightedAnnouncementId, setHighlightedAnnouncementId] = useState<string | null>(null);
  const [all_invitations, setInvitations] = useState<Invitation[]>([]);
  const [all_batches, setBatches] = useState<LicenceBatch[]>([]);
  const [all_announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [all_engagementStats, setEngagementStats] = useState<EngagementStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [remindingId, setRemindingId] = useState<string>();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [confirmRevokeInvId, setConfirmRevokeInvId] = useState<string | null>(null);
  const [confirmCsvImport, setConfirmCsvImport] = useState(false);
  const [confirmBatchIssue, setConfirmBatchIssue] = useState(false);
  const [issuingBatch, setIssuingBatch] = useState(false);
  const [confirmRenewExId, setConfirmRenewExId] = useState<string | null>(null);
  const [renewBusyId, setRenewBusyId] = useState<string | null>(null);
  const [confirmVerifyExId, setConfirmVerifyExId] = useState<string | null>(null);
  const [verifyBusyId, setVerifyBusyId] = useState<string | null>(null);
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
        (exhibitionStatusFilter === 'Verified'
          ? ex.partnershipVerified
          : exhibitionStatusFilter === 'Pending approval'
          ? !ex.partnershipVerified || ex.status === 'Pending verification' || ex.status === 'Draft'
          : ex.status === exhibitionStatusFilter);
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
  const [invitePanelOverride, setInvitePanelOverride] = useState<boolean | null>(false);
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
  const exhibitionIds = useMemo(() => exhibitions.map((e) => e.id), [exhibitions]);
  const exhibitionIdsKey = exhibitionIds.join(',');
  const exhibitionNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const ex of exhibitions) map.set(ex.id, ex.name);
    return map;
  }, [exhibitions]);
  const announcementCountByExhibition = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of all_announcements) {
      if (a.exhibitionId) counts.set(a.exhibitionId, (counts.get(a.exhibitionId) ?? 0) + 1);
    }
    return counts;
  }, [all_announcements]);
  const announcementQuery = announcementSearch.trim().toLowerCase();
  const filteredAnnouncements = useMemo(() => {
    const matching = all_announcements.filter((a) => {
      if (announcementExFilter !== 'all' && a.exhibitionId !== announcementExFilter) {
        return false;
      }
      if (!announcementQuery) return true;
      const exName = exhibitionNameById.get(a.exhibitionId) ?? '';
      return (
        a.title.toLowerCase().includes(announcementQuery) ||
        a.body.toLowerCase().includes(announcementQuery) ||
        exName.toLowerCase().includes(announcementQuery)
      );
    });
    return sortAnnouncements(matching);
  }, [all_announcements, announcementExFilter, announcementQuery, exhibitionNameById]);
  const announcementTargetEx = useMemo(
    () =>
      (announcementExFilter !== 'all'
        ? exhibitions.find((e) => e.id === announcementExFilter)
        : undefined) ?? selectedEx,
    [announcementExFilter, exhibitions, selectedEx]
  );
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
  const [showBrandingForm, setShowBrandingForm] = useState(false);

  // Announcement state
  const announcementDraft = useDraft('announcement.'+user?.uid+'.'+currentId, {annTitle:'',annBody:''})
  const [annTitle, setAnnTitle] = announcementDraft.field('annTitle');
  const [annBody, setAnnBody] = announcementDraft.field('annBody');
  const [annPinned, setAnnPinned] = useState(false);
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [editAnnTitle, setEditAnnTitle] = useState('');
  const [editAnnBody, setEditAnnBody] = useState('');
  const [editAnnPinned, setEditAnnPinned] = useState(false);
  const [confirmDeleteAnnId, setConfirmDeleteAnnId] = useState<string | null>(null);
  const [announcementBusyId, setAnnouncementBusyId] = useState<string | null>(null);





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
        setAnnouncements((prev) => {
          const byId = new Map(prev.map((item) => [item.id, item]));
          for (const item of annList) byId.set(item.id, item);
          return Array.from(byId.values());
        });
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
    setConfirmCsvImport(false)
    setConfirmBatchIssue(false)
    setConfirmRevokeInvId(null)
    setShowAnnouncementForm(false)
    setStage('')
    loadOperations();
    return () => { request.current++ }
  }, [user?.uid, selectedEx?.id]);

  useEffect(() => {
    if (!user?.uid) {
      setInvitations([]);
      setBatches([]);
      return;
    }
    const unsubInv = subscribeInvitationsForOrganiser({
      organiserUid: user.uid,
      onData: setInvitations,
    });
    const unsubBatches = subscribeLicenceBatchesForOrganiser({
      organiserUid: user.uid,
      onData: setBatches,
    });
    return () => {
      unsubInv();
      unsubBatches();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || exhibitionIds.length === 0) {
      setAnnouncements([]);
      return;
    }
    return subscribeAnnouncements({
      exhibitionIds,
      onData: setAnnouncements,
    });
  }, [user?.uid, exhibitionIdsKey]);

  useEffect(() => {
    if (announcementExFilter !== 'all' && !exhibitions.some((e) => e.id === announcementExFilter)) {
      setAnnouncementExFilter('all');
    }
  }, [announcementExFilter, exhibitions]);

  useEffect(() => {
    if (!notificationTarget?.exhibitionId) return;
    if (exhibitions.some((e) => e.id === notificationTarget.exhibitionId)) {
      setSelectedExId(notificationTarget.exhibitionId);
    }
  }, [notificationTarget?.nonce, notificationTarget?.exhibitionId, exhibitions, setSelectedExId]);

  useEffect(() => {
    if (!notificationTarget?.announcementId || activeTab !== 'announcements') return;
    const targetId = notificationTarget.announcementId;
    setAnnouncementSearch('');
    if (
      notificationTarget.exhibitionId &&
      exhibitions.some((e) => e.id === notificationTarget.exhibitionId)
    ) {
      setAnnouncementExFilter(notificationTarget.exhibitionId);
    } else {
      setAnnouncementExFilter('all');
    }
    setHighlightedAnnouncementId(targetId);
    const scrollTimer = window.setTimeout(() => {
      document.getElementById(`announcement-${targetId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    const clearTimer = window.setTimeout(() => setHighlightedAnnouncementId(null), 3500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [notificationTarget?.nonce, notificationTarget?.announcementId, notificationTarget?.exhibitionId, exhibitions, activeTab, all_announcements]);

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

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const nowMs = useMemo(() => Date.now(), []);

  const exhibitionComplianceList = useMemo(() => {
    return exhibitions.map((ex) => {
      const exWorkspaces = portfolio.filter((w) => w.exhibitionId === ex.id);
      const exBatches = all_batches.filter((b) => b.exhibitionId === ex.id && b.paymentStatus !== 'Cancelled');
      const exInvites = all_invitations.filter((i) => i.exhibitionId === ex.id);
      const purchased = exBatches.reduce((s, b) => s + b.licenceQuantity, 0);
      const assigned = exBatches.reduce((s, b) => s + b.assignedCount, 0);
      const exOverdueInvoices = exBatches.filter((b) => isBatchOverdue(b, todayIso));
      const exDueSoonInvoices = exBatches.filter((b) => isBatchDueSoon(b, todayIso));
      const exPendingInvites = exInvites.filter((i) => i.status === 'sent');
      const exOverdueInvites = exPendingInvites.filter((i) => isInvitationOverdue(i, nowMs));
      const exLowReadiness = exWorkspaces.filter((w) => w.readinessPercent < 50);
      const daysToStart = daysBetweenIso(todayIso, ex.startDate);
      const isPendingApproval =
        !ex.partnershipVerified || ex.status === 'Pending verification' || ex.status === 'Draft';
      const checks = [
        { label: 'Partnership verified', ok: ex.partnershipVerified },
        { label: 'Licences funded', ok: purchased > 0 },
        { label: 'Invoice SLA clear', ok: exOverdueInvoices.length === 0 },
        { label: 'Timezone set', ok: Boolean(ex.timeZone) },
        { label: 'Exhibitors invited', ok: exInvites.length > 0 || exWorkspaces.length > 0 },
      ];
      const passedChecks = checks.filter((c) => c.ok).length;
      const hasSlaBreach =
        exOverdueInvoices.length > 0 ||
        exOverdueInvites.length > 0 ||
        (ex.status !== 'Cancelled' &&
          ex.status !== 'Closed' &&
          ex.status !== 'Archived' &&
          daysToStart >= 0 &&
          daysToStart <= 14 &&
          (!ex.partnershipVerified || purchased === 0 || exLowReadiness.length > 0));
      return {
        ex,
        exWorkspaces,
        purchased,
        assigned,
        freeLicences: Math.max(0, purchased - assigned),
        exOverdueInvoices,
        exDueSoonInvoices,
        exPendingInvites,
        exOverdueInvites,
        exLowReadiness,
        daysToStart,
        isPendingApproval,
        checks,
        passedChecks,
        hasSlaBreach,
      };
    });
  }, [exhibitions, portfolio, all_batches, all_invitations, todayIso, nowMs]);

  const complianceByExhibitionId = useMemo(
    () => new Map(exhibitionComplianceList.map((item) => [item.ex.id, item])),
    [exhibitionComplianceList]
  );

  if (!user) return null;
  const orgName = profile?.organisationName || exhibitions[0]?.organiserName || 'Organiser workspace';

  if (loadError) return <LoadFailure operation="organiser records" error={loadError} retry={loadOperations} />
  if (exhibitions.length === 0) {
    return (
      <SurfaceCard>
        <EmptyState
          title="No exhibitions under this organiser workspace yet"
          description="Create your first exhibition to see the invitations, licences and announcements workspace."
          action={
            <Button variant="primary" size="sm" data-magnetic="" data-create="" onClick={onNewExhibition}>
              <Plus className="w-4 h-4" />
              New exhibition
            </Button>
          }
        />
      </SurfaceCard>
    );
  }

  const totalPurchased = batches.reduce((acc, b) => acc + b.licenceQuantity, 0);
  const totalAssigned = batches.reduce((acc, b) => acc + b.assignedCount, 0);
  const availableLicences = Math.max(0, totalPurchased - totalAssigned);
  const organiserEarnings = batches.reduce((acc, b) => acc + b.organiserShareAmount, 0);
  const inviteCount = showCsvBox ? Math.min(25, parsedCsvRows.length) : 1;
  const acceptedInvites = invitations.filter((i) => i.status === 'accepted').length;
  const pendingInvites = invitations.filter((i) => i.status === 'sent');
  const overdueInvites = pendingInvites.filter((i) => isInvitationOverdue(i, nowMs));
  const overdueSelectedInvoices = batches.filter((b) => isBatchOverdue(b, todayIso));
  const dueSoonSelectedInvoices = batches.filter((b) => isBatchDueSoon(b, todayIso));

  const pendingApprovalsCount = exhibitionComplianceList.filter((item) => item.isPendingApproval).length;
  const exhibitionsWithOverdueInvoices = exhibitionComplianceList.filter(
    (item) => item.exOverdueInvoices.length > 0
  ).length;
  const exhibitionsWithOverdueInvites = exhibitionComplianceList.filter(
    (item) => item.exOverdueInvites.length > 0
  ).length;
  const totalPortfolioOverdueInvites = exhibitionComplianceList.reduce(
    (sum, item) => sum + item.exOverdueInvites.length,
    0
  );
  const totalPortfolioOverdueInvoices = exhibitionComplianceList.reduce(
    (sum, item) => sum + item.exOverdueInvoices.length,
    0
  );
  const selectedCompliance = selectedEx ? complianceByExhibitionId.get(selectedEx.id) : undefined;
  const selectedLowReadiness = orgWorkspaces.filter((w) => w.readinessPercent < 50);

  const target = selectedEx?.expectedExhibitors ?? 0
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((label,i)=>({
    label, count: invitations.filter(inv=>asDate(inv.createdAt)?.getUTCDay() === i).length
  }))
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
    await loadOperations(false);
  };

  const handleBulkCsvSubmit = async () => {
    if (!selectedEx || parsedCsvRows.length === 0) return;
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
    setConfirmCsvImport(false);
    setInviteMode('single');
    setInvitePanelOverride(false);
    showSuccess(`Logged ${formatPlural(count, 'exhibitor invitation')} in KAPT. No external email was sent.`);
    await loadOperations(false);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        setConfirmCsvImport(false);
      }
    };
    reader.readAsText(file);
  };

  const handlePurchaseBatch = async () => {
    if (!selectedEx || issuingBatch) return;
    setIssuingBatch(true);
    try {
      await purchaseLicenceBatch({
        exhibition: selectedEx,
        organiserUid: user.uid,
        organiserName: orgName,
        organiserEmail: user.email || '',
        batchCount,
      });
      setConfirmBatchIssue(false);
      setShowBatchForm(false);
      showSuccess(`Issued invoice for ${formatNumber(batchCount * 50)} exhibitor licences via billing@kapt.com.`);
      await loadOperations(false);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setIssuingBatch(false);
    }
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
    if (!user || !announcementTargetEx || !annTitle.trim() || !annBody.trim()) return;
    await publishAnnouncement({
      exhibitionId: announcementTargetEx.id,
      organiserUid: user.uid,
      title: annTitle.trim(),
      body: annBody.trim(),
      pinned: annPinned,
    });
    announcementDraft.clear();
    setAnnPinned(false);
    setShowAnnouncementForm(false);
    showSuccess('Announcement published to exhibitor workspaces.');
    await loadOperations(false);
  };

  const startEditingAnnouncement = (ann: Announcement) => {
    setConfirmDeleteAnnId(null);
    setEditingAnnId(ann.id);
    setEditAnnTitle(ann.title);
    setEditAnnBody(ann.body);
    setEditAnnPinned(Boolean(ann.pinned));
  };

  const handleSaveAnnouncementEdit = async (ann: Announcement) => {
    if (!user || announcementBusyId || !editAnnTitle.trim() || !editAnnBody.trim()) return;
    setAnnouncementBusyId(ann.id);
    try {
      await updateAnnouncement({
        announcement: ann,
        title: editAnnTitle.trim(),
        body: editAnnBody.trim(),
        pinned: editAnnPinned,
        actorUid: user.uid,
        actorName: user.displayName || 'Organiser',
      });
      setEditingAnnId(null);
      showSuccess('Announcement updated.');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setAnnouncementBusyId(null);
    }
  };

  const handleTogglePinAnnouncement = async (ann: Announcement) => {
    if (!user || announcementBusyId) return;
    const nextPinned = !ann.pinned;
    setAnnouncementBusyId(ann.id);
    try {
      await toggleAnnouncementPin({
        announcement: ann,
        pinned: nextPinned,
        actorUid: user.uid,
        actorName: user.displayName || 'Organiser',
      });
      showSuccess(nextPinned ? 'Announcement pinned to top.' : 'Announcement unpinned.');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setAnnouncementBusyId(null);
    }
  };

  const handleDeleteAnnouncement = async (ann: Announcement) => {
    if (!user || announcementBusyId) return;
    setAnnouncementBusyId(ann.id);
    try {
      await deleteAnnouncement({
        announcement: ann,
        actorUid: user.uid,
        actorName: user.displayName || 'Organiser',
      });
      setConfirmDeleteAnnId(null);
      if (editingAnnId === ann.id) setEditingAnnId(null);
      setAnnouncements((prev) => prev.filter((item) => item.id !== ann.id));
      showSuccess('Announcement deleted.');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setAnnouncementBusyId(null);
    }
  };

  const totalInteractions = engagementStats.reduce((s, st) => s + st.interactionsCount, 0);
  const totalUniqueVisitors = engagementStats.reduce((s, st) => s + st.uniqueVisitorsCount, 0);
  const totalBookedMeetings = engagementStats.reduce((s, st) => s + st.appointmentsCount, 0);
  const totalQrScans = engagementStats.reduce((s, st) => s + st.qrScansCount, 0);
  const topStands = engagementStats.slice(0, 4);

  const logReminder = async (invitation: Invitation) => {
    if (!user || remindingId || revokingId) return;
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

  const handleRevokeInvitation = async (invitation: Invitation) => {
    if (!user || revokingId) return;
    setRevokingId(invitation.id);
    try {
      await revokeExhibitorInvitation(invitation, {
        actorUid: user.uid,
        actorName: user.displayName || 'Organiser',
      });
      setConfirmRevokeInvId(null);
      showSuccess(`Invitation for ${invitation.companyName} revoked.`);
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setRevokingId(null);
    }
  };

  const handleSubmitVerification = async (ex: Exhibition) => {
    if (!user || verifyBusyId) return;
    setVerifyBusyId(ex.id);
    try {
      await submitExhibitionForVerification({
        exhibition: ex,
        actorUid: user.uid,
        actorName: orgName,
      });
      setConfirmVerifyExId(null);
      showSuccess(`${ex.name} submitted for partnership verification.`);
      await onExhibitionUpdated();
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setVerifyBusyId(null);
    }
  };

  const handleRenewExhibition = async (ex: Exhibition) => {
    if (!user || renewBusyId) return;
    setRenewBusyId(ex.id);
    try {
      const newId = await renewExhibitionNextEdition({
        exhibition: ex,
        organiserUid: user.uid,
        actorName: orgName,
        asAdmin: isSuperAdmin,
      });
      setConfirmRenewExId(null);
      setSelectedExId(newId);
      showSuccess(`Created next-year edition for ${ex.name} preserving branding and venue.`);
      await onExhibitionUpdated();
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setRenewBusyId(null);
    }
  };

  const showInvitePanel = invitePanelOverride ?? false;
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
          <Button variant={showInvitePanel ? 'secondary' : 'primary'} data-create={showInvitePanel ? undefined : ''} size="sm" aria-expanded={showInvitePanel}
            onClick={() => setInvitePanelOverride(!showInvitePanel)}>
            <Plus data-open={showInvitePanel} className="kapt-plus" />
            {showInvitePanel ? 'Close invite form' : 'Invite exhibitor'}
          </Button>
        )}
        {activeTab === 'licences' && (
          <Button variant={showBatchForm ? 'secondary' : 'primary'} data-create={showBatchForm ? undefined : ''} size="sm" aria-expanded={showBatchForm}
            onClick={() => setShowBatchForm(v => !v)}>
            <CreditCard />{showBatchForm ? 'Close order' : 'Order licence batch'}
          </Button>
        )}
        {activeTab === 'announcements' && (
          <Button variant={showAnnouncementForm ? 'secondary' : 'primary'} data-create={showAnnouncementForm ? undefined : ''} size="sm" aria-expanded={showAnnouncementForm}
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
        <StaggerGroup className="space-y-4">
          {(pendingApprovalsCount > 0 ||
            overdueSelectedInvoices.length > 0 ||
            dueSoonSelectedInvoices.length > 0 ||
            overdueInvites.length > 0 ||
            (selectedCompliance && selectedCompliance.daysToStart <= 14 && selectedCompliance.daysToStart >= 0 && selectedLowReadiness.length > 0) ||
            (availableLicences === 0 && target > 0)) && (
            <SurfaceCard padding="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-base font-semibold text-foreground">
                    SLA &amp; compliance watch
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {pendingApprovalsCount > 0 && (
                    <Badge variant="outline" className="h-auto border-warning/40 bg-warning-soft text-warning tabular-nums">
                      Pending approval: {formatNumber(pendingApprovalsCount)}
                    </Badge>
                  )}
                  {(overdueSelectedInvoices.length > 0 || overdueInvites.length > 0) && (
                    <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                      Overdue SLA: {formatNumber(overdueSelectedInvoices.length + overdueInvites.length)}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="space-y-2 text-sm">
                {pendingApprovalsCount > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3">
                    <span className="text-foreground">
                      <span className="font-semibold">{formatPlural(pendingApprovalsCount, 'exhibition')}</span> awaiting partnership verification or draft submission.
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setExhibitionStatusFilter('Pending approval');
                        onTabChange('exhibitions');
                      }}
                    >
                      Review exhibitions
                    </Button>
                  </div>
                )}

                {overdueSelectedInvoices.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3">
                    <span className="text-danger font-medium">
                      {formatPlural(overdueSelectedInvoices.length, 'licence invoice')} past payment deadline for {selectedEx?.name}.
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => onTabChange('licences')}>
                      Review invoices
                    </Button>
                  </div>
                )}

                {overdueSelectedInvoices.length === 0 && dueSoonSelectedInvoices.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3">
                    <span className="text-foreground">
                      {formatPlural(dueSoonSelectedInvoices.length, 'invoice')} due within {INVOICE_DUE_SOON_DAYS} days before show open.
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => onTabChange('licences')}>
                      Check deadlines
                    </Button>
                  </div>
                )}

                {overdueInvites.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3">
                    <span className="text-foreground">
                      <span className="font-semibold">{formatPlural(overdueInvites.length, 'pending invitation')}</span> waiting {INVITATION_SLA_DAYS}+ days for exhibitor activation.
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => onTabChange('invitations')}>
                      Follow up invites
                    </Button>
                  </div>
                )}

                {availableLicences === 0 && target > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 p-3">
                    <span className="text-foreground">
                      No unallocated licences remaining in {selectedEx?.name} ({formatNumber(totalAssigned)}/{formatNumber(totalPurchased)} used).
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setShowBatchForm(true);
                        onTabChange('licences');
                      }}
                    >
                      Order batch
                    </Button>
                  </div>
                )}

                {selectedCompliance &&
                  selectedCompliance.daysToStart >= 0 &&
                  selectedCompliance.daysToStart <= 14 &&
                  selectedLowReadiness.length > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3">
                      <span className="text-foreground">
                        Opening in {formatPlural(selectedCompliance.daysToStart, 'day')} · {formatPlural(selectedLowReadiness.length, 'exhibitor stand')} still below 50% checklist readiness.
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setStage('incomplete')}
                      >
                        Inspect stands
                      </Button>
                    </div>
                  )}
              </div>
            </SurfaceCard>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8">
              <PulseFunnelChart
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
                                <div className="flex items-center gap-2 shrink-0">
                                  {w.readinessPercent < 50 && (
                                    <Badge variant="outline" className="h-auto border-warning/40 bg-warning-soft text-warning">
                                      Below 50%
                                    </Badge>
                                  )}
                                  <span className="text-muted-foreground font-medium tabular-nums">
                                    {w.readinessPercent}%
                                  </span>
                                </div>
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
                    value: target,
                    metricDetail: `${formatNumber(target)} expected`,
                    conversionLabel: 'Show capacity',
                    deltaLabel: selectedEx?.city || 'Global',
                  },
                  {
                    id: 'licences',
                    label: 'Licences Held',
                    compactLabel: 'Held',
                    valueLabel: formatNumber(totalPurchased),
                    value: totalPurchased,
                    metricDetail: formatPlural(totalPurchased, 'licence'),
                    conversionLabel: formatPlural(batches.length, 'batch'),
                    deltaLabel: `${formatNumber(availableLicences)} remaining`,
                  },
                  {
                    id: 'invited',
                    label: 'Invited',
                    compactLabel: 'Invited',
                    valueLabel: formatNumber(invitations.length),
                    value: invitations.length,
                    metricDetail: `${formatNumber(invitations.length)} invited`,
                    conversionLabel: `${formatNumber(totalAssigned)} assigned`,
                    deltaLabel: `${formatNumber(pendingInvites.length)} pending`,
                  },
                  {
                    id: 'workspaces',
                    label: 'Active Portals',
                    compactLabel: 'Active',
                    valueLabel: formatNumber(orgWorkspaces.length),
                    value: orgWorkspaces.length,
                    metricDetail: `${formatNumber(orgWorkspaces.length)} live`,
                    conversionLabel: `${formatNumber(acceptedInvites)} via invite`,
                    deltaLabel: 'Active workspaces',
                  },
                  {
                    id: 'ready',
                    label: 'Checklist complete',
                    compactLabel: 'Ready',
                    valueLabel: formatNumber(orgWorkspaces.filter((w) => w.readinessPercent >= 100).length),
                    value: orgWorkspaces.filter((w) => w.readinessPercent >= 100).length,
                    metricDetail: `${formatNumber(orgWorkspaces.filter((w) => w.readinessPercent >= 100).length)} complete`,
                    conversionLabel: '100% checklist',
                    deltaLabel: `${formatNumber(selectedLowReadiness.length)} below 50%`,
                  },
                ]}
              />
            </div>

            <div className="lg:col-span-4">
              <PulseBreakdownCard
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
                  },
                  {
                    label: 'Available pool',
                    amountLabel: `${formatNumber(availableLicences)} licences`,
                    percent: totalPurchased ? (availableLicences / totalPurchased) * 100 : 0,
                  },
                  {
                    label: 'Verified exhibitions · all shows',
                    amountLabel: `${formatNumber(exhibitions.filter((e) => e.partnershipVerified).length)} / ${formatNumber(exhibitions.length)}`,
                    percent: exhibitions.length
                      ? (exhibitions.filter((e) => e.partnershipVerified).length / exhibitions.length) * 100
                      : 0,
                  },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className={invitations.length ? "lg:col-span-6" : "lg:col-span-12"}>
              {activations.some(point=>point.value>0) ? (
                <PulsePeriodChart
                  title="Workspace activations · 6 months"
                  highlightValue={formatNumber(activations.reduce((sum,point)=>sum+point.value,0))}
                  points={activations}
                />
              ) : (
                <SurfaceCard>
                  <h3 className="font-display font-semibold">Workspace activations · 6 months</h3>
                  <p className="mt-4 text-sm text-muted-foreground">No dated activations in this period.</p>
                </SurfaceCard>
              )}
            </div>

            {invitations.length > 0 && (
              <div className="lg:col-span-6">
                <PulseActivityChart
                  title="Exhibitor invitations"
                  heroValue={`${formatNumber(invitations.length)}`}
                  comparisonText={`${formatNumber(acceptedInvites)} accepted · ${formatNumber(pendingInvites.length)} pending`}
                  peakLabel="By creation day · UTC"
                  columns={days}
                />
              </div>
            )}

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
              <EmptyState
                icon={<Mail className="w-6 h-6" aria-hidden="true" />}
                title="No exhibitor invitations yet"
                description="Send an individual invite or upload a CSV list to provision exhibitor workspaces."
                action={
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setInviteMode('single');
                      setInvitePanelOverride(true);
                      onTabChange('invitations');
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Invite first exhibitor
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-secondary text-sm">
                {invitations.slice(0, 4).map((inv) => {
                  const overdue = isInvitationOverdue(inv, nowMs);
                  const ageDays = invitationAgeDays(inv, nowMs);
                  return (
                    <MovingRow as="div" key={inv.id}>
                      <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-medium text-foreground">{inv.companyName}</div>
                          <div className="text-sm text-muted-foreground">
                            {inv.contactEmail} · Stand {inv.standNumber || 'TBD'}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {overdue && (
                            <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                              <Clock aria-hidden="true" />
                              <span>Overdue SLA · {ageDays}d</span>
                            </Badge>
                          )}
                          <SemanticStatus {...invitationStatuses[inv.status]} />
                        </div>
                      </div>
                    </MovingRow>
                  );
                })}
              </div>
            )}
          </SurfaceCard>
        </StaggerGroup>
        )
      )}

      {/* TAB: Managed Exhibitions */}
      {activeTab === 'exhibitions' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SurfaceCard padding="p-4" className="space-y-2">
              <div className="text-sm text-muted-foreground">Verified partnerships</div>
              <div className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {formatNumber(exhibitions.filter((e) => e.partnershipVerified).length)} / {formatNumber(exhibitions.length)}
              </div>
            </SurfaceCard>
            <SurfaceCard padding="p-4" className="space-y-2">
              <div className="text-sm text-muted-foreground">Pending approvals</div>
              <div className={`font-display text-2xl font-semibold tabular-nums ${pendingApprovalsCount > 0 ? 'text-warning' : 'text-foreground'}`}>
                {formatNumber(pendingApprovalsCount)}
              </div>
            </SurfaceCard>
            <SurfaceCard padding="p-4" className="space-y-2">
              <div className="text-sm text-muted-foreground">Overdue invoice SLAs</div>
              <div className={`font-display text-2xl font-semibold tabular-nums ${totalPortfolioOverdueInvoices > 0 ? 'text-danger' : 'text-foreground'}`}>
                {formatNumber(totalPortfolioOverdueInvoices)}
              </div>
            </SurfaceCard>
            <SurfaceCard padding="p-4" className="space-y-2">
              <div className="text-sm text-muted-foreground">Overdue invite SLAs</div>
              <div className={`font-display text-2xl font-semibold tabular-nums ${totalPortfolioOverdueInvites > 0 ? 'text-danger' : 'text-foreground'}`}>
                {formatNumber(totalPortfolioOverdueInvites)}
              </div>
            </SurfaceCard>
          </div>

          <SurfaceCard>
            <div className="mb-4">
              <FilterToolbar
                primary={
                  <p className="text-sm text-muted-foreground">
                    {formatPlural(filteredExhibitions.length, 'exhibition')}
                    {exhibitionsWithOverdueInvoices > 0 ? ` · ${formatNumber(exhibitionsWithOverdueInvoices)} with invoice SLA alerts` : ''}
                    {exhibitionsWithOverdueInvites > 0 ? ` · ${formatNumber(exhibitionsWithOverdueInvites)} with overdue invites` : ''}
                  </p>
                }
                active={[exhibitionStatusFilter !== 'All' && exhibitionStatusFilter, exhibitionLocationFilter !== 'All' && exhibitionLocationFilter]}
                reset={() => { setExhibitionStatusFilter('All'); setExhibitionLocationFilter('All') }}>
                <div className="flex min-w-0 items-center gap-2">
                  <label htmlFor="org-ex-status" className="text-sm font-medium text-muted-foreground">Status:</label>
                  <select
                    id="org-ex-status"
                    value={exhibitionStatusFilter}
                    onChange={(e) => setExhibitionStatusFilter(e.target.value)}
                    className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                  >
                    <option value="All">All statuses</option>
                    <option value="Pending approval">Pending approval ({formatNumber(pendingApprovalsCount)})</option>
                    <option value="Draft">Draft</option>
                    <option value="Pending verification">Pending verification</option>
                    <option value="Preparing">Preparing</option>
                    <option value="Live">Live / Active</option>
                    <option value="Reporting">Reporting</option>
                    <option value="Verified">Partnership Verified</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="flex min-w-0 items-center gap-2">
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
              </FilterToolbar>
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
                    ) : (
                      <Button type="button" variant="primary" size="sm" onClick={onNewExhibition}>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        New exhibition
                      </Button>
                    )
                  }
                />
              ) : (
                filteredExhibitions.map((ex) => {
                  const comp = complianceByExhibitionId.get(ex.id);
                  const isConfirmingRenew = confirmRenewExId === ex.id;
                  const isConfirmingVerify = confirmVerifyExId === ex.id;
                  const nextYear = String(Number(ex.startDate.slice(0, 4)) + 1 || new Date().getFullYear() + 1);
                  return (
                    <MovingRow as="div" key={ex.id}>
                      <div className="py-4 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-foreground">{ex.name}</span>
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
                                {comp?.isPendingApproval && (
                                  <Badge variant="outline" className="h-auto border-warning/40 bg-warning-soft text-warning">
                                    Pending approval
                                  </Badge>
                                )}
                                {comp && comp.exOverdueInvoices.length > 0 && (
                                  <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                                    <AlertTriangle aria-hidden="true" />
                                    <span>Invoice SLA overdue ({comp.exOverdueInvoices.length})</span>
                                  </Badge>
                                )}
                                {comp && comp.exOverdueInvites.length > 0 && (
                                  <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                                    <Clock aria-hidden="true" />
                                    <span>Invite SLA overdue ({comp.exOverdueInvites.length})</span>
                                  </Badge>
                                )}
                                {comp && comp.exLowReadiness.length > 0 && comp.daysToStart >= 0 && comp.daysToStart <= 14 && (
                                  <Badge variant="outline" className="h-auto border-warning/40 bg-warning-soft text-warning tabular-nums">
                                    <span>{comp.exLowReadiness.length} stands &lt;50% ready</span>
                                  </Badge>
                                )}
                              </div>
                              <div className="text-sm text-muted-foreground mt-1 tabular-nums">
                                {formatDateRange(ex.startDate, ex.endDate)} · {ex.venue}, {ex.city}, {ex.country} ·{' '}
                                {formatNumber(ex.expectedExhibitors)} expected
                              </div>
                            </div>

                            {comp && (
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-2 font-medium text-foreground tabular-nums">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                                  Compliance {comp.passedChecks}/{comp.checks.length}
                                </span>
                                {comp.checks.map((chk) => (
                                  <span
                                    key={chk.label}
                                    className={chk.ok ? 'text-muted-foreground' : 'font-medium text-warning'}
                                  >
                                    · {chk.ok ? '✓' : '!'} {chk.label}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {ex.status === 'Draft' && (
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={Boolean(verifyBusyId)}
                                onClick={() => {
                                  setConfirmRenewExId(null);
                                  setConfirmVerifyExId(isConfirmingVerify ? null : ex.id);
                                }}
                              >
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                Submit for verification
                              </Button>
                            )}
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={Boolean(renewBusyId)}
                              onClick={() => {
                                setConfirmVerifyExId(null);
                                setConfirmRenewExId(isConfirmingRenew ? null : ex.id);
                              }}
                            >
                              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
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

                        {isConfirmingVerify && (
                          <div
                            role="alert"
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 p-3"
                          >
                            <span className="text-sm font-medium text-foreground">
                              Submit {ex.name} to KAPT operations for partnership verification?
                            </span>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={verifyBusyId === ex.id}
                                onClick={() => setConfirmVerifyExId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                loading={verifyBusyId === ex.id}
                                onClick={() => void handleSubmitVerification(ex)}
                              >
                                Confirm submit
                              </Button>
                            </div>
                          </div>
                        )}

                        {isConfirmingRenew && (
                          <div
                            role="alert"
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 p-3"
                          >
                            <span className="text-sm font-medium text-foreground">
                              Create the {nextYear} edition of {ex.name}? Branding and venue settings will carry forward.
                            </span>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={renewBusyId === ex.id}
                                onClick={() => setConfirmRenewExId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                loading={renewBusyId === ex.id}
                                onClick={() => void handleRenewExhibition(ex)}
                              >
                                Create {nextYear} edition
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </MovingRow>
                  );
                })
              )}
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 1: Invitations & CSV Import */}
      {activeTab === 'invitations' && (() => {
        return (
          <div className="space-y-6">
            {(overdueInvites.length > 0 || (availableLicences === 0 && pendingInvites.length > 0)) && (
              <SurfaceCard padding="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-1" aria-hidden="true" />
                    <div className="text-sm">
                      <span className="font-semibold text-foreground">
                        {overdueInvites.length > 0
                          ? `${formatPlural(overdueInvites.length, 'invitation')} awaiting activation for ${INVITATION_SLA_DAYS}+ days.`
                          : 'No unallocated licences remaining in pool.'}
                      </span>{' '}
                      <span className="text-muted-foreground">
                        {overdueInvites.length > 0
                          ? 'Record a follow-up reminder or revoke stale seats to keep stand capacity accurate.'
                          : 'Order a new batch so upcoming exhibitor invites receive active licences immediately.'}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Badge variant="outline" className="h-auto border-warning/40 bg-warning-soft text-warning tabular-nums">
                      Pending: {formatNumber(pendingInvites.length)}
                    </Badge>
                    {overdueInvites.length > 0 && (
                      <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                        Overdue SLA: {formatNumber(overdueInvites.length)}
                      </Badge>
                    )}
                    {availableLicences === 0 && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setShowBatchForm(true);
                          onTabChange('licences');
                        }}
                      >
                        Order batch
                      </Button>
                    )}
                  </div>
                </div>
              </SurfaceCard>
            )}

            {showInvitePanel && (
              <SurfaceCard className="space-y-4">
                <CardHeader
                  title="Invite exhibitors"
                  subtitle="Record an individual invitation or import a CSV batch from one flow."
                  action={
                    <div className="flex items-center gap-2">
                      <SegmentedTabs
                        value={inviteMode}
                        onChange={(mode) => {
                          setInviteMode(mode);
                          setConfirmCsvImport(false);
                        }}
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
                  <div className="space-y-4" data-reveal="">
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
                        onChange={(e) => {
                          setCsvText(e.target.value);
                          setConfirmCsvImport(false);
                        }}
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
                        onClick={() => setConfirmCsvImport(true)}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Record invitations ({formatNumber(parsedCsvRows.length)})
                      </Button>
                    </div>
                    {confirmCsvImport && parsedCsvRows.length > 0 && (
                      <div
                        role="alert"
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 p-3"
                      >
                        <span className="text-sm font-medium text-foreground">
                          Record {formatPlural(parsedCsvRows.length, 'exhibitor invitation')} for {selectedEx?.name}?
                        </span>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={sending}
                            onClick={() => setConfirmCsvImport(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            loading={sending}
                            onClick={() => void handleBulkCsvSubmit()}
                          >
                            Confirm import
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <ValidatedForm data-reveal="" onSubmit={handleSendSingleInvite} className="max-w-2xl space-y-4">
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
                subtitle={`${formatNumber(availableLicences)} of ${formatNumber(totalPurchased)} licences remaining · ${formatNumber(pendingInvites.length)} pending activation.`}
              />
              {loading ? (
                <TableSkeleton label="Loading invitations…" />
              ) : invitations.length === 0 ? (
                <EmptyState
                  icon={<Mail className="w-6 h-6" aria-hidden="true" />}
                  title="No invitations recorded yet"
                  description="Invite an exhibitor directly or import a CSV batch to start tracking workspace activations."
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setInviteMode('single');
                          setInvitePanelOverride(true);
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Invite exhibitor
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setInviteMode('csv');
                          setInvitePanelOverride(true);
                        }}
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        Import CSV
                      </Button>
                    </div>
                  }
                />
              ) : (
                <>
                  <AvatarPresenceGroup
                    size="sm"
                    max={6}
                    ringClassName="ring-card"
                    className="mb-4 items-start"
                    summaryLabel={`${invitations.filter((i) => i.status === 'accepted').length} accepted · ${invitations.length} invited`}
                    people={invitations.slice(0, 12).map((inv) => ({
                      name: inv.contactName || inv.companyName,
                      role: inv.companyName,
                      status: inv.status === 'accepted' ? 'online' : inv.status === 'revoked' ? 'busy' : 'away',
                      statusLabel: inv.status,
                    }))}
                  />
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
                      {visible.map((inv) => {
                        const overdue = isInvitationOverdue(inv, nowMs);
                        const ageDays = invitationAgeDays(inv, nowMs);
                        const isConfirmingRevoke = confirmRevokeInvId === inv.id;
                        return (
                          <MovingRow as="tr" key={inv.id}>
                            <tr role="row" className="h-[46px]">
                              <td role="cell" data-field="Company" className="py-2 pr-4">
                                <div className="font-medium text-foreground">{inv.companyName}</div>
                                <div className="text-sm text-subtle">{inv.contactEmail}</div>
                              </td>
                              <td role="cell" data-field="Stand" className="py-2 px-4 text-muted-foreground">{inv.standNumber || 'TBD'}</td>
                              <td role="cell" data-field="Status" className="py-2 px-4">
                                <div className="flex flex-wrap items-center gap-2">
                                  <SemanticStatus {...invitationStatuses[inv.status]} />
                                  {overdue && (
                                    <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                                      <Clock aria-hidden="true" />
                                      <span>Overdue SLA · {ageDays}d</span>
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground">{formatPlural(inv.sentCount, 'message')} recorded</p>
                              </td>
                              <td role="cell" data-field="Action" className="py-2 pl-4 text-right">
                                {inv.status === 'sent' && (
                                  isConfirmingRevoke ? (
                                    <div role="alert" className="inline-flex flex-wrap items-center justify-end gap-2 rounded-lg border border-danger/30 bg-danger-soft p-2 text-left">
                                      <span className="text-xs font-medium text-danger">Revoke invite?</span>
                                      <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        disabled={revokingId === inv.id}
                                        onClick={() => setConfirmRevokeInvId(null)}
                                      >
                                        Keep
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="danger"
                                        size="sm"
                                        loading={revokingId === inv.id}
                                        onClick={() => void handleRevokeInvitation(inv)}
                                      >
                                        Confirm revoke
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        aria-label={'Log reminder for ' + inv.companyName}
                                        loading={remindingId === inv.id}
                                        disabled={Boolean(remindingId) || Boolean(revokingId) || inv.sentCount >= 100}
                                        onClick={() => void logReminder(inv)}
                                      >
                                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                        Log reminder
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        aria-label={'Revoke invitation for ' + inv.companyName}
                                        disabled={Boolean(remindingId) || Boolean(revokingId)}
                                        onClick={() => setConfirmRevokeInvId(inv.id)}
                                      >
                                        <Ban className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
                                        Revoke
                                      </Button>
                                    </div>
                                  )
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
                </>
              )}
            </SurfaceCard>
          </div>
        );
      })()}

      {/* TAB 2: Licences & Billing (Batches of 50) */}
      {activeTab === 'licences' && (
        <div className="space-y-6">
          {(overdueSelectedInvoices.length > 0 || dueSoonSelectedInvoices.length > 0) && (
            <SurfaceCard padding="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-1 ${overdueSelectedInvoices.length > 0 ? 'text-danger' : 'text-warning'}`}
                    aria-hidden="true"
                  />
                  <div className="text-sm">
                    <span className="font-semibold text-foreground">
                      {overdueSelectedInvoices.length > 0
                        ? `${formatPlural(overdueSelectedInvoices.length, 'licence invoice')} overdue past settlement deadline.`
                        : `${formatPlural(dueSoonSelectedInvoices.length, 'licence invoice')} due within ${INVOICE_DUE_SOON_DAYS} days.`}
                    </span>{' '}
                    <span className="text-muted-foreground">
                      Settle outstanding invoices at least 1 day before {selectedEx?.name} opens.
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {overdueSelectedInvoices.length > 0 && (
                    <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                      Overdue: {formatNumber(overdueSelectedInvoices.length)}
                    </Badge>
                  )}
                  {dueSoonSelectedInvoices.length > 0 && (
                    <Badge variant="outline" className="h-auto border-warning/40 bg-warning-soft text-warning tabular-nums">
                      Due soon: {formatNumber(dueSoonSelectedInvoices.length)}
                    </Badge>
                  )}
                </div>
              </div>
            </SurfaceCard>
          )}

          {showBatchForm && (
            <SurfaceCard className="space-y-4">
              <CardHeader
                title="Order exhibitor licence batch"
                subtitle="Standard batches of 50 licences ($5,000 gross · 80% KAPT / 20% Organiser)."
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setConfirmBatchIssue(false);
                      setShowBatchForm(false);
                    }}
                  >
                    Close
                  </Button>
                }
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start" data-reveal="">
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
                      onChange={(e) => {
                        setBatchCount(Math.max(1, Number(e.target.value) || 1));
                        setConfirmBatchIssue(false);
                      }}
                      className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm font-mono tabular-nums"
                    />
                  </div>
                  {confirmBatchIssue ? (
                    <div
                      role="alert"
                      className="space-y-2 rounded-xl border border-border bg-secondary/50 p-3"
                    >
                      <p className="text-sm font-medium text-foreground">
                        Issue invoice for {formatNumber(batchCount * 50)} licences for {selectedEx?.name}? Gross {formatMoneyCode(batchCount * 5000)}.
                      </p>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={issuingBatch}
                          onClick={() => setConfirmBatchIssue(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={issuingBatch}
                          onClick={() => void handlePurchaseBatch()}
                        >
                          Confirm issue invoice
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => setConfirmBatchIssue(true)}
                    >
                      <CreditCard className="w-4 h-4" />
                      Issue licence invoice
                    </Button>
                  )}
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
                description="Issue a 50-licence batch invoice to start allocating seats to invited exhibitors."
                action={
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setShowBatchForm(true)}
                  >
                    <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                    Order licence batch
                  </Button>
                }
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
                    {visible.map((b) => {
                      const batchOverdue = isBatchOverdue(b, todayIso);
                      const batchDueSoon = isBatchDueSoon(b, todayIso);
                      const daysFromDeadline = b.paymentDeadline ? daysBetweenIso(b.paymentDeadline, todayIso) : 0;
                      return (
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
                              <div className="flex flex-wrap items-center gap-2">
                                <SemanticStatus
                                  tone={
                                    b.paymentStatus === 'Paid'
                                      ? 'success'
                                      : batchOverdue
                                      ? 'danger'
                                      : 'warning'
                                  }
                                  label={b.paymentStatus}
                                />
                                {batchOverdue && b.paymentStatus !== 'Overdue' && (
                                  <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                                    <AlertTriangle aria-hidden="true" />
                                    <span>Past due · {Math.max(1, daysFromDeadline)}d</span>
                                  </Badge>
                                )}
                                {batchDueSoon && (
                                  <Badge variant="outline" className="h-auto border-warning/40 bg-warning-soft text-warning tabular-nums">
                                    <Clock aria-hidden="true" />
                                    <span>Due soon</span>
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td role="cell" data-field="KAPT Payable" className="py-2 pl-4 text-right font-mono font-semibold text-foreground tabular-nums">
                              {formatMoney(b.kaptShareAmount)}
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
        </div>
      )}

      {/* TAB 3: White-Label Exhibition Branding (§21.1) */}
      {activeTab === 'branding' && selectedEx && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard className="lg:col-span-6">
            <CardHeader
              title="Exhibition workspace branding"
              subtitle="Customise portal accent colour, subtitle, and venue time zone across exhibitor workspaces."
              action={
                !showBrandingForm ? (
                  <Button type="button" variant="primary" size="sm" data-create=""
                    onClick={() => setShowBrandingForm(true)}>
                    <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit branding
                  </Button>
                ) : undefined
              }
            />
            {showBrandingForm && (
            <form data-reveal="" onSubmit={handleSaveBranding} className="space-y-4">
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
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setShowBrandingForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  <Palette className="w-4 h-4" />
                  Save branding
                </Button>
              </div>
            </form>
            )}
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
                subtitle={
                  announcementTargetEx
                    ? `Broadcast operational deadlines and shipping updates for ${announcementTargetEx.name}.`
                    : 'Broadcast operational deadlines and shipping updates to all exhibitors.'
                }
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annPinned}
                      onChange={(e) => setAnnPinned(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-foreground cursor-pointer"
                    />
                    <Pin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    <span>Pin to top of announcements</span>
                  </label>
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
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 flex-1 sm:min-w-56">
                    <Search
                      className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      type="text"
                      role="searchbox"
                      aria-label="Search announcements by title or content"
                      value={announcementSearch}
                      onChange={(e) => setAnnouncementSearch(e.target.value)}
                      placeholder="Search title or content…"
                      className="min-h-11 w-full bg-card pl-8 pr-8 text-sm"
                    />
                    {announcementSearch && (
                      <button
                        type="button"
                        aria-label="Clear announcement search"
                        onClick={() => setAnnouncementSearch('')}
                        className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <select
                    aria-label="Filter announcements by exhibition"
                    value={announcementExFilter}
                    onChange={(e) => setAnnouncementExFilter(e.target.value)}
                    className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                  >
                    <option value="all">
                      All exhibitions ({formatNumber(all_announcements.length)})
                    </option>
                    {exhibitions.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({formatNumber(announcementCountByExhibition.get(ex.id) ?? 0)})
                      </option>
                    ))}
                  </select>
                </div>
              }
            />
            {filteredAnnouncements.length === 0 ? (
              <EmptyState
                icon={<Megaphone className="w-6 h-6" aria-hidden="true" />}
                title={
                  announcementQuery
                    ? 'No matching announcements'
                    : announcementExFilter !== 'all'
                    ? 'No announcements for this exhibition'
                    : 'No announcements published'
                }
                description={
                  announcementQuery
                    ? `No announcements match “${announcementSearch.trim()}”.`
                    : announcementExFilter !== 'all'
                    ? 'Select All exhibitions to view announcements from other events.'
                    : 'Post logistics or deadline updates for exhibitors.'
                }
                action={
                  announcementQuery ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setAnnouncementSearch('')}
                      >
                        Clear search
                      </Button>
                      {announcementExFilter !== 'all' && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setAnnouncementExFilter('all')}
                        >
                          Show all exhibitions
                        </Button>
                      )}
                    </div>
                  ) : announcementExFilter !== 'all' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setAnnouncementExFilter('all')}
                    >
                      Show all exhibitions
                    </Button>
                  ) : !showAnnouncementForm ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setShowAnnouncementForm(true)}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Publish announcement
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="divide-y divide-secondary">
                {filteredAnnouncements.map((a) => {
                  const isHighlighted = highlightedAnnouncementId === a.id;
                  const isEditing = editingAnnId === a.id;
                  const isConfirmingDelete = confirmDeleteAnnId === a.id;
                  const isBusy = announcementBusyId === a.id;
                  const canManage = isSuperAdmin || a.organiserUid === user?.uid;
                  const exName = exhibitionNameById.get(a.exhibitionId) || 'Exhibition update';
                  return (
                    <MovingRow as="div" key={a.id}>
                      <div
                        id={`announcement-${a.id}`}
                        className={`py-4 transition-colors ${isHighlighted ? 'rounded-xl bg-secondary/50 px-3 ring-2 ring-foreground/30' : ''}`}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void handleSaveAnnouncementEdit(a);
                            }}
                            className="space-y-4 rounded-xl border border-border bg-background p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-foreground">
                                Edit announcement
                              </span>
                              <Badge
                                variant="secondary"
                                className="h-auto max-w-full border-border bg-secondary/80 text-foreground"
                              >
                                <CalendarDays aria-hidden="true" />
                                <span className="truncate">{exName}</span>
                              </Badge>
                            </div>
                            <FormField label="Headline">
                              <Input
                                required
                                minLength={2}
                                maxLength={120}
                                value={editAnnTitle}
                                onChange={(e) => setEditAnnTitle(e.target.value)}
                                className="w-full min-h-11 px-4 rounded-lg border border-border bg-card text-sm"
                              />
                            </FormField>
                            <FormField label="Message">
                              <Textarea
                                rows={3}
                                required
                                minLength={2}
                                maxLength={600}
                                value={editAnnBody}
                                onChange={(e) => setEditAnnBody(e.target.value)}
                                className="w-full p-4 rounded-lg border border-border bg-card text-sm"
                              />
                            </FormField>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={editAnnPinned}
                                  onChange={(e) => setEditAnnPinned(e.target.checked)}
                                  className="h-4 w-4 rounded border-border accent-foreground cursor-pointer"
                                />
                                <Pin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                                <span>Pinned to top</span>
                              </label>
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => setEditingAnnId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="submit"
                                  variant="primary"
                                  size="sm"
                                  loading={isBusy}
                                >
                                  Save changes
                                </Button>
                              </div>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-display text-base font-semibold text-foreground">
                                    {a.title}
                                  </span>
                                  {a.pinned && (
                                    <Badge
                                      variant="outline"
                                      className="h-auto border-border bg-card text-foreground"
                                    >
                                      <Pin aria-hidden="true" />
                                      <span>Pinned</span>
                                    </Badge>
                                  )}
                                  <Badge
                                    variant="secondary"
                                    className="h-auto max-w-full border-border bg-secondary/80 text-foreground"
                                  >
                                    <CalendarDays aria-hidden="true" />
                                    <span className="truncate">{exName}</span>
                                  </Badge>
                                </div>
                                <p className="text-sm text-muted-foreground mt-1">{a.body}</p>
                              </div>

                              {canManage && (
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={isBusy}
                                    aria-label={a.pinned ? `Unpin "${a.title}"` : `Pin "${a.title}"`}
                                    onClick={() => void handleTogglePinAnnouncement(a)}
                                  >
                                    {a.pinned ? (
                                      <>
                                        <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
                                        Unpin
                                      </>
                                    ) : (
                                      <>
                                        <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                                        Pin
                                      </>
                                    )}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={isBusy}
                                    aria-label={`Edit "${a.title}"`}
                                    onClick={() => startEditingAnnouncement(a)}
                                  >
                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={isBusy}
                                    aria-label={`Delete "${a.title}"`}
                                    onClick={() => setConfirmDeleteAnnId(isConfirmingDelete ? null : a.id)}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
                                    Delete
                                  </Button>
                                </div>
                              )}
                            </div>

                            {isConfirmingDelete && (
                              <div
                                role="alert"
                                className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3"
                              >
                                <span className="text-sm font-medium text-danger">
                                  Delete this announcement? Exhibitors and partners will no longer see it.
                                </span>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteAnnId(null)}
                                  >
                                    Keep
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    loading={isBusy}
                                    onClick={() => void handleDeleteAnnouncement(a)}
                                  >
                                    Delete announcement
                                  </Button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </MovingRow>
                  );
                })}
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
            {engagementStats.length === 0 && (
              <EmptyState
                className="mt-3"
                title="No stand engagement recorded yet"
                description="QR scans and appointments will appear here when visitors interact with participating stands."
              />
            )}
          </SurfaceCard>

          {engagementStats.length > 0 && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-6">
                  <PulseBreakdownCard
                    title="Most engaged exhibition stands"
                    heroAmount={`${formatNumber(totalInteractions)}`}
                    deltaLabel={`${formatNumber(engagementStats.length)} active stands`}
                    rows={topStands.map((st, idx) => ({
                      label: `Stand ${st.standNumber} · ${st.companyName}`,
                      amountLabel: `${formatNumber(st.interactionsCount)} interactions`,
                      percent: totalInteractions ? (st.interactionsCount / totalInteractions) * 100 : 0,
                    }))}
                  />
                </div>

                <div className="lg:col-span-6">
                  <PulseActivityChart
                    title="Channel engagement mix"
                    heroValue={`${formatNumber(totalUniqueVisitors)}`}
                    comparisonText={`${formatNumber(totalQrScans)} QR scans · ${formatNumber(totalBookedMeetings)} appointments`}
                    peakLabel={topStands[0] ? `Top: Stand ${topStands[0].standNumber}` : 'Active stands'}
                    columns={[
                        { label: 'QR', count: totalQrScans },
                        { label: 'Bookings', count: totalBookedMeetings },
                        { label: 'Unique', count: totalUniqueVisitors },
                      ]}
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
