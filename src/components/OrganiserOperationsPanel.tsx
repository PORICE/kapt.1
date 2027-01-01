import {WorkspaceOverview} from '../components/WorkspaceOverview'
import {dashboardDesign} from '../design-system/rollout'
import { useNotificationPage } from '../hooks/usePlatformNotifications';
import {useDashboardReady} from '../pages/onboarding/workspaceEntry'
import {InviteLink,SavedPlan} from '../pages/onboarding/SavedPlan'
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
import { openingCountdown, venueDay, zones, venueZone } from '../utils/venueTime'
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
  formatRelative,
} from '../utils/format';
import {useExportSource} from '../utils/viewExport';
import {getTenantProfile, senderEmail, tenantSlug} from '../tenant/tenantProfile';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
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
  ExhibitionIncident,
  IncidentSeverity,
  listEngagementStatsForExhibition,
  logExhibitionIncident,
  resolveExhibitionIncident,
  subscribeExhibitionIncidentsForOrganiser,
  watchEventEngagement,
} from '../firebase/phase4Service';
import {
  downloadOrganiserPerformanceCsv,
  downloadOrganiserPerformanceHtml,
  renewExhibitionNextEdition,
} from '../firebase/phase5Service';
import { useAuth } from '../firebase/authContext';
import {
  emitPlatformEvent,
  type NotificationCategory,
  type NotificationPriority,
} from '../firebase/notificationService';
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

type InvitationType = 'Exhibitor' | 'Co-exhibitor';
type InviteDraft = {
  companyName: string;
  contactName: string;
  contactEmail: string;
  standNumber: string;
  hall: string;
  eventDate: string;
  standFee: string;
  invitationType: InvitationType;
  reminder: boolean;
  notes: string;
};
const INVITE_HALLS = ['Hall A', 'Hall B', 'Hall C', 'Hall D'] as const;
const INVITE_MAX_PDF_BYTES = 5_000_000;
const INVITE_PDF_MESSAGE = 'Choose a PDF up to 5 MB.';
const INVITE_FIELD_CLASS = 'w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function inviteFeeAmount(raw: string): number | null {
  const value = raw.trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value)) return null;
  return Number(value);
}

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

interface OrganiserAuditEntry {
  id: string;
  action: string;
  target: string;
  actor: string;
  at: number;
  category: string;
  exhibitionId?: string;
  entityId?: string;
}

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
  const [all_incidents, setIncidents] = useState<ExhibitionIncident[]>([]);
  const [incidentTitle, setIncidentTitle] = useState('');
  const [incidentDetail, setIncidentDetail] = useState('');
  const [incidentSeverity, setIncidentSeverity] = useState<IncidentSeverity>('High');
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [incidentBusy, setIncidentBusy] = useState<string | null>(null);
  const [confirmResolveIncidentId, setConfirmResolveIncidentId] = useState<string | null>(null);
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
  const [exhibitionSlaOnly, setExhibitionSlaOnly] = useState(false);
  const [inspectedExId, setInspectedExId] = useState<string | null>(null);
  const [confirmNotifyComplianceExId, setConfirmNotifyComplianceExId] = useState<string | null>(null);
  const [notifyBusyId, setNotifyBusyId] = useState<string | null>(null);
  const [inspectedInvId, setInspectedInvId] = useState<string | null>(null);
  const [confirmRemindOverdue, setConfirmRemindOverdue] = useState(false);
  const [bulkReminding, setBulkReminding] = useState(false);
  const [announcementPinFilter, setAnnouncementPinFilter] = useState<'all' | 'pinned' | 'selected'>('all');
  const [inspectedAnnId, setInspectedAnnId] = useState<string | null>(null);
  const [confirmBroadcastAnnId, setConfirmBroadcastAnnId] = useState<string | null>(null);
  const [confirmDiscardAnnEdit, setConfirmDiscardAnnEdit] = useState(false);
  const [broadcastingAnnId, setBroadcastingAnnId] = useState<string | null>(null);
  const [opsAudit, setOpsAudit] = useState<OrganiserAuditEntry[]>([]);
  const [opsAuditQuery, setOpsAuditQuery] = useState('');

  const recordOrganiserEvent = (params: {
    action: string;
    target: string;
    eventType: string;
    category: NotificationCategory;
    priority?: NotificationPriority;
    description: string;
    exhibitionId?: string;
    exhibitionName?: string;
    entityType?: string;
    entityId?: string;
    recipientUids?: string[];
    route?: string;
  }) => {
    const actorName = user?.displayName || profile?.organisationName || 'Organiser';
    setOpsAudit((prev) => [
      {
        id: `${params.eventType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        action: params.action,
        target: params.target,
        actor: actorName,
        at: Date.now(),
        category: params.category,
        exhibitionId: params.exhibitionId,
        entityId: params.entityId,
      },
      ...prev.slice(0, 59),
    ]);
    if (!user?.uid) return;
    const recipients = params.recipientUids && params.recipientUids.length > 0
      ? params.recipientUids
      : [user.uid];
    void emitPlatformEvent({
      eventType: params.eventType,
      category: params.category,
      priority: params.priority ?? 'informational',
      title: params.action,
      description: params.description,
      actorUid: user.uid,
      actorName,
      recipientUids: recipients,
      role: 'organiser',
      exhibitionId: params.exhibitionId,
      exhibitionName: params.exhibitionName,
      entityType: params.entityType,
      entityId: params.entityId,
      destination: {
        role: 'organiser',
        route: params.route || 'organiser/operations',
        exhibitionId: params.exhibitionId,
        entityId: params.entityId,
      },
      actionStatus: params.priority === 'urgent' || params.priority === 'action_required' ? 'pending' : 'none',
    }).catch(() => {});
  };

  const availableLocations = useMemo(() => {
    const locs = new Set<string>();
    exhibitions.forEach(e => {
      if (e.city) locs.add(e.city);
      if (e.country) locs.add(e.country);
    });
    return Array.from(locs);
  }, [exhibitions]);

  const filteredExhibitions = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const now = Date.now();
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
      if (!matchesStatus || !matchesLocation) return false;
      if (exhibitionSlaOnly) {
        const exBatches = all_batches.filter((b) => b.exhibitionId === ex.id && b.paymentStatus !== 'Cancelled');
        const exInvites = all_invitations.filter((i) => i.exhibitionId === ex.id);
        const hasOverdueInv = exInvites.some((i) => isInvitationOverdue(i, now));
        const hasOverdueBatch = exBatches.some((b) => isBatchOverdue(b, today));
        if (!hasOverdueInv && !hasOverdueBatch) return false;
      }
      return true;
    });
  }, [exhibitions, exhibitionStatusFilter, exhibitionLocationFilter, exhibitionSlaOnly, all_batches, all_invitations]);

  // Single invite state
  const inviteDraft = useDraft<InviteDraft>(
    'invite.' + user?.uid + '.' + selectedExId,
    {
      companyName: '',
      contactName: '',
      contactEmail: '',
      standNumber: '',
      hall: '',
      eventDate: '',
      standFee: '',
      invitationType: 'Exhibitor',
      reminder: false,
      notes: '',
    }
  );
  const [companyName, setCompanyName] = inviteDraft.field('companyName');
  const [contactName, setContactName] = inviteDraft.field('contactName');
  const [contactEmail, setContactEmail] = inviteDraft.field('contactEmail');
  const [standNumber, setStandNumber] = inviteDraft.field('standNumber');
  const [hall, setHall] = inviteDraft.field('hall');
  const [eventDate, setEventDate] = inviteDraft.field('eventDate');
  const [standFee, setStandFee] = inviteDraft.field('standFee');
  const [invitationType, setInvitationType] = inviteDraft.field('invitationType');
  const [reminder, setReminder] = inviteDraft.field('reminder');
  const [notes, setNotes] = inviteDraft.field('notes');
  const [inviteAttachment, setInviteAttachment] = useState('');
  const [inviteAttachmentProblem, setInviteAttachmentProblem] = useState('');
  const [inviteExtrasOpen, setInviteExtrasOpen] = useState(false);
  const inviteAttachmentRef = useRef<HTMLInputElement>(null);
  const standFeeAmount = inviteFeeAmount(standFee);
  const companyLookup = useMemo(() => {
    const names = new Set<string>();
    for (const workspace of portfolio) {
      const name = workspace.companyName?.trim();
      if (name) names.add(name);
    }
    for (const invitation of all_invitations) {
      const name = invitation.companyName?.trim();
      if (name) names.add(name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [portfolio, all_invitations]);
  const resetInviteExtras = () => {
    setInviteAttachment('');
    setInviteAttachmentProblem('');
    setInviteExtrasOpen(false);
    const input = inviteAttachmentRef.current;
    if (input) {
      input.value = '';
      input.setCustomValidity('');
    }
  };
  const handleInviteAttachment = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      input.setCustomValidity('');
      setInviteAttachment('');
      setInviteAttachmentProblem('');
      return;
    }
    const invalid = !/\.pdf$/i.test(file.name) || file.size > INVITE_MAX_PDF_BYTES;
    input.setCustomValidity(invalid ? INVITE_PDF_MESSAGE : '');
    setInviteAttachment(invalid ? '' : file.name);
    setInviteAttachmentProblem(invalid ? INVITE_PDF_MESSAGE : '');
  };
  const removeInviteAttachment = () => {
    const input = inviteAttachmentRef.current;
    setInviteAttachment('');
    setInviteAttachmentProblem('');
    if (!input) return;
    input.value = '';
    input.setCustomValidity('');
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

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
  useNotificationPage(activeTab, selectedEx?.id);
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
      if (announcementPinFilter === 'pinned' && !a.pinned) {
        return false;
      }
      if (announcementPinFilter === 'selected' && currentId && a.exhibitionId !== currentId) {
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
  }, [all_announcements, announcementExFilter, announcementPinFilter, currentId, announcementQuery, exhibitionNameById]);
  const announcementTargetEx = useMemo(
    () =>
      (announcementExFilter !== 'all'
        ? exhibitions.find((e) => e.id === announcementExFilter)
        : undefined) ?? selectedEx,
    [announcementExFilter, exhibitions, selectedEx]
  );
  const engagementStats = all_engagementStats.filter(row=>matchesEvent(row)&&row.organiserUid===user?.uid)
  const orgWorkspaces = portfolio.filter(row=>matchesEvent(row)&&row.organiserUid===user?.uid)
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





  const engagementWatch=React.useRef<()=>void>(undefined)
  const [loadError,setLoadError] = useState('')
  useDashboardReady(loading,loadError)
  const loadOperations = async (showLoading = true) => {
    if (!user) return;
    engagementWatch.current?.()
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
        if(selectedEx.status==='Live'){
          engagementWatch.current=watchEventEngagement(selectedEx.id,user.uid,
            rows=>{if(request.current===version)setEngagementStats(rows)},
            error=>{if(request.current===version)setLoadError(getErrorMessage(error))})
        }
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
    setShowIncidentForm(false)
    setConfirmResolveIncidentId(null)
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
    return () => { request.current++; engagementWatch.current?.() }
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
    if (!user?.uid) {
      setIncidents([]);
      return;
    }
    return subscribeExhibitionIncidentsForOrganiser({
      organiserUid: user.uid,
      onData: setIncidents,
      onError: (error) => notify.error(getErrorMessage(error)),
    });
  }, [user?.uid]);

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
        filename: `${tenantSlug()}-licence-batches-${eventLabel}`,
        summary: [
          { label: 'Total batches', value: formatNumber(batchHistory.length) },
          { label: 'Paid batches', value: formatNumber(batchHistory.filter((b) => b.paymentStatus === 'Paid').length) },
          { label: 'Total organiser share', value: formatMoney(batches.reduce((s, b) => s + b.organiserShareAmount, 0)) },
        ],
        columns: ['Invoice', 'Exhibition', 'Licences assigned', 'Licences total', 'Gross', 'Organiser 20%', `${getTenantProfile().name} 80%`, 'Payment deadline', 'Status'],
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
      filename: `${tenantSlug()}-organiser-analytics-${eventLabel}`,
      summary: [
        { label: 'Interactions', value: formatNumber(totalInteractions) },
        { label: 'Stand visits (unique per stand)', value: formatNumber(totalUnique) },
        { label: 'Appointments', value: formatNumber(totalAppointments) },
        { label: 'QR scans', value: formatNumber(totalQr) },
      ],
      columns: ['Company', 'Stand', 'Total interactions', 'Unique visitors', 'Appointments', 'QR scans'],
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
      hall: hall.trim(),
      eventDate: eventDate || undefined,
      standFeeUsd: standFeeAmount ?? undefined,
      invitationType,
      reminder,
      notes: notes.trim() || undefined,
      attachmentName: inviteAttachment || undefined,
      batches,
    }) } catch (err) { notify.error(getErrorMessage(err)); return } finally {setSending(false)}
    inviteDraft.clear()
    resetInviteExtras()
    setInvitePanelOverride(false)
    recordOrganiserEvent({
      action: 'Invitation recorded',
      target: `${companyName.trim()} (${standNumber.trim() || 'Stand TBD'})`,
      eventType: 'organiser_invite_sent',
      category: 'system',
      description: `Recorded invitation for ${companyName.trim()} at ${selectedEx.name}.`,
      exhibitionId: selectedEx.id,
      exhibitionName: selectedEx.name,
      entityType: 'invitation',
      route: 'organiser/invitations',
    });
    showSuccess(`Invitation recorded in ${getTenantProfile().name}. No external email was sent.`);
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
    recordOrganiserEvent({
      action: 'Bulk CSV invitations imported',
      target: `${formatPlural(count, 'invitation')} · ${selectedEx.name}`,
      eventType: 'organiser_bulk_invite_imported',
      category: 'system',
      description: `Imported ${formatPlural(count, 'exhibitor invitation')} into ${selectedEx.name}.`,
      exhibitionId: selectedEx.id,
      exhibitionName: selectedEx.name,
      entityType: 'invitation',
      route: 'organiser/invitations',
    });
    showSuccess(`Logged ${formatPlural(count, 'exhibitor invitation')} in ${getTenantProfile().name}. No external email was sent.`);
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
      recordOrganiserEvent({
        action: 'Licence batch invoice issued',
        target: `${formatNumber(batchCount * 50)} licences · ${selectedEx.name}`,
        eventType: 'organiser_licence_batch_issued',
        category: 'payments',
        priority: 'action_required',
        description: `Issued invoice for ${formatNumber(batchCount * 50)} exhibitor licences for ${selectedEx.name}.`,
        exhibitionId: selectedEx.id,
        exhibitionName: selectedEx.name,
        entityType: 'licence_batch',
        route: 'organiser/licences',
      });
      showSuccess(`Issued invoice for ${formatNumber(batchCount * 50)} exhibitor licences via ${senderEmail('billing')}.`);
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
    recordOrganiserEvent({
      action: 'Exhibition branding updated',
      target: `${selectedEx.name} (${brandColor})`,
      eventType: 'organiser_branding_updated',
      category: 'system',
      description: `Updated white-label branding and workspace theme for ${selectedEx.name}.`,
      exhibitionId: selectedEx.id,
      exhibitionName: selectedEx.name,
      entityType: 'exhibition',
      entityId: selectedEx.id,
      route: 'organiser/branding',
    });
    showSuccess('White-label exhibition branding updated across exhibitor workspaces.');
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !announcementTargetEx || !annTitle.trim() || !annBody.trim()) return;
    const recipientOwners = Array.from(
      new Set(
        portfolio
          .filter((w) => w.exhibitionId === announcementTargetEx.id)
          .map((w) => w.ownerUid)
          .filter(Boolean)
      )
    );
    await publishAnnouncement({
      exhibitionId: announcementTargetEx.id,
      organiserUid: user.uid,
      title: annTitle.trim(),
      body: annBody.trim(),
      pinned: annPinned,
    });
    recordOrganiserEvent({
      action: 'Announcement published',
      target: `${annTitle.trim()} · ${announcementTargetEx.name}`,
      eventType: 'organiser_announcement_published',
      category: 'announcements',
      priority: annPinned ? 'action_required' : 'informational',
      description: annBody.trim().slice(0, 200),
      exhibitionId: announcementTargetEx.id,
      exhibitionName: announcementTargetEx.name,
      entityType: 'announcement',
      recipientUids: recipientOwners.length > 0 ? recipientOwners : [user.uid],
      route: 'organiser/announcements',
    });
    announcementDraft.clear();
    setAnnPinned(false);
    setShowAnnouncementForm(false);
    showSuccess('Announcement published to exhibitor workspaces.');
    await loadOperations(false);
  };

  const startEditingAnnouncement = (ann: Announcement) => {
    setConfirmDeleteAnnId(null);
    setConfirmBroadcastAnnId(null);
    setConfirmDiscardAnnEdit(false);
    setEditingAnnId(ann.id);
    setInspectedAnnId(ann.id);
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
      recordOrganiserEvent({
        action: 'Announcement updated',
        target: `${editAnnTitle.trim()} · ${exhibitionNameById.get(ann.exhibitionId) || 'Exhibition'}`,
        eventType: 'organiser_announcement_updated',
        category: 'announcements',
        description: `Edited announcement "${editAnnTitle.trim()}".`,
        exhibitionId: ann.exhibitionId,
        exhibitionName: exhibitionNameById.get(ann.exhibitionId),
        entityType: 'announcement',
        entityId: ann.id,
        route: 'organiser/announcements',
      });
      setEditingAnnId(null);
      setConfirmDiscardAnnEdit(false);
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
      recordOrganiserEvent({
        action: nextPinned ? 'Announcement pinned' : 'Announcement unpinned',
        target: ann.title,
        eventType: 'organiser_announcement_pin_toggled',
        category: 'announcements',
        description: `${nextPinned ? 'Pinned' : 'Unpinned'} announcement "${ann.title}".`,
        exhibitionId: ann.exhibitionId,
        exhibitionName: exhibitionNameById.get(ann.exhibitionId),
        entityType: 'announcement',
        entityId: ann.id,
        route: 'organiser/announcements',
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
      recordOrganiserEvent({
        action: 'Announcement deleted',
        target: ann.title,
        eventType: 'organiser_announcement_deleted',
        category: 'announcements',
        description: `Removed announcement "${ann.title}".`,
        exhibitionId: ann.exhibitionId,
        exhibitionName: exhibitionNameById.get(ann.exhibitionId),
        entityType: 'announcement',
        entityId: ann.id,
        route: 'organiser/announcements',
      });
      setConfirmDeleteAnnId(null);
      if (editingAnnId === ann.id) setEditingAnnId(null);
      if (inspectedAnnId === ann.id) setInspectedAnnId(null);
      setAnnouncements((prev) => prev.filter((item) => item.id !== ann.id));
      showSuccess('Announcement deleted.');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setAnnouncementBusyId(null);
    }
  };

  const handleBroadcastAnnouncementAlert = async (ann: Announcement) => {
    if (!user || broadcastingAnnId) return;
    setBroadcastingAnnId(ann.id);
    try {
      const owners = Array.from(
        new Set(
          portfolio
            .filter((w) => w.exhibitionId === ann.exhibitionId)
            .map((w) => w.ownerUid)
            .filter(Boolean)
        )
      );
      const exName = exhibitionNameById.get(ann.exhibitionId) || 'Exhibition';
      recordOrganiserEvent({
        action: 'Urgent announcement broadcast',
        target: `${ann.title} (${formatPlural(owners.length || 1, 'recipient')})`,
        eventType: 'organiser_announcement_broadcast',
        category: 'announcements',
        priority: 'urgent',
        description: `Urgent reminder for "${ann.title}": ${ann.body.slice(0, 180)}`,
        exhibitionId: ann.exhibitionId,
        exhibitionName: exName,
        entityType: 'announcement',
        entityId: ann.id,
        recipientUids: owners.length > 0 ? owners : [user.uid],
        route: 'organiser/announcements',
      });
      setConfirmBroadcastAnnId(null);
      showSuccess(`Broadcast alert logged for "${ann.title}".`);
    } finally {
      setBroadcastingAnnId(null);
    }
  };

  const totalInteractions = engagementStats.reduce((s, st) => s + st.interactionsCount, 0);
  const totalUniqueVisitors = engagementStats.reduce((s, st) => s + st.uniqueVisitorsCount, 0);
  const totalBookedMeetings = engagementStats.reduce((s, st) => s + st.appointmentsCount, 0);
  const totalQrScans = engagementStats.reduce((s, st) => s + st.qrScansCount, 0);
  const topStands = engagementStats.slice(0, 4);
  const selectedIncidents = all_incidents.filter((incident) => incident.exhibitionId === currentId);
  const openIncidentCount = selectedIncidents.filter((incident) => incident.status === 'Open').length;
  const organiserLive=selectedEx?.status==='Live'
  const organiserResults=['Reporting','Closed','Archived'].includes(selectedEx?.status??'')
  const eventDay=venueDay(venueZone(selectedEx))
  const countdown=!organiserLive&&!organiserResults&&openingCountdown(eventDay,selectedEx?.startDate)
  const openEvent=()=>onTabChange('exhibitions')
  const openInvites=()=>onTabChange('invitations')
  const openLicences=()=>onTabChange('licences')
  const analytics=()=>onTabChange('analytics')
  const participation:React.ComponentProps<typeof WorkspaceOverview>['metrics']=[
    ['Reporting stands',engagementStats.length,analytics],
    ['QR scans',totalQrScans,analytics],
    ['Appointments',totalBookedMeetings,analytics],
    ['Interactions',totalInteractions,analytics],
    ['Exhibitors',orgWorkspaces.length,openEvent],
    ['Active portals',orgWorkspaces.filter(w=>w.licenceStatus==='active').length,openEvent],
    ['Stand visits',totalUniqueVisitors,analytics],
  ]
  const prepareSummary:React.ComponentProps<typeof WorkspaceOverview>['metrics']=[
    ['Invitations',invitations.length,openInvites],
    ['Awaiting reply',pendingInvites.length,openInvites],
    ['Assigned',totalAssigned,openLicences],
    ['Available',availableLicences,openLicences],
    ['Exhibitors',orgWorkspaces.length,openEvent],
    ['Ready',orgWorkspaces.filter(w=>w.readinessPercent===100).length,openEvent],
    ['Target',target||'—',openEvent],
  ]

  const handleLogIncident = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !selectedEx || incidentBusy) return;
    setIncidentBusy('log');
    try {
      await logExhibitionIncident({
        exhibition: selectedEx,
        organiserUid: user.uid,
        title: incidentTitle,
        detail: incidentDetail,
        severity: incidentSeverity,
      });
      recordOrganiserEvent({
        action: 'Live incident logged',
        target: `${incidentTitle} · ${selectedEx.name}`,
        eventType: 'organiser_incident_logged',
        category: 'system',
        priority: 'action_required',
        description: `${incidentSeverity} incident logged: ${incidentTitle}`,
        exhibitionId: selectedEx.id,
        exhibitionName: selectedEx.name,
        entityType: 'incident',
        route: 'organiser/overview',
      });
      setIncidentTitle('');
      setIncidentDetail('');
      setIncidentSeverity('High');
      setShowIncidentForm(false);
      showSuccess('Incident logged', 'Surfaced on the live overview.');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setIncidentBusy(null);
    }
  };

  const handleResolveIncident = async (incident: ExhibitionIncident) => {
    if (!user || incidentBusy) return;
    setIncidentBusy(incident.id);
    try {
      await resolveExhibitionIncident({
        incident,
        actorUid: user.uid,
        actorName: user.displayName || profile?.organisationName || 'Organiser',
      });
      recordOrganiserEvent({
        action: 'Live incident resolved',
        target: `${incident.title} · ${incident.exhibitionName}`,
        eventType: 'organiser_incident_resolved',
        category: 'system',
        priority: 'informational',
        description: `${incident.severity} incident resolved: ${incident.title}`,
        exhibitionId: incident.exhibitionId,
        exhibitionName: incident.exhibitionName,
        entityType: 'incident',
        entityId: incident.id,
        route: 'organiser/overview',
      });
      setConfirmResolveIncidentId(null);
      showSuccess('Incident resolved', incident.title);
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setIncidentBusy(null);
    }
  };

  const logReminder = async (invitation: Invitation) => {
    if (!user || remindingId || revokingId) return;
    setRemindingId(invitation.id);
    try {
      await recordInvitationReminder(invitation, {
        actorUid: user.uid,
        actorName: user.displayName || 'Organiser',
      });
      recordOrganiserEvent({
        action: 'Invitation reminder logged',
        target: `${invitation.companyName} (${invitation.contactEmail})`,
        eventType: 'organiser_invite_reminder',
        category: 'system',
        priority: isInvitationOverdue(invitation, nowMs) ? 'action_required' : 'informational',
        description: `Recorded follow-up reminder for ${invitation.companyName} (${invitation.exhibitionName}).`,
        exhibitionId: invitation.exhibitionId,
        exhibitionName: invitation.exhibitionName,
        entityType: 'invitation',
        entityId: invitation.id,
        route: 'organiser/invitations',
      });
      showSuccess(`Reminder recorded in ${getTenantProfile().name}`, 'No external email was sent.');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      try { await loadOperations(false); }
      finally { setRemindingId(undefined); }
    }
  };

  const handleRemindAllOverdue = async () => {
    if (!user || bulkReminding || overdueInvites.length === 0) return;
    setBulkReminding(true);
    let logged = 0;
    try {
      for (const inv of overdueInvites.slice(0, 20)) {
        await recordInvitationReminder(inv, {
          actorUid: user.uid,
          actorName: user.displayName || 'Organiser',
        });
        logged += 1;
      }
      recordOrganiserEvent({
        action: 'Bulk overdue reminders logged',
        target: `${formatPlural(logged, 'overdue invitation')} · ${selectedEx?.name || 'Exhibition'}`,
        eventType: 'organiser_bulk_invite_reminder',
        category: 'system',
        priority: 'action_required',
        description: `Logged follow-up reminders for ${formatPlural(logged, 'overdue invitation')}.`,
        exhibitionId: selectedEx?.id,
        exhibitionName: selectedEx?.name,
        entityType: 'invitation',
        route: 'organiser/invitations',
      });
      setConfirmRemindOverdue(false);
      showSuccess(`Recorded reminders for ${formatPlural(logged, 'overdue invitation')}.`);
      await loadOperations(false);
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setBulkReminding(false);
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
      recordOrganiserEvent({
        action: 'Invitation revoked',
        target: `${invitation.companyName} (${invitation.contactEmail})`,
        eventType: 'organiser_invite_revoked',
        category: 'system',
        description: `Revoked pending invitation for ${invitation.companyName}.`,
        exhibitionId: invitation.exhibitionId,
        exhibitionName: invitation.exhibitionName,
        entityType: 'invitation',
        entityId: invitation.id,
        route: 'organiser/invitations',
      });
      setConfirmRevokeInvId(null);
      if (inspectedInvId === invitation.id) setInspectedInvId(null);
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
      recordOrganiserEvent({
        action: 'Exhibition submitted for verification',
        target: ex.name,
        eventType: 'organiser_verification_submitted',
        category: 'system',
        priority: 'action_required',
        description: `Submitted ${ex.name} to ${getTenantProfile().name} operations for partnership verification.`,
        exhibitionId: ex.id,
        exhibitionName: ex.name,
        entityType: 'exhibition',
        entityId: ex.id,
        route: 'organiser/exhibitions',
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
      recordOrganiserEvent({
        action: 'Exhibition edition renewed',
        target: ex.name,
        eventType: 'organiser_exhibition_renewed',
        category: 'system',
        description: `Created next-year edition for ${ex.name} preserving branding and venue.`,
        exhibitionId: newId,
        exhibitionName: ex.name,
        entityType: 'exhibition',
        entityId: newId,
        route: 'organiser/exhibitions',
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

  const handleNotifyCompliance = async (ex: Exhibition) => {
    if (!user || notifyBusyId) return;
    setNotifyBusyId(ex.id);
    try {
      const comp = complianceByExhibitionId.get(ex.id);
      const lowReadyOwners = portfolio
        .filter((w) => w.exhibitionId === ex.id && w.readinessPercent < 50)
        .map((w) => w.ownerUid)
        .filter(Boolean);
      const recipients = Array.from(new Set([user.uid, ...lowReadyOwners]));
      recordOrganiserEvent({
        action: 'Compliance SLA alert sent',
        target: `${ex.name} (${comp ? `${comp.passedChecks}/${comp.checks.length}` : 'watch'})`,
        eventType: 'organiser_compliance_alert',
        category: 'system',
        priority: 'urgent',
        description: `Compliance alert raised for ${ex.name}: ${comp?.exOverdueInvoices.length || 0} overdue invoices, ${comp?.exOverdueInvites.length || 0} overdue invites, ${comp?.exLowReadiness.length || 0} stands below 50%.`,
        exhibitionId: ex.id,
        exhibitionName: ex.name,
        entityType: 'exhibition',
        entityId: ex.id,
        recipientUids: recipients,
        route: 'organiser/exhibitions',
      });
      setConfirmNotifyComplianceExId(null);
      showSuccess(`Compliance alert logged for ${ex.name}.`);
    } finally {
      setNotifyBusyId(null);
    }
  };

  const showInvitePanel = invitePanelOverride ?? false;
  const inspectedExIndex = filteredExhibitions.length === 0
    ? -1
    : Math.max(0, filteredExhibitions.findIndex((e) => e.id === (inspectedExId || selectedEx?.id)));
  const inspectedEx = inspectedExIndex >= 0 ? filteredExhibitions[inspectedExIndex] : null;
  const inspectedExComp = inspectedEx ? complianceByExhibitionId.get(inspectedEx.id) : undefined;
  const inspectedExAudit = inspectedEx
    ? opsAudit.filter((entry) => entry.exhibitionId === inspectedEx.id).slice(0, 6)
    : [];

  const inspectedInvIndex = invitations.length === 0
    ? -1
    : Math.max(0, invitations.findIndex((i) => i.id === inspectedInvId));
  const inspectedInv = inspectedInvIndex >= 0 ? invitations[inspectedInvIndex] : null;
  const inspectedInvAudit = inspectedInv
    ? opsAudit.filter((entry) => entry.entityId === inspectedInv.id || entry.target.includes(inspectedInv.companyName)).slice(0, 5)
    : [];

  const pinnedAnnouncementsCount = all_announcements.filter((a) => Boolean(a.pinned)).length;
  const inspectedAnnIndex = filteredAnnouncements.length === 0
    ? -1
    : Math.max(0, filteredAnnouncements.findIndex((a) => a.id === inspectedAnnId));
  const inspectedAnn = inspectedAnnIndex >= 0 ? filteredAnnouncements[inspectedAnnIndex] : null;
  const inspectedAnnExName = inspectedAnn
    ? exhibitionNameById.get(inspectedAnn.exhibitionId) || 'Exhibition update'
    : '';
  const inspectedAnnRecipients = inspectedAnn
    ? Array.from(new Set(portfolio.filter((w) => w.exhibitionId === inspectedAnn.exhibitionId).map((w) => w.ownerUid).filter(Boolean))).length
    : 0;
  const hasUnsavedAnnEdit = Boolean(
    editingAnnId &&
    filteredAnnouncements.some(
      (a) =>
        a.id === editingAnnId &&
        (editAnnTitle !== a.title || editAnnBody !== a.body || editAnnPinned !== Boolean(a.pinned))
    )
  );
  const opsAuditSearchTerm = opsAuditQuery.trim().toLowerCase();
  const filteredAuditEntries = opsAudit.filter(
    (entry) =>
      !opsAuditSearchTerm ||
      `${entry.action} ${entry.target} ${entry.actor} ${entry.category}`.toLowerCase().includes(opsAuditSearchTerm)
  );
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
      <DashboardHeader stage={organiserLive?'live':organiserResults?'reporting':undefined} title={tabHeading} purpose={pagePurpose.organiser[activeTab]} context={activeTab==='overview'&&dashboardDesign==='current'&&countdown?orgName+' · '+countdown:orgName} selection={selectedEx?.name}>
        {activeTab==='overview'&&dashboardDesign==='current'&&<>
          {exhibitions.length>1&&<div className="ds2 workspace-overview min-w-0 max-w-full">
            <div className="worklab" style={{marginBottom:0}}>
              <select aria-label="Switch exhibition" value={currentId} onChange={e=>setSelectedExId(e.currentTarget.value)}>
                {exhibitions.map(ex=><option key={ex.id} value={ex.id}>{ex.name} · {ex.startDate} · {ex.status}</option>)}
              </select>
            </div>
          </div>}
          {(organiserLive||organiserResults)&&<>
            <Button variant="secondary" size="sm" onClick={organiserLive?()=>onTabChange('announcements'):openLicences}>{organiserLive?'Announcements':'Licences'}</Button>
            <Button variant="primary" size="sm" onClick={analytics}>{organiserLive?'Live analytics':'View results'}</Button>
          </>}
          {!selectedEx?<Button variant="primary" size="sm" onClick={onNewExhibition}><Plus/>New exhibition</Button>:
            !organiserLive&&!organiserResults&&<>
              <Button variant="secondary" size="sm" onClick={openLicences}>Licences</Button>
              <Button variant="primary" size="sm" onClick={openInvites}>Invitations</Button>
            </>}
        </>}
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
        ) : (<>
        <WorkspaceOverview role="Organiser" calendarDay={eventDay} activity={organiserLive||organiserResults?'Portals created':'Invitations'} dates={organiserLive||organiserResults?orgWorkspaces.map(w=>w.createdAt):invitations.map(i=>i.createdAt)}
          schedule={selectedEx?[{date:selectedEx.startDate,title:selectedEx.name+' opens'},{date:selectedEx.endDate,title:selectedEx.name+' closes'}]:[]}
          metrics={organiserLive||organiserResults?participation:prepareSummary}>
        <StaggerGroup className="organiser-overview space-y-4">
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
        </WorkspaceOverview>
          {organiserLive && selectedEx && (
            <SurfaceCard className="space-y-4">
              <CardHeader
                title={`Live incidents (${formatNumber(openIncidentCount)} open)`}
                subtitle={`Operational issues logged for ${selectedEx.name}.`}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant={showIncidentForm ? 'secondary' : 'primary'}
                    aria-expanded={showIncidentForm}
                    onClick={() => setShowIncidentForm((value) => !value)}
                  >
                    {showIncidentForm ? 'Close' : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Log incident
                      </>
                    )}
                  </Button>
                }
              />
              {showIncidentForm && (
                <ValidatedForm data-reveal="" onSubmit={handleLogIncident} className="grid grid-cols-1 max-w-2xl gap-4">
                  <FormField label="Incident title">
                    <Input
                      id="incident-title"
                      data-create=""
                      required
                      minLength={2}
                      maxLength={140}
                      value={incidentTitle}
                      onChange={(event) => setIncidentTitle(event.target.value)}
                      placeholder="Power outage in Hall A"
                      className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                    />
                  </FormField>
                  <FormField label="Severity">
                    <select
                      id="incident-severity"
                      value={incidentSeverity}
                      onChange={(event) => setIncidentSeverity(event.target.value as IncidentSeverity)}
                      className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                    >
                      {(['Low', 'Medium', 'High', 'Critical'] as const).map((severity) => (
                        <option key={severity} value={severity}>{severity}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Details">
                    <Textarea
                      id="incident-detail"
                      required
                      minLength={2}
                      maxLength={2000}
                      rows={3}
                      value={incidentDetail}
                      onChange={(event) => setIncidentDetail(event.target.value)}
                      placeholder="Describe what happened and where."
                      className="min-h-24 w-full rounded-lg border border-border bg-background p-3 text-sm"
                    />
                  </FormField>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="justify-self-start min-h-11"
                    disabled={incidentBusy === 'log'}
                    loading={incidentBusy === 'log'}
                  >
                    Log incident
                  </Button>
                </ValidatedForm>
              )}
              {selectedIncidents.length === 0 ? (
                <EmptyState
                  icon={<AlertTriangle className="w-6 h-6" aria-hidden="true" />}
                  title="No live incidents for this exhibition"
                  description="Log a floor, stand or safety incident here. It stays visible until you mark it resolved."
                />
              ) : (
                <div className="divide-y divide-border/60 text-sm">
                  {selectedIncidents.map((incident) => (
                    <div key={incident.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">{incident.title}</span>
                          <SemanticStatus
                            tone={incident.status === 'Resolved'
                              ? 'success'
                              : incident.severity === 'Critical' || incident.severity === 'High'
                                ? 'danger'
                                : 'warning'}
                            label={incident.status === 'Resolved' ? 'Resolved' : incident.severity}
                          />
                        </div>
                        <div className="text-muted-foreground [overflow-wrap:anywhere]">{incident.detail}</div>
                      </div>
                      {incident.status === 'Open' && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {confirmResolveIncidentId === incident.id ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={incidentBusy === incident.id}
                                onClick={() => setConfirmResolveIncidentId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                loading={incidentBusy === incident.id}
                                onClick={() => void handleResolveIncident(incident)}
                              >
                                Confirm resolve
                              </Button>
                            </>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => setConfirmResolveIncidentId(incident.id)}
                            >
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              Resolve
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          )}
        </>)
      )}

      {/* TAB: Managed Exhibitions */}
      {activeTab === 'exhibitions' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => {
                setExhibitionSlaOnly(false);
                setExhibitionStatusFilter(exhibitionStatusFilter === 'Verified' ? 'All' : 'Verified');
              }}
              className={`text-left rounded-xl border p-4 space-y-2 transition-colors cursor-pointer ${
                exhibitionStatusFilter === 'Verified' && !exhibitionSlaOnly
                  ? 'border-foreground/40 bg-secondary/50'
                  : 'border-border bg-card hover:bg-secondary/30'
              }`}
            >
              <div className="text-sm text-muted-foreground">Verified partnerships</div>
              <div className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {formatNumber(exhibitions.filter((e) => e.partnershipVerified).length)} / {formatNumber(exhibitions.length)}
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setExhibitionSlaOnly(false);
                setExhibitionStatusFilter(exhibitionStatusFilter === 'Pending approval' ? 'All' : 'Pending approval');
              }}
              className={`text-left rounded-xl border p-4 space-y-2 transition-colors cursor-pointer ${
                exhibitionStatusFilter === 'Pending approval' && !exhibitionSlaOnly
                  ? 'border-warning/60 bg-warning-soft'
                  : 'border-border bg-card hover:bg-secondary/30'
              }`}
            >
              <div className="text-sm text-muted-foreground">Pending approvals</div>
              <div className={`font-display text-2xl font-semibold tabular-nums ${pendingApprovalsCount > 0 ? 'text-warning' : 'text-foreground'}`}>
                {formatNumber(pendingApprovalsCount)}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setExhibitionSlaOnly((prev) => !prev)}
              className={`text-left rounded-xl border p-4 space-y-2 transition-colors cursor-pointer ${
                exhibitionSlaOnly
                  ? 'border-danger/60 bg-danger-soft'
                  : 'border-border bg-card hover:bg-secondary/30'
              }`}
            >
              <div className="text-sm text-muted-foreground">Overdue invoice SLAs</div>
              <div className={`font-display text-2xl font-semibold tabular-nums ${totalPortfolioOverdueInvoices > 0 ? 'text-danger' : 'text-foreground'}`}>
                {formatNumber(totalPortfolioOverdueInvoices)}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setExhibitionSlaOnly((prev) => !prev)}
              className={`text-left rounded-xl border p-4 space-y-2 transition-colors cursor-pointer ${
                exhibitionSlaOnly
                  ? 'border-danger/60 bg-danger-soft'
                  : 'border-border bg-card hover:bg-secondary/30'
              }`}
            >
              <div className="text-sm text-muted-foreground">Overdue invite SLAs</div>
              <div className={`font-display text-2xl font-semibold tabular-nums ${totalPortfolioOverdueInvites > 0 ? 'text-danger' : 'text-foreground'}`}>
                {formatNumber(totalPortfolioOverdueInvites)}
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <SurfaceCard className="lg:col-span-7">
              <div className="mb-4">
                <FilterToolbar
                  primary={
                    <p className="text-sm text-muted-foreground">
                      {formatPlural(filteredExhibitions.length, 'exhibition')}
                      {exhibitionsWithOverdueInvoices > 0 ? ` · ${formatNumber(exhibitionsWithOverdueInvoices)} with invoice SLA alerts` : ''}
                      {exhibitionsWithOverdueInvites > 0 ? ` · ${formatNumber(exhibitionsWithOverdueInvites)} with overdue invites` : ''}
                    </p>
                  }
                  active={[
                    exhibitionStatusFilter !== 'All' && exhibitionStatusFilter,
                    exhibitionLocationFilter !== 'All' && exhibitionLocationFilter,
                    exhibitionSlaOnly && 'SLA breaches only',
                  ]}
                  reset={() => {
                    setExhibitionStatusFilter('All');
                    setExhibitionLocationFilter('All');
                    setExhibitionSlaOnly(false);
                  }}>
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
                    description="No exhibitions found matching the selected status, location, or SLA filter."
                    action={
                      (exhibitionStatusFilter !== 'All' || exhibitionLocationFilter !== 'All' || exhibitionSlaOnly) ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setExhibitionStatusFilter('All');
                            setExhibitionLocationFilter('All');
                            setExhibitionSlaOnly(false);
                          }}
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
                    const isSelectedRow = inspectedEx?.id === ex.id;
                    const isConfirmingRenew = confirmRenewExId === ex.id;
                    const isConfirmingVerify = confirmVerifyExId === ex.id;
                    const nextYear = String(Number(ex.startDate.slice(0, 4)) + 1 || new Date().getFullYear() + 1);
                    return (
                      <MovingRow as="div" key={ex.id}>
                        <div
                          className={`py-4 px-2 -mx-2 rounded-xl space-y-2 transition-colors ${
                            isSelectedRow ? 'bg-secondary/40 ring-1 ring-inset ring-foreground/15' : ''
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <button
                              type="button"
                              aria-pressed={isSelectedRow}
                              onClick={() => {
                                setInspectedExId(ex.id);
                                setConfirmNotifyComplianceExId(null);
                              }}
                              className="min-w-0 flex-1 space-y-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                            >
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
                                      <span>Invoice SLA ({comp.exOverdueInvoices.length})</span>
                                    </Badge>
                                  )}
                                  {comp && comp.exOverdueInvites.length > 0 && (
                                    <Badge variant="outline" className="h-auto border-danger/40 bg-danger-soft text-danger tabular-nums">
                                      <Clock aria-hidden="true" />
                                      <span>Invite SLA ({comp.exOverdueInvites.length})</span>
                                    </Badge>
                                  )}
                                </div>
                                <div className="text-sm text-muted-foreground mt-1 tabular-nums">
                                  {formatDateRange(ex.startDate, ex.endDate)} · {ex.city}, {ex.country} ·{' '}
                                  {ex.expectedExhibitors ? formatNumber(ex.expectedExhibitors)+' expected' : 'Estimate pending'}
                                </div>
                              </div>

                              {comp && (
                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <span className="inline-flex items-center gap-2 font-medium text-foreground tabular-nums">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                                    Compliance {comp.passedChecks}/{comp.checks.length}
                                  </span>
                                  <span className="tabular-nums">
                                    · {formatNumber(comp.assigned)}/{formatNumber(comp.purchased)} licences
                                  </span>
                                </div>
                              )}
                            </button>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {ex.status === 'Draft' && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={Boolean(verifyBusyId)}
                                  onClick={() => {
                                    setInspectedExId(ex.id);
                                    setConfirmRenewExId(null);
                                    setConfirmVerifyExId(isConfirmingVerify ? null : ex.id);
                                  }}
                                >
                                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                  Submit
                                </Button>
                              )}
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={Boolean(renewBusyId)}
                                onClick={() => {
                                  setInspectedExId(ex.id);
                                  setConfirmVerifyExId(null);
                                  setConfirmRenewExId(isConfirmingRenew ? null : ex.id);
                                }}
                              >
                                <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                Renew
                              </Button>
                            </div>
                          </div>

                          {isConfirmingVerify && (
                            <div
                              role="alert"
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 p-3"
                            >
                              <span className="text-sm font-medium text-foreground">
                                Submit {ex.name} to {getTenantProfile().name} operations for partnership verification?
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

            <div className="lg:col-span-5 lg:sticky lg:top-6">
              <SurfaceCard className="space-y-4">
                {inspectedEx && inspectedExComp ? (
                  <>
                    <div className="flex items-start justify-between gap-2 pb-4 border-b border-border/60">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-lg font-semibold text-foreground truncate">
                            {inspectedEx.name}
                          </h3>
                          <SemanticStatus
                            tone={
                              inspectedEx.partnershipVerified
                                ? 'success'
                                : inspectedEx.status === 'Cancelled'
                                ? 'danger'
                                : 'warning'
                            }
                            label={inspectedEx.status}
                          />
                        </div>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {formatDateRange(inspectedEx.startDate, inspectedEx.endDate)} · {inspectedEx.venue}, {inspectedEx.city}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          aria-label="Previous exhibition"
                          disabled={inspectedExIndex <= 0}
                          onClick={() => setInspectedExId(filteredExhibitions[inspectedExIndex - 1]?.id || null)}
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          aria-label="Next exhibition"
                          disabled={inspectedExIndex >= filteredExhibitions.length - 1}
                          onClick={() => setInspectedExId(filteredExhibitions[inspectedExIndex + 1]?.id || null)}
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-foreground">Compliance checklist</span>
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {inspectedExComp.passedChecks} / {inspectedExComp.checks.length} passed
                        </span>
                      </div>
                      <div className="divide-y divide-border/60 rounded-xl border border-border bg-background px-4">
                        {inspectedExComp.checks.map((chk) => (
                          <div key={chk.label} className="py-2 flex items-center justify-between gap-2 text-sm">
                            <span className="text-foreground">{chk.label}</span>
                            <SemanticStatus tone={chk.ok ? 'success' : 'warning'} label={chk.ok ? 'Ready' : 'Action'} />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                        <div className="text-xs text-muted-foreground">Licence pool</div>
                        <div className="font-mono font-semibold text-foreground tabular-nums">
                          {formatNumber(inspectedExComp.assigned)} / {formatNumber(inspectedExComp.purchased)}
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {formatNumber(inspectedExComp.freeLicences)} free
                        </div>
                      </div>
                      <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                        <div className="text-xs text-muted-foreground">SLA alerts</div>
                        <div className={`font-mono font-semibold tabular-nums ${inspectedExComp.hasSlaBreach ? 'text-danger' : 'text-success'}`}>
                          {formatNumber(inspectedExComp.exOverdueInvoices.length + inspectedExComp.exOverdueInvites.length)}
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {formatNumber(inspectedExComp.exLowReadiness.length)} stands &lt;50%
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setSelectedExId(inspectedEx.id);
                          onTabChange('invitations');
                        }}
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        Invites
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSelectedExId(inspectedEx.id);
                          onTabChange('licences');
                        }}
                      >
                        <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                        Licences
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSelectedExId(inspectedEx.id);
                          onTabChange('branding');
                        }}
                      >
                        <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                        Branding
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={Boolean(notifyBusyId)}
                        onClick={() =>
                          setConfirmNotifyComplianceExId(
                            confirmNotifyComplianceExId === inspectedEx.id ? null : inspectedEx.id
                          )
                        }
                      >
                        <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                        Notify compliance
                      </Button>
                    </div>

                    {confirmNotifyComplianceExId === inspectedEx.id && (
                      <div
                        role="alert"
                        className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-warning-soft p-3"
                      >
                        <span className="text-sm font-medium text-foreground">
                          Send a compliance SLA alert for {inspectedEx.name} to you and {formatPlural(inspectedExComp.exLowReadiness.length, 'low-readiness exhibitor')}?
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={notifyBusyId === inspectedEx.id}
                            onClick={() => setConfirmNotifyComplianceExId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            loading={notifyBusyId === inspectedEx.id}
                            onClick={() => void handleNotifyCompliance(inspectedEx)}
                          >
                            Send alert
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 pt-2 border-t border-border/60">
                      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Recent exhibition activity
                      </div>
                      {inspectedExAudit.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Actions taken on {inspectedEx.name} during this session will appear here.
                        </p>
                      ) : (
                        <div className="space-y-2 text-xs">
                          {inspectedExAudit.map((entry) => (
                            <div key={entry.id} className="flex items-center justify-between gap-2">
                              <span className="text-foreground truncate">
                                <span className="font-medium">{entry.action}</span> · {entry.target}
                              </span>
                              <span className="text-muted-foreground tabular-nums shrink-0">
                                {formatRelative(entry.at)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <EmptyState
                    icon={<CalendarDays className="w-6 h-6" aria-hidden="true" />}
                    title="Select an exhibition"
                    description="Choose an exhibition on the left to review compliance checks, SLA alerts, and quick actions."
                  />
                )}
              </SurfaceCard>
            </div>
          </div>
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
                    {overdueInvites.length > 0 && !confirmRemindOverdue && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={bulkReminding || Boolean(remindingId)}
                        onClick={() => setConfirmRemindOverdue(true)}
                      >
                        <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                        Remind overdue ({formatNumber(overdueInvites.length)})
                      </Button>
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
                {confirmRemindOverdue && overdueInvites.length > 0 && (
                  <div
                    role="alert"
                    className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning-soft p-3"
                  >
                    <span className="text-sm font-medium text-foreground">
                      Log follow-up reminders for {formatPlural(Math.min(20, overdueInvites.length), 'overdue invitation')} in {selectedEx?.name}?
                    </span>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={bulkReminding}
                        onClick={() => setConfirmRemindOverdue(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        loading={bulkReminding}
                        onClick={() => void handleRemindAllOverdue()}
                      >
                        Confirm reminders
                      </Button>
                    </div>
                  </div>
                )}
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
                    : `${formatNumber(availableLicences)} of ${formatNumber(totalPurchased)} licences remaining for ${selectedEx?.name}. Recorded locally in ${getTenantProfile().name}.`}
                </p>

                {showCsvBox && !csvText && currentId && profile?.role==='organiser' &&
                  <SavedPlan key={currentId} event={currentId} existing={invitations.map(i=>i.contactEmail.toLowerCase())} apply={setCsvText}/>}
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
                  <ValidatedForm
                    data-reveal=""
                    onSubmit={handleSendSingleInvite}
                    onSubmitCapture={() => {
                      if (inviteAttachmentRef.current?.validity.customError) setInviteExtrasOpen(true);
                    }}
                    className="invitation-sheet max-w-2xl space-y-4"
                  >
                    {inviteDraft.notice(undefined, resetInviteExtras)}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="Exhibiting company">
                        <Input
                          id="inv-comp" data-create=""
                          required
                          minLength={2}
                          list="inv-company-options"
                          autoComplete="organization"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="Search or enter a company"
                          className={INVITE_FIELD_CLASS}
                        />
                      </FormField>
                      <datalist id="inv-company-options">
                        {companyLookup.map((name) => <option key={name} value={name} />)}
                      </datalist>
                      <FormField label="Contact name">
                        <Input
                          id="inv-cname"
                          required
                          autoComplete="name"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Amina K."
                          className={INVITE_FIELD_CLASS}
                        />
                      </FormField>
                      <FormField label="Business email" hint="Use the address the exhibitor signs in with.">
                        <Input
                          id="inv-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="amina@example.com"
                          className={INVITE_FIELD_CLASS}
                        />
                      </FormField>
                      <FormField label="Stand number" hint="Optional. Leave blank if the stand has not been assigned.">
                        <Input
                          id="inv-stand"
                          value={standNumber}
                          onChange={(e) => setStandNumber(e.target.value)}
                          placeholder="Stand B12"
                          className={INVITE_FIELD_CLASS}
                        />
                      </FormField>
                      <FormField label="Hall">
                        <select
                          id="inv-hall"
                          required
                          value={hall}
                          onChange={(e) => setHall(e.target.value)}
                          className={`${INVITE_FIELD_CLASS} cursor-pointer`}
                        >
                          <option value="">Select a hall</option>
                          {INVITE_HALLS.map((name) => <option key={name} value={name}>{name}</option>)}
                        </select>
                      </FormField>
                      <FormField label="Event date">
                        <Input
                          id="inv-date"
                          type="date"
                          required
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                          className={INVITE_FIELD_CLASS}
                        />
                      </FormField>
                      <FormField label="Stand fee (USD)" hint="Enter the fee in USD. The review total shows in the summary.">
                        <Input
                          id="inv-fee"
                          required
                          inputMode="decimal"
                          autoComplete="off"
                          pattern="\d{1,9}(\.\d{1,2})?"
                          title="Enter a positive amount or zero with up to two decimals."
                          value={standFee}
                          onChange={(e) => setStandFee(e.target.value)}
                          placeholder="0.00"
                          className={INVITE_FIELD_CLASS}
                        />
                      </FormField>
                      <fieldset className="invite-type col-span-full min-w-0">
                        <legend className="mb-2 text-sm font-medium text-foreground">Invitation type</legend>
                        <div className="flex flex-wrap gap-2">
                          {(['Exhibitor', 'Co-exhibitor'] as const).map((kind) => (
                            <label
                              key={kind}
                              className="invite-choice inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground"
                            >
                              <input
                                type="radio"
                                name="invite-type"
                                value={kind}
                                checked={invitationType === kind}
                                onChange={() => setInvitationType(kind)}
                                className="size-4"
                              />
                              {kind}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <label
                        htmlFor="inv-reminder"
                        className="col-span-full inline-flex w-fit min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-foreground"
                      >
                        <input
                          id="inv-reminder"
                          name="invite-reminder"
                          type="checkbox"
                          checked={reminder}
                          onChange={(e) => setReminder(e.target.checked)}
                          className="size-4 rounded border-border"
                        />
                        Include a reminder
                      </label>
                      <details
                        id="inv-extra"
                        className="invite-extra col-span-full"
                        open={inviteExtrasOpen}
                        onToggle={(e) => setInviteExtrasOpen(e.currentTarget.open)}
                      >
                        <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-medium text-foreground">
                          <span>Message &amp; attachment <span className="font-normal text-muted-foreground">(optional)</span></span>
                          <ChevronDown className="invite-chevron size-4 shrink-0" aria-hidden="true" />
                        </summary>
                        <div className="mt-4 grid grid-cols-1 gap-4">
                          <FormField label={`Message (optional) — ${notes.length}/240`}>
                            <Textarea
                              id="inv-notes"
                              rows={2}
                              maxLength={240}
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Arrival instructions or a note for the exhibitor."
                              className={INVITE_FIELD_CLASS}
                            />
                          </FormField>
                          <div className="space-y-2">
                            <label htmlFor="inv-attachment" className="block text-sm font-medium text-foreground">
                              Attachment (optional PDF up to 5 MB)
                            </label>
                            <input
                              ref={inviteAttachmentRef}
                              id="inv-attachment"
                              type="file"
                              accept=".pdf,application/pdf"
                              aria-invalid={inviteAttachmentProblem ? true : undefined}
                              aria-describedby={inviteAttachmentProblem ? 'inv-attachment-problem' : 'inv-attachment-hint'}
                              onChange={handleInviteAttachment}
                              className="block w-full min-h-11 cursor-pointer rounded-lg border border-border bg-background px-4 py-2 text-sm text-muted-foreground file:mr-4 file:rounded-full file:border-0 file:bg-secondary file:px-4 file:py-2 file:text-sm file:font-medium file:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                            {inviteAttachmentProblem ? (
                              <p id="inv-attachment-problem" role="alert" className="text-sm text-danger">{inviteAttachmentProblem}</p>
                            ) : (
                              <p id="inv-attachment-hint" className="text-sm text-muted-foreground">The file stays on this device; only its name is recorded with the invitation.</p>
                            )}
                          </div>
                          {inviteAttachment && (
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {dashboardDesign !== 'current' && (
                                <span className="inline-flex min-w-0 items-center gap-2 text-sm text-foreground">
                                  <FileText className="size-4 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{inviteAttachment}</span>
                                </span>
                              )}
                              <Button type="button" variant="ghost" size="sm" onClick={removeInviteAttachment}>
                                Remove attachment
                              </Button>
                            </div>
                          )}
                        </div>
                      </details>
                    </div>
                    <div className="invite-summary flex justify-end">
                      {dashboardDesign==='current' && <>
                        <span className="invite-kind">{invitationType}</span>
                        <strong>Invitation summary</strong>
                        <p>{selectedEx?.name}</p>
                        <strong>{companyName.trim() || 'Company pending'}</strong>
                        <p>{[contactName.trim(),contactEmail.trim()].filter(Boolean).join(' · ') || 'Contact details pending'}</p>
                        <p>{[hall || 'Hall pending', eventDate ? formatDate(eventDate) : 'Date pending', standNumber.trim() ? 'Stand '+standNumber.trim() : 'Stand TBD'].join(' · ')}</p>
                        <div className="invite-total">
                          <span>USD review total</span>
                          <strong>{standFeeAmount === null ? '-' : formatMoney(standFeeAmount, 'USD', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</strong>
                        </div>
                        <p>{reminder ? 'Reminder on' : 'No reminder'}</p>
                        {notes.trim() && <p className="invite-notes">{notes.trim()}</p>}
                        {inviteAttachment && <span className="invite-file"><FileText className="size-4 shrink-0" aria-hidden="true" />{inviteAttachment}</span>}
                      </>}
                      <Button type="submit" disabled={loading} loading={sending} variant="primary" size="sm">
                        <Mail className="w-3.5 h-3.5" />
                        Record invitation
                      </Button>
                    </div>
                  </ValidatedForm>
                )}
              </SurfaceCard>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <SurfaceCard className={invitations.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}>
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
                          const isInspected = inspectedInv?.id === inv.id;
                          return (
                            <MovingRow as="tr" key={inv.id}>
                              <tr
                                role="row"
                                onClick={() => setInspectedInvId(inv.id)}
                                className={`h-[46px] cursor-pointer transition-colors ${isInspected ? 'bg-secondary/40' : 'hover:bg-secondary/20'}`}
                              >
                                <td role="cell" data-field="Company" className="py-2 pr-4">
                                  <div className="font-medium text-foreground">{inv.companyName}</div>
                                  <div className="text-sm text-subtle">{inv.contactEmail}</div>
                                  {inv.status==='sent'&&profile?.role==='organiser'&&<InviteLink id={inv.id}/>}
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
                                <td role="cell" data-field="Action" className="py-2 pl-4 text-right" onClick={(e) => e.stopPropagation()}>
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
                                          Remind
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

              {invitations.length > 0 && (
                <div className="lg:col-span-5 lg:sticky lg:top-6">
                  <SurfaceCard className="space-y-4">
                    {inspectedInv ? (
                      <>
                        <div className="flex items-start justify-between gap-2 pb-4 border-b border-border/60">
                          <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-lg font-semibold text-foreground truncate">
                                {inspectedInv.companyName}
                              </h3>
                              <SemanticStatus {...invitationStatuses[inspectedInv.status]} />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {inspectedInv.contactName || 'Primary contact'} · {inspectedInv.contactEmail}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              aria-label="Previous invitation"
                              disabled={inspectedInvIndex <= 0}
                              onClick={() => setInspectedInvId(invitations[inspectedInvIndex - 1]?.id || null)}
                            >
                              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              aria-label="Next invitation"
                              disabled={inspectedInvIndex >= invitations.length - 1}
                              onClick={() => setInspectedInvId(invitations[inspectedInvIndex + 1]?.id || null)}
                            >
                              <ChevronRight className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                            <div className="text-xs text-muted-foreground">Stand</div>
                            <div className="font-mono font-semibold text-foreground">
                              {inspectedInv.standNumber || 'TBD'}
                            </div>
                          </div>
                          <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                            <div className="text-xs text-muted-foreground">Messages logged</div>
                            <div className="font-mono font-semibold text-foreground tabular-nums">
                              {formatNumber(inspectedInv.sentCount)}
                            </div>
                          </div>
                        </div>

                        {isInvitationOverdue(inspectedInv, nowMs) && (
                          <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
                            Waiting {invitationAgeDays(inspectedInv, nowMs)} days for activation (SLA target: {INVITATION_SLA_DAYS} days).
                          </div>
                        )}

                        {inspectedInv.status === 'sent' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              loading={remindingId === inspectedInv.id}
                              disabled={Boolean(remindingId) || Boolean(revokingId) || inspectedInv.sentCount >= 100}
                              onClick={() => void logReminder(inspectedInv)}
                            >
                              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                              Log follow-up reminder
                            </Button>
                            {confirmRevokeInvId === inspectedInv.id ? (
                              <div role="alert" className="w-full flex flex-col gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3">
                                <span className="text-sm font-medium text-danger">
                                  Revoke invitation for {inspectedInv.companyName}?
                                </span>
                                <div className="flex justify-end gap-2">
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={revokingId === inspectedInv.id}
                                    onClick={() => setConfirmRevokeInvId(null)}
                                  >
                                    Keep
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    loading={revokingId === inspectedInv.id}
                                    onClick={() => void handleRevokeInvitation(inspectedInv)}
                                  >
                                    Confirm revoke
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={Boolean(remindingId) || Boolean(revokingId)}
                                onClick={() => setConfirmRevokeInvId(inspectedInv.id)}
                              >
                                <Ban className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
                                Revoke invite
                              </Button>
                            )}
                          </div>
                        )}

                        <div className="space-y-2 pt-2 border-t border-border/60">
                          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Invitation audit trail
                          </div>
                          {inspectedInvAudit.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Reminders and status updates for {inspectedInv.companyName} appear here.
                            </p>
                          ) : (
                            <div className="space-y-2 text-xs">
                              {inspectedInvAudit.map((entry) => (
                                <div key={entry.id} className="flex items-center justify-between gap-2">
                                  <span className="text-foreground truncate">
                                    <span className="font-medium">{entry.action}</span> · {entry.actor}
                                  </span>
                                  <span className="text-muted-foreground tabular-nums shrink-0">
                                    {formatRelative(entry.at)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <EmptyState
                        icon={<Mail className="w-6 h-6" aria-hidden="true" />}
                        title="Select an invitation"
                        description="Click any invitation row to inspect SLA status, log a reminder, or review its audit trail."
                      />
                    )}
                  </SurfaceCard>
                </div>
              )}
            </div>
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
                subtitle={`Standard batches of 50 licences ($5,000 gross · 80% ${getTenantProfile().name} / 20% Organiser).`}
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
                    <span className="text-muted-foreground">{getTenantProfile().name} payable (80%)</span>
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
                      <th role="columnheader" scope="col" className="py-2 pl-4 text-right">{getTenantProfile().name} Payable</th>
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
                            <td role="cell" data-field={`${getTenantProfile().name} Payable`} className="py-2 pl-4 text-right font-mono font-semibold text-foreground tabular-nums">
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
                <span className="text-sm font-mono text-background">{getTenantProfile().name}</span>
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
                    {formatDate(selectedEx.startDate)} · Powered by {getTenantProfile().name}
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
                {!annBody&&announcementTargetEx&&profile?.role==='organiser'&&<SavedPlan key={announcementTargetEx.id} event={announcementTargetEx.id} apply={setAnnBody}/>}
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <SurfaceCard className="lg:col-span-7 space-y-4">
              <CardHeader
                title="Published announcements"
                subtitle="Displayed inside every linked exhibitor workspace."
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-0 flex-1 sm:min-w-48">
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

              <SegmentedTabs
                value={announcementPinFilter}
                onChange={(val) => setAnnouncementPinFilter(val as 'all' | 'pinned' | 'selected')}
                options={[
                  { value: 'all', label: `All (${formatNumber(all_announcements.length)})` },
                  { value: 'pinned', label: `Pinned (${formatNumber(pinnedAnnouncementsCount)})` },
                  {
                    value: 'selected',
                    label: `Current show (${formatNumber(currentId ? announcementCountByExhibition.get(currentId) ?? 0 : 0)})`,
                  },
                ]}
              />

              {filteredAnnouncements.length === 0 ? (
                <EmptyState
                  icon={<Megaphone className="w-6 h-6" aria-hidden="true" />}
                  title={
                    announcementQuery
                      ? 'No matching announcements'
                      : announcementPinFilter === 'pinned'
                      ? 'No pinned announcements'
                      : announcementExFilter !== 'all' || announcementPinFilter === 'selected'
                      ? 'No announcements for this exhibition'
                      : 'No announcements published'
                  }
                  description={
                    announcementQuery
                      ? `No announcements match “${announcementSearch.trim()}”.`
                      : announcementPinFilter === 'pinned'
                      ? 'Pin critical build-up rules or deadlines to keep them highlighted at the top.'
                      : announcementExFilter !== 'all' || announcementPinFilter === 'selected'
                      ? 'Switch back to All exhibitions to view announcements from other events.'
                      : 'Post logistics or deadline updates for exhibitors.'
                  }
                  action={
                    announcementQuery || announcementExFilter !== 'all' || announcementPinFilter !== 'all' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {announcementQuery && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setAnnouncementSearch('')}
                          >
                            Clear search
                          </Button>
                        )}
                        {(announcementExFilter !== 'all' || announcementPinFilter !== 'all') && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setAnnouncementExFilter('all');
                              setAnnouncementPinFilter('all');
                            }}
                          >
                            Show all announcements
                          </Button>
                        )}
                      </div>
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
                    const isInspected = inspectedAnn?.id === a.id;
                    const isBusy = announcementBusyId === a.id;
                    const canManage = isSuperAdmin || a.organiserUid === user?.uid;
                    const exName = exhibitionNameById.get(a.exhibitionId) || 'Exhibition update';
                    return (
                      <MovingRow as="div" key={a.id}>
                        <div
                          id={`announcement-${a.id}`}
                          className={`py-4 px-2 -mx-2 rounded-xl transition-colors ${
                            isHighlighted
                              ? 'bg-secondary/50 ring-2 ring-foreground/30'
                              : isInspected
                              ? 'bg-secondary/40 ring-1 ring-inset ring-foreground/15'
                              : ''
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <button
                              type="button"
                              aria-pressed={isInspected}
                              onClick={() => {
                                if (hasUnsavedAnnEdit && editingAnnId !== a.id) {
                                  setConfirmDiscardAnnEdit(true);
                                  return;
                                }
                                setInspectedAnnId(a.id);
                                setConfirmDeleteAnnId(null);
                                setConfirmBroadcastAnnId(null);
                              }}
                              className="min-w-0 flex-1 text-left space-y-2 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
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
                              <p className="text-sm text-muted-foreground line-clamp-2">{a.body}</p>
                            </button>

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
                                    <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  {a.pinned ? 'Unpin' : 'Pin'}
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
                              </div>
                            )}
                          </div>
                        </div>
                      </MovingRow>
                    );
                  })}
                </div>
              )}
            </SurfaceCard>

            <div className="lg:col-span-5 lg:sticky lg:top-6">
              <SurfaceCard className="space-y-4">
                {inspectedAnn ? (
                  editingAnnId === inspectedAnn.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveAnnouncementEdit(inspectedAnn);
                      }}
                      className="space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/60">
                        <span className="font-display text-base font-semibold text-foreground">
                          Edit announcement
                        </span>
                        <Badge
                          variant="secondary"
                          className="h-auto max-w-full border-border bg-secondary/80 text-foreground"
                        >
                          <CalendarDays aria-hidden="true" />
                          <span className="truncate">{inspectedAnnExName}</span>
                        </Badge>
                      </div>
                      <FormField label="Headline">
                        <Input
                          required
                          minLength={2}
                          maxLength={120}
                          value={editAnnTitle}
                          onChange={(e) => setEditAnnTitle(e.target.value)}
                          className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                        />
                      </FormField>
                      <FormField label="Message">
                        <Textarea
                          rows={4}
                          required
                          minLength={2}
                          maxLength={600}
                          value={editAnnBody}
                          onChange={(e) => setEditAnnBody(e.target.value)}
                          className="w-full p-4 rounded-lg border border-border bg-background text-sm"
                        />
                      </FormField>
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
                      {confirmDiscardAnnEdit && (
                        <div role="alert" className="rounded-xl border border-warning/40 bg-warning-soft p-3 space-y-2">
                          <span className="text-sm font-medium text-foreground block">
                            Discard unsaved edits to this announcement?
                          </span>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDiscardAnnEdit(false)}
                            >
                              Keep editing
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setEditingAnnId(null);
                                setConfirmDiscardAnnEdit(false);
                              }}
                            >
                              Discard changes
                            </Button>
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={announcementBusyId === inspectedAnn.id}
                          onClick={() => {
                            if (hasUnsavedAnnEdit) {
                              setConfirmDiscardAnnEdit(true);
                            } else {
                              setEditingAnnId(null);
                            }
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          loading={announcementBusyId === inspectedAnn.id}
                        >
                          Save changes
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2 pb-4 border-b border-border/60">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {inspectedAnn.pinned ? (
                              <Badge variant="outline" className="h-auto border-border bg-card text-foreground">
                                <Pin aria-hidden="true" />
                                <span>Pinned</span>
                              </Badge>
                            ) : (
                              <SemanticStatus tone="info" label="Published" />
                            )}
                            <Badge variant="secondary" className="h-auto border-border bg-secondary/80 text-foreground">
                              <CalendarDays aria-hidden="true" />
                              <span className="truncate">{inspectedAnnExName}</span>
                            </Badge>
                          </div>
                          <h3 className="font-display text-lg font-semibold text-foreground">
                            {inspectedAnn.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            aria-label="Previous announcement"
                            disabled={inspectedAnnIndex <= 0}
                            onClick={() => setInspectedAnnId(filteredAnnouncements[inspectedAnnIndex - 1]?.id || null)}
                          >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            aria-label="Next announcement"
                            disabled={inspectedAnnIndex >= filteredAnnouncements.length - 1}
                            onClick={() => setInspectedAnnId(filteredAnnouncements[inspectedAnnIndex + 1]?.id || null)}
                          >
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-border bg-background p-4">
                        <p className="text-sm text-foreground whitespace-pre-line leading-relaxed">
                          {inspectedAnn.body}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                        <span>
                          {formatPlural(inspectedAnnRecipients || 1, 'linked recipient')}
                        </span>
                        {asDate(inspectedAnn.createdAt) && (
                          <span>Posted {formatDate(asDate(inspectedAnn.createdAt)!)}</span>
                        )}
                      </div>

                      {(isSuperAdmin || inspectedAnn.organiserUid === user?.uid) && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={Boolean(broadcastingAnnId)}
                            onClick={() => {
                              setConfirmDeleteAnnId(null);
                              setConfirmBroadcastAnnId(
                                confirmBroadcastAnnId === inspectedAnn.id ? null : inspectedAnn.id
                              );
                            }}
                          >
                            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                            Broadcast alert
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={announcementBusyId === inspectedAnn.id}
                            onClick={() => void handleTogglePinAnnouncement(inspectedAnn)}
                          >
                            {inspectedAnn.pinned ? (
                              <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {inspectedAnn.pinned ? 'Unpin' : 'Pin'}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={announcementBusyId === inspectedAnn.id}
                            onClick={() => startEditingAnnouncement(inspectedAnn)}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={announcementBusyId === inspectedAnn.id}
                            onClick={() => {
                              setConfirmBroadcastAnnId(null);
                              setConfirmDeleteAnnId(
                                confirmDeleteAnnId === inspectedAnn.id ? null : inspectedAnn.id
                              );
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
                            Delete
                          </Button>
                        </div>
                      )}

                      {confirmBroadcastAnnId === inspectedAnn.id && (
                        <div
                          role="alert"
                          className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-warning-soft p-3"
                        >
                          <span className="text-sm font-medium text-foreground">
                            Send an urgent notification for “{inspectedAnn.title}” to {formatPlural(inspectedAnnRecipients || 1, 'recipient')}?
                          </span>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={broadcastingAnnId === inspectedAnn.id}
                              onClick={() => setConfirmBroadcastAnnId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              loading={broadcastingAnnId === inspectedAnn.id}
                              onClick={() => void handleBroadcastAnnouncementAlert(inspectedAnn)}
                            >
                              Confirm broadcast
                            </Button>
                          </div>
                        </div>
                      )}

                      {confirmDeleteAnnId === inspectedAnn.id && (
                        <div
                          role="alert"
                          className="flex flex-col gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3"
                        >
                          <span className="text-sm font-medium text-danger">
                            Delete this announcement? Exhibitors and partners will no longer see it.
                          </span>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={announcementBusyId === inspectedAnn.id}
                              onClick={() => setConfirmDeleteAnnId(null)}
                            >
                              Keep
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              loading={announcementBusyId === inspectedAnn.id}
                              onClick={() => void handleDeleteAnnouncement(inspectedAnn)}
                            >
                              Delete announcement
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  )
                ) : (
                  <EmptyState
                    icon={<Megaphone className="w-6 h-6" aria-hidden="true" />}
                    title="Select an announcement"
                    description="Choose an announcement on the left to inspect its full body, send an urgent alert, edit, or delete it."
                  />
                )}
              </SurfaceCard>
            </div>
          </div>

          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Operations & broadcast audit log"
              subtitle="Live trail of announcements, invites, compliance alerts, and updates made during this session."
              action={
                <div className="relative min-w-0 sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="text"
                    role="searchbox"
                    aria-label="Search operations audit log"
                    value={opsAuditQuery}
                    onChange={(e) => setOpsAuditQuery(e.target.value)}
                    placeholder="Filter activity…"
                    className="min-h-11 w-full bg-card pl-8 pr-8 text-sm"
                  />
                  {opsAuditQuery && (
                    <button
                      type="button"
                      aria-label="Clear audit search"
                      onClick={() => setOpsAuditQuery('')}
                      className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              }
            />
            {filteredAuditEntries.length === 0 ? (
              <EmptyState
                icon={<Clock className="w-6 h-6" aria-hidden="true" />}
                title={opsAuditQuery ? 'No matching audit entries' : 'No organiser activity logged yet'}
                description={
                  opsAuditQuery
                    ? `No audit events match “${opsAuditQuery.trim()}”.`
                    : 'Publishing announcements, sending invitations, issuing licence batches, or raising compliance alerts automatically records entries here.'
                }
                action={
                  opsAuditQuery ? (
                    <Button type="button" variant="secondary" size="sm" onClick={() => setOpsAuditQuery('')}>
                      Clear search
                    </Button>
                  ) : (
                    <Button type="button" variant="primary" size="sm" onClick={() => setShowAnnouncementForm(true)}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Publish announcement
                    </Button>
                  )
                }
              />
            ) : (
              <div className="divide-y divide-border/60 text-sm">
                {filteredAuditEntries.slice(0, 20).map((entry) => (
                  <div key={entry.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">{entry.action}</span>
                      <span className="text-muted-foreground"> · {entry.target}</span>
                      <span className="text-xs text-muted-foreground"> · {entry.actor}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground tabular-nums">
                      <Badge variant="outline" className="h-auto border-border bg-card text-muted-foreground">
                        {entry.category}
                      </Badge>
                      <span>{formatRelative(entry.at)}</span>
                    </div>
                  </div>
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
                      recordOrganiserEvent({
                        action: 'Analytics CSV exported',
                        target: selectedEx.name,
                        eventType: 'organiser_analytics_csv_exported',
                        category: 'reports',
                        description: `Exported non-PII CSV performance report for ${selectedEx.name}.`,
                        exhibitionId: selectedEx.id,
                        exhibitionName: selectedEx.name,
                        entityType: 'exhibition',
                        entityId: selectedEx.id,
                        route: 'organiser/analytics',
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
                      recordOrganiserEvent({
                        action: 'Performance report exported',
                        target: selectedEx.name,
                        eventType: 'organiser_analytics_html_exported',
                        category: 'reports',
                        description: `Downloaded aggregate HTML performance report for ${selectedEx.name}.`,
                        exhibitionId: selectedEx.id,
                        exhibitionName: selectedEx.name,
                        entityType: 'exhibition',
                        entityId: selectedEx.id,
                        route: 'organiser/analytics',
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
                    title="Stand visits · unique per stand"
                    heroValue={`${formatNumber(totalUniqueVisitors)}`}
                    comparisonText={`${formatNumber(totalQrScans)} QR scans · ${formatNumber(totalBookedMeetings)} appointments`}
                    peakLabel={topStands[0] ? `Top: Stand ${topStands[0].standNumber}` : 'Active stands'}
                    columns={[
                        { label: 'QR', count: totalQrScans },
                        { label: 'Bookings', count: totalBookedMeetings },
                        { label: 'Visits', count: totalUniqueVisitors },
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
