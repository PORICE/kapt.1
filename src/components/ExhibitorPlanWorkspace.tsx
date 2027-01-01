import { BudgetSummary } from './BudgetSummary'
import '../preview/FoundationsLab.css'
import {belongsToWorkspace,projectsFor} from '../platform/context'
import {WorkspaceOverview} from '../components/WorkspaceOverview'
import { useNotificationPage } from '../hooks/usePlatformNotifications';
import { getTenantProfile, tenantSlug } from '../tenant/tenantProfile';
import {useDashboardReady} from '../pages/onboarding/workspaceEntry'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Ellipsis } from 'lucide-react';
import { useUnsavedNavigation } from './useUnsavedNavigation';
import {ValidatedForm,FormField} from '@/components/ValidatedForm'
import {AmountInput} from '@/components/AmountInput'
import {trackSync} from './pendingSync'
import { DashboardHeader, pagePurpose } from '@/design-system/components/DashboardHeader'
import {MorphIcon} from './motion/MorphIcon'
import {useSearchSource} from './WorkspaceSearch'
import {ArrowUpRight} from 'lucide-react'
import {LoadFailure} from './LoadFailure'
import {WorkspaceSkeleton} from './Skeletons'
import { AnimatePresence, Reorder, useDragControls } from 'motion/react'
import { MovingRow } from '@/components/motion/MovingRow'
import { StaggerGroup, StaggerItem } from '@/components/motion/CardReveal'
import { CountUp } from '@/components/motion/CountUp'
import { useMotionPreference } from '@/components/motion/useMotionPreference'
import { mergeOrder, readOrder, taskOrderKey, writeOrder } from '@/components/motion/reorderOrder'
import { useReorderKeys } from '@/components/motion/useReorderKeys'
import { Button as UiButton } from '@/components/ui/button'
import { AvatarPresenceGroup, type Person } from '@/components/ui/avatar-presence-group'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import {
  formatDate,
  formatDateRange,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPlural,
} from '../utils/format';
import { useExportSource } from '../utils/viewExport';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  GripVertical,
  Users,
  FileText,
  Wallet,
  Megaphone,
  Save,
  ArrowRight,
  Armchair,
  Hammer,
  CalendarClock,
  CalendarDays,
  Contact2,
  BarChart3,
  Lock,
  ChevronDown,
  ChevronRight,
  Pin,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  History,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ExhibitorWorkspace, PUBLIC_EXHIBITION_STATUSES } from '../firebase/kaptService';
import { emitPlatformEvent, type NotificationCategory, type NotificationPriority } from '../firebase/notificationService';
import {
  addWorkspaceDocument,
  Announcement,
  createWorkspaceExpense,
  createWorkspaceTasks,
  deleteWorkspaceExpense,
  deleteWorkspaceTask,
  ExhibitionBranding,
  ExpenseCategory,
  getExhibitionById,
  inviteWorkspaceTeamMember,
  listAnnouncementsForExhibition,
  listWorkspaceDocuments,
  listWorkspaceExpenses,
  listWorkspaceTasks,
  listWorkspaceTeamMembers,
  toggleWorkspaceTask,
  subscribeAnnouncements,
  subscribeWorkspaceExpenses,
  subscribeWorkspaceTasks,
  updateDocumentApprovalStatus,
  updateWorkspaceExpense,
  updateWorkspacePlanningMeta,
  WorkspaceDocument,
  WorkspaceExpense,
  WorkspaceTask,
  WorkspaceTeamMember,
} from '../firebase/phase2Service';
import {
  listMyRentalOrders,
  listProjectsForExhibitor,
  listQuotationsForBriefOwner,
  listStandBriefsForOwner,
  Quotation,
  RentalOrder,
  StandBrief,
  StandProject,
  subscribeMyRentalOrders,
  subscribeProjectsForExhibitor,
  subscribeQuotationsForBriefOwner,
  subscribeStandBriefsForOwner,
  updateRentalOrderStatus,
} from '../firebase/phase3Service';
import type { SyncedAnnouncement } from '../hooks/useSyncedNotifications';
import { AnnouncementsInbox } from './AnnouncementsInbox';
import { useAuth } from '../firebase/authContext';
import {
  Button,
  CardHeader,
  EmptyState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  AtmosphericInsightCard,
  PulseBreakdownCard,
} from '../design-system/components/DataViz';
import { ExclusivesCatalogPanel } from './ExclusivesCatalogPanel';
import { ExclusivesWidget } from './ExclusivesWidget';
import { StandMarketplacePanel } from './StandMarketplacePanel';
import {
  Appointment,
  listAppointmentsForWorkspace,
  listLeadsForWorkspace,
  subscribeAppointmentsForWorkspace,
  subscribeLeadsForWorkspace,
  WorkspaceLead,
} from '../firebase/phase4Service';
import { WorkspaceLeads } from './WorkspaceLeads';
import { ExhibitorConnectPanel } from './ExhibitorConnectPanel';
import { dashboardDesign } from '../design-system/rollout';
import { ExhibitorLeadsPanel } from './ExhibitorLeadsPanel';
import {venueDay,venueZone,openingCountdown} from '../utils/venueTime';
import {asDate} from '@/utils/phase9';
import {estimatedPipeline} from '../platform/roi';
import { ExhibitorReportsPanel } from './ExhibitorReportsPanel';
import { ExhibitorOrdersPanel } from './ExhibitorOrdersPanel';
import {
  buildConsolidatedExhibitionArchive,
  computePostExhibitionWindow,
  computeWorkspaceRoiReport,
} from '../firebase/phase5Service';
import { archiveFreshness } from '../platform/archive';

function LeadViews({children, count, meetings, initiallyOpen}: {
  initiallyOpen?:boolean
  children: [React.ReactElement, React.ReactElement]
  count: number
  meetings: number
}) {
  const [showMeetings, setShowMeetings] = useState(!!initiallyOpen)
  if (dashboardDesign === 'classic') return <div className="space-y-6">{children}</div>
  const [connect, pipeline] = children
  return <div className="lead-views space-y-4">
    <div role="group" aria-label="Lead workspace" className="lead-view-picker">
      <button type="button" aria-pressed={!showMeetings} onClick={() => setShowMeetings(false)}>
        Leads <span>{formatNumber(count)}</span>
      </button>
      <button type="button" aria-pressed={showMeetings} onClick={() => setShowMeetings(true)}>
        QR &amp; meetings <span>{formatNumber(meetings)}</span>
        <small>Check connection</small>
      </button>
    </div>
    <div hidden={showMeetings} data-pipeline-view="">{pipeline}</div>
    <div hidden={!showMeetings} data-connect-view="">{connect}</div>
  </div>
}

export type ExhibitorTab =
  | 'overview'
  | 'tasks'
  | 'budget'
  | 'orders'
  | 'exclusives'
  | 'builders'
  | 'leads'
  | 'reports'
  | 'team'
  | 'documents'
  | 'announcements';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Exhibition space',
  'Stand construction',
  'Equipment rentals',
  'Travel and accommodation',
  'Other expenses',
];

function ChecklistTaskMenu({ taskTitle, disabled, onDelete }: {
  taskTitle: string;
  disabled: boolean;
  onDelete: () => void;
}) {
  const deleteSelected = React.useRef(false);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <UiButton size="icon" variant="ghost" disabled={disabled} aria-label={`More actions for ${taskTitle}`}>
          <Ellipsis aria-hidden="true" />
        </UiButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onCloseAutoFocus={() => {
        if (!deleteSelected.current) return;
        deleteSelected.current = false;
        // Let the menu return focus to its trigger before the confirmation opens.
        queueMicrotask(onDelete);
      }}>
        <DropdownMenuItem variant="destructive" className="min-h-11" onSelect={() => { deleteSelected.current = true; }}>
          <Trash2 aria-hidden="true" /> Delete task
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ExhibitorPlanWorkspace({
  workspace,
  allWorkspaces,
  onSelectWorkspace,
  onOpenJoinExhibition,
  activeTab,
  onTabChange,
  onWorkspaceMutated,
  onOpenVisitorFlow,
  refreshNonce = 0,
  notificationTarget = null,
  syncedAnnouncements = [],
  availableExhibitions = [],
  unreadAnnouncementsCount = 0,
  onMarkAnnouncementsRead,
  onToggleAnnouncementRead,
  onMarkAllAnnouncementsRead,
}: {
  workspace: ExhibitorWorkspace;
  allWorkspaces: ExhibitorWorkspace[];
  onSelectWorkspace: (workspaceId: string) => void;
  onOpenJoinExhibition: () => void;
  activeTab: ExhibitorTab;
  onTabChange: (tab: ExhibitorTab) => void;
  onWorkspaceMutated: () => Promise<void>;
  onOpenVisitorFlow?: (exhibitionId: string, workspaceId: string) => void;
  refreshNonce?: number;
  notificationTarget?: { nonce: number; exhibitionId?: string; announcementId?: string } | null;
  syncedAnnouncements?: SyncedAnnouncement[];
  availableExhibitions?: { id: string; name: string }[];
  unreadAnnouncementsCount?: number;
  onMarkAnnouncementsRead?: (ids: string[]) => void;
  onToggleAnnouncementRead?: (id: string) => void;
  onMarkAllAnnouncementsRead?: (ids?: string[]) => void;
}) {
  const { user } = useAuth();
  const [exhibition, setExhibition] = useState<ExhibitionBranding | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [highlightedAnnouncementId, setHighlightedAnnouncementId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<WorkspaceTask[]>([]);
  useNotificationPage(activeTab, workspace.exhibitionId);
  const [expenses, setExpenses] = useState<WorkspaceExpense[]>([]);
  const [team, setTeam] = useState<WorkspaceTeamMember[]>([]);
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [rentalOrders, setRentalOrders] = useState<RentalOrder[]>([]);
  const [standBriefs, setStandBriefs] = useState<StandBrief[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [standProjects, setStandProjects] = useState<StandProject[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [leads, setLeads] = useState<WorkspaceLead[]>([]);
  const [, setReadiness] = useState(workspace.readinessPercent);
  const [loading, setLoading] = useState(true);
  const [liftedId, setLiftedId] = useState<string | null>(null);
  const reduced = useMotionPreference();
  const keyboard = useReorderKeys({
    order: tasks.map((t) => t.id),
    onChange: ids => setTasks(previous => mergeOrder(previous,ids)),
    labelOf: (id) => tasks.find((t) => t.id === id)?.title ?? id,
  });

  const [showAddTaskForm, setShowAddTaskForm] = useState(false);
  const [showAddExpenseForm, setShowAddExpenseForm] = useState(false);
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'overdue' | 'completed'>('all');
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);
  const [confirmRemoveExpenseId, setConfirmRemoveExpenseId] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmEscalateWorkspace, setConfirmEscalateWorkspace] = useState(false);
  const [escalatingWorkspace, setEscalatingWorkspace] = useState(false);
  const [workspaceAudit, setWorkspaceAudit] = useState<{ action: string; target: string; actor: string; at: number; scope?: 'orders' | 'documents' | 'workspace' }[]>([]);
  const [pendingDocApproval, setPendingDocApproval] = useState<{ doc: WorkspaceDocument; nextStatus: WorkspaceDocument['approvalStatus'] } | null>(null);
  const [updatingDocId, setUpdatingDocId] = useState<string | null>(null);

  // Task creation state
  useSearchSource(()=>[
    {label:'Join exhibition',run:onOpenJoinExhibition},
    ...allWorkspaces.map(w=>({label:'Switch workspace · '+w.exhibitionName+' · '+w.standNumber,run:()=>onSelectWorkspace(w.id)})),
    ...workspaceQuotes.map(q=>({label:'Quotes · '+q.partnerName+' · '+q.status,run:()=>onTabChange('builders')})),
    ...tasks.map(t=>({label:'Checklist · '+t.title,run:()=>onTabChange('tasks')})),
    ...leads.map(l=>({label:'Leads · '+l.fullName+' · '+l.company,run:()=>onTabChange('leads')})),
    ...appointments.map(apt=>({label:'Leads & QR · '+apt.visitorName+' · '+apt.slotDate,run:()=>onTabChange('leads')}))
  ])
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState('Stand & Production');
  const [taskAssignee, setTaskAssignee] = useState(user?.displayName || 'Lead Coordinator');
  const [taskDueDate, setTaskDueDate] = useState('2027-04-01');
  const [taskPriority, setTaskPriority] = useState<'High' | 'Normal'>('High');
  const [showCompletedTasks, setShowCompletedTasks] = useState(false);

  // Notes & Budget cap state
  const wsTyped = workspace as ExhibitorWorkspace & { plannedBudget?: number; teamNotes?: string };
  const [plannedBudget, setPlannedBudget] = useState(wsTyped.plannedBudget ?? 25000);
  const [teamNotes, setTeamNotes] = useState(wsTyped.teamNotes ?? '');
  const [savedNotes, setSavedNotes] = useState(teamNotes);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesError, setNotesError] = useState('');
  const notesDirty = teamNotes !== savedNotes;

  const discardNotes = React.useCallback(() => {
    setTeamNotes(savedNotes);
    setNotesError('');
  }, [savedNotes]);
  useUnsavedNavigation(activeTab === 'tasks' && notesDirty && !savingNotes, discardNotes);
  const [budgetDraft,setBudgetDraft]=useState('')
  const [showBudgetLimitEditor, setShowBudgetLimitEditor] = useState(false);

  // Expense creation state
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('Exhibition space');
  const [amount, setAmount] = useState('');
  const [expenseStage, setExpenseStage] = useState('estimate');

  // Team invite state
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('Stand Manager');

  // Document state
  const [showAddDocForm, setShowAddDocForm] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCat, setDocCat] = useState<WorkspaceDocument['category']>('Stand Design');
  const [docUrl, setDocUrl] = useState('');

  useEffect(() => {
    const typed = workspace as ExhibitorWorkspace & { plannedBudget?: number; teamNotes?: string };
    setPlannedBudget(typed.plannedBudget ?? 25000);
    setTeamNotes(typed.teamNotes ?? '');
    setSavedNotes(typed.teamNotes ?? '');
    setShowBudgetLimitEditor(false);
    setConfirmDeleteTaskId(null);
    setConfirmRemoveExpenseId(null);
  }, [workspace.id]);

  useEffect(() => {
    setReadiness(workspace.readinessPercent);
  }, [workspace.id, workspace.readinessPercent]);

  const [loadError,setLoadError] = useState('')
  useDashboardReady(loading,loadError)
  // Never let an older request replace a newer workspace snapshot.
  const loadVersion = React.useRef(0)
  const streamVersions = React.useRef(new Map<string,number>())
  function fromStream<T>(stream:string, setter: React.Dispatch<React.SetStateAction<T>>) {
    return (rows:T) => {
      streamVersions.current.set(stream,(streamVersions.current.get(stream)??0)+1)
      setter(rows)
    }
  }
  const loadAll = async (isManual = false) => {
    const version=++loadVersion.current
    const seen=new Map(streamVersions.current)
    const unchanged=(stream:string)=>seen.get(stream)===streamVersions.current.get(stream)
    setLoadError('')
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const [
        exData,
        annList,
        taskList,
        expList,
        teamList,
        docList,
        myRentals,
        myBriefs,
        myQuotes,
        myProjects,
        wsAppointments,
        wsLeads,
      ] = await Promise.all([
        getExhibitionById(workspace.exhibitionId),
        listAnnouncementsForExhibition(workspace.exhibitionId),
        listWorkspaceTasks(workspace.id),
        listWorkspaceExpenses(workspace.id),
        listWorkspaceTeamMembers(workspace.id),
        listWorkspaceDocuments(workspace.id),
        user ? listMyRentalOrders(user.uid) : Promise.resolve([]),
        user ? listStandBriefsForOwner(user.uid) : Promise.resolve([]),
        user ? listQuotationsForBriefOwner(user.uid) : Promise.resolve([]),
        user ? listProjectsForExhibitor(user.uid) : Promise.resolve([]),
        user ? listAppointmentsForWorkspace(workspace.id, workspace.ownerUid) : Promise.resolve([]),
        user ? listLeadsForWorkspace(workspace.id) : Promise.resolve([]),
      ]);
      if(version!==loadVersion.current)return
      setExhibition(exData);
      if(unchanged('Announcements')) setAnnouncements(annList);
      if(unchanged('Tasks')) setTasks(taskList);
      if(unchanged('Expenses')) setExpenses(expList);
      setTeam(teamList);
      setDocuments(docList);
      if(unchanged('RentalOrders')) setRentalOrders(myRentals);
      if(unchanged('StandBriefs')) setStandBriefs(myBriefs);
      if(unchanged('Quotations')) setQuotations(myQuotes);
      if(unchanged('StandProjects')) setStandProjects(myProjects);
      if(unchanged('Appointments')) setAppointments(wsAppointments);
      if(unchanged('Leads')) setLeads(wsLeads);
      setLastSyncedAt(Date.now());
    } catch (err) {
      if(version===loadVersion.current)setLoadError(getErrorMessage(err));
    } finally {
      if(version===loadVersion.current){setLoading(false);setRefreshing(false)}
    }
  };

  useEffect(() => {
    loadAll();
    return ()=>{loadVersion.current++}
  }, [workspace.id, refreshNonce]);

  useEffect(() => {
    if (!workspace.exhibitionId) return;
    return subscribeAnnouncements({
      exhibitionId: workspace.exhibitionId,
      onData: fromStream('Announcements',setAnnouncements),
    });
  }, [workspace.exhibitionId]);

  useEffect(() => {
    if (!user?.uid) return;
    return subscribeStandBriefsForOwner({
      ownerUid: user.uid,
      onData: fromStream('StandBriefs',setStandBriefs),
    });
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || !workspace.id) return;
    return subscribeLeadsForWorkspace({
      workspaceId: workspace.id,
      onData: fromStream('Leads',setLeads),
    });
  }, [user?.uid, workspace.id]);

  useEffect(() => {
    if (!user?.uid || !workspace.id || !workspace.ownerUid) return;
    return subscribeAppointmentsForWorkspace({
      workspaceId: workspace.id,
      ownerUid: workspace.ownerUid,
      onData: fromStream('Appointments',setAppointments),
    });
  }, [user?.uid, workspace.id, workspace.ownerUid]);

  useEffect(() => {
    if (!user?.uid || !workspace.ownerUid) return;
    return subscribeMyRentalOrders({
      ownerUid: workspace.ownerUid,
      onData: fromStream('RentalOrders',setRentalOrders),
    });
  }, [user?.uid, workspace.ownerUid]);

  useEffect(() => {
    if (!user?.uid || !workspace.id) return;
    return subscribeWorkspaceTasks({
      workspaceId: workspace.id,
      onData: fromStream('Tasks',setTasks),
    });
  }, [user?.uid, workspace.id]);

  useEffect(() => {
    if (!user?.uid || !workspace.id) return;
    return subscribeWorkspaceExpenses({
      workspaceId: workspace.id,
      onData: fromStream('Expenses',setExpenses),
    });
  }, [user?.uid, workspace.id]);

  useEffect(() => {
    if (!user?.uid) return;
    return subscribeQuotationsForBriefOwner({
      briefOwnerUid: user.uid,
      onData: fromStream('Quotations',setQuotations),
    });
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) return;
    return subscribeProjectsForExhibitor({
      exhibitorUid: user.uid,
      onData: fromStream('StandProjects',setStandProjects),
    });
  }, [user?.uid]);

  useEffect(() => {
    if (!notificationTarget?.announcementId || activeTab !== 'overview') return;
    setHighlightedAnnouncementId(notificationTarget.announcementId);
    const scrollTimer = window.setTimeout(() => {
      document.getElementById('exhibitor-announcement-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    const clearTimer = window.setTimeout(() => setHighlightedAnnouncementId(null), 3500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [notificationTarget?.nonce, notificationTarget?.announcementId, activeTab]);

  const workspaceRentals = useMemo(
    () => rentalOrders.filter((o) => belongsToWorkspace(workspace,o) && o.status !== 'Cancelled'),
    [rentalOrders, workspace]
  );

  const workspaceBriefs = useMemo(
    () => standBriefs.filter((b) => belongsToWorkspace(workspace,b)),
    [standBriefs, workspace]
  );

  const workspaceQuotes = useMemo(() => {
    const briefIds = new Set(workspaceBriefs.map((b) => b.id));
    return quotations.filter((q) => briefIds.has(q.briefId));
  }, [quotations, workspaceBriefs]);

  const workspaceProjects = useMemo(
    () => projectsFor(workspace, workspaceBriefs, standProjects),
    [workspace, workspaceBriefs, standProjects]
  );

  const countedExpenses = useMemo(() => {
    const seenSynced = new Set<string>();
    return expenses.filter((expense) => {
      if (expense.source !== 'kapt_order') return true;
      const key = expense.referenceId?.trim() || expense.id;
      if (seenSynced.has(key)) return false;
      seenSynced.add(key);
      return true;
    });
  }, [expenses]);
  const duplicateExpenseCount = expenses.length - countedExpenses.length;
  const totalEstimated = useMemo(
    () => countedExpenses.reduce((s, e) => s + e.estimatedAmount, 0),
    [countedExpenses]
  );
  const totalCommitted = useMemo(
    () => countedExpenses.reduce((s, e) => s + e.committedAmount, 0),
    [countedExpenses]
  );
  const totalActual = useMemo(
    () => countedExpenses.reduce((s, e) => s + e.actualAmount, 0),
    [countedExpenses]
  );
  const remainingBudget = Math.max(0, plannedBudget - totalCommitted);
  const committedPct = plannedBudget > 0 ? Math.round((totalCommitted / plannedBudget) * 100) : 0;

  const categoryTotals = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const c of EXPENSE_CATEGORIES) map.set(c, 0);
    for (const e of countedExpenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.committedAmount);
    }
    return map;
  }, [countedExpenses]);

  const exclusivesTotal = useMemo(
    () => workspaceRentals.reduce((s, o) => s + o.subtotal, 0),
    [workspaceRentals]
  );

  const completedTasksCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const readiness = tasks.length ? Math.round(100*completedTasksCount/tasks.length) : 0
  const openTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);

  const zone=useMemo(()=>venueZone(exhibition)||'UTC',[exhibition])
  const [todayIso,setTodayIso]=useState(()=>venueDay(zone))
  useEffect(()=>{
    const refreshDay=()=>setTodayIso(venueDay(zone))
    refreshDay()
    const timer=window.setInterval(refreshDay,60000)
    window.addEventListener('focus',refreshDay)
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refreshDay)}
  },[zone])
  const dueSoonIso = useMemo(()=>new Date(Date.parse(todayIso)+3*86400000).toISOString().slice(0,10),[todayIso])
  const getTaskSla = React.useCallback(
    (task: WorkspaceTask): {
      state: 'done' | 'overdue' | 'due_soon' | 'after_show' | 'on_track';
      label: string;
      tone: 'success' | 'danger' | 'warning' | 'neutral';
    } => {
      if (task.completed) return { state: 'done', label: 'Done', tone: 'success' };
      if (task.dueDate && task.dueDate < todayIso) {
        const overdueDays = Math.max(1, Math.round((Date.parse(todayIso) - Date.parse(task.dueDate)) / 86400000));
        return { state: 'overdue', label: `Overdue · ${overdueDays}d`, tone: 'danger' };
      }
      if (task.dueDate && task.dueDate <= dueSoonIso) {
        return {
          state: 'due_soon',
          label: task.dueDate === todayIso ? 'Due today' : 'Due soon',
          tone: 'warning',
        };
      }
      if (exhibition?.startDate && task.dueDate && task.dueDate > exhibition.startDate) {
        return { state: 'after_show', label: 'After show start', tone: 'warning' };
      }
      return {
        state: 'on_track',
        label: task.priority,
        tone: task.priority === 'High' ? 'warning' : 'neutral',
      };
    },
    [todayIso, dueSoonIso, exhibition?.startDate]
  );

  const overdueTasks = useMemo(
    () => openTasks.filter((t) => Boolean(t.dueDate && t.dueDate < todayIso)),
    [openTasks, todayIso]
  );
  const dueSoonTasks = useMemo(
    () => openTasks.filter((t) => Boolean(t.dueDate && t.dueDate >= todayIso && t.dueDate <= dueSoonIso)),
    [openTasks, todayIso, dueSoonIso]
  );
  const isOverBudget = plannedBudget > 0 && totalCommitted > plannedBudget;
  const overBudgetAmount = Math.max(0, totalCommitted - plannedBudget);
  const isNearBudgetLimit = !isOverBudget && plannedBudget > 0 && committedPct >= 85;
  const unpaidCommittedAmount = Math.max(0, totalCommitted - totalActual);
  const deliveredRentalsCount = useMemo(
    () => workspaceRentals.filter((r) => r.status === 'Delivered').length,
    [workspaceRentals]
  );

  useExportSource(() => {
    if (activeTab !== 'budget') return null;
    const scope = `${workspace.companyName} · Stand ${workspace.standNumber} · ${workspace.exhibitionName}`;
    return {
      title: `Exhibition Budget — ${workspace.companyName}`,
      subtitle: scope,
      filename: `${tenantSlug()}-budget-${workspace.exhibitionName}`,
      summary: [
        { label: 'Budget cap', value: formatMoney(plannedBudget) },
        { label: 'Estimated', value: formatMoney(totalEstimated) },
        { label: 'Committed', value: formatMoney(totalCommitted) },
        { label: 'Actual paid', value: formatMoney(totalActual) },
        { label: 'Remaining', value: formatMoney(remainingBudget) },
      ],
      columns: ['Item', 'Category', 'Estimated', 'Committed', 'Actual', 'Source'],
      rows: countedExpenses.map((e) => [
        e.title,
        e.category,
        e.estimatedAmount,
        e.committedAmount,
        e.actualAmount,
        e.source === 'kapt_order' ? `${getTenantProfile().name} synced` : 'Manual',
      ]),
    };
  }, 2, activeTab === 'budget');

  const lifecycleWindow = useMemo(
    () =>
      computePostExhibitionWindow({
        startDate: exhibition?.startDate,
        endDate: exhibition?.endDate,
        exhibitionStatus: exhibition?.status,
        licenceStatus: workspace.licenceStatus,
      }),
    [exhibition?.startDate, exhibition?.endDate, exhibition?.status, workspace.licenceStatus, todayIso]
  );

  const handleLoadStarterChecklist = async () => {
    if (lifecycleWindow.isReadOnly) return;
    const starter: Omit<WorkspaceTask, 'id' | 'createdAt' | 'updatedAt'>[] = [
      {
        title: 'Confirm stand construction design & brief',
        category: 'Stand & Production',
        assignee: user?.displayName || 'Coordinator',
        dueDate: '2027-02-15',
        priority: 'High',
        completed: false,
      },
      {
        title: `Reserve ${getTenantProfile().name} Exclusives furniture & AV package`,
        category: 'Equipment Rentals',
        assignee: user?.displayName || 'Coordinator',
        dueDate: '2027-03-01',
        priority: 'High',
        completed: false,
      },
      {
        title: 'Upload stand electrical & rigging floorplan',
        category: 'Compliance',
        assignee: user?.displayName || 'Coordinator',
        dueDate: '2027-03-15',
        priority: 'Normal',
        completed: false,
      },
      {
        title: 'Configure public appointment booking link',
        category: 'Connect & Leads',
        assignee: user?.displayName || 'Coordinator',
        dueDate: '2027-03-25',
        priority: 'Normal',
        completed: false,
      },
    ];
    await addTasks(starter);
  };

  const [pendingTask, setPendingTask] = useState<string | null>(null);
  const taskLocked = lifecycleWindow.isReadOnly || !!pendingTask;
  const workspaceActor = user && { actorUid: user.uid, actorName: user.displayName || 'Workspace member' };

  const recordWorkspaceEvent = (params: {
    action: string;
    target: string;
    eventType: string;
    category: NotificationCategory;
    priority?: NotificationPriority;
    description: string;
    routeTab?: ExhibitorTab;
    entityId?: string;
    eventKey?: string;
    scope?: 'orders' | 'documents' | 'workspace';
  }) => {
    const actorName = workspaceActor?.actorName || workspace.companyName;
    setWorkspaceAudit((prev) => [
      { action: params.action, target: params.target, actor: actorName, at: Date.now(), scope: params.scope ?? 'workspace' },
      ...prev.slice(0, 49),
    ]);
    if (!user?.uid) return;
    void emitPlatformEvent({
      eventType: params.eventType,
      category: params.category,
      priority: params.priority ?? 'informational',
      title: params.action,
      description: params.description,
      actorUid: user.uid,
      actorName,
      recipientUids: [user.uid],
      role: 'exhibitor',
      exhibitionId: workspace.exhibitionId,
      exhibitionName: workspace.exhibitionName,
      entityType: 'workspace',
      entityId: params.entityId || workspace.id,
      eventKey: params.eventKey,
      actionStatus: params.priority === 'urgent' || params.priority === 'action_required' ? 'pending' : 'none',
      destination: {
        role: 'exhibitor',
        route: `exhibitor/${params.routeTab || activeTab}`,
        exhibitionId: workspace.exhibitionId,
        entityId: params.entityId || workspace.id,
      },
    }).catch(() => {});
  };

  const addTasks = async (items: Omit<WorkspaceTask, 'id' | 'createdAt' | 'updatedAt'>[]) => {
    if (taskLocked || !workspaceActor) return;
    setPendingTask('creating');
    try {
      await trackSync(createWorkspaceTasks(workspace.id, items, tasks, workspaceActor));
      if (items.length === 1) setTaskTitle('');
      recordWorkspaceEvent({
        action: items.length === 1 ? 'Task added' : 'Starter checklist added',
        target: items.length === 1 ? items[0].title : formatPlural(items.length, 'task'),
        eventType: 'workspace_task_created',
        category: 'projects',
        description: items.length === 1 ? `Added task "${items[0].title}".` : `Loaded ${formatPlural(items.length, 'starter task')}.`,
        routeTab: 'tasks',
      });
      notify.success(items.length === 1 ? 'Task added' : 'Starter checklist added',
        items.length === 1 ? items[0].title : formatPlural(items.length, 'task'));
      setReadiness(Math.round(tasks.filter(t => t.completed).length * 100 / (tasks.length + items.length)));
      await loadAll();
    } catch (error) {
      notify.error(getErrorMessage(error));
      return;
    } finally {
      setPendingTask(null);
    }
    await onWorkspaceMutated();
  };

  const handleCreateTask = async (event: React.FormEvent) => {
    event.preventDefault();
    await addTasks([{
      title: taskTitle.trim(),
      category: taskCategory.trim(),
      assignee: taskAssignee.trim() || 'Team',
      dueDate: taskDueDate,
      priority: taskPriority,
      completed: false,
    }]);
  };

  // A toast may outlive the workspace or a later edit to the same task.
  const undoTask = React.useRef<((id: string, completed: boolean) => void) | null>(null);
  const revisions = React.useRef(new Map<string, number>());
  React.useLayoutEffect(() => {
    undoTask.current = (id, completed) => {
      const current = tasks.find(item => item.id === id);
      if (!current || current.completed !== completed || taskLocked || loading) {
        notify.info('Check the current task status before changing it again.');
        return;
      }
      void handleToggleTask(current, true);
    };
    return () => { undoTask.current = null; };
  });

  const handleToggleTask = async (t: WorkspaceTask, undo = false) => {
    if (lifecycleWindow.isReadOnly || pendingTask || !workspaceActor) return;
    setPendingTask(t.id);
    const show = (completed: boolean) => setTasks(prev =>
      prev.map(item => item.id === t.id ? { ...item, completed } : item)
    );
    show(!t.completed);
    try {
      setReadiness(await trackSync(toggleWorkspaceTask(workspace.id, t, tasks, workspaceActor)));
      const version = (revisions.current.get(t.id) ?? 0) + 1;
      revisions.current.set(t.id, version);
      if (!undo) {
        recordWorkspaceEvent({
          action: t.completed ? 'Task reopened' : 'Task completed',
          target: t.title,
          eventType: t.completed ? 'workspace_task_reopened' : 'workspace_task_completed',
          category: 'projects',
          description: `${t.completed ? 'Reopened' : 'Completed'} task "${t.title}".`,
          routeTab: 'tasks',
          entityId: t.id,
        });
      }
      if (undo) notify.success('Task change undone', t.title);
      else notify.successWithAction(t.completed ? 'Task reopened' : 'Task completed', {
        label: 'Undo',
        onClick: () => {
          if (!undoTask.current || revisions.current.get(t.id) !== version) {
            notify.info('Return to the checklist to review this task.');
            return;
          }
          undoTask.current(t.id, !t.completed);
        },
      }, t.title);
    } catch (err) {
      show(t.completed);
      notify.error(getErrorMessage(err));
      return;
    } finally {
      setPendingTask(null);
    }
    try { await onWorkspaceMutated(); }
    catch { notify.error('Task saved. Refresh to update workspace totals.'); }
  };

  const handleDeleteTask = async (task: WorkspaceTask) => {
    if (taskLocked || !workspaceActor) return;
    const taskId = task.id;
    setConfirmDeleteTaskId(null);
    setPendingTask(taskId);
    try {
      setReadiness(await trackSync(deleteWorkspaceTask(workspace.id, taskId, tasks, workspaceActor)));
      setTasks(prev => prev.filter(item => item.id !== taskId));
      recordWorkspaceEvent({
        action: 'Task deleted',
        target: task.title,
        eventType: 'workspace_task_deleted',
        category: 'projects',
        priority: 'action_required',
        description: `Deleted task "${task.title}".`,
        routeTab: 'tasks',
        entityId: taskId,
      });
      notify.success('Task deleted', task.title);
    } catch (error) {
      notify.error(getErrorMessage(error));
      return;
    } finally {
      setPendingTask(null);
    }
    await onWorkspaceMutated();
  };

  const handleSaveNotes = async () => {
    if (lifecycleWindow.isReadOnly || savingNotes || !notesDirty) return;
    setSavingNotes(true);
    setNotesError('');
    const text = teamNotes.trim();
    try {
      await trackSync(updateWorkspacePlanningMeta(workspace.id, {teamNotes: text}));
      setSavedNotes(text);
      setTeamNotes(text);
      notify.success('Team notes saved');
    } catch (error) {
      setNotesError(getErrorMessage(error) + ' Your notes are still here. Try saving again.');
      return;
    } finally {
      setSavingNotes(false);
    }
    await onWorkspaceMutated();
  };

  const [expenseBusy, setExpenseBusy] = useState(false);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleWindow.isReadOnly || expenseBusy || !expTitle.trim() || !workspaceActor) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || value > 5000000) return;
    setExpenseBusy(true);
    try {
      await trackSync(createWorkspaceExpense(workspace.id, {
        title: expTitle.trim(),
        category: expCat,
        estimatedAmount: value,
        committedAmount: expenseStage === 'estimate' ? 0 : value,
        actualAmount: expenseStage === 'paid' ? value : 0,
        source: 'manual',
      }, workspaceActor));
      recordWorkspaceEvent({
        action: 'Expense added',
        target: `${expTitle.trim()} · ${formatMoney(value)} · ${expenseStage}`,
        eventType: 'workspace_expense_added',
        category: 'payments',
        description: `Logged expense "${expTitle.trim()}" (${expCat}).`,
        routeTab: 'budget',
      });
      setExpTitle('');
      setAmount('');
      setExpenseStage('estimate');
      notify.success('Expense added');
      await loadAll();
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setExpenseBusy(false);
    }
  };

  const advanceExpense = async (expense: WorkspaceExpense, commit: boolean) => {
    const nextAmount = commit ? expense.estimatedAmount : expense.committedAmount;
    if (nextAmount <= 0) return;
    if (lifecycleWindow.isReadOnly || expenseBusy || !workspaceActor) return;
    setExpenseBusy(true);
    try {
      await trackSync(
        updateWorkspaceExpense(
          workspace.id,
          expense.id,
          commit ? { committedAmount: nextAmount } : { actualAmount: nextAmount },
          workspaceActor
        )
      );
      recordWorkspaceEvent({
        action: commit ? 'Expense committed' : 'Expense marked paid',
        target: `${expense.title} · ${formatMoney(nextAmount)}`,
        eventType: commit ? 'workspace_expense_committed' : 'workspace_expense_paid',
        category: 'payments',
        description: `Marked "${expense.title}" as ${commit ? 'committed' : 'paid'} (${formatMoney(nextAmount)}).`,
        routeTab: 'budget',
        entityId: expense.id,
      });
      notify.success(commit ? 'Expense committed' : 'Expense marked paid', `${expense.title} (${formatMoney(nextAmount)})`);
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setExpenseBusy(false);
    }
  };

  const handleRemoveExpense = async (expense: WorkspaceExpense) => {
    if (lifecycleWindow.isReadOnly || expenseBusy || !workspaceActor) return;
    setConfirmRemoveExpenseId(null);
    setExpenseBusy(true);
    try {
      await trackSync(deleteWorkspaceExpense(workspace.id, expense.id, workspaceActor));
      setExpenses(current => current.filter(item => item.id !== expense.id));
      recordWorkspaceEvent({
        action: 'Expense removed',
        target: `${expense.title} · ${formatMoney(expense.committedAmount)}`,
        eventType: 'workspace_expense_removed',
        category: 'payments',
        priority: 'action_required',
        description: `Removed expense "${expense.title}" from workspace budget.`,
        routeTab: 'budget',
        entityId: expense.id,
      });
      notify.success('Expense removed');
    } catch (error) {
      notify.error(getErrorMessage(error));
    } finally {
      setExpenseBusy(false);
    }
  };

  const handleConfirmRentalReceipt = async (order: RentalOrder) => {
    if (lifecycleWindow.isReadOnly || !user) return;
    await updateRentalOrderStatus({
      order,
      status: 'In use',
      actorUid: user.uid,
      actorName: user.displayName || workspace.companyName,
      isAdminAction: false,
    });
    recordWorkspaceEvent({
      action: 'Rental receipt confirmed',
      target: `${order.orderNumber} · Stand ${order.standNumber}`,
      eventType: 'rental_receipt_confirmed',
      category: 'orders',
      description: `Confirmed stand receipt for ${order.orderNumber} (${order.itemSummary}).`,
      routeTab: 'orders',
      entityId: order.id,
      scope: 'orders',
    });
    notify.success('Delivery receipt confirmed', `${order.orderNumber} is now marked In use.`);
  };

  const handleEscalateRentalOrder = async (order: RentalOrder) => {
    if (!user) return;
    recordWorkspaceEvent({
      action: 'Rental dispatch SLA alert',
      target: `${order.orderNumber} · Stand ${order.standNumber}`,
      eventType: 'rental_sla_escalation',
      category: 'orders',
      priority: 'urgent',
      description: `Order ${order.orderNumber} (${order.status}, start ${order.startDate}) escalated for dispatch review.`,
      routeTab: 'orders',
      entityId: order.id,
      eventKey: `rental-sla:${order.id}:${order.status}`,
      scope: 'orders',
    });
    notify.success('SLA alert logged', order.orderNumber);
  };

  const handleEscalateWorkspaceAlerts = async () => {
    if (escalatingWorkspace) return;
    setEscalatingWorkspace(true);
    try {
      const parts: string[] = [];
      if (overdueTasks.length > 0) parts.push(formatPlural(overdueTasks.length, 'overdue task'));
      if (isOverBudget) parts.push(`over budget by ${formatMoney(overBudgetAmount)}`);
      if (deliveredRentalsCount > 0) parts.push(formatPlural(deliveredRentalsCount, 'delivered rental awaiting receipt'));
      recordWorkspaceEvent({
        action: 'Workspace SLA alert sent',
        target: workspace.exhibitionName,
        eventType: 'workspace_sla_escalation',
        category: 'projects',
        priority: 'urgent',
        description: parts.length ? `Attention needed: ${parts.join(', ')}.` : 'Workspace SLA check triggered.',
        routeTab: 'overview',
        eventKey: `ws-sla:${workspace.id}`,
      });
      setConfirmEscalateWorkspace(false);
      notify.success('Workspace SLA alert sent');
    } finally {
      setEscalatingWorkspace(false);
    }
  };

  const handleInviteTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleWindow.isReadOnly || !user || !memberName.trim() || !memberEmail.trim()) return;
    const invitedName = memberName.trim();
    const invitedEmail = memberEmail.trim();
    await inviteWorkspaceTeamMember({
      workspaceId: workspace.id,
      exhibitionName: workspace.exhibitionName,
      companyName: workspace.companyName,
      name: invitedName,
      email: invitedEmail,
      roleTitle: memberRole.trim() || 'Team Member',
      actorUid: user.uid,
    });
    recordWorkspaceEvent({
      action: 'Team member invited',
      target: `${invitedName} (${invitedEmail})`,
      eventType: 'workspace_team_invited',
      category: 'system',
      description: `Invited ${invitedName} as ${memberRole.trim() || 'Team Member'}.`,
      routeTab: 'team',
    });
    setMemberName('');
    setMemberEmail('');
    setShowInviteForm(false);
    await loadAll();
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleWindow.isReadOnly || !docTitle.trim() || !docUrl.trim()) return;
    const title = docTitle.trim();
    await addWorkspaceDocument(workspace.id, {
      title,
      category: docCat,
      referenceUrl: docUrl.trim(),
      approvalStatus: 'Submitted',
    });
    recordWorkspaceEvent({
      action: 'Document submitted',
      target: `${title} · ${docCat}`,
      eventType: 'workspace_document_submitted',
      category: 'projects',
      priority: 'action_required',
      description: `Submitted "${title}" (${docCat}) for organiser sign-off.`,
      routeTab: 'documents',
      scope: 'documents',
    });
    setDocTitle('');
    setDocUrl('');
    setShowAddDocForm(false);
    await loadAll();
  };

  const commitDocApprovalStatus = async (docItem: WorkspaceDocument, nextStatus: WorkspaceDocument['approvalStatus']) => {
    if (updatingDocId) return;
    setUpdatingDocId(docItem.id);
    try {
      await updateDocumentApprovalStatus(workspace.id, docItem.id, nextStatus);
      recordWorkspaceEvent({
        action: `Document marked ${nextStatus}`,
        target: `${docItem.title} · ${docItem.category}`,
        eventType: 'workspace_document_status',
        category: 'projects',
        priority: nextStatus === 'Approved' ? 'informational' : 'action_required',
        description: `"${docItem.title}" approval status changed from ${docItem.approvalStatus} to ${nextStatus}.`,
        routeTab: 'documents',
        entityId: docItem.id,
        scope: 'documents',
      });
      setPendingDocApproval(null);
      notify.success('Document status updated', `${docItem.title} · ${nextStatus}`);
      await loadAll();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setUpdatingDocId(null);
    }
  };

  const activeProject = workspaceProjects[0] ?? null;
  const acceptedStandQuote = activeProject
    ? workspaceQuotes.find((quote) => quote.id === activeProject.quotationId)
      ?? workspaceQuotes.find((quote) => quote.briefId === activeProject.briefId)
    : workspaceQuotes.find((quote) => quote.status === 'Accepted');
  const standDateLabel = (value: unknown) => {
    const date = asDate(value);
    return date ? formatDate(date.toISOString().slice(0, 10)) : undefined;
  };
  const earliestStandBrief = [...workspaceBriefs].sort(
    (a, b) => (asDate(a.createdAt)?.getTime() ?? 0) - (asDate(b.createdAt)?.getTime() ?? 0)
  )[0];
  const standStages: StandProject['stage'][] = [
    'Contract confirmed',
    'Design approval',
    'Fabrication',
    'Installation',
    'Completed',
  ];
  const standStageIndex = activeProject ? standStages.indexOf(activeProject.stage) : -1;
  const financeTone = (status: string): 'success' | 'warning' | 'neutral' => {
    const value = status.toLowerCase();
    if (['completed', 'closed', 'returned', 'delivered', 'in use', 'approved', 'paid'].some((key) => value.includes(key))) return 'success';
    if (['confirmed', 'reserved', 'fabrication', 'installation', 'contract confirmed', 'design approval', 'submitted', 'draft', 'issued'].some((key) => value.includes(key))) return 'warning';
    return 'neutral';
  };
  const workspaceInvoices = useMemo(
    () => documents.filter((document) => document.category === 'Invoice'),
    [documents]
  );
  const purchaseRows = [
    ...workspaceRentals.map((order) => ({
      id: 'rental:' + order.id,
      label: order.orderNumber,
      detail: `${order.itemSummary} · ${formatDateRange(order.startDate, order.endDate)}`,
      amount: order.totalAmount,
      status: order.status,
    })),
    ...(activeProject ? [{
      id: 'project:' + activeProject.id,
      label: `${activeProject.partnerName} · stand contract`,
      detail: `Stand build · ${activeProject.stage}`,
      amount: activeProject.contractValue,
      status: activeProject.stage,
    }] : []),
  ];
  const invoiceRows = [
    ...workspaceInvoices.map((document) => ({
      id: 'document:' + document.id,
      label: document.title,
      detail: `Invoice record · ${document.referenceUrl}`,
      amount: undefined,
      status: document.approvalStatus,
    })),
    ...workspaceRentals.map((order) => ({
      id: 'receipt:' + order.id,
      label: `${order.orderNumber} · rental invoice`,
      detail: `Equipment and refundable deposit ${formatMoney(order.depositAmount)}`,
      amount: order.totalAmount,
      status: order.status,
    })),
  ];

  const scheduledMeetingsCount = useMemo(
    () => appointments.filter((a) => a.status !== 'Cancelled').length,
    [appointments]
  );
  const hotLeadsCount = useMemo(
    () => leads.filter((l) => l.rating === 'Hot').length,
    [leads]
  );
  const leadPipelineTotal = useMemo(
    () => leads.reduce((s, l) => s + (l.estimatedValue || 0), 0),
    [leads]
  );

  const follow = (tab: ExhibitorTab, label: string, inverse = false) => (
    <UiButton variant="plain" size="custom" type="button"
      aria-label={'Open ' + label} title={'Open ' + label}
      onClick={() => onTabChange(tab)}
      className={'inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 ' +
        (inverse ? 'text-white hover:bg-white/15' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')}>
      <ArrowUpRight size={20} aria-hidden="true" />
    </UiButton>
  );

  const insightSlides = [
    {
      kicker: 'Readiness',
      action: follow('tasks', 'checklist', true),
      metric: formatPercent(readiness),
      headline:
        !tasks.length ? "Start your exhibition checklist" : openTasks.length === 0
          ? 'All tracked exhibition tasks are complete'
          : `${formatPlural(openTasks.length, 'preparation milestone')} remaining`,
      detail: !tasks.length ? "Add tasks or load the starter checklist." : `${formatNumber(completedTasksCount)} of ${formatNumber(tasks.length)} checklist items signed off for Stand ${workspace.standNumber || 'TBD'}.`,
    },
    {
      kicker: 'Stand engagement',
      action: follow('leads', 'leads', true),
      metric: `${formatNumber(leads.length)} leads`,
      headline: `${formatPlural(scheduledMeetingsCount, 'stand meeting')} · ${formatNumber(hotLeadsCount)} Hot`,
      detail: `${formatMoney(leadPipelineTotal)} estimated pipeline recorded exclusively in this workspace.`,
    },
    {
      kicker: 'Budget headroom',
      action: follow('budget', 'budget', true),
      metric: formatMoney(remainingBudget),
      headline: `${formatPercent(committedPct)} of ${formatMoney(plannedBudget)} cap committed`,
      detail: `${formatPlural(workspaceRentals.length, 'Exclusives rental order')} (${formatMoney(exclusivesTotal)}) linked to this show.`,
    },
  ];

  const workspacePresence: Person[] = useMemo(() => {
    const userEmail = user?.email?.toLowerCase();
    const mapped: Person[] = team.map((m) => ({
      name: m.name,
      role: m.roleTitle,
      image: userEmail && m.email?.toLowerCase() === userEmail ? user?.photoURL || undefined : undefined,
      status: m.status === 'active' ? 'online' : 'away',
      statusLabel: m.status,
    }));
    const alreadyListed = Boolean(userEmail && team.some((m) => m.email?.toLowerCase() === userEmail));
    if (user && !alreadyListed) {
      mapped.unshift({
        name: user.displayName || user.email || 'Workspace lead',
        role: 'Workspace lead',
        image: user.photoURL || undefined,
        status: 'online',
        statusLabel: 'online',
      });
    }
    return mapped;
  }, [team, user]);

  const [reportEntry,setReportEntry]=useState<'Performance'|'Downloads'>('Performance')
  useEffect(()=>{if(activeTab!=='reports')setReportEntry('Performance')},[activeTab])
  const [leadEntry, setLeadEntry] = useState<'capture'|'meetings'>()
  useEffect(()=>{if(activeTab!=='leads')setLeadEntry(undefined)},[activeTab])
  const openLeads=(entry:'capture'|'meetings')=>{
    setLeadEntry(entry)
    onTabChange('leads')
  }
  const live=dashboardDesign==='current' && lifecycleWindow.phase==='live' && workspace.licenceStatus==='active'
  const meetingSchedule=appointments.filter(a=>a.status!=='Cancelled')
    .sort((a,b)=>(a.slotDate+a.slotTime).localeCompare(b.slotDate+b.slotTime))
    .map(a=>({date:a.slotDate,title:a.slotTime+' · '+a.visitorName}))
  const meetingTools=()=>openLeads('meetings')
  const showBoard=()=>onTabChange('leads')
  const activeMembers=team.filter(m=>m.status==='active').length
  const liveMetrics:React.ComponentProps<typeof WorkspaceOverview>['metrics']=[
    ['Leads',leads.length,showBoard],
    ['Hot',hotLeadsCount,showBoard],
    ['Warm',leads.filter(l=>l.rating==='Warm').length,showBoard],
    ['Meetings',meetingSchedule.length,meetingTools],
    ['Scheduled',appointments.filter(a=>a.status==='Scheduled'||a.status==='Rescheduled').length,meetingTools],
    ['Checked in',appointments.filter(a=>a.status==='Checked in').length,meetingTools],
    ['Team',activeMembers,()=>onTabChange('team')],
  ]
  const results=dashboardDesign==='current' && ['reporting','expired'].includes(lifecycleWindow.phase)
  const resultsRoi=useMemo(
    () => results
      ? computeWorkspaceRoiReport({
          plannedBudget,
          expenses: countedExpenses,
          leads,
          appointments,
          attributedGrossProfit: null,
        })
      : null,
    [results, plannedBudget, countedExpenses, leads, appointments]
  );
  const resultsArchive=useMemo(() => {
    if (!results || !resultsRoi) return null;
    const preview=buildConsolidatedExhibitionArchive({
      workspace,
      exhibition,
      metrics: resultsRoi,
      leads,
      appointments,
      expenses: countedExpenses,
      documents,
      attributedGrossProfit: null,
    });
    let record:{signature?:string;downloadedAt?:string}|null=null;
    try {
      const raw=localStorage.getItem(`kapt:archive:${workspace.id}`);
      record=raw?JSON.parse(raw):null;
    } catch {
      record=null;
    }
    return {
      status: archiveFreshness(record?.signature, preview.signature),
      downloadedAt: record?.downloadedAt,
    };
  }, [results, resultsRoi, workspace, exhibition, leads, appointments, countedExpenses, documents]);
  const followUps=leads.filter(l=>l.followUpDate).map(l=>({date:l.followUpDate,title:l.fullName}))
  const archiveStatusLabel=resultsArchive?.status==='current'
    ? 'Archive up to date'
    : resultsArchive?.status==='stale'
    ? 'Updated version available'
    : 'Not downloaded';
  const resultMetrics:React.ComponentProps<typeof WorkspaceOverview>['metrics']=[
    ['Leads',leads.length,showBoard],
    ['Qualified',leads.filter(l=>l.rating==='Hot'||l.rating==='Warm').length,showBoard],
    ['Meetings held',appointments.filter(a=>a.status==='Completed'||a.status==='Checked in').length,meetingTools],
    ['Follow-ups',followUps.length,showBoard],
    ['Est. pipeline',formatMoney(estimatedPipeline(leads)),showBoard],
    ['Cost / lead',resultsRoi?.costPerLead==null?'—':formatMoney(resultsRoi.costPerLead),()=>onTabChange('reports')],
    ['Access',lifecycleWindow.phase==='expired'?'Archived':lifecycleWindow.label,()=>onTabChange('reports')],
  ]
  const planning=!results&&!live
  const checklist=()=>onTabChange('tasks')
  const budget=()=>onTabChange('budget')
  const prepareMetrics:React.ComponentProps<typeof WorkspaceOverview>['metrics']=[
    ['Tasks',tasks.length,checklist],
    ['Stand briefs',workspaceBriefs.length,()=>onTabChange('builders')],
    ['Overdue',overdueTasks.length,checklist],
    ['Rental orders',workspaceRentals.length,()=>onTabChange('orders')],
    ['Budget',formatMoney(plannedBudget),budget],
    ['Committed',formatMoney(totalCommitted),budget],
    [isOverBudget?'Over budget':'Remaining',plannedBudget>0?formatMoney(isOverBudget?overBudgetAmount:remainingBudget):'—',budget],
  ]
  const currentBudget = activeTab === "budget" && dashboardDesign === "current"
  const budgetEditor = showBudgetLimitEditor && !lifecycleWindow.isReadOnly && (
    <ValidatedForm data-reveal="" className="grid gap-4 pt-2" onSubmit={async event=>{
    event.preventDefault()
    if(lifecycleWindow.isReadOnly) return
    const next=Number(budgetDraft)
    try {
      await updateWorkspacePlanningMeta(workspace.id,{plannedBudget:next})
      setPlannedBudget(next)
      setShowBudgetLimitEditor(false)
      notify.success('Budget limit saved', formatMoney(next))
    } catch(error) {
      notify.error(/permission[-_]denied|insufficient permissions/i.test(getErrorMessage(error))
        ? 'Budget limit not saved. Check your workspace access and try again.'
        : 'Budget limit not saved. Check your connection and try again.')
      return
    }
    try { await onWorkspaceMutated() }
    catch { notify.error('Budget saved. Refresh to update totals.') }
  }}>
    <FormField label="Planned total budget (USD)" hint="Enter a value from 0 to 10,000,000.">
      <AmountInput id="budget-limit" required min={0} max={10000000} step="0.01"
        value={budgetDraft} onChange={event=>setBudgetDraft(event.target.value)} />
    </FormField>
    <Button type="submit" variant="primary" size="sm" className="justify-self-end">Save limit</Button>
  </ValidatedForm>
  )

  return (
    <div className="space-y-6">
      {activeTab !== 'exclusives' && !(activeTab==='leads' && dashboardDesign==='current' && !lifecycleWindow.isReadOnly) && <DashboardHeader
        title={{overview: 'Overview', tasks: 'Checklist', budget: 'Budget', orders: 'Orders & deliveries', exclusives: 'Exclusives',
          builders: 'Stand builders', leads: 'Leads & QR', reports: 'Reports & ROI',
          team: 'Team', documents: 'Documents', announcements: 'Announcements'}[activeTab]}
        stage={live||results?lifecycleWindow.phase:undefined}
        purpose={pagePurpose.exhibitor[activeTab]}
        showPurpose={dashboardDesign === 'classic' || (!currentBudget && activeTab !== 'orders' && activeTab !== 'reports')}
        selection={[workspace.exhibitionName, 'Stand ' + (workspace.standNumber || 'TBD')].join(' · ')}
        context={[activeTab==='overview' && dashboardDesign==='current' && lifecycleWindow.phase==='before' && openingCountdown(todayIso,exhibition?.startDate),workspace.companyName, workspace.accessSource === 'organiser_invited' ? 'Organiser invited' : 'Direct access'].filter(Boolean).join(' · ')}
      >
        {dashboardDesign==='current' && activeTab==='overview' && allWorkspaces.length>1 && (
          <div className="ds2 workspace-overview min-w-0 max-w-full">
            <div className="worklab" style={{marginBottom:0}}>
              <select aria-label="Switch exhibition" value={workspace.id}
                onChange={event=>onSelectWorkspace(event.currentTarget.value)}>
                {allWorkspaces.map(item=><option key={item.id} value={item.id}>
                  {item.exhibitionName} · Stand {item.standNumber||'TBD'} · {item.licenceStatus}
                </option>)}
              </select>
            </div>
          </div>
        )}
        {currentBudget && !lifecycleWindow.isReadOnly && (
          <Button variant="secondary" size="sm" aria-expanded={showBudgetLimitEditor}
            disabled={loading || !!loadError}
            onClick={()=>{setBudgetDraft(String(plannedBudget));setShowBudgetLimitEditor(v=>!v)}}>
            {showBudgetLimitEditor?'Close editor':'Edit budget limit'}
          </Button>
        )}
        {activeTab==='orders' && dashboardDesign==='current' && <>
          <Button variant="secondary" size="sm" onClick={()=>{window.location.hash='exhibitor/exclusives/activity'}}>
            Service requests <ArrowUpRight size={16} aria-hidden/>
          </Button>
          <Button variant="secondary" size="sm" disabled={loading||refreshing} loading={refreshing} onClick={()=>void loadAll(true)}>
            <RefreshCw size={16} aria-hidden/> Refresh
          </Button>
        </>}
        {activeTab==='overview' && results && <>
          <Button variant="secondary" size="sm" onClick={()=>{setReportEntry('Downloads');onTabChange('reports')}}>Downloads</Button>
          <Button variant="primary" size="sm" onClick={()=>onTabChange('reports')}>View results <ArrowRight/></Button>
        </>}
        {activeTab==='overview' && live && <>
          <Button variant="secondary" size="sm" onClick={()=>openLeads('meetings')}>Stand QR &amp; meetings</Button>
          <Button variant="primary" size="sm" onClick={()=>openLeads('capture')}><Plus size={16}/>Capture lead</Button>
        </>}
        {activeTab === 'overview' && !live && !results && !lifecycleWindow.isReadOnly && (
          <Button variant="primary" size="sm" onClick={() => onTabChange('tasks')}>
            Open checklist <ArrowRight />
          </Button>
        )}
      </DashboardHeader>}

      {/* Read-Only Expiration Archive Banner (§16.5) */}
      {lifecycleWindow.isReadOnly && (
        <SurfaceCard padding="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <Lock className="w-4 h-4 text-danger mt-1 shrink-0" />
              <div className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{lifecycleWindow.label}: </span>
                {lifecycleWindow.detail}
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={() => onTabChange('reports')}>
              Download final archive
            </Button>
          </div>
        </SurfaceCard>
      )}

      {/* Organiser Announcements Banner */}
      {announcements.length > 0 && activeTab === 'overview' && (() => {
        const focusedAnnouncement =
          (highlightedAnnouncementId
            ? announcements.find((a) => a.id === highlightedAnnouncementId)
            : undefined) ?? announcements[0];
        const isHighlighted = highlightedAnnouncementId === focusedAnnouncement.id;
        return (
          <div
            id="exhibitor-announcement-banner"
            className={isHighlighted ? 'rounded-2xl ring-2 ring-foreground/30' : undefined}
          >
            <SurfaceCard padding="p-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Megaphone className="w-4 h-4 text-warning mt-1 shrink-0" />
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        Organiser update: {focusedAnnouncement.title}
                      </span>
                      {focusedAnnouncement.pinned && (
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
                        <span className="truncate">{workspace.exhibitionName}</span>
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{focusedAnnouncement.body}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onTabChange('announcements')}
                  className="shrink-0"
                >
                  {unreadAnnouncementsCount > 0
                    ? `Open inbox (${formatNumber(unreadAnnouncementsCount)})`
                    : 'View history'}
                </Button>
              </div>
            </SurfaceCard>
          </div>
        );
      })()}

      {loadError ? <LoadFailure operation="exhibitor records" error={loadError} retry={loadAll} /> : loading ? (
        <WorkspaceSkeleton label="Loading exhibition dashboard…" />
      ) : activeTab === 'overview' ? (<>
        <WorkspaceOverview role="Exhibitor" calendarDay={todayIso} activity={planning?"Tasks due":"Leads"} dates={planning?tasks.map(t=>t.dueDate):leads.map(l=>l.createdAt??l.captureDay)}
          schedule={results?followUps:live?meetingSchedule:openTasks.map(t=>({date:t.dueDate,title:t.title}))}
          preparation={results||live?undefined:[...openTasks,...completedTasks].map(t=>({
            title:t.title,done:t.completed,due:t.dueDate,
            toggle:taskLocked||!workspaceActor?undefined:()=>void handleToggleTask(t)
          }))}
          metrics={results?resultMetrics:live?liveMetrics:prepareMetrics}>
        <StaggerGroup className="exhibitor-overview space-y-6">
          {(overdueTasks.length > 0 || isOverBudget || isNearBudgetLimit || deliveredRentalsCount > 0) && (
            <SurfaceCard padding="p-4" className="space-y-4 border-warning/40 bg-warning/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <AlertTriangle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
                  <span>Live SLA &amp; workspace alerts</span>
                  {lastSyncedAt > 0 && (
                    <span className="font-normal text-muted-foreground">
                      · Updated {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!confirmEscalateWorkspace && (
                    <Button type="button" size="sm" variant="secondary" onClick={() => setConfirmEscalateWorkspace(true)}>
                      <BellRing className="h-4 w-4" aria-hidden="true" />
                      Notify overdue
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="ghost" loading={refreshing} onClick={() => void loadAll(true)}>
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Refresh
                  </Button>
                </div>
              </div>
              {confirmEscalateWorkspace && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-4 text-sm">
                  <span className="text-foreground">
                    Log an SLA notification alert for this workspace’s overdue tasks, budget, and delivery items?
                  </span>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="danger" loading={escalatingWorkspace} onClick={() => void handleEscalateWorkspaceAlerts()}>
                      Send alert
                    </Button>
                    <Button type="button" size="sm" variant="secondary" disabled={escalatingWorkspace} onClick={() => setConfirmEscalateWorkspace(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {overdueTasks.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setTaskFilter('overdue');
                      onTabChange('tasks');
                    }}
                  >
                    <Clock className="h-4 w-4 text-danger" aria-hidden="true" />
                    {formatPlural(overdueTasks.length, 'overdue task')}
                  </Button>
                )}
                {isOverBudget && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => onTabChange('budget')}>
                    <AlertTriangle className="h-4 w-4 text-danger" aria-hidden="true" />
                    Over budget by {formatMoney(overBudgetAmount)}
                  </Button>
                )}
                {!isOverBudget && isNearBudgetLimit && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => onTabChange('budget')}>
                    <Wallet className="h-4 w-4 text-warning" aria-hidden="true" />
                    {formatPercent(committedPct)} budget committed
                  </Button>
                )}
                {deliveredRentalsCount > 0 && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => onTabChange('orders')}>
                    <Armchair className="h-4 w-4 text-warning" aria-hidden="true" />
                    {formatPlural(deliveredRentalsCount, 'delivered rental')} awaiting receipt
                  </Button>
                )}
              </div>
            </SurfaceCard>
          )}

          <div className="kapt-tiles kapt-metrics grid gap-4">
            <SurfaceCard className="kapt-featured" padding="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Checklist readiness</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <CheckSquare className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
                <CountUp>{formatPercent(readiness)}</CountUp>
              </div>
              <div className="mt-1 text-sm text-subtle">
                {formatNumber(completedTasksCount)} of {formatNumber(tasks.length)} tasks done
                {overdueTasks.length > 0 && ` · ${formatNumber(overdueTasks.length)} overdue`}
              </div>
            </SurfaceCard>

            <SurfaceCard padding="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Leads captured</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <Contact2 className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
                <CountUp>{formatNumber(leads.length)}</CountUp>
              </div>
              <div className="mt-1 text-sm text-subtle">{formatNumber(hotLeadsCount)} hot · {formatMoney(leadPipelineTotal)} pipeline</div>
            </SurfaceCard>

            <SurfaceCard padding="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Meetings scheduled</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
                <CountUp>{formatNumber(scheduledMeetingsCount)}</CountUp>
              </div>
              <div className="mt-1 text-sm text-subtle">Stand {workspace.standNumber || 'TBD'} visitor appointments</div>
            </SurfaceCard>

            <SurfaceCard padding="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Budget remaining</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className={`mt-2 font-display text-3xl font-semibold tabular-nums [overflow-wrap:anywhere] ${isOverBudget ? 'text-danger' : 'text-foreground'}`}>
                {isOverBudget ? `-${formatMoney(overBudgetAmount)}` : formatMoney(remainingBudget)}
              </div>
              <div className="mt-1 text-sm text-subtle">
                {formatPercent(committedPct)} of {formatMoney(plannedBudget)} committed
              </div>
            </SurfaceCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-4">
              <SurfaceCard className="space-y-4">
                <CardHeader
                  title="Quick actions"
                  subtitle="Jump to the work that moves your exhibition forward."
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 auto-rows-fr">
                  <UiButton variant="plain" size="custom" type="button" onClick={() => onTabChange('exclusives')}
                    className="h-full text-left p-4 rounded-xl border border-border bg-background hover:bg-secondary/40 transition-colors cursor-pointer">
                    <div className="flex h-full items-start justify-between gap-4">
                      <div className="space-y-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground"><Armchair size={16} aria-hidden="true" /></span>
                        <div className="space-y-2">
                          <div className="text-sm font-semibold text-foreground">Order equipment</div>
                          <div className="text-sm text-muted-foreground">Reserve {getTenantProfile().name} Exclusives for your stand</div>
                        </div>
                      </div>
                      <ArrowUpRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-muted-foreground" />
                    </div>
                  </UiButton>

                  <UiButton variant="plain" size="custom" type="button" onClick={() => onTabChange('builders')}
                    className="h-full text-left p-4 rounded-xl border border-border bg-background hover:bg-secondary/40 transition-colors cursor-pointer">
                    <div className="flex h-full items-start justify-between gap-4">
                      <div className="space-y-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground"><Hammer size={16} aria-hidden="true" /></span>
                        <div className="space-y-2">
                          <div className="text-sm font-semibold text-foreground">{workspaceQuotes.length > 0 ? 'Compare builder quotes' : 'Find a stand builder'}</div>
                          <div className="text-sm text-muted-foreground">{workspaceQuotes.length > 0 ? `${formatPlural(workspaceQuotes.length, 'proposal')} ready` : 'Submit your stand brief'}</div>
                        </div>
                      </div>
                      <ArrowUpRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-muted-foreground" />
                    </div>
                  </UiButton>

                  <UiButton variant="plain" size="custom" type="button" onClick={() => onTabChange('leads')}
                    className="h-full text-left p-4 rounded-xl border border-border bg-background hover:bg-secondary/40 transition-colors cursor-pointer sm:col-span-2">
                    <div className="flex h-full items-start justify-between gap-4">
                      <div className="space-y-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground"><Contact2 size={16} aria-hidden="true" /></span>
                        <div className="space-y-2">
                          <div className="text-sm font-semibold text-foreground">Review leads & meetings</div>
                          <div className="text-sm text-muted-foreground">{formatNumber(leads.length)} captured · {formatNumber(hotLeadsCount)} hot · {formatPlural(scheduledMeetingsCount, 'meeting')}</div>
                        </div>
                      </div>
                      <ArrowUpRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-muted-foreground" />
                    </div>
                  </UiButton>

                  <UiButton variant="plain" size="custom" type="button" onClick={() => onTabChange('tasks')}
                    className="h-full text-left p-4 rounded-xl border border-border bg-background hover:bg-secondary/40 transition-colors cursor-pointer">
                    <div className="flex h-full items-start justify-between gap-4">
                      <div className="space-y-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground"><CheckSquare size={16} aria-hidden="true" /></span>
                        <div className="space-y-2">
                          <div className="text-sm font-semibold text-foreground">Open checklist</div>
                          <div className="text-sm text-muted-foreground">Review your readiness checklist</div>
                        </div>
                      </div>
                      <ArrowUpRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-muted-foreground" />
                    </div>
                  </UiButton>
                </div>
              </SurfaceCard>

              <SurfaceCard className="space-y-4">
                <CardHeader
                  title="Preparation milestones"
                  subtitle="The next tasks that affect your exhibition readiness."
                  action={<Button variant="secondary" size="sm" onClick={() => onTabChange('tasks')}>Open checklist</Button>}
                />

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">Exhibition readiness</span>
                    <span className="font-display text-xl font-semibold tabular-nums text-foreground">
                      <CountUp>{formatPercent(readiness)}</CountUp>
                    </span>
                  </div>
                  <Progress aria-label="Exhibition readiness" value={readiness} className="h-2" />
                </div>

                {tasks.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-sm text-muted-foreground">
                      No checklist milestones yet for this exhibition.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button variant="primary" size="sm" disabled={taskLocked} onClick={handleLoadStarterChecklist}>
                        Load starter checklist
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={taskLocked}
                        onClick={() => {
                          setShowAddTaskForm(true);
                          onTabChange('tasks');
                        }}
                      >
                        Add custom task
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-secondary">
                    {tasks.slice(0, 5).map((t) => {
                      const sla = getTaskSla(t);
                      return (
                        <MovingRow as="UiButton" key={t.id}>
                          <UiButton variant="plain" size="custom"
                            type="button"
                            aria-pressed={t.completed} aria-busy={pendingTask === t.id} aria-disabled={!!pendingTask || lifecycleWindow.isReadOnly}
                            onClick={() => handleToggleTask(t)}
                            className="w-full py-4 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-background/70 px-2 -mx-2 rounded-lg"
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <span className={t.completed ? "text-success" : "text-muted-foreground"}><MorphIcon active={t.completed} first={Square} second={CheckSquare} size={16}/></span>
                              <div className="min-w-0">
                                <div
                                  className={`text-sm font-medium truncate ${
                                    t.completed ? 'line-through text-subtle' : 'text-foreground'
                                  }`}
                                >
                                  {t.title}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  {t.category} · Due {formatDate(t.dueDate)}
                                </div>
                              </div>
                            </div>
                            <SemanticStatus tone={sla.tone} label={sla.label} />
                          </UiButton>
                        </MovingRow>
                      );
                    })}
                  </div>
                )}
              </SurfaceCard>

              <StaggerItem>
                <AtmosphericInsightCard slides={insightSlides} />
              </StaggerItem>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <PulseBreakdownCard
                title="Committed expenditure"
                action={follow('budget', 'budget breakdown')}
                heroAmount={formatMoney(totalCommitted)}
                deltaLabel={`${formatPercent(committedPct)} of ${formatMoney(plannedBudget)}`}
                rows={[
                  {
                    label: 'Exhibition space',
                    amountLabel: formatMoney(categoryTotals.get('Exhibition space') ?? 0),
                    percent: plannedBudget
                      ? ((categoryTotals.get('Exhibition space') ?? 0) / plannedBudget) * 100
                      : 0,
                  },
                  {
                    label: 'Stand construction',
                    amountLabel: formatMoney(categoryTotals.get('Stand construction') ?? 0),
                    percent: plannedBudget
                      ? ((categoryTotals.get('Stand construction') ?? 0) / plannedBudget) * 100
                      : 0,
                  },
                  {
                    label: 'Equipment rentals & other',
                    amountLabel: formatMoney(
                      (categoryTotals.get('Equipment rentals') ?? 0) +
                        (categoryTotals.get('Travel and accommodation') ?? 0) +
                        (categoryTotals.get('Other expenses') ?? 0)
                    ),
                    percent: plannedBudget
                      ? (((categoryTotals.get('Equipment rentals') ?? 0) +
                          (categoryTotals.get('Travel and accommodation') ?? 0) +
                          (categoryTotals.get('Other expenses') ?? 0)) /
                          plannedBudget) *
                        100
                      : 0,
                  },
                ]}
              />

              <ExclusivesWidget onBrowse={() => onTabChange('exclusives')} />

              <SurfaceCard className="space-y-4">
                <CardHeader
                  title="ROI snapshot"
                  subtitle="Lead value captured against your exhibition spend."
                  action={<Button variant="secondary" size="sm" onClick={() => onTabChange('reports')}>Open ROI report <ArrowUpRight size={16} aria-hidden="true" /></Button>}
                />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-muted-foreground">Estimated pipeline</div>
                    <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground [overflow-wrap:anywhere]">
                      <CountUp>{formatMoney(leadPipelineTotal)}</CountUp>
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Leads captured</div>
                    <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">
                      <CountUp>{formatNumber(leads.length)}</CountUp>
                    </div>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">{formatNumber(hotLeadsCount)} hot leads ready for follow-up.</div>
              </SurfaceCard>
            </div>
          </div>
        </StaggerGroup>
        </WorkspaceOverview>
        {results && resultsRoi && resultsArchive && (
          <div data-results-summary="">
          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Results summary"
              subtitle="Recorded results and reporting coverage. Missing revenue or conversion records stay marked as not tracked."
              action={<Button variant="secondary" size="sm" onClick={() => { setReportEntry('Downloads'); onTabChange('reports'); }}>Review downloads</Button>}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <div className="text-sm text-muted-foreground">Total leads</div>
                <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{formatNumber(resultsRoi.totalLeads)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Qualified leads</div>
                <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{formatNumber(resultsRoi.qualifiedLeads)}</div>
                <div className="mt-1 text-sm text-subtle">{formatPercent(resultsRoi.qualificationRate, 1)} of leads</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Meetings completed</div>
                <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{formatNumber(resultsRoi.completedMeetings)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Follow-ups outstanding</div>
                <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{formatNumber(followUps.length)}</div>
                <div className="mt-1 text-sm text-subtle">Dated leads only. Completion is not inferred.</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Conversion rate</div>
                <div className="mt-1 font-display text-2xl font-semibold text-foreground">Not tracked</div>
                <div className="mt-1 text-sm text-subtle">Leads have no conversion status.</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Exhibition expenditure</div>
                <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{formatMoney(resultsRoi.exhibitionExpenditure)}</div>
                <div className="mt-1 text-sm text-subtle">Committed cost, or actual cost when nothing is committed.</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Cost per lead</div>
                <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{resultsRoi.costPerLead==null?'—':formatMoney(resultsRoi.costPerLead)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Estimated opportunities</div>
                <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{formatMoney(resultsRoi.pipelineValue)}</div>
                <div className="mt-1 text-sm text-subtle">Estimated value, not actual revenue.</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Realised ROI</div>
                <div className="mt-1 font-display text-2xl font-semibold text-foreground">Not calculated</div>
                <div className="mt-1 text-sm text-subtle">No realised revenue is recorded for this workspace.</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Download progress</div>
                <div className="mt-1 font-display text-2xl font-semibold text-foreground">{archiveStatusLabel}</div>
                <div className="mt-1 text-sm text-subtle">
                  {resultsArchive.downloadedAt ? `Last download ${new Date(resultsArchive.downloadedAt).toLocaleDateString('en-GB')}` : 'Final ZIP archive has not been downloaded.'}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Remaining access</div>
                <div className="mt-1 font-display text-2xl font-semibold text-foreground">{lifecycleWindow.phase==='expired'?'Read-only archive':`${formatPlural(lifecycleWindow.daysRemainingToExpire,'day')} left`}</div>
                <div className="mt-1 text-sm text-subtle">{lifecycleWindow.label}</div>
              </div>
            </div>
          </SurfaceCard>
          </div>
        )}
      </>) : activeTab === 'tasks' ? (() => {
        const displayedOpenTasks =
          taskFilter === 'overdue'
            ? overdueTasks
            : taskFilter === 'completed'
            ? []
            : openTasks;
        const displayedCompletedTasks =
          taskFilter === 'completed'
            ? completedTasks
            : taskFilter === 'all' && showCompletedTasks
            ? completedTasks
            : [];

        return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <SurfaceCard className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm text-muted-foreground tabular-nums">
                <span className="font-semibold text-foreground">{formatPlural(openTasks.length, 'outstanding task')}</span>
                {overdueTasks.length > 0 && (
                  <span className="font-medium text-danger"> · {formatNumber(overdueTasks.length)} overdue</span>
                )}
                {completedTasksCount > 0 && ` · ${formatNumber(completedTasksCount)} completed`}
              </div>
              {!lifecycleWindow.isReadOnly && (
                <Button
                  type="button"
                  variant={showAddTaskForm ? 'secondary' : 'primary'}
                  size="sm"
                  data-create={showAddTaskForm ? undefined : ''}
                  aria-expanded={showAddTaskForm}
                  disabled={taskLocked && !showAddTaskForm}
                  onClick={() => setShowAddTaskForm((v) => !v)}
                >
                  {showAddTaskForm ? 'Close' : (
                    <>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add task
                    </>
                  )}
                </Button>
              )}
            </div>

            {(overdueTasks.length > 0 || dueSoonTasks.length > 0) && (
              <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm ${
                overdueTasks.length > 0
                  ? 'border-danger/30 bg-danger-soft text-danger'
                  : 'border-warning/30 bg-warning/10 text-foreground'
              }`}>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {overdueTasks.length > 0
                      ? `${formatPlural(overdueTasks.length, 'task')} past due date`
                      : `${formatPlural(dueSoonTasks.length, 'task')} due within 3 days`}
                    {overdueTasks.length > 0 && dueSoonTasks.length > 0
                      ? ` · ${formatPlural(dueSoonTasks.length, 'task')} due soon`
                      : ''}
                  </span>
                </div>
                {overdueTasks.length > 0 && taskFilter !== 'overdue' && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => setTaskFilter('overdue')}>
                    Focus overdue
                  </Button>
                )}
              </div>
            )}

            {tasks.length > 0 && (
              <SegmentedTabs
                ariaLabel="Filter checklist tasks"
                value={taskFilter}
                onChange={setTaskFilter}
                options={[
                  { value: 'all', label: `All (${tasks.length})` },
                  { value: 'open', label: `Open (${openTasks.length})` },
                  { value: 'overdue', label: `Overdue (${overdueTasks.length})` },
                  { value: 'completed', label: `Completed (${completedTasks.length})` },
                ]}
              />
            )}

            {pendingTask && <p role="status" className="text-sm text-muted-foreground">Saving checklist changes…</p>}
            {showAddTaskForm && (
            <ValidatedForm data-reveal="" onSubmit={handleCreateTask} className="grid grid-cols-1 max-w-2xl gap-4 rounded-xl border border-border bg-background p-4">
              <FormField label="Task title" hint="Use 2 to 160 characters.">
                <Input id="task-name" maxLength={160} disabled={taskLocked}
                required
                minLength={2}
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Add preparation task..."
                data-create=""
                className="min-h-11 px-4 rounded-lg border border-border bg-card text-sm"
              />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Category">
                  <Input id="task-category" required minLength={2} maxLength={60} disabled={taskLocked}
                  value={taskCategory}
                  onChange={(e) => setTaskCategory(e.target.value)}
                  className="h-10 px-4 rounded-lg border border-border bg-card text-sm"
                />
                </FormField>
                <FormField label="Assignee">
                  <Input id="task-assignee" required minLength={1} maxLength={80} disabled={taskLocked}
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  className="h-10 px-4 rounded-lg border border-border bg-card text-sm"
                />
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Due date">
                  <Input id="task-date" required disabled={taskLocked}
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="h-10 px-2 rounded-lg border border-border bg-card font-mono text-sm"
                />
                </FormField>
                <FormField label="Priority">
                  <select
                    id="task-priority"
                    disabled={taskLocked}
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as 'High' | 'Normal')}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground"
                  >
                    <option value="High">High priority</option>
                    <option value="Normal">Normal priority</option>
                  </select>
                </FormField>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setShowAddTaskForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={taskLocked} variant="primary" size="sm" className="h-10">
                  <Plus className="w-3.5 h-3.5" />
                  Add task
                </Button>
              </div>
            </ValidatedForm>
            )}

            <AnimatePresence initial={false}>{tasks.length === 0 ? (
              <EmptyState
                icon={<CheckSquare className="w-6 h-6" aria-hidden="true" />}
                title="No tasks added yet"
                action={!lifecycleWindow.isReadOnly && (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button variant="primary" size="sm" disabled={!!pendingTask} onClick={handleLoadStarterChecklist}>
                      Load starter checklist
                    </Button>
                    <Button variant="secondary" size="sm" disabled={!!pendingTask} onClick={() => setShowAddTaskForm(true)}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add custom task
                    </Button>
                  </div>
                )}
                description={lifecycleWindow.isReadOnly ? "No preparation tasks were recorded for this exhibition." : "This workspace has no preparation tasks. Start with four suggested milestones or add your own."}
              />
            ) : displayedOpenTasks.length === 0 && displayedCompletedTasks.length === 0 && taskFilter !== 'all' ? (
              <EmptyState
                icon={<CheckCircle2 className="w-6 h-6" aria-hidden="true" />}
                title={
                  taskFilter === 'overdue'
                    ? 'No overdue tasks'
                    : taskFilter === 'completed'
                    ? 'No completed tasks yet'
                    : 'All open tasks are complete'
                }
                description={
                  taskFilter === 'overdue'
                    ? 'Every open preparation milestone is currently on schedule.'
                    : 'Switch back to all tasks to view the full preparation timeline.'
                }
                action={
                  <Button type="button" variant="secondary" size="sm" onClick={() => setTaskFilter('all')}>
                    Show all tasks
                  </Button>
                }
              />
            ) : (
              <div key="filled" className="space-y-4">
                {taskFilter !== 'completed' && (
                  displayedOpenTasks.length === 0 ? (
                    <div className="py-4 text-center text-sm text-success bg-success-soft rounded-lg border border-success-soft">
                      All preparation tasks are complete.
                    </div>
                  ) : (
                    <div className="divide-y divide-secondary">
                      <AnimatePresence propagate initial={false}>{displayedOpenTasks.map((t) => {
                        const sla = getTaskSla(t);
                        const confirmingDelete = confirmDeleteTaskId === t.id;
                        return (
                        <MovingRow as="div" key={t.id}>
                          <div className="py-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <UiButton variant="plain" size="custom"
                                type="button"
                                aria-pressed={t.completed} aria-busy={pendingTask === t.id} aria-disabled={!!pendingTask || lifecycleWindow.isReadOnly}
                                onClick={() => handleToggleTask(t)}
                                className="flex min-h-11 items-start gap-2 text-left cursor-pointer min-w-0 flex-1"
                              >
                                <span className="text-muted-foreground"><MorphIcon active={t.completed} first={Square} second={CheckSquare} size={16}/></span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium text-foreground">{t.title}</span>
                                    <SemanticStatus tone={sla.tone} label={sla.label} />
                                  </div>
                                  <div className="text-sm text-muted-foreground">
                                    {t.category} · {t.assignee} · Due {formatDate(t.dueDate)}
                                  </div>
                                </div>
                              </UiButton>

                              <ChecklistTaskMenu
                                taskTitle={t.title}
                                disabled={taskLocked}
                                onDelete={() => setConfirmDeleteTaskId(t.id)}
                              />
                            </div>
                            {confirmingDelete && (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm">
                                <span className="text-danger font-medium">
                                  Delete “{t.title}”? Workspace readiness updates automatically.
                                </span>
                                <div className="flex items-center gap-2">
                                  <Button type="button" size="sm" variant="secondary" disabled={taskLocked} onClick={() => setConfirmDeleteTaskId(null)}>
                                    Keep task
                                  </Button>
                                  <Button type="button" size="sm" variant="danger" disabled={taskLocked} onClick={() => void handleDeleteTask(t)}>
                                    Confirm delete
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </MovingRow>
                        );
                      })}</AnimatePresence>
                    </div>
                  )
                )}

                {completedTasks.length > 0 && (taskFilter === 'all' || taskFilter === 'completed') && (
                  <div className="pt-2 border-t border-secondary">
                    {taskFilter === 'all' && (
                      <UiButton
                        variant="plain"
                        size="custom"
                        type="button"
                        aria-expanded={showCompletedTasks}
                        onClick={() => setShowCompletedTasks((v) => !v)}
                        className="flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        {showCompletedTasks ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        Completed ({formatNumber(completedTasks.length)})
                      </UiButton>
                    )}

                    {(taskFilter === 'completed' || showCompletedTasks) && (
                      <div className="divide-y divide-secondary mt-2">
                        {displayedCompletedTasks.map((t) => {
                          const confirmingDelete = confirmDeleteTaskId === t.id;
                          return (
                          <MovingRow as="div" key={t.id}>
                            <div className="py-4 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <UiButton variant="plain" size="custom"
                                  type="button"
                                  aria-pressed={t.completed} aria-busy={pendingTask === t.id} aria-disabled={!!pendingTask || lifecycleWindow.isReadOnly}
                                  onClick={() => handleToggleTask(t)}
                                  className="flex min-h-11 items-start gap-2 text-left cursor-pointer min-w-0 flex-1"
                                >
                                  <span className="text-success"><MorphIcon active={t.completed} first={Square} second={CheckSquare} size={16}/></span>
                                  <div className="min-w-0">
                                    <div className="text-sm font-medium line-through text-subtle">
                                      {t.title}
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                      {t.category} · {t.assignee} · Due {formatDate(t.dueDate)}
                                    </div>
                                  </div>
                                </UiButton>

                                <ChecklistTaskMenu
                                  taskTitle={t.title}
                                  disabled={taskLocked}
                                  onDelete={() => setConfirmDeleteTaskId(t.id)}
                                />
                              </div>
                              {confirmingDelete && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm">
                                  <span className="text-danger font-medium">
                                    Delete “{t.title}”? Workspace readiness updates automatically.
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <Button type="button" size="sm" variant="secondary" disabled={taskLocked} onClick={() => setConfirmDeleteTaskId(null)}>
                                      Keep task
                                    </Button>
                                    <Button type="button" size="sm" variant="danger" disabled={taskLocked} onClick={() => void handleDeleteTask(t)}>
                                      Confirm delete
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </MovingRow>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}</AnimatePresence>
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-4 space-y-4">
            <CardHeader
              title="Internal team notes"
              subtitle="Private preparation notes visible only to your company workspace."
            />
            <Textarea
              rows={8}
              aria-label="Internal team notes"
              aria-describedby="team-notes-count"
              maxLength={1500}
              readOnly={savingNotes || lifecycleWindow.isReadOnly}
              value={teamNotes}
              onChange={event => { setTeamNotes(event.target.value); setNotesError(''); }}
              placeholder="Record shipping reference numbers, contractor contacts, or stand briefing notes..."
              className="w-full p-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <p id="team-notes-count" className="text-sm text-muted-foreground tabular-nums">
              {formatNumber(teamNotes.length)} / 1,500 characters
            </p>
            {notesError && <p role="alert" className="text-sm text-danger">{notesError}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span role="status" className="text-sm text-muted-foreground">
                {savingNotes ? 'Waiting for sync…' : notesDirty ? 'Unsaved changes' : savedNotes ? 'Saved' : ''}
              </span>
              <Button variant="primary" size="sm" disabled={savingNotes || !notesDirty || lifecycleWindow.isReadOnly} onClick={handleSaveNotes}>
                <Save className="w-3.5 h-3.5" />
                Save notes
              </Button>
            </div>
          </SurfaceCard>
        </div>
        );
      })() : activeTab === 'budget' ? (
        <div className="space-y-4">
          {(isOverBudget || isNearBudgetLimit || (!currentBudget && unpaidCommittedAmount > 0)) && (
            <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm ${
              isOverBudget
                ? 'border-danger/30 bg-danger-soft text-danger'
                : 'border-warning/30 bg-warning/10 text-foreground'
            }`}>
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-1" aria-hidden="true" />
                <div className="space-y-2">
                  <div className="font-medium">
                    {isOverBudget
                      ? `Committed spend exceeds your budget cap by ${formatMoney(overBudgetAmount)}`
                      : isNearBudgetLimit
                      ? `${formatPercent(committedPct)} of planned budget committed — ${formatMoney(remainingBudget)} remaining`
                      : `${formatMoney(unpaidCommittedAmount)} in committed spend still awaiting payment`}
                  </div>
                  {(isOverBudget || isNearBudgetLimit) && unpaidCommittedAmount > 0 && (
                    <div className="text-muted-foreground">
                      {formatMoney(unpaidCommittedAmount)} committed but not yet marked paid.
                    </div>
                  )}
                </div>
              </div>
              {!currentBudget && !lifecycleWindow.isReadOnly && (isOverBudget || isNearBudgetLimit) && !showBudgetLimitEditor && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setBudgetDraft(String(plannedBudget));
                    setShowBudgetLimitEditor(true);
                  }}
                >
                  Adjust budget limit
                </Button>
              )}
            </div>
          )}

        <div className={currentBudget?'budget-layout':'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'}>
          {currentBudget ? <>
            {budgetEditor}
            <BudgetSummary limit={plannedBudget} estimated={totalEstimated} committed={totalCommitted}
              paid={totalActual} categories={categoryTotals}/>
          </> : <div className="lg:col-span-5">
            <PulseBreakdownCard
              title="Committed expenditure"
              heroAmount={formatMoney(totalCommitted)}
              deltaLabel={`${formatPercent(committedPct)} of ${formatMoney(plannedBudget)}`}
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  data-create={showBudgetLimitEditor ? undefined : ''}
                  aria-expanded={showBudgetLimitEditor}
                  onClick={() => {setBudgetDraft(String(plannedBudget));setShowBudgetLimitEditor(v=>!v)}}
                >
                  {showBudgetLimitEditor ? 'Close' : 'Edit budget limit'}
                </Button>
              }
              rows={[
                {
                  label: 'Exhibition space',
                  amountLabel: formatMoney(categoryTotals.get('Exhibition space') ?? 0),
                  percent: plannedBudget
                    ? ((categoryTotals.get('Exhibition space') ?? 0) / plannedBudget) * 100
                    : 0,
                },
                {
                  label: 'Stand construction',
                  amountLabel: formatMoney(categoryTotals.get('Stand construction') ?? 0),
                  percent: plannedBudget
                    ? ((categoryTotals.get('Stand construction') ?? 0) / plannedBudget) * 100
                    : 0,
                },
                {
                  label: 'Equipment rentals & other',
                  amountLabel: formatMoney(
                    (categoryTotals.get('Equipment rentals') ?? 0) +
                      (categoryTotals.get('Travel and accommodation') ?? 0) +
                      (categoryTotals.get('Other expenses') ?? 0)
                  ),
                  percent: plannedBudget
                    ? (((categoryTotals.get('Equipment rentals') ?? 0) +
                        (categoryTotals.get('Travel and accommodation') ?? 0) +
                        (categoryTotals.get('Other expenses') ?? 0)) /
                        plannedBudget) *
                      100
                    : 0,
                },
              ]}
              footer={
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Remaining planned budget</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatMoney(remainingBudget)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Actual paid to date</span>
                    <span className="font-mono text-foreground tabular-nums">
                      {formatMoney(totalActual)} (Est. {formatMoney(totalEstimated)})
                    </span>
                  </div>
                  {budgetEditor}
                </div>
              }
            />
          </div>}

          <SurfaceCard className={currentBudget?'space-y-4':'lg:col-span-7 space-y-4'}>
            <CardHeader
              title="Expenses"
              subtitle={currentBudget?undefined:'Log external space fees, travel, and contractor commitments.'}
              action={
                !lifecycleWindow.isReadOnly && (
                  <Button
                    type="button"
                    variant={showAddExpenseForm ? 'secondary' : 'primary'}
                    size="sm"
                    data-create={showAddExpenseForm ? undefined : ''}
                    aria-expanded={showAddExpenseForm}
                    disabled={expenseBusy && !showAddExpenseForm}
                    onClick={() => setShowAddExpenseForm((v) => !v)}
                  >
                    {showAddExpenseForm ? 'Close' : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Add expense
                      </>
                    )}
                  </Button>
                )
              }
            />

            {showAddExpenseForm && (
            <ValidatedForm data-reveal="" onSubmit={handleCreateExpense} className="grid grid-cols-1 max-w-2xl gap-4">
              <FormField label="Expense description">
                <Input id="expense-title" data-create=""
                required
                minLength={2}
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="Expense description..."
                className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
              />
              </FormField>
              <FormField label="Expense category">
                <select id="expense-category"
                value={expCat}
                onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              </FormField>
              <FormField label="Expense status" hint="Only paid expenses count toward paid-to-date.">
                <select id="expense-stage" className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm"
                  value={expenseStage} onChange={e => setExpenseStage(e.target.value)}>
                  <option value="estimate">Estimated only</option>
                  <option value="committed">Committed, unpaid</option>
                  <option value="paid">Paid in full</option>
                </select>
              </FormField>
              <FormField label="Amount (USD)">
                <AmountInput id="expense-amount"
                type="number"
                required min={0.01} step="0.01" max={5000000}
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="Amount"
                className="min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm tabular-nums"
              />
              </FormField>
              <Button type="submit" variant="primary" size="sm" disabled={expenseBusy || lifecycleWindow.isReadOnly}
                className="justify-self-end min-h-11">
                <Wallet className="w-3.5 h-3.5" />
                Add expense
              </Button>
            </ValidatedForm>
            )}

            <AnimatePresence initial={false}>{expenses.length === 0 ? currentBudget ? (
              showAddExpenseForm ? null : <EmptyState
                title="No expenses yet"
                description={lifecycleWindow.isReadOnly?'No expenses were recorded for this exhibition.':'Start with an estimate, a commitment or a payment.'}
                icon={<Wallet size={20} aria-hidden/>}
                action={!lifecycleWindow.isReadOnly && <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={()=>onTabChange('exclusives')}>Browse Exclusives <ArrowUpRight size={16}/></Button>
                  <Button variant="secondary" size="sm" onClick={()=>onTabChange('builders')}>Stand builders <ArrowUpRight size={16}/></Button>
                </div>}
              />
            ) : (
              <EmptyState
                icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
                title="No expenses recorded yet"
                description="Log space fees and travel here, or add equipment rentals and stand builds to sync costs automatically."
                action={!lifecycleWindow.isReadOnly && (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button type="button" variant="primary" size="sm" onClick={() => setShowAddExpenseForm(true)}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add first expense
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => onTabChange('exclusives')}>
                      Browse Exclusives
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => onTabChange('builders')}>
                      Request builder quotes
                    </Button>
                  </div>
                )}
              />
            ) : (
              <div key="filled" className="space-y-4">
              {confirmRemoveExpenseId && (() => {
                const target = expenses.find((item) => item.id === confirmRemoveExpenseId);
                if (!target) return null;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm">
                    <span className="font-medium text-danger">
                      Remove expense “{target.title}” ({formatMoney(target.committedAmount || target.estimatedAmount)})? Committed totals update immediately.
                    </span>
                    <div className="flex items-center gap-2">
                      <Button type="button" size="sm" variant="secondary" disabled={expenseBusy} onClick={() => setConfirmRemoveExpenseId(null)}>
                        Keep expense
                      </Button>
                      <Button type="button" size="sm" variant="danger" disabled={expenseBusy} onClick={() => void handleRemoveExpense(target)}>
                        Confirm remove
                      </Button>
                    </div>
                  </div>
                );
              })()}
              <div className="kapt-table overflow-auto max-h-[70dvh]" tabIndex={0} role="region" aria-label="Table results">
                <table role="table" className="w-full text-left border-collapse">
                  <thead>
                    <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                      <th role="columnheader" scope="col" className="py-2 pr-4">Item</th>
                      <th role="columnheader" scope="col" className="py-2 px-4">Category</th>
                      <th role="columnheader" scope="col" className="py-2 px-4 text-right">Estimated</th>
                      <th role="columnheader" scope="col" className="py-2 px-4 text-right">Committed</th>
                      <th role="columnheader" scope="col" className="py-2 px-4 text-right">Paid</th>
                      <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary text-sm">
                    <AnimatePresence propagate initial={false}>{countedExpenses.map((ex) => {
                      const estimate = !ex.committedAmount && !ex.actualAmount && ex.estimatedAmount > 0;
                      const isFullyPaid = ex.actualAmount > 0 && ex.actualAmount >= ex.committedAmount;
                      return (
                      <MovingRow as="tr" key={ex.id}>
                        <tr role="row" className="h-[44px]">
                          <td role="cell" data-field="Item" className="py-2 pr-4 font-medium text-foreground">{ex.title}</td>
                          <td role="cell" data-field="Category" className="py-2 px-4 text-muted-foreground">{ex.category}</td>
                          <td role="cell" data-field="Estimated" className="py-2 px-4 text-right font-mono tabular-nums">{formatMoney(ex.estimatedAmount)}</td>
                          <td role="cell" data-field="Committed" className="py-2 px-4 text-right font-mono text-foreground tabular-nums">
                            {formatMoney(ex.committedAmount)}
                          </td>
                          <td role="cell" data-field="Paid" className="py-2 px-4 text-right font-mono tabular-nums">
                            <span className={isFullyPaid ? 'text-success' : 'text-warning'}>
                              {formatMoney(ex.actualAmount)}
                            </span>
                          </td>
                          <td role="cell" data-field="Actions" className="py-2 pl-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <UiButton size="icon" variant="outline" aria-label={'More actions for ' + ex.title}>
                                  <Ellipsis aria-hidden="true" />
                                </UiButton>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {(estimate || ex.committedAmount > ex.actualAmount) && !lifecycleWindow.isReadOnly && (
                                  <DropdownMenuItem className="min-h-11"
                                    disabled={expenseBusy}
                                    onSelect={() => void advanceExpense(ex, estimate)}>
                                    <CheckCircle2 aria-hidden="true" /> {estimate ? 'Mark committed' : 'Mark paid'}
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem variant="destructive" className="min-h-11"
                                  disabled={expenseBusy || lifecycleWindow.isReadOnly}
                                  onSelect={() => setConfirmRemoveExpenseId(ex.id)}>
                                  <Trash2 aria-hidden="true" /> Remove expense
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      </MovingRow>
                      );
                    })}</AnimatePresence>
                  </tbody>
                </table>
              </div>
              </div>
            )}</AnimatePresence>
          </SurfaceCard>
        </div>
        <SurfaceCard className="space-y-4">
          <CardHeader
            title="Purchases & invoices"
            subtitle="Equipment orders, stand contracts and invoice records linked to this workspace."
            action={
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => onTabChange('orders')}>
                  Orders <ArrowRight className="w-3.5 h-3.5" />
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onTabChange('documents')}>
                  Documents <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            }
          />
          {duplicateExpenseCount > 0 && (
            <p className="text-sm text-muted-foreground">
              {formatPlural(duplicateExpenseCount, 'duplicate synced cost')} counted once in budget totals.
            </p>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h3 className="font-display font-semibold text-foreground">Purchases</h3>
              {purchaseRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No equipment rentals or stand contracts yet.</p>
              ) : (
                <div className="divide-y divide-border/60 text-sm">
                  {purchaseRows.map((row) => (
                    <div key={row.id} className="py-2 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-foreground">{row.label}</div>
                        <div className="text-muted-foreground [overflow-wrap:anywhere]">{row.detail}</div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <span className="font-mono text-foreground tabular-nums">{formatMoney(row.amount)}</span>
                        <SemanticStatus tone={financeTone(row.status)} label={row.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-semibold text-foreground">Invoices &amp; receipts</h3>
              {invoiceRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No invoices or receipts linked yet. Add an Invoice document or place an equipment order.</p>
              ) : (
                <div className="divide-y divide-border/60 text-sm">
                  {invoiceRows.map((row) => (
                    <div key={row.id} className="py-2 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-foreground">{row.label}</div>
                        <div className="text-muted-foreground [overflow-wrap:anywhere]">{row.detail}</div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {typeof row.amount === 'number' && (
                          <span className="font-mono text-foreground tabular-nums">{formatMoney(row.amount)}</span>
                        )}
                        <SemanticStatus tone={financeTone(row.status)} label={row.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </SurfaceCard>
        </div>
      ) : activeTab === 'team' ? (
        <div className="space-y-6">
          <SurfaceCard>
            <CardHeader
              title="Assigned company team"
              subtitle="Included in your company exhibition licence at no extra cost."
              action={
                <Button
                  data-create={showInviteForm ? undefined : ""} variant={showInviteForm ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() => setShowInviteForm((v) => !v)}
                >
                  {showInviteForm ? 'Close' : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Invite member
                    </>
                  )}
                </Button>
              }
            />

            {showInviteForm && (
              <form
                data-reveal=""
                onSubmit={handleInviteTeam}
                className="mb-6 max-w-2xl space-y-4 rounded-xl border border-border bg-background p-4"
              >
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="tm-name">
                    Full name
                  </label>
                  <Input
                    id="tm-name" data-create=""
                    required
                    minLength={2}
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="e.g. Jordan Rivera"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="tm-email">
                    Email address
                  </label>
                  <Input
                    id="tm-email"
                    type="email"
                    required
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="colleague@company.com"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="tm-role">
                    Exhibition role
                  </label>
                  <Input
                    id="tm-role"
                    required
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                    className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                  />
                </div>
                <div>
                  <Button type="submit" variant="primary" className="w-full h-10">
                    <Users className="w-4 h-4" />
                    Send invite
                  </Button>
                </div>
              </form>
            )}

            {team.length === 0 ? (
              <EmptyState
                icon={<Users className="w-6 h-6" aria-hidden="true" />}
                title="No additional team members yet"
                description="Invite colleagues to share exhibition planning at no extra licence cost."
                action={
                  !showInviteForm ? (
                    <Button type="button" variant="secondary" size="sm" onClick={() => setShowInviteForm(true)}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Invite member
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <AvatarPresenceGroup
                  className="mb-4 items-start"
                  ringClassName="ring-card"
                  people={workspacePresence}
                />
                <div className="divide-y divide-secondary text-sm">
                  {team.map((m) => (
                    <MovingRow as="div" key={m.id}>
                      <div className="py-4 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-medium text-foreground">{m.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {m.roleTitle} · {m.email}
                          </div>
                        </div>
                        <SemanticStatus
                          tone={m.status === 'active' ? 'success' : 'warning'}
                          label={m.status}
                        />
                      </div>
                    </MovingRow>
                  ))}
                </div>
              </>
            )}
          </SurfaceCard>
        </div>
      ) : activeTab === 'orders' ? (
        <ExhibitorOrdersPanel
          workspace={workspace}
          rentals={workspaceRentals}
          quotes={workspaceQuotes as any}
          briefs={workspaceBriefs as any}
          activeProject={activeProject as any}
          onOpenExclusives={() => onTabChange('exclusives')}
          onOpenBuilders={() => onTabChange('builders')}
          onConfirmReceipt={lifecycleWindow.isReadOnly ? undefined : handleConfirmRentalReceipt}
          onEscalateOrder={handleEscalateRentalOrder}
          onRefresh={() => loadAll(true)}
          lastSyncedAt={lastSyncedAt}
          refreshing={refreshing}
          auditEntries={workspaceAudit.filter((a) => a.scope === 'orders')}
        />
      ) : activeTab === 'exclusives' ? (
        <ExclusivesCatalogPanel
          key={workspace.id}
          canRequest={!!user?.emailVerified && workspace.ownerUid === user.uid &&
            workspace.licenceStatus === "active" && !lifecycleWindow.isReadOnly &&
            !!exhibition && PUBLIC_EXHIBITION_STATUSES.includes(exhibition.status)}
          workspace={workspace}
          exhibition={exhibition}
          onOrderCompleted={loadAll}
        />
      ) : activeTab === 'builders' ? (
        <StandMarketplacePanel
          workspace={workspace}
          onProjectConfirmed={loadAll}
        />
      ) : activeTab === 'leads' ? (
        <WorkspaceLeads key={workspace.id} entry={leadEntry} workspace={workspace} leads={leads}
          enabled={dashboardDesign==='current' && !lifecycleWindow.isReadOnly}
          owners={team.filter(member=>member.status==='active').map(member=>member.name)}
          refresh={async()=>{setLeads(await listLeadsForWorkspace(workspace.id))}}>
        <LeadViews initiallyOpen={leadEntry==='meetings'} count={leads.length} meetings={scheduledMeetingsCount}>
          <ExhibitorConnectPanel
            workspace={workspace}
            exhibition={exhibition}
            appointments={appointments}
            onMutated={loadAll}
            onOpenVisitorPreview={
              onOpenVisitorFlow
                ? () => onOpenVisitorFlow(workspace.exhibitionId, workspace.id)
                : undefined
            }
          />
          <ExhibitorLeadsPanel
            workspace={workspace}
            owners={team.filter(member=>member.status==='active').map(member=>member.name)}
            leads={leads}
            appointments={appointments}
            showStats={false}
            onMutated={async () => {
              // Keep the selected contact and filters mounted when the list refreshes.
              try {
                setLeads(await listLeadsForWorkspace(workspace.id));
              } catch (error) {
                setLoadError(getErrorMessage(error));
              }
            }}
          />
        </LeadViews>
        </WorkspaceLeads>
      ) : activeTab === 'reports' ? (
        <ExhibitorReportsPanel initialView={reportEntry}
          workspace={workspace}
          exhibition={exhibition}
          plannedBudget={plannedBudget}
          expenses={expenses}
          leads={leads}
          appointments={appointments}
          documents={documents}
          onNavigateTab={onTabChange}
        />
      ) : activeTab === 'announcements' ? (
        <AnnouncementsInbox
          announcements={syncedAnnouncements}
          availableExhibitions={[
            ...availableExhibitions,
            ...allWorkspaces.map((w) => ({ id: w.exhibitionId, name: w.exhibitionName })),
          ]}
          onMarkRead={(ids) => onMarkAnnouncementsRead?.(ids)}
          onToggleRead={(id) => onToggleAnnouncementRead?.(id)}
          onMarkAllRead={(ids) => onMarkAllAnnouncementsRead?.(ids)}
          scopedExhibitionId={workspace.exhibitionId}
          scopedExhibitionName={workspace.exhibitionName}
          highlightedAnnouncementId={notificationTarget?.announcementId}
          highlightNonce={notificationTarget?.nonce}
          onSelectExhibitionInbox={() => onTabChange('announcements')}
        />
      ) : (
        <div className="space-y-6">
          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Stand timeline"
              subtitle="Dated milestones from your brief, contract, build stage and exhibition schedule."
            />
            <div className="divide-y divide-border/60 text-sm">
              {[
                {
                  label: 'Brief published',
                  detail: earliestStandBrief
                    ? `${earliestStandBrief.standDimensions} · ${earliestStandBrief.budgetRange}`
                    : 'No stand brief published yet',
                  date: standDateLabel(earliestStandBrief?.createdAt),
                },
                {
                  label: 'Contract confirmed',
                  detail: activeProject
                    ? `${activeProject.partnerName} · ${formatMoney(activeProject.contractValue)}`
                    : 'No stand contract confirmed yet',
                  date: standDateLabel(activeProject?.createdAt),
                },
                {
                  label: 'Current build stage',
                  detail: activeProject ? activeProject.stage : 'Build has not started',
                  date: standDateLabel(activeProject?.updatedAt),
                },
                {
                  label: 'Exhibition opens',
                  detail: exhibition?.venue || 'Venue not set',
                  date: exhibition?.startDate ? formatDate(exhibition.startDate) : undefined,
                },
                {
                  label: 'Exhibition closes',
                  detail: exhibition?.city || 'City not set',
                  date: exhibition?.endDate ? formatDate(exhibition.endDate) : undefined,
                },
              ].map((row) => (
                <div key={row.label} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-foreground">{row.label}</div>
                    <div className="text-muted-foreground [overflow-wrap:anywhere]">{row.detail}</div>
                  </div>
                  <span className="text-muted-foreground shrink-0 tabular-nums">
                    {row.date || 'Not recorded'}
                  </span>
                </div>
              ))}
            </div>
            {activeProject && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {standStages.map((stage, idx) => (
                  <SemanticStatus
                    key={stage}
                    tone={idx < standStageIndex || activeProject.stage === 'Completed' && idx === standStageIndex
                      ? 'success'
                      : idx === standStageIndex ? 'warning' : 'neutral'}
                    label={stage}
                  />
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Stand contract"
              subtitle="Confirmed builder agreement, value and delivery scope."
              action={
                <Button variant="secondary" size="sm" onClick={() => onTabChange('builders')}>
                  Builders <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              }
            />
            {activeProject ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">Builder</div>
                  <div className="font-medium text-foreground">{activeProject.partnerName}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Contract value</div>
                  <div className="font-medium text-foreground tabular-nums">{formatMoney(activeProject.contractValue)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Stage</div>
                  <div className="font-medium text-foreground">{activeProject.stage}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Confirmed</div>
                  <div className="font-medium text-foreground">{standDateLabel(activeProject.createdAt) || 'Not recorded'}</div>
                </div>
                {acceptedStandQuote && (
                  <div className="md:col-span-2">
                    <div className="text-muted-foreground">Scope and delivery</div>
                    <div className="text-foreground [overflow-wrap:anywhere]">
                      {acceptedStandQuote.scopeSummary} · {formatPlural(acceptedStandQuote.deliveryDays, 'day')} delivery
                    </div>
                  </div>
                )}
              </div>
            ) : acceptedStandQuote ? (
              <div className="text-sm space-y-2">
                <div className="font-medium text-foreground">{acceptedStandQuote.partnerName} · {formatMoney(acceptedStandQuote.amount)}</div>
                <div className="text-muted-foreground [overflow-wrap:anywhere]">
                  {acceptedStandQuote.scopeSummary} · {formatPlural(acceptedStandQuote.deliveryDays, 'day')} delivery
                </div>
                <div className="text-muted-foreground">Quotation accepted. Project record not created yet.</div>
              </div>
            ) : (
              <EmptyState
                icon={<FileText className="w-6 h-6" aria-hidden="true" />}
                title="No stand contract confirmed yet"
                description="Award a builder quotation to record your contract value, delivery scope and build stages here."
                action={
                  <Button type="button" variant="secondary" size="sm" onClick={() => onTabChange('builders')}>
                    Review builders
                  </Button>
                }
              />
            )}
          </SurfaceCard>

          <SurfaceCard>
            <CardHeader
              title="Documents & stand design approvals"
              subtitle="Track floorplans, structural drawings, and shipping manifests with organiser sign-offs."
              action={
                <Button
                  data-create={showAddDocForm ? undefined : ""} variant={showAddDocForm ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() => setShowAddDocForm((v) => !v)}
                >
                  {showAddDocForm ? 'Close' : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Add document
                    </>
                  )}
                </Button>
              }
            />

            {showAddDocForm && (
              <form
                data-reveal=""
                onSubmit={handleAddDocument}
                className="mb-6 max-w-2xl space-y-4 rounded-xl border border-border bg-background p-4"
              >
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="doc-title">
                    Document title
                  </label>
                  <Input
                    id="doc-title" data-create=""
                    required
                    minLength={2}
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Stand B12 Structural Drawing v2"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="doc-cat">
                    Category
                  </label>
                  <select
                    id="doc-cat"
                    value={docCat}
                    onChange={(e) => setDocCat(e.target.value as WorkspaceDocument['category'])}
                    className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                  >
                    <option value="Stand Design">Stand Design</option>
                    <option value="Floorplan">Floorplan</option>
                    <option value="Invoice">Invoice</option>
                    <option value="Logistics">Logistics</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="doc-url">
                    Document URL / Reference
                  </label>
                  <Input
                    id="doc-url"
                    required
                    value={docUrl}
                    onChange={(e) => setDocUrl(e.target.value)}
                    placeholder="https://files.company.com/stand-b12.pdf"
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-card text-sm"
                  />
                </div>
                <div>
                  <Button type="submit" variant="primary" className="w-full min-h-11">
                    <FileText className="w-4 h-4" />
                    Save
                  </Button>
                </div>
              </form>
            )}

            {pendingDocApproval && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background p-4 text-sm">
                <span className="text-foreground">
                  Change <span className="font-medium">{pendingDocApproval.doc.title}</span> status from{' '}
                  <span className="font-medium">{pendingDocApproval.doc.approvalStatus}</span> to{' '}
                  <span className="font-medium">{pendingDocApproval.nextStatus}</span>?
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={Boolean(updatingDocId)}
                    onClick={() => setPendingDocApproval(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={pendingDocApproval.nextStatus === 'Approved' ? 'primary' : 'danger'}
                    loading={updatingDocId === pendingDocApproval.doc.id}
                    onClick={() => void commitDocApprovalStatus(pendingDocApproval.doc, pendingDocApproval.nextStatus)}
                  >
                    Confirm change
                  </Button>
                </div>
              </div>
            )}

            {documents.length === 0 ? (
              <EmptyState
                icon={<FileText className="w-6 h-6" aria-hidden="true" />}
                title="No documents linked yet"
                description="Link floorplans, structural drawings, or shipping manifests for organiser review."
                action={
                  !showAddDocForm ? (
                    <Button type="button" variant="secondary" size="sm" onClick={() => setShowAddDocForm(true)}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add document
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="divide-y divide-border/60 text-sm">
                {documents.map((d) => (
                  <MovingRow as="div" key={d.id}>
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">{d.title}</span>
                          <SemanticStatus
                            tone={
                              d.approvalStatus === 'Approved'
                                ? 'success'
                                : d.approvalStatus === 'Submitted'
                                ? 'warning'
                                : 'neutral'
                            }
                            label={d.approvalStatus === 'Submitted' ? 'Awaiting sign-off' : d.approvalStatus}
                          />
                        </div>
                        <div className="text-sm text-muted-foreground truncate mt-1">
                          {d.category} · {d.referenceUrl}
                        </div>
                      </div>
                      <select
                        aria-label={`Approval status for ${d.title}`}
                        value={d.approvalStatus}
                        disabled={Boolean(updatingDocId)}
                        onChange={(e) => {
                          const nextStatus = e.target.value as WorkspaceDocument['approvalStatus'];
                          if (nextStatus === d.approvalStatus) return;
                          if (nextStatus === 'Approved' || d.approvalStatus === 'Approved') {
                            setPendingDocApproval({ doc: d, nextStatus });
                          } else {
                            void commitDocApprovalStatus(d, nextStatus);
                          }
                        }}
                        className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer shrink-0"
                      >
                        <option value="Draft">Draft</option>
                        <option value="Submitted">Submitted</option>
                        <option value="Approved">Approved</option>
                      </select>
                    </div>
                  </MovingRow>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Document & workspace activity log"
              subtitle="Recorded submissions, approvals, invitations, and SLA alerts."
            />
            {workspaceAudit.length === 0 ? (
              <EmptyState
                icon={<History className="w-6 h-6" aria-hidden="true" />}
                title="No workspace activity logged yet"
                description="Document updates, task changes, rental receipts, and SLA escalations appear here automatically."
              />
            ) : (
              <div className="divide-y divide-secondary text-sm">
                {workspaceAudit.slice(0, 12).map((entry, idx) => (
                  <div key={`${entry.at}-${idx}`} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-foreground">{entry.action}</div>
                      <div className="text-muted-foreground [overflow-wrap:anywhere]">{entry.actor} · {entry.target}</div>
                    </div>
                    <span className="text-muted-foreground shrink-0 tabular-nums">
                      {new Date(entry.at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}
