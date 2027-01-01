import {dashboardDesign} from '../design-system/rollout'
import {WorkspaceOverview} from '../components/WorkspaceOverview'
import {useDashboardReady} from '../pages/onboarding/workspaceEntry'
import { getTenantProfile, tenantSlug } from '../tenant/tenantProfile'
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
import React, { useEffect, useMemo, useState } from 'react';
import {
  Hammer,
  Send,
  Save,
  Receipt,
  ArrowRight,
  Plus,
  Search,
  X,
  Columns2,
  Check,
  Download,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { useAuth } from '../firebase/authContext';
import { Checkbox } from '@/components/ui/checkbox';
import {
  bulkUpdateProjectStages,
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
  subscribeCommissionsForPartner,
  subscribeOpenStandBriefsForPartners,
  subscribeProjectsForPartner,
  subscribeQuotationsForPartner,
  updateProjectStage,
  upsertPartnerProfile,
} from '../firebase/phase3Service';
import type { NotificationTarget, SyncedAnnouncement } from '../hooks/useSyncedNotifications';
import { AnnouncementsInbox } from './AnnouncementsInbox';
import {
  Button,
  CardHeader,
  SegmentedTabs,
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

function exportPartnerRowsCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const content = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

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
  availableExhibitions?: { id: string; name: string; status?: string; startDate?: string; endDate?: string }[];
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
  const verifiedAccount = isSuperAdmin || isDemoMode || (profile?.role==='partner' && profile.verificationStatus==='verified');
  const setupUrl='/onboarding?setup=partner'+(new URLSearchParams(location.search).get('salesLocal')==='buyer'?'&salesLocal=buyer':'');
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

  // Enquiries / briefs filtering & side-by-side comparison state
  const [briefSearch, setBriefSearch] = useState('');
  const [briefStatusFilter, setBriefStatusFilter] = useState<'All' | 'Needs quote' | 'Quoted'>('All');
  const [compareBriefIds, setCompareBriefIds] = useState<string[]>([]);
  const [showBriefComparison, setShowBriefComparison] = useState(false);
  const [confirmRevisionSubmit, setConfirmRevisionSubmit] = useState(false);

  // Quotations comparison & selection state
  const [selectedQuoteIds, setSelectedQuoteIds] = useState<string[]>([]);
  const [showQuoteComparison, setShowQuoteComparison] = useState(false);

  // Projects filtering, bulk action, and inline confirmation state
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStageFilter, setProjectStageFilter] = useState<'All' | 'Active' | 'Completed'>('All');
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [bulkTargetStage, setBulkTargetStage] = useState<ProjectStage>('Fabrication');
  const [confirmBulkProjects, setConfirmBulkProjects] = useState(false);
  const [bulkUpdatingProjects, setBulkUpdatingProjects] = useState(false);
  const [inspectedProjectId, setInspectedProjectId] = useState<string | null>(null);
  const [pendingStageConfirm, setPendingStageConfirm] = useState<{
    projectId: string;
    stage: ProjectStage;
  } | null>(null);

  // Commissions bulk selection & quick filter presets
  const [commissionStatusFilter, setCommissionStatusFilter] = useState<'All' | 'Open' | 'Paid'>('All');
  const [selectedCommissionIds, setSelectedCommissionIds] = useState<string[]>([]);

  const [loadError,setLoadError] = useState('')
  useDashboardReady(loading,loadError)
  const loadData = async () => {
    if (!user) return;
    setLoadError('')
    setLoading(true);
    try {
      const [partnerList, openBriefs, myQuotes, myProjs, myComms] = await Promise.all([
        listMyPartnerProfiles(user.uid),
        verifiedAccount ? listOpenStandBriefsForPartners() : Promise.resolve([]),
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
  }, [user?.uid, refreshNonce, isServiceQuotesTab,verifiedAccount]);

  useEffect(() => {
    if (!user?.uid || isServiceQuotesTab) return;
    const unsubBriefs = verifiedAccount ? subscribeOpenStandBriefsForPartners({onData:setBriefs}) : ()=>{};
    const unsubQuotes = subscribeQuotationsForPartner({
      partnerUid: user.uid,
      onData: setQuotations,
    });
    const unsubProjects = subscribeProjectsForPartner({
      partnerUid: user.uid,
      onData: setProjects,
    });
    const unsubCommissions = subscribeCommissionsForPartner({
      partnerUid: user.uid,
      onData: setCommissions,
    });
    return () => {
      unsubBriefs();
      unsubQuotes();
      unsubProjects();
      unsubCommissions();
    };
  }, [user?.uid, isServiceQuotesTab,verifiedAccount]);

  useEffect(() => {
    setConfirmRevisionSubmit(false);
  }, [selectedBrief?.id]);

  useSearchSource(()=>[...quotations.map(q=>({label:"Quotes · "+q.scopeSummary+" · "+q.status,run:()=>onTabChange("quotations")})), ...briefs.map(b=>({label:'Stand brief · '+b.companyName+' · '+b.exhibitionName,run:()=>{
    setSelectedBrief(b); onTabChange('enquiries')
  }}))])

  const canExportTab = !!user && !loading && !loadError &&
    (activeTab === 'enquiries' || activeTab === 'quotations' || activeTab === 'projects' || activeTab === 'commissions');
  useExportSource(() => {
    if (!canExportTab || !user) return null;
    const ownedProjects = projects.filter(project => project.partnerUid === user.uid);
    const ownedCommissions = commissions.filter(commission => commission.partnerUid === user.uid);
    const partnerLabel = myPartners[0]?.companyName || profile?.organisationName || 'Service Partner';

    if (activeTab === 'enquiries') {
      return {
        title: `Stand Construction Briefs — ${partnerLabel}`,
        subtitle: formatPlural(briefs.length, 'open brief'),
        filename: `${tenantSlug()}-partner-briefs`,
        summary: [
          { label: 'Open briefs', value: formatNumber(briefs.length) },
          { label: 'Quoted by you', value: formatNumber(quotations.length) },
        ],
        columns: ['Exhibitor', 'Exhibition', 'Dimensions', 'Budget range', 'Preferences', 'Status'],
        rows: briefs.map((b) => [
          b.companyName,
          b.exhibitionName,
          b.standDimensions,
          b.budgetRange,
          b.designPreferences,
          b.status,
        ]),
      };
    }

    if (activeTab === 'quotations') {
      return {
        title: `Stand Quotations — ${partnerLabel}`,
        subtitle: formatPlural(quotations.length, 'quotation'),
        filename: `${tenantSlug()}-partner-quotations`,
        summary: [
          { label: 'Total quotes', value: formatNumber(quotations.length) },
          { label: 'Accepted', value: formatNumber(quotations.filter((q) => q.status === 'Accepted').length) },
          { label: 'Total quoted value', value: formatMoney(quotations.reduce((s, q) => s + q.amount, 0)) },
        ],
        columns: ['Exhibitor', 'Exhibition', 'Amount', 'Builder net (90%)', 'Turnaround (days)', 'Status', 'Scope'],
        rows: quotations.map((q) => {
          const brief = briefs.find((b) => b.id === q.briefId);
          return [
            brief?.companyName ?? q.partnerName,
            brief?.exhibitionName ?? '',
            q.amount,
            Math.round(q.amount * 0.9),
            q.deliveryDays,
            q.status,
            q.scopeSummary,
          ];
        }),
      };
    }

    if (activeTab === 'projects') {
      return {
        title: `Stand Delivery Projects — ${partnerLabel}`,
        subtitle: formatPlural(ownedProjects.length, 'project'),
        filename: `${tenantSlug()}-partner-projects`,
        summary: [
          { label: 'Projects', value: formatNumber(ownedProjects.length) },
          { label: 'Contract value', value: formatMoney(ownedProjects.reduce((s, p) => s + p.contractValue, 0)) },
          { label: 'Net proceeds', value: formatMoney(ownedProjects.reduce((s, p) => s + p.builderNetProceeds, 0)) },
        ],
        columns: ['Exhibition', 'Exhibitor', 'Contract value', `${getTenantProfile().name} commission`, 'Net proceeds', 'Stage'],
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
      filename: `${tenantSlug()}-partner-commissions`,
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

  const filteredBriefs = useMemo(() => {
    const q = briefSearch.trim().toLowerCase();
    return briefs.filter((b) => {
      const hasQuote = activePartner
        ? quotations.some((qt) => qt.briefId === b.id && qt.partnerId === activePartner.id)
        : false;
      if (briefStatusFilter === 'Needs quote' && hasQuote) return false;
      if (briefStatusFilter === 'Quoted' && !hasQuote) return false;
      if (!q) return true;
      return (
        b.companyName.toLowerCase().includes(q) ||
        b.exhibitionName.toLowerCase().includes(q) ||
        b.standDimensions.toLowerCase().includes(q) ||
        b.designPreferences.toLowerCase().includes(q)
      );
    });
  }, [briefs, quotations, activePartner, briefSearch, briefStatusFilter]);

  const comparedBriefs = useMemo(
    () => briefs.filter((b) => compareBriefIds.includes(b.id)).slice(0, 3),
    [briefs, compareBriefIds]
  );

  const comparedQuotes = useMemo(
    () => quotations.filter((q) => selectedQuoteIds.includes(q.id)).slice(0, 3),
    [quotations, selectedQuoteIds]
  );
  const minComparedAmount = useMemo(
    () => (comparedQuotes.length > 1 ? Math.min(...comparedQuotes.map((q) => q.amount)) : null),
    [comparedQuotes]
  );
  const minComparedDays = useMemo(
    () => (comparedQuotes.length > 1 ? Math.min(...comparedQuotes.map((q) => q.deliveryDays)) : null),
    [comparedQuotes]
  );

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return [...projects]
      .filter((p) => {
        if (projectStageFilter === 'Active' && p.stage === 'Completed') return false;
        if (projectStageFilter === 'Completed' && p.stage !== 'Completed') return false;
        if (!q) return true;
        return (
          p.exhibitorCompany.toLowerCase().includes(q) ||
          p.exhibitionName.toLowerCase().includes(q) ||
          p.stage.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(a.stage === 'Completed') - Number(b.stage === 'Completed'));
  }, [projects, projectSearch, projectStageFilter]);

  const filteredCommissions = useMemo(() => {
    return commissions.filter((c) => {
      if (commissionStatusFilter === 'Open') return c.paymentStatus !== 'Paid';
      if (commissionStatusFilter === 'Paid') return c.paymentStatus === 'Paid';
      return true;
    });
  }, [commissions, commissionStatusFilter]);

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

  const isVerifiedPartner = verifiedAccount;
  if(!isSuperAdmin && !isDemoMode && (
    (!verifiedAccount && ['overview','enquiries','quotations'].includes(activeTab)) ||
    (!loading && !activePartner && ['overview','enquiries','quotations','profile'].includes(activeTab))
  )){
    return <section className="space-y-6">
      <DashboardHeader title={activeTab==='profile'?'Business profile':'Partner workspace'} purpose="Manage your business, portfolio and verification." context={profile?.organisationName}>
        <Button onClick={()=>location.assign(setupUrl)}>Manage business profile</Button>
      </DashboardHeader>
      <SurfaceCard className="space-y-4">
        <h2 className="text-xl font-semibold">{verifiedAccount?'Service requests':profile?.verificationStatus==='rejected'?'Verification rejected':'Verification required'}</h2>
        <p>{verifiedAccount?'Review requests for your published services.':'Review your business details and verification status. Restricted requests remain locked until approval.'}</p>
        {verifiedAccount&&<Button onClick={()=>onTabChange('service_quotes')}>View service requests</Button>}
      </SurfaceCard>
    </section>
  }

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
    if (existingQuotation && !confirmRevisionSubmit) {
      setConfirmRevisionSubmit(true);
      return;
    }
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
      setConfirmRevisionSubmit(false);
      toast.success(existingQuotation ? 'Quotation revised' : 'Quotation submitted', { duration: 3000 });
      await loadData();
      closeQuotation();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSavingQuotation(false);
    }
  };

  const applySingleProjectStage = async (project: StandProject, stage: ProjectStage) => {
    if (busyId || project.stage === stage) return;
    setBusyId(project.id);
    try {
      await updateProjectStage({
        project,
        stage,
        actorUid: user.uid,
        actorName: user.displayName || project.partnerName,
      });
      setProjects((current) =>
        current.map((item) => (item.id === project.id ? { ...item, stage } : item))
      );
      setPendingStageConfirm(null);
      notify.success('Project stage updated', `${project.exhibitorCompany} → ${stage}`);
    } catch (err) {
      notify.error(getErrorMessage(err));
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkStageApply = async () => {
    const targets = projects.filter((p) => selectedProjectIds.includes(p.id));
    if (targets.length === 0 || bulkUpdatingProjects) return;
    setBulkUpdatingProjects(true);
    try {
      const result = await bulkUpdateProjectStages({
        projects: targets,
        stage: bulkTargetStage,
        actorUid: user.uid,
        actorName: user.displayName || activePartner?.companyName || 'Stand Builder',
      });
      setProjects((current) =>
        current.map((item) =>
          selectedProjectIds.includes(item.id) ? { ...item, stage: bulkTargetStage } : item
        )
      );
      setConfirmBulkProjects(false);
      setSelectedProjectIds([]);
      notify.success(
        `Updated ${formatPlural(result.updatedCount, 'project')} to ${bulkTargetStage}`,
        result.skippedCount > 0 ? `${formatNumber(result.skippedCount)} already at ${bulkTargetStage}` : undefined
      );
    } catch (err) {
      notify.error(getErrorMessage(err));
      await loadData();
    } finally {
      setBulkUpdatingProjects(false);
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
  const unquotedBriefs = briefs.filter(
    (b) => !activePartner || !quotations.some((q) => q.briefId === b.id && q.partnerId === activePartner.id)
  );
  const unquotedBriefsCount = unquotedBriefs.length;
  const today = new Date().toISOString().slice(0,10);
  const exhibitionPhase = (ex:{status?:string;startDate?:string;endDate?:string}):'Prepare'|'Live'|'Results'|undefined=>{
    if(!ex.status&&!ex.startDate&&!ex.endDate)return undefined;
    if(ex.status==='Cancelled')return undefined;
    if(ex.status==='Live'||(ex.startDate&&ex.endDate&&today>=ex.startDate&&today<=ex.endDate))return 'Live';
    if(['Reporting','Closed','Archived'].includes(ex.status??'')||(ex.endDate&&today>ex.endDate))return 'Results';
    if(ex.status||ex.startDate)return 'Prepare';
    return undefined;
  };
  const phaseById = new Map<string,'Prepare'|'Live'|'Results'>();
  const phaseByName = new Map<string,'Prepare'|'Live'|'Results'|''>();
  for(const ex of availableExhibitions){
    const phase=exhibitionPhase(ex);
    if(!phase)continue;
    phaseById.set(ex.id,phase);
    const name=ex.name.trim().toLowerCase();
    // Never derive a phase from an ambiguous edition name.
    phaseByName.set(name,phaseByName.has(name)&&phaseByName.get(name)!==phase?'':phase);
  }
  const projectPhase=(project:StandProject)=>project.exhibitionId
    ? phaseById.get(project.exhibitionId)
    : phaseByName.get(project.exhibitionName.trim().toLowerCase())||undefined;
  const commissionPhase=(commission:Commission)=>commission.exhibitionId
    ? phaseById.get(commission.exhibitionId)
    : phaseByName.get(commission.exhibitionName.trim().toLowerCase())||undefined;
  const liveActiveBuilds=projects.filter(project=>project.stage!=='Completed'&&projectPhase(project)==='Live').length;
  const prepareUnquotedBriefs=unquotedBriefs.filter(brief=>phaseById.get(brief.exhibitionId)==='Prepare').length;
  const resultsOpenCommissions=commissions.filter(commission=>commission.paymentStatus!=='Paid'&&commissionPhase(commission)==='Results').length;
  const revised = quotations.filter(q=>q.status==='Revised').length
  const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(label=>({label,count:0}))
  for (const quote of quotations) {
    const date = asDate(quote.createdAt)
    if (date) weekdays[date.getUTCDay()].count++
  }
  const peak = Math.max(...weekdays.map(day=>day.count))
  const undated = quotations.length - weekdays.reduce((sum,day)=>sum+day.count,0)
  const totalContractValue = projects.reduce((s, p) => s + p.contractValue, 0);
  const showProjects=(stage:typeof projectStageFilter)=>{
    setProjectStageFilter(stage)
    setProjectSearch('')
    onTabChange('projects')
  }
  const showCommissions=(filter:typeof commissionStatusFilter)=>{
    setCommissionStatusFilter(filter)
    setSelectedCommissionIds([])
    onTabChange('commissions')
  }
  const priorityPhase=dashboardDesign!=='current'?undefined:liveActiveBuilds>0?'Live':prepareUnquotedBriefs>0?'Prepare':resultsOpenCommissions>0?'Results':undefined;
  const priority=dashboardDesign==='current'&&liveActiveBuilds>0
    ? {name:'Active projects',open:()=>showProjects('Active')}
    : dashboardDesign==='current'&&prepareUnquotedBriefs>0
      ? {name:'Review briefs',open:()=>{setBriefStatusFilter('Needs quote');onTabChange('enquiries')}}
      : dashboardDesign==='current'&&resultsOpenCommissions>0
        ? {name:'Review settlements',open:()=>showCommissions('Open')}
        : dashboardDesign==='current'&&activeBuilds>0
          ? {name:'Active projects',open:()=>showProjects('Active')}
          : dashboardDesign==='current'&&openCommissions>0
            ? {name:'Review settlements',open:()=>showCommissions('Open')}
            : dashboardDesign==='current'&&unquotedBriefsCount>0
              ? {name:'Review briefs',open:()=>{setBriefStatusFilter('Needs quote');onTabChange('enquiries')}}
              : {name:'View quotations',open:()=>onTabChange('quotations')}
  const summary:React.ComponentProps<typeof WorkspaceOverview>['metrics']=[
    ['Quotes',quotations.length,()=>onTabChange('quotations')],
    ['Briefs',briefs.length,()=>onTabChange('enquiries')],
    ['Projects',projects.length,()=>showProjects('All')],
    ['Completed',projects.length-activeBuilds,()=>showProjects('Completed')],
    ['Active builds',activeBuilds,()=>showProjects('Active')],
    ['Unpaid invoices',openCommissions,()=>showCommissions('Open')],
    ['Paid invoices',commissions.length-openCommissions,()=>showCommissions('Paid')],
  ]
  const totalCommissionDue = commissions.reduce((s, c) => s + c.commissionAmount, 0);
  const netBuilderRevenue = projects.reduce((s, p) => s + p.builderNetProceeds, 0);

  const parseBriefBudgetTarget = (range: string): number | null => {
    const matches = range.replace(/,/g, '').match(/\d+/g);
    if (!matches || matches.length === 0) return null;
    const nums = matches.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n >= 100);
    if (nums.length === 0) return null;
    if (nums.length === 1) return nums[0];
    return Math.round((nums[0] + nums[nums.length - 1]) / 2);
  };

  const applyQuotePreset = (amount: number, days: number, scope: string) => {
    setQuoteAmount(String(amount));
    setQuoteDays(String(days));
    setQuoteScope(scope);
    setConfirmRevisionSubmit(false);
  };

  return (
    <div className="space-y-6">
      <DashboardHeader
        title={{ overview: 'Overview', enquiries: 'Stand briefs', quotations: 'Stand quotations', projects: 'Projects', commissions: 'Commissions', announcements: 'Announcements', profile: 'Profile' }[activeTab]}
        purpose={pagePurpose.partner[activeTab]}
        context={[activePartner?.companyName || profile?.organisationName || 'Service provider', priorityPhase ? priorityPhase + ' phase' : '', activePartner?.serviceLocations].filter(Boolean).join(' · ')}>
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
            <Button variant="primary" size="sm" onClick={priority.open}>
              {priority.name}
            </Button>
          )}
        </div>
      </DashboardHeader>

      {activeTab==='profile'&&!isDemoMode&&!isSuperAdmin&&<Button onClick={()=>location.assign(setupUrl)}>Manage business profile</Button>}
      {!activePartner && isDemoMode && activeTab !== 'profile' && (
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
        <WorkspaceOverview role="Partner" activity="Quotations" dates={quotations.map(q=>q.createdAt)}
          metrics={summary}>
        <StaggerGroup className="partner-overview grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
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
                    label: `${getTenantProfile().name} commission (10%)`,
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
              <div className="text-sm text-muted-foreground space-y-2">
                {activePartner && (
                  <div>
                    {formatPlural(activePartner.completedProjects ?? projects.filter(p=>p.stage==='Completed').length,'completed build')}
                    {activePartner.rating != null && ' · '+activePartner.rating.toFixed(1)+' rating'}
                  </div>
                )}
                {unquotedBriefsCount > 0 && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                    <span className="text-foreground font-medium">
                      {formatPlural(unquotedBriefsCount, 'open brief')} awaiting your quote
                    </span>
                    <Button size="sm" variant="secondary" onClick={() => {
                      setBriefStatusFilter('Needs quote');
                      onTabChange('enquiries');
                    }}>
                      Review
                    </Button>
                  </div>
                )}
              </div>
            </SurfaceCard>
          </div>
        </StaggerGroup>
        </WorkspaceOverview>
      ) : activeTab === 'enquiries' ? (
        <div className="space-y-6">
          {selectedBrief && (
            <SurfaceCard className="space-y-4">
              <CardHeader
                title={`${existingQuotation ? 'Revise quotation' : 'Quote'} for ${selectedBrief.companyName}`}
                subtitle={`${selectedBrief.exhibitionName} · ${selectedBrief.standDimensions} · Target ${selectedBrief.budgetRange}`}
                action={
                  <Button variant="ghost" size="sm" onClick={closeQuotation} disabled={savingQuotation}>
                    Close
                  </Button>
                }
              />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Side-by-side brief specification & current offer comparison */}
                <div className="lg:col-span-5 kapt-panel p-4 space-y-4 text-sm">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Exhibitor brief specs
                    </div>
                    <div className="mt-2 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Exhibitor</span>
                        <span className="font-semibold text-foreground">{selectedBrief.companyName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Exhibition</span>
                        <span className="font-medium text-foreground text-right">{selectedBrief.exhibitionName}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Stand dimensions</span>
                        <span className="font-mono text-foreground">{selectedBrief.standDimensions}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Target budget</span>
                        <span className="font-mono font-semibold text-foreground">{selectedBrief.budgetRange}</span>
                      </div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-border">
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Design &amp; AV requirements
                    </div>
                    <p className="mt-2 text-sm text-foreground leading-relaxed">
                      {selectedBrief.designPreferences}
                    </p>
                  </div>
                  {existingQuotation && (
                    <div className="pt-2 border-t border-border space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Current submitted offer
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Previous quote</span>
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          {formatMoney(existingQuotation.amount)} · {formatPlural(existingQuotation.deliveryDays, 'day')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Status</span>
                        <SemanticStatus
                          tone={existingQuotation.status === 'Accepted' ? 'success' : existingQuotation.status === 'Declined' ? 'neutral' : 'info'}
                          label={existingQuotation.status}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <ValidatedForm key={selectedBrief.id} data-reveal="" onSubmit={handleSubmitQuote} className="lg:col-span-7 space-y-4">
                  {standDraft.notice()}
                  {(() => {
                    const targetBudget = parseBriefBudgetTarget(selectedBrief.budgetRange);
                    return (
                      <div className="rounded-xl border border-border bg-secondary/40 p-3 space-y-2">
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Quick quote presets
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {targetBudget !== null && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={savingQuotation}
                              onClick={() =>
                                applyQuotePreset(
                                  targetBudget,
                                  14,
                                  `Turnkey ${selectedBrief.standDimensions} build aligned to brief specs (${selectedBrief.designPreferences.slice(0, 120)}), lighting, installation & teardown.`
                                )
                              }
                            >
                              Match target ({formatMoney(targetBudget)})
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={savingQuotation}
                            onClick={() =>
                              applyQuotePreset(
                                4800,
                                10,
                                'Economy modular framing, tension fabric graphics, standard lighting rig, installation & teardown.'
                              )
                            }
                          >
                            Economy ($4,800 · 10d)
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={savingQuotation}
                            onClick={() =>
                              applyQuotePreset(
                                8500,
                                14,
                                'Custom structural framing, backlit graphics, AV mount integration, lighting rig, installation & teardown.'
                              )
                            }
                          >
                            Standard ($8,500 · 14d)
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={savingQuotation}
                            onClick={() =>
                              applyQuotePreset(
                                16500,
                                21,
                                'Turnkey double-deck / flagship pavilion, LED wall integration, hospitality lounge, full logistics & teardown.'
                              )
                            }
                          >
                            Turnkey ($16,500 · 21d)
                          </Button>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="Contract amount (USD)" hint="Enter a whole USD amount from 100 to 5,000,000.">
                      <AmountInput
                        id="q-amt" disabled={savingQuotation}
                        type="number"
                        min={100} max={5000000}
                        step={1}
                        required
                        value={quoteAmount}
                        onChange={(e) => {
                          setQuoteAmount(e.target.value);
                          setConfirmRevisionSubmit(false);
                        }}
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
                        onChange={(e) => {
                          setQuoteDays(e.target.value);
                          setConfirmRevisionSubmit(false);
                        }}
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
                      onChange={(e) => {
                        setQuoteScope(e.target.value);
                        setConfirmRevisionSubmit(false);
                      }}
                      className="w-full p-4 rounded-lg border border-border bg-background text-sm"
                    />
                  </FormField>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 kapt-panel p-4 text-sm text-muted-foreground">
                    <div className="space-y-2">
                      <div>
                        Estimated builder net (90%):{' '}
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          {formatMoney(Math.round((Number(quoteAmount) || 0) * 0.9))}
                        </span>
                      </div>
                      <div className="text-xs text-subtle tabular-nums">
                        {getTenantProfile().name} commission (10%): {formatMoney(Math.round((Number(quoteAmount) || 0) * 0.1))}
                      </div>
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
                        {existingQuotation ? 'Review revision' : 'Submit quotation'}
                      </Button>
                    </div>
                  </div>
                  {existingQuotation && confirmRevisionSubmit && (
                    <div
                      role="alert"
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning bg-warning-soft p-4 text-sm"
                    >
                      <span className="font-medium text-foreground">
                        Replace your previous quote of {formatMoney(existingQuotation.amount)} with{' '}
                        {formatMoney(Number(quoteAmount) || 5000)} ({formatPlural(Number(quoteDays) || 14, 'day')})?
                        The exhibitor will be notified.
                      </span>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={savingQuotation}
                          onClick={() => setConfirmRevisionSubmit(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          loading={savingQuotation}
                        >
                          Confirm revision
                        </Button>
                      </div>
                    </div>
                  )}
                </ValidatedForm>
              </div>
            </SurfaceCard>
          )}

          {showBriefComparison && comparedBriefs.length >= 2 && (
            <SurfaceCard className="space-y-4">
              <CardHeader
                title={`Side-by-side brief comparison (${formatNumber(comparedBriefs.length)})`}
                subtitle="Compare dimensions, budget targets, and requirements side by side before submitting a quote."
                action={
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setShowBriefComparison(false)}>
                      Hide comparison
                    </Button>
                  </div>
                }
              />
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {comparedBriefs.map((b) => {
                  const existingQuote = activePartner
                    ? quotations.find((q) => q.briefId === b.id && q.partnerId === activePartner.id)
                    : undefined;
                  return (
                    <div key={b.id} className="rounded-xl border border-border bg-background p-4 flex flex-col justify-between gap-4">
                      <div className="space-y-2 text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-foreground">{b.companyName}</div>
                            <div className="text-xs text-muted-foreground">{b.exhibitionName}</div>
                          </div>
                          <SemanticStatus
                            tone={existingQuote ? 'info' : 'warning'}
                            label={existingQuote ? 'Quoted' : 'Open'}
                          />
                        </div>
                        <div className="pt-2 border-t border-border space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-subtle">Dimensions</span>
                            <span className="font-mono font-medium text-foreground">{b.standDimensions}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-subtle">Target budget</span>
                            <span className="font-mono font-semibold text-foreground">{b.budgetRange}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-subtle">Your quote</span>
                            <span className="font-mono text-foreground">
                              {existingQuote ? formatMoney(existingQuote.amount) : 'Not quoted yet'}
                            </span>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-border">
                          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Requirements
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{b.designPreferences}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setCompareBriefIds((ids) => ids.filter((id) => id !== b.id))}
                        >
                          Remove
                        </Button>
                        <Button
                          type="button"
                          variant={existingQuote ? 'secondary' : 'primary'}
                          size="sm"
                          disabled={!activePartner || !isVerifiedPartner || savingQuotation}
                          onClick={(event) => openQuotation(b, event.currentTarget)}
                        >
                          <Hammer className="w-3.5 h-3.5" />
                          {existingQuote ? 'Revise quote' : 'Quote brief'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          )}

          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Open & quoted stand construction briefs"
              subtitle="Review exhibitor dimensions and budget targets, compare up to 3 briefs side by side, and submit binding quotations."
            />
            {briefs.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-border/60">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                  <div className="relative min-w-0 flex-1 basis-48 max-w-sm">
                    <Search className="w-3.5 h-3.5 text-subtle absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <Input
                      value={briefSearch}
                      onChange={(e) => setBriefSearch(e.target.value)}
                      placeholder="Search exhibitor, show, or specs..."
                      aria-label="Search stand briefs"
                      className="h-9 pl-8 pr-8 w-full rounded-lg border border-border bg-background text-sm"
                    />
                    {briefSearch && (
                      <button
                        type="button"
                        aria-label="Clear brief search"
                        onClick={() => setBriefSearch('')}
                        className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <SegmentedTabs
                    value={briefStatusFilter}
                    onChange={setBriefStatusFilter}
                    ariaLabel="Filter stand briefs"
                    options={[
                      { value: 'All', label: `All (${formatNumber(briefs.length)})` },
                      { value: 'Needs quote', label: `Needs quote (${formatNumber(unquotedBriefsCount)})` },
                      { value: 'Quoted', label: 'Quoted' },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {unquotedBriefsCount >= 2 && compareBriefIds.length === 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const unquotedIds = briefs
                          .filter((b) => !activePartner || !quotations.some((q) => q.briefId === b.id && q.partnerId === activePartner.id))
                          .slice(0, 3)
                          .map((b) => b.id);
                        if (unquotedIds.length >= 2) {
                          setCompareBriefIds(unquotedIds);
                          setShowBriefComparison(true);
                        }
                      }}
                    >
                      <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Compare unquoted (up to 3)
                    </Button>
                  )}
                  {compareBriefIds.length > 0 && (
                    <>
                      <Button
                        type="button"
                        variant={showBriefComparison ? 'primary' : 'secondary'}
                        size="sm"
                        disabled={compareBriefIds.length < 2}
                        onClick={() => setShowBriefComparison((v) => !v)}
                      >
                        <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {showBriefComparison
                          ? 'Hide comparison'
                          : `Compare side by side (${formatNumber(compareBriefIds.length)}/3)`}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setCompareBriefIds([]);
                          setShowBriefComparison(false);
                        }}
                      >
                        Clear
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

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
            ) : filteredBriefs.length === 0 ? (
              <EmptyState
                icon={<Search className="w-6 h-6" aria-hidden="true" />}
                title="No matching stand briefs"
                description="Reset your brief search or filter to see all available stand construction requests."
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setBriefSearch('');
                      setBriefStatusFilter('All');
                    }}
                  >
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-border/60 text-sm">
                {filteredBriefs.map((b) => {
                  const existingQuote = activePartner
                    ? quotations.find((q) => q.briefId === b.id && q.partnerId === activePartner.id)
                    : undefined;
                  const isSelected = selectedBrief?.id === b.id;
                  const isCompared = compareBriefIds.includes(b.id);
                  return (
                    <MovingRow as="div" key={b.id}>
                      <div
                        className={`py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors duration-150 ${
                          isSelected ? 'bg-secondary border border-border -mx-4 px-4 rounded-xl' : 'border border-transparent'
                        }`}
                      >
                        <div className="flex items-start gap-4 min-w-0">
                          <label className="pt-1 flex items-center cursor-pointer" title="Select to compare side by side (up to 3)">
                            <Checkbox
                              checked={isCompared}
                              disabled={!isCompared && compareBriefIds.length >= 3}
                              aria-label={`Select ${b.companyName} brief for comparison`}
                              onCheckedChange={(checked) => {
                                setCompareBriefIds((prev) => {
                                  const next = checked
                                    ? [...prev.filter((id) => id !== b.id), b.id].slice(0, 3)
                                    : prev.filter((id) => id !== b.id);
                                  if (next.length >= 2 && checked) setShowBriefComparison(true);
                                  if (next.length < 2) setShowBriefComparison(false);
                                  return next;
                                });
                              }}
                            />
                          </label>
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
        <div className="space-y-6">
          {showQuoteComparison && comparedQuotes.length >= 2 && (
            <SurfaceCard className="space-y-4">
              <CardHeader
                title={`Side-by-side quotation comparison (${formatNumber(comparedQuotes.length)})`}
                subtitle="Compare bid amounts, turnaround timelines, net builder payouts, and scope deliverables across your quotes."
                action={
                  <Button variant="ghost" size="sm" onClick={() => setShowQuoteComparison(false)}>
                    Close comparison
                  </Button>
                }
              />
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {comparedQuotes.map((q) => {
                  const matchedBrief = briefs.find((b) => b.id === q.briefId);
                  const isLowest = minComparedAmount !== null && q.amount === minComparedAmount;
                  const isFastest = minComparedDays !== null && q.deliveryDays === minComparedDays;
                  const builderNet = Math.round(q.amount * 0.9);
                  const commission = q.amount - builderNet;
                  const canRevise = Boolean(matchedBrief && activePartner && isVerifiedPartner && (q.status === 'Submitted' || q.status === 'Revised'));
                  return (
                    <div key={q.id} className="rounded-xl border border-border bg-background p-4 flex flex-col justify-between gap-4">
                      <div className="space-y-2 text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-foreground">
                              {matchedBrief ? matchedBrief.companyName : q.partnerName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {matchedBrief ? `${matchedBrief.exhibitionName} · ${matchedBrief.standDimensions}` : 'Stand quotation'}
                            </div>
                          </div>
                          <SemanticStatus
                            tone={q.status === 'Accepted' ? 'success' : q.status === 'Declined' ? 'danger' : 'warning'}
                            label={q.status}
                          />
                        </div>
                        <div className="pt-2 border-t border-border space-y-2 tabular-nums">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-subtle">Contract quote</span>
                            <span className="font-mono font-semibold text-foreground">
                              {formatMoney(q.amount)}{isLowest ? ' · Lowest' : ''}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-subtle">Builder net (90%)</span>
                            <span className="font-mono text-foreground">{formatMoney(builderNet)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-subtle">{getTenantProfile().name} fee (10%)</span>
                            <span className="font-mono text-muted-foreground">{formatMoney(commission)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-subtle">Turnaround</span>
                            <span className="font-mono text-foreground">
                              {formatPlural(q.deliveryDays, 'day')}{isFastest ? ' · Fastest' : ''}
                            </span>
                          </div>
                          {matchedBrief && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-subtle">Brief target</span>
                              <span className="font-mono text-muted-foreground">{matchedBrief.budgetRange}</span>
                            </div>
                          )}
                        </div>
                        <div className="pt-2 border-t border-border">
                          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Deliverables scope
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{q.scopeSummary}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedQuoteIds((ids) => ids.filter((id) => id !== q.id))}
                        >
                          Remove
                        </Button>
                        {canRevise && matchedBrief && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={(event) => openQuotation(matchedBrief, event.currentTarget)}
                          >
                            Revise quote
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </SurfaceCard>
          )}

          <SurfaceCard className="space-y-4">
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
              <>
                {selectedQuoteIds.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl bg-secondary border border-border text-sm">
                    <span className="font-medium text-foreground tabular-nums">
                      {formatPlural(selectedQuoteIds.length, 'quotation')} selected
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant={showQuoteComparison ? 'primary' : 'secondary'}
                        size="sm"
                        disabled={selectedQuoteIds.length < 2}
                        onClick={() => setShowQuoteComparison((v) => !v)}
                      >
                        <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {selectedQuoteIds.length < 2
                          ? 'Select 2+ to compare'
                          : showQuoteComparison
                          ? 'Hide comparison'
                          : `Compare (${formatNumber(Math.min(selectedQuoteIds.length, 3))})`}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const rows = quotations
                            .filter((q) => selectedQuoteIds.includes(q.id))
                            .map((q) => {
                              const brief = briefs.find((b) => b.id === q.briefId);
                              return [
                                brief?.companyName ?? q.partnerName,
                                brief?.exhibitionName ?? '',
                                q.amount,
                                Math.round(q.amount * 0.9),
                                q.deliveryDays,
                                q.status,
                                q.scopeSummary,
                              ];
                            });
                          exportPartnerRowsCsv(
                            `${tenantSlug()}-selected-quotations.csv`,
                            ['Exhibitor', 'Exhibition', 'Amount USD', 'Builder Net USD', 'Delivery Days', 'Status', 'Scope'],
                            rows
                          );
                          notify.success('Selected quotations exported', formatPlural(rows.length, 'row'));
                        }}
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Export CSV
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedQuoteIds([]);
                          setShowQuoteComparison(false);
                        }}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                )}

                <RecordList preset={{label:"Accepted quotes",status:"Accepted"}} label="quotations" rows={quotations} name={r => {
                  const brief = briefs.find((b) => b.id === r.briefId);
                  return [brief?.companyName, brief?.exhibitionName, r.partnerName, r.scopeSummary].filter(Boolean).join(' ');
                }} status={r=>r.status}>
                  {visible=><div className="kapt-table max-h-[70dvh] overflow-auto" tabIndex={0} role="region" aria-label="Table results">
                  <table role="table" className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                        <th role="columnheader" scope="col" className="py-2 pr-2 w-8">
                          <Checkbox
                            aria-label="Select all visible quotations"
                            checked={visible.length > 0 && visible.every((q) => selectedQuoteIds.includes(q.id))}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedQuoteIds(visible.map((q) => q.id));
                              } else {
                                setSelectedQuoteIds([]);
                                setShowQuoteComparison(false);
                              }
                            }}
                          />
                        </th>
                        <th role="columnheader" scope="col" className="py-2 pr-4">Exhibitor &amp; Scope</th>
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
                        const checked = selectedQuoteIds.includes(q.id);
                        return (
                          <MovingRow as="tr" key={q.id}>
                            <tr role="row" className="h-[52px]">
                              <td role="cell" data-field="Select" className="py-4 pr-2">
                                <Checkbox
                                  aria-label={`Select quotation for ${matchedBrief?.companyName ?? q.partnerName}`}
                                  checked={checked}
                                  onCheckedChange={(isChecked) => {
                                    setSelectedQuoteIds((prev) => {
                                      const next = isChecked
                                        ? [...prev.filter((id) => id !== q.id), q.id]
                                        : prev.filter((id) => id !== q.id);
                                      if (next.length < 2) setShowQuoteComparison(false);
                                      return next;
                                    });
                                  }}
                                />
                              </td>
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
              </>
            )}
          </SurfaceCard>
        </div>
      ) : activeTab === 'projects' ? (
        <SurfaceCard className="space-y-4">
          {projects.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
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
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 basis-44">
                    <Search className="w-3.5 h-3.5 text-subtle absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <Input
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      placeholder="Search builds..."
                      aria-label="Search stand projects"
                      className="h-9 pl-8 pr-8 w-full rounded-lg border border-border bg-background text-sm"
                    />
                    {projectSearch && (
                      <button
                        type="button"
                        aria-label="Clear project search"
                        onClick={() => setProjectSearch('')}
                        className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <SegmentedTabs
                    value={projectStageFilter}
                    onChange={setProjectStageFilter}
                    ariaLabel="Filter project status"
                    options={[
                      { value: 'All', label: 'All' },
                      { value: 'Active', label: `Active (${formatNumber(activeBuilds)})` },
                      { value: 'Completed', label: 'Completed' },
                    ]}
                  />
                </div>
              </div>

              {filteredProjects.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl bg-secondary/50 border border-border text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Checkbox
                      aria-label="Select all visible projects"
                      checked={
                        filteredProjects.length > 0 &&
                        filteredProjects.every((p) => selectedProjectIds.includes(p.id))
                      }
                      onCheckedChange={(checked) => {
                        setSelectedProjectIds(checked ? filteredProjects.map((p) => p.id) : []);
                        setConfirmBulkProjects(false);
                      }}
                    />
                    <span className="font-medium text-foreground tabular-nums">
                      {selectedProjectIds.length > 0
                        ? `${formatPlural(selectedProjectIds.length, 'project')} selected`
                        : 'Select builds for bulk stage update'}
                    </span>
                    {activeBuilds > 0 && selectedProjectIds.length === 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSelectedProjectIds(
                            projects.filter((p) => p.stage !== 'Completed').map((p) => p.id)
                          );
                          setConfirmBulkProjects(false);
                        }}
                      >
                        Select all active ({formatNumber(activeBuilds)})
                      </Button>
                    )}
                  </div>
                  {selectedProjectIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Target bulk project stage"
                        value={bulkTargetStage}
                        disabled={bulkUpdatingProjects}
                        onChange={(e) => {
                          setBulkTargetStage(e.target.value as ProjectStage);
                          setConfirmBulkProjects(false);
                        }}
                        className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground cursor-pointer"
                      >
                        {PROJECT_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={bulkUpdatingProjects}
                        onClick={() => setConfirmBulkProjects(true)}
                      >
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        Apply stage
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={bulkUpdatingProjects}
                        onClick={() => {
                          setSelectedProjectIds([]);
                          setConfirmBulkProjects(false);
                        }}
                      >
                        Clear
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {confirmBulkProjects && selectedProjectIds.length > 0 && (
                <div
                  role="alert"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning bg-warning-soft p-4 text-sm"
                >
                  <span className="font-medium text-foreground">
                    Move {formatPlural(selectedProjectIds.length, 'selected project')} to{' '}
                    <span className="font-semibold">{bulkTargetStage}</span>? Affected exhibitors will be notified and audit logs recorded.
                  </span>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={bulkUpdatingProjects}
                      onClick={() => setConfirmBulkProjects(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={bulkUpdatingProjects}
                      onClick={() => void handleBulkStageApply()}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Confirm bulk update
                    </Button>
                  </div>
                </div>
              )}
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
          ) : filteredProjects.length === 0 ? (
            <EmptyState
              icon={<Search className="w-6 h-6" aria-hidden="true" />}
              title="No matching stand projects"
              description="Clear your search or stage filter to view all awarded stand builds."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setProjectSearch('');
                    setProjectStageFilter('All');
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-secondary text-sm">
              {filteredProjects.map((p, index) => {
                const stageIndex = PROJECT_STAGES.indexOf(p.stage);
                const nextStage =
                  stageIndex >= 0 && stageIndex < PROJECT_STAGES.length - 1
                    ? PROJECT_STAGES[stageIndex + 1]
                    : null;
                const isSelected = selectedProjectIds.includes(p.id);
                const isPendingConfirm = pendingStageConfirm?.projectId === p.id;
                const isInspected = inspectedProjectId === p.id;
                const sourceQuote = quotations.find((q) => q.id === p.quotationId);
                const sourceBrief = briefs.find((b) => b.id === p.briefId);
                return (
                  <React.Fragment key={p.id}>
                    {index === 0 || p.exhibitionName !== filteredProjects[index - 1].exhibitionName ? (
                      <div className="py-4">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-foreground">{p.exhibitionName}</span>
                          <span className="text-sm text-muted-foreground">
                            {formatPlural(filteredProjects.filter((x) => x.exhibitionName === p.exhibitionName).length, 'project')}
                          </span>
                        </div>
                      </div>
                    ) : null}
                    <MovingRow as="div">
                    <div className="py-4 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <label className="pt-1 flex items-center cursor-pointer">
                            <Checkbox
                              checked={isSelected}
                              disabled={busyId === p.id || bulkUpdatingProjects}
                              aria-label={`Select ${p.exhibitorCompany} project`}
                              onCheckedChange={(checked) => {
                                setSelectedProjectIds((prev) =>
                                  checked
                                    ? [...prev.filter((id) => id !== p.id), p.id]
                                    : prev.filter((id) => id !== p.id)
                                );
                                setConfirmBulkProjects(false);
                              }}
                            />
                          </label>
                          <div className="min-w-0">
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
                              {formatMoney(p.builderNetProceeds)} · {getTenantProfile().name} commission{' '}
                              {formatMoney(p.commissionAmount)}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-expanded={isInspected}
                            onClick={() => setInspectedProjectId((prev) => (prev === p.id ? null : p.id))}
                          >
                            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {isInspected ? 'Hide details' : 'Details'}
                          </Button>
                          {nextStage && (
                            <Button
                              type="button"
                              size="sm"
                              variant={nextStage === 'Completed' ? 'secondary' : 'primary'}
                              disabled={busyId === p.id || bulkUpdatingProjects}
                              onClick={() => {
                                if (nextStage === 'Completed') {
                                  setPendingStageConfirm({ projectId: p.id, stage: nextStage });
                                } else {
                                  void applySingleProjectStage(p, nextStage);
                                }
                              }}
                            >
                              {nextStage === 'Completed' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              {nextStage === 'Completed' ? 'Mark completed' : `Advance to ${nextStage}`}
                            </Button>
                          )}
                          <select
                            aria-label={`Project stage for ${p.exhibitorCompany}`}
                            disabled={busyId === p.id || bulkUpdatingProjects}
                            value={p.stage}
                            onChange={(e) => {
                              const nextStageValue = e.target.value as ProjectStage;
                              if (nextStageValue === 'Completed' && p.stage !== 'Completed') {
                                setPendingStageConfirm({ projectId: p.id, stage: nextStageValue });
                              } else {
                                void applySingleProjectStage(p, nextStageValue);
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
                      </div>

                      {/* 5-stage visual delivery milestone bar */}
                      <div className="grid grid-cols-5 gap-2 pl-8" aria-label={`Delivery progress: step ${stageIndex + 1} of ${PROJECT_STAGES.length}`}>
                        {PROJECT_STAGES.map((step, idx) => {
                          const reached = idx <= stageIndex;
                          const current = idx === stageIndex;
                          return (
                            <div key={step} className="space-y-2 min-w-0">
                              <div
                                className={`h-1.5 rounded-full transition-colors duration-150 ${
                                  p.stage === 'Completed'
                                    ? 'bg-success'
                                    : reached
                                    ? 'bg-primary'
                                    : 'bg-border'
                                }`}
                              />
                              <div
                                className={`text-xs truncate ${
                                  current ? 'font-semibold text-foreground' : 'text-subtle'
                                }`}
                              >
                                {step}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {isInspected && (
                        <div className="ml-8 grid grid-cols-1 lg:grid-cols-2 gap-4 rounded-xl border border-border bg-background p-4 text-sm">
                          <div className="space-y-2">
                            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Contract &amp; deliverables breakdown
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Exhibitor</span>
                              <span className="font-semibold text-foreground">{p.exhibitorCompany}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Contract value</span>
                              <span className="font-mono tabular-nums text-foreground">{formatMoney(p.contractValue)}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">Builder net proceeds (90%)</span>
                              <span className="font-mono font-semibold tabular-nums text-success">{formatMoney(p.builderNetProceeds)}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="text-subtle">{getTenantProfile().name} fee (10%)</span>
                              <span className="font-mono tabular-nums text-muted-foreground">{formatMoney(p.commissionAmount)}</span>
                            </div>
                            {sourceBrief && (
                              <div className="flex justify-between gap-2">
                                <span className="text-subtle">Stand dimensions</span>
                                <span className="font-mono text-foreground">{sourceBrief.standDimensions}</span>
                              </div>
                            )}
                            {sourceQuote && (
                              <div className="pt-2 border-t border-border">
                                <div className="text-xs text-subtle">
                                  Awarded scope ({formatPlural(sourceQuote.deliveryDays, 'day')} turnaround)
                                </div>
                                <div className="text-foreground mt-1">{sourceQuote.scopeSummary}</div>
                              </div>
                            )}
                          </div>
                          <div className="space-y-2">
                            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Quick stage triage
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {PROJECT_STAGES.map((st) => (
                                <Button
                                  key={st}
                                  type="button"
                                  size="sm"
                                  variant={p.stage === st ? 'primary' : 'secondary'}
                                  disabled={p.stage === st || busyId === p.id || bulkUpdatingProjects}
                                  onClick={() => {
                                    if (st === 'Completed') {
                                      setPendingStageConfirm({ projectId: p.id, stage: st });
                                    } else {
                                      void applySingleProjectStage(p, st);
                                    }
                                  }}
                                >
                                  {st}
                                </Button>
                              ))}
                            </div>
                            <p className="text-xs text-muted-foreground pt-2 border-t border-border">
                              Every stage change writes an audit log entry and sends an instant notification to {p.exhibitorCompany}.
                            </p>
                          </div>
                        </div>
                      )}

                      {isPendingConfirm && pendingStageConfirm && (
                        <div
                          role="alert"
                          className="ml-8 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning bg-warning-soft p-4 text-sm"
                        >
                          <span className="font-medium text-foreground">
                            Mark <span className="font-semibold">{p.exhibitorCompany}</span> ({p.exhibitionName}) as{' '}
                            <span className="font-semibold">{pendingStageConfirm.stage}</span>? The exhibitor will be notified and an audit log recorded.
                          </span>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={busyId === p.id}
                              onClick={() => setPendingStageConfirm(null)}
                            >
                              Keep {p.stage}
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              loading={busyId === p.id}
                              onClick={() => void applySingleProjectStage(p, pendingStageConfirm.stage)}
                            >
                              Confirm completed
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </MovingRow>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </SurfaceCard>
      ) : activeTab === 'commissions' ? (
        <SurfaceCard className="space-y-4">
          {commissions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground tabular-nums">
                {formatMoney(totalCommissionDue)} total {getTenantProfile().name} commission · {formatNumber(openCommissions)} awaiting settlement
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedTabs
                  value={commissionStatusFilter}
                  onChange={(val) => {
                    setCommissionStatusFilter(val);
                    setSelectedCommissionIds([]);
                  }}
                  ariaLabel="Filter commission statements"
                  options={[
                    { value: 'All', label: `All (${formatNumber(commissions.length)})` },
                    { value: 'Open', label: `Unpaid (${formatNumber(openCommissions)})` },
                    { value: 'Paid', label: 'Paid' },
                  ]}
                />
                {openCommissions > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setCommissionStatusFilter('Open');
                      setSelectedCommissionIds(
                        commissions.filter((c) => c.paymentStatus !== 'Paid').map((c) => c.id)
                      );
                    }}
                  >
                    Select unpaid ({formatNumber(openCommissions)})
                  </Button>
                )}
              </div>
            </div>
          )}

          {selectedCommissionIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl bg-secondary border border-border text-sm">
              <span className="font-medium text-foreground tabular-nums">
                {formatPlural(selectedCommissionIds.length, 'statement')} selected ·{' '}
                {formatMoney(
                  commissions
                    .filter((c) => selectedCommissionIds.includes(c.id))
                    .reduce((s, c) => s + c.commissionAmount, 0)
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const rows = commissions
                      .filter((c) => selectedCommissionIds.includes(c.id))
                      .map((c) => [
                        c.invoiceNumber,
                        c.exhibitionName,
                        c.contractValue,
                        c.commissionRatePercent,
                        c.commissionAmount,
                        c.paymentStatus,
                      ]);
                    exportPartnerRowsCsv(
                      `${tenantSlug()}-selected-commissions.csv`,
                      ['Invoice', 'Exhibition', 'Contract Value USD', 'Rate %', 'Commission USD', 'Status'],
                      rows
                    );
                    notify.success('Selected commissions exported', formatPlural(rows.length, 'statement'));
                  }}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export selected CSV
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedCommissionIds([])}
                >
                  Clear
                </Button>
              </div>
            </div>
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
          ) : filteredCommissions.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
              title="No matching commission statements"
              description={`Switch back to All statements to review paid and open ${getTenantProfile().name} invoices.`}
              action={
                <Button size="sm" variant="secondary" onClick={() => setCommissionStatusFilter('All')}>
                  Show all statements
                </Button>
              }
            />
          ) : (
            <RecordList preset={{label:"Overdue commissions",status:"Overdue"}} label="commissions" rows={filteredCommissions} name={r=>r.invoiceNumber} status={r=>r.paymentStatus}>
              {visible=><div className="kapt-table max-h-[70dvh] overflow-auto" tabIndex={0} role="region" aria-label="Table results">
              <table role="table" className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                    <th role="columnheader" scope="col" className="py-2 pr-2 w-8">
                      <Checkbox
                        aria-label="Select all visible commission statements"
                        checked={visible.length > 0 && visible.every((c) => selectedCommissionIds.includes(c.id))}
                        onCheckedChange={(checked) => {
                          setSelectedCommissionIds(checked ? visible.map((c) => c.id) : []);
                        }}
                      />
                    </th>
                    <th role="columnheader" scope="col" className="py-2 pr-4">Invoice & Exhibition</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">Contract Value</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">10% Commission</th>
                    <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary">
                  {visible.map((c) => {
                    const checked = selectedCommissionIds.includes(c.id);
                    return (
                    <MovingRow as="tr" key={c.id}>
                      <tr role="row" className="h-[52px]">
                        <td role="cell" data-field="Select" className="py-4 pr-2">
                          <Checkbox
                            aria-label={`Select commission statement ${c.invoiceNumber}`}
                            checked={checked}
                            onCheckedChange={(isChecked) => {
                              setSelectedCommissionIds((prev) =>
                                isChecked
                                  ? [...prev.filter((id) => id !== c.id), c.id]
                                  : prev.filter((id) => id !== c.id)
                              );
                            }}
                          />
                        </td>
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
                    );
                  })}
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
