import {MorphIcon} from './motion/MorphIcon'
import {useSearchSource} from './WorkspaceSearch'
import {ArrowUpRight} from 'lucide-react'
import {LoadFailure} from './LoadFailure'
import {WorkspaceSkeleton} from './Skeletons'
import { AnimatePresence, Reorder, useDragControls } from 'motion/react'
import { MovingRow } from '@/components/motion/MovingRow'
import { CountUp } from '@/components/motion/CountUp'
import { useMotionPreference } from '@/components/motion/useMotionPreference'
import { mergeOrder, readOrder, taskOrderKey, writeOrder } from '@/components/motion/reorderOrder'
import { useReorderKeys } from '@/components/motion/useReorderKeys'
import { Button as UiButton } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import {
  formatDate,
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
  Contact2,
  BarChart3,
  Lock,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { ExhibitorWorkspace, PUBLIC_EXHIBITION_STATUSES } from '../firebase/kaptService';
import {
  addWorkspaceDocument,
  Announcement,
  createWorkspaceExpense,
  createWorkspaceTask,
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
  updateDocumentApprovalStatus,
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
} from '../firebase/phase3Service';
import { useAuth } from '../firebase/authContext';
import {
  Button,
  CardHeader,
  EmptyState,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  AtmosphericInsightCard,
  HatchedBreakdownCard,
} from '../design-system/components/DataViz';
import { ExclusivesCatalogPanel } from './ExclusivesCatalogPanel';
import { ExclusivesWidget } from './ExclusivesWidget';
import { StandMarketplacePanel } from './StandMarketplacePanel';
import {
  Appointment,
  listAppointmentsForWorkspace,
  listLeadsForWorkspace,
  WorkspaceLead,
} from '../firebase/phase4Service';
import { ExhibitorConnectPanel } from './ExhibitorConnectPanel';
import { ExhibitorLeadsPanel } from './ExhibitorLeadsPanel';
import { ExhibitorReportsPanel } from './ExhibitorReportsPanel';
import { computePostExhibitionWindow } from '../firebase/phase5Service';

export type ExhibitorTab =
  | 'overview'
  | 'tasks'
  | 'budget'
  | 'exclusives'
  | 'builders'
  | 'connect'
  | 'leads'
  | 'reports'
  | 'team'
  | 'documents';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Exhibition space',
  'Stand construction',
  'Equipment rentals',
  'Travel and accommodation',
  'Other expenses',
];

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
}) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const [exhibition, setExhibition] = useState<ExhibitionBranding | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [tasks, setTasks] = useState<WorkspaceTask[]>([]);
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

  // Task creation state
  useSearchSource(()=>[
    {label:'Join exhibition',run:onOpenJoinExhibition},
    ...allWorkspaces.map(w=>({label:'Switch workspace · '+w.exhibitionName+' · '+w.standNumber,run:()=>onSelectWorkspace(w.id)})),
    ...tasks.map(t=>({label:'Checklist · '+t.title,run:()=>onTabChange('tasks')})),
    ...leads.map(l=>({label:'Leads · '+l.fullName+' · '+l.company,run:()=>onTabChange('leads')})),
    ...appointments.map(apt=>({label:'Connect · '+apt.visitorName+' · '+apt.slotDate,run:()=>onTabChange('connect')}))
  ])
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState('Stand & Production');
  const [taskAssignee] = useState(user?.displayName || 'Lead Coordinator');
  const [taskDueDate, setTaskDueDate] = useState('2027-04-01');
  const [taskPriority] = useState<'High' | 'Normal'>('High');
  const [showCompletedTasks, setShowCompletedTasks] = useState(false);

  // Notes & Budget cap state
  const wsTyped = workspace as ExhibitorWorkspace & { plannedBudget?: number; teamNotes?: string };
  const [plannedBudget, setPlannedBudget] = useState(wsTyped.plannedBudget ?? 25000);
  const [teamNotes, setTeamNotes] = useState(wsTyped.teamNotes ?? '');
  const [notesSavedMsg, setNotesSavedMsg] = useState(false);
  const [showBudgetLimitEditor, setShowBudgetLimitEditor] = useState(false);

  // Expense creation state
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('Exhibition space');
  const [expEstimated, setExpEstimated] = useState('8000');
  const [expCommitted, setExpCommitted] = useState('8000');
  const [expActual, setExpActual] = useState('8000');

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
    setReadiness(workspace.readinessPercent);
  }, [workspace.id, workspace.readinessPercent]);

  const [loadError,setLoadError] = useState('')
  const loadAll = async () => {
    setLoadError('')
    setLoading(true);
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
      setExhibition(exData);
      setAnnouncements(annList);
      setTasks(taskList);
      setExpenses(expList);
      setTeam(teamList);
      setDocuments(docList);
      setRentalOrders(myRentals);
      setStandBriefs(myBriefs);
      setQuotations(myQuotes);
      setStandProjects(myProjects);
      setAppointments(wsAppointments);
      setLeads(wsLeads);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [workspace.id, refreshNonce]);

  const workspaceRentals = useMemo(
    () => rentalOrders.filter((o) => o.workspaceId === workspace.id && o.status !== 'Cancelled'),
    [rentalOrders, workspace.id]
  );

  const workspaceBriefs = useMemo(
    () => standBriefs.filter((b) => b.workspaceId === workspace.id),
    [standBriefs, workspace.id]
  );

  const workspaceQuotes = useMemo(() => {
    const briefIds = new Set(workspaceBriefs.map((b) => b.id));
    return quotations.filter((q) => briefIds.has(q.briefId));
  }, [quotations, workspaceBriefs]);

  const workspaceProjects = useMemo(() => {
    const briefIds = new Set(workspaceBriefs.map((b) => b.id));
    return standProjects.filter(
      (p) => briefIds.has(p.briefId) || p.exhibitionName === workspace.exhibitionName
    );
  }, [standProjects, workspaceBriefs, workspace.exhibitionName]);

  const totalEstimated = useMemo(
    () => expenses.reduce((s, e) => s + e.estimatedAmount, 0),
    [expenses]
  );
  const totalCommitted = useMemo(
    () => expenses.reduce((s, e) => s + e.committedAmount, 0),
    [expenses]
  );
  const totalActual = useMemo(
    () => expenses.reduce((s, e) => s + e.actualAmount, 0),
    [expenses]
  );
  const remainingBudget = Math.max(0, plannedBudget - totalCommitted);
  const committedPct = plannedBudget > 0 ? Math.round((totalCommitted / plannedBudget) * 100) : 0;

  const categoryTotals = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const c of EXPENSE_CATEGORIES) map.set(c, 0);
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.committedAmount);
    }
    return map;
  }, [expenses]);

  const exclusivesTotal = useMemo(
    () => workspaceRentals.reduce((s, o) => s + o.subtotal, 0),
    [workspaceRentals]
  );

  const completedTasksCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const readiness = tasks.length ? Math.round(100*completedTasksCount/tasks.length) : 0
  const openTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.completed), [tasks]);

  useExportSource(() => {
    if (activeTab !== 'budget') return null;
    const scope = `${workspace.companyName} · Stand ${workspace.standNumber} · ${workspace.exhibitionName}`;
    return {
      title: `Exhibition Budget — ${workspace.companyName}`,
      subtitle: scope,
      filename: `kapt-budget-${workspace.exhibitionName}`,
      summary: [
        { label: 'Budget cap', value: formatMoney(plannedBudget) },
        { label: 'Estimated', value: formatMoney(totalEstimated) },
        { label: 'Committed', value: formatMoney(totalCommitted) },
        { label: 'Actual paid', value: formatMoney(totalActual) },
        { label: 'Remaining', value: formatMoney(remainingBudget) },
      ],
      columns: ['Item', 'Category', 'Estimated', 'Committed', 'Actual', 'Source'],
      rows: expenses.map((e) => [
        e.title,
        e.category,
        e.estimatedAmount,
        e.committedAmount,
        e.actualAmount,
        e.source === 'kapt_order' ? 'KAPT synced' : 'Manual',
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
    [exhibition?.startDate, exhibition?.endDate, exhibition?.status, workspace.licenceStatus]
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
        title: 'Reserve KAPT Exclusives furniture & AV package',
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
    for (const t of starter) {
      await createWorkspaceTask(workspace.id, t, tasks);
    }
    await loadAll();
    await onWorkspaceMutated();
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleWindow.isReadOnly || !taskTitle.trim()) return;
    await createWorkspaceTask(
      workspace.id,
      {
        title: taskTitle.trim(),
        category: taskCategory,
        assignee: taskAssignee.trim() || 'Team',
        dueDate: taskDueDate,
        priority: taskPriority,
        completed: false,
      },
      tasks
    );
    setTaskTitle('');
    await loadAll();
    const updatedTasks = await listWorkspaceTasks(workspace.id);
    setTasks(updatedTasks);
    const pct = updatedTasks.length
      ? Math.round((updatedTasks.filter((t) => t.completed).length / updatedTasks.length) * 100)
      : 0;
    setReadiness(pct);
    await onWorkspaceMutated();
  };

  const [pendingTask, setPendingTask] = useState<string | null>(null);
  const handleToggleTask = async (t: WorkspaceTask) => {
    if (lifecycleWindow.isReadOnly || pendingTask) return;
    setPendingTask(t.id);
    const show = (completed: boolean) => setTasks(prev =>
      prev.map(item => item.id === t.id ? { ...item, completed } : item)
    );
    show(!t.completed);
    try {
      setReadiness(await toggleWorkspaceTask(workspace.id, t, tasks));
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

  const handleDeleteTask = async (taskId: string) => {
    if (lifecycleWindow.isReadOnly) return;
    const task = tasks.find((t) => t.id === taskId);
    const result = await confirm({
      title: 'Delete task',
      description: `Delete the task “${task?.title ?? taskId}”? This cannot be undone.`,
      confirmLabel: 'Delete task',
      tone: 'danger',
    });
    if (!result.confirmed) return;
    const nextPct = await deleteWorkspaceTask(workspace.id, taskId, tasks);
    setReadiness(nextPct);
    setTasks((prev) => prev.filter((item) => item.id !== taskId));
    await onWorkspaceMutated();
  };

  const handleSaveNotesAndBudget = async () => {
    if (lifecycleWindow.isReadOnly) return;
    await updateWorkspacePlanningMeta(workspace.id, {
      plannedBudget,
      teamNotes,
    });
    setNotesSavedMsg(true);
    setTimeout(() => setNotesSavedMsg(false), 1500);
    await onWorkspaceMutated();
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleWindow.isReadOnly || !expTitle.trim()) return;
    await createWorkspaceExpense(workspace.id, {
      title: expTitle.trim(),
      category: expCat,
      estimatedAmount: Number(expEstimated) || 0,
      committedAmount: Number(expCommitted) || 0,
      actualAmount: Number(expActual) || 0,
      source: 'manual',
    });
    setExpTitle('');
    await loadAll();
  };

  const handleInviteTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleWindow.isReadOnly || !user || !memberName.trim() || !memberEmail.trim()) return;
    await inviteWorkspaceTeamMember({
      workspaceId: workspace.id,
      exhibitionName: workspace.exhibitionName,
      companyName: workspace.companyName,
      name: memberName.trim(),
      email: memberEmail.trim(),
      roleTitle: memberRole.trim() || 'Team Member',
      actorUid: user.uid,
    });
    setMemberName('');
    setMemberEmail('');
    setShowInviteForm(false);
    await loadAll();
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lifecycleWindow.isReadOnly || !docTitle.trim() || !docUrl.trim()) return;
    await addWorkspaceDocument(workspace.id, {
      title: docTitle.trim(),
      category: docCat,
      referenceUrl: docUrl.trim(),
      approvalStatus: 'Submitted',
    });
    setDocTitle('');
    setDocUrl('');
    setShowAddDocForm(false);
    await loadAll();
  };

  const activeProject = workspaceProjects[0] ?? null;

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

  return (
    <div className="space-y-6">
      {/* Compact Workspace Switcher & Context Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="text-sm text-muted-foreground">
            {activeTab === 'exclusives' ? workspace.exhibitionName : workspace.companyName} · Stand {workspace.standNumber || 'TBD'} ·{' '}
            {workspace.accessSource === 'organiser_invited' ? 'Organiser invited' : 'Direct access'}
          </div>
          <h1 className="font-display text-3xl sm:text-3xl font-semibold tracking-[-0.025em] text-foreground mt-1">
            {activeTab === 'exclusives' ? 'Exclusives' : activeTab === 'overview'
              ? workspace.exhibitionName
              : `${workspace.exhibitionName} — ${
                  activeTab === 'tasks'
                    ? 'Checklist'
                    : activeTab === 'budget'
                    ? 'Budget'
                    : activeTab === 'builders'
                    ? 'Stand Builders'
                    : activeTab === 'connect'
                    ? 'Connect & QR'
                    : activeTab === 'leads'
                    ? 'Leads'
                    : activeTab === 'reports'
                    ? 'Reports & ROI'
                    : activeTab === 'team'
                    ? 'Team'
                    : 'Documents'
                }`}
          </h1>
        </div>

      </div>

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
      {announcements.length > 0 && activeTab === 'overview' && (
        <SurfaceCard padding="p-4">
          <div className="flex items-start gap-2">
            <Megaphone className="w-4 h-4 text-warning mt-1 shrink-0" />
            <div className="space-y-2">
              <div className="text-sm font-semibold text-foreground">
                Organiser update: {announcements[0].title}
              </div>
              <p className="text-sm text-muted-foreground">{announcements[0].body}</p>
            </div>
          </div>
        </SurfaceCard>
      )}

      {loadError ? <LoadFailure error={loadError} retry={loadAll} /> : loading ? (
        <WorkspaceSkeleton label="Loading exhibition dashboard…" />
      ) : activeTab === 'overview' ? (
        <div className="space-y-6">
          {/* Bento Row 1: KPI Strip + Quick Actions (7-col) & Committed Budget Breakdown (5-col) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="kapt-tiles kapt-metrics grid gap-4">
                <SurfaceCard className="kapt-featured" padding="p-4">
                  <div className="flex items-center justify-between -my-2 -mr-2">
                    <span className="text-sm text-muted-foreground">Exclusives</span>
                    {follow('exclusives', 'Exclusives')}
                  </div>
                  <div className="font-display text-3xl font-semibold tabular-nums text-foreground mt-2">
                    <CountUp>{formatNumber(workspaceRentals.length)}</CountUp>
                  </div>
                  <div className="text-sm text-subtle mt-1 tabular-nums">
                    {formatMoney(exclusivesTotal)} rented
                  </div>
                </SurfaceCard>

                <SurfaceCard padding="p-4">
                  <div className="flex items-center justify-between -my-2 -mr-2">
                    <span className="text-sm text-muted-foreground">Stand Build</span>
                    {follow('builders', 'stand builders')}
                  </div>
                  <div className="font-display text-3xl font-semibold tabular-nums text-foreground mt-2 [overflow-wrap:anywhere]">
                    {activeProject ? activeProject.stage : formatPlural(workspaceQuotes.length, 'quote')}
                  </div>
                  <div className="text-sm text-subtle mt-1 break-words">
                    {activeProject ? activeProject.partnerName : `${formatPlural(workspaceBriefs.length, 'brief')} active`}
                  </div>
                </SurfaceCard>

                <SurfaceCard padding="p-4">
                  <div className="flex items-center justify-between -my-2 -mr-2">
                    <span className="text-sm text-muted-foreground">Leads</span>
                    {follow('leads', 'leads')}
                  </div>
                  <div className="font-display text-3xl font-semibold tabular-nums text-foreground mt-2">
                    {formatNumber(leads.length)}
                  </div>
                  <div className="text-sm text-subtle mt-1 tabular-nums">
                    {formatNumber(hotLeadsCount)} hot
                  </div>
                </SurfaceCard>
              </div>

              <SurfaceCard className="flex-1 flex flex-col justify-between space-y-4">
                <CardHeader
                  title="Quick workspace actions"
                  subtitle="Jump straight into rentals, stand quotations, or milestone verification."
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <UiButton variant="plain" size="custom"
                    type="button"
                    onClick={() => onTabChange('exclusives')}
                    className="text-left p-4 rounded-xl border border-border bg-background hover:bg-card hover:border-foreground/30 transition-colors cursor-pointer space-y-2"
                  >
                    <span className="flex items-center justify-between">
                      <Armchair size={16} aria-hidden="true" />
                      <ArrowUpRight size={16} aria-hidden="true" className="text-muted-foreground" />
                    </span>
                    <div className="text-sm font-semibold text-foreground">Order furniture</div>
                    <div className="text-sm text-muted-foreground">
                      Reserve KAPT Exclusives
                    </div>
                  </UiButton>

                  <UiButton variant="plain" size="custom"
                    type="button"
                    onClick={() => onTabChange('builders')}
                    className="text-left p-4 rounded-xl border border-border bg-background hover:bg-card hover:border-foreground/30 transition-colors cursor-pointer space-y-2"
                  >
                    <span className="flex items-center justify-between">
                      <Hammer size={16} aria-hidden="true" />
                      <ArrowUpRight size={16} aria-hidden="true" className="text-muted-foreground" />
                    </span>
                    <div className="text-sm font-semibold text-foreground">
                      {workspaceQuotes.length > 0 ? 'Compare quotes' : 'Find builder'}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {workspaceQuotes.length > 0
                        ? `${formatPlural(workspaceQuotes.length, 'proposal')} ready`
                        : 'Submit stand brief'}
                    </div>
                  </UiButton>

                  <UiButton variant="plain" size="custom"
                    type="button"
                    onClick={() => onTabChange('connect')}
                    className="text-left p-4 rounded-xl border border-border bg-background hover:bg-card hover:border-foreground/30 transition-colors cursor-pointer space-y-2"
                  >
                    <span className="flex items-center justify-between">
                      <CalendarClock size={16} aria-hidden="true" />
                      <ArrowUpRight size={16} aria-hidden="true" className="text-muted-foreground" />
                    </span>
                    <div className="text-sm font-semibold text-foreground">Connect & QR</div>
                    <div className="text-sm text-muted-foreground">
                      {formatPlural(scheduledMeetingsCount, 'meeting')} scheduled
                    </div>
                  </UiButton>

                  <UiButton variant="plain" size="custom"
                    type="button"
                    onClick={() => onTabChange('leads')}
                    className="text-left p-4 rounded-xl border border-border bg-background hover:bg-card hover:border-foreground/30 transition-colors cursor-pointer space-y-2"
                  >
                    <span className="flex items-center justify-between">
                      <Contact2 size={16} aria-hidden="true" />
                      <ArrowUpRight size={16} aria-hidden="true" className="text-muted-foreground" />
                    </span>
                    <div className="text-sm font-semibold text-foreground">Leads CRM</div>
                    <div className="text-sm text-muted-foreground">
                      {formatNumber(leads.length)} captured · {formatNumber(hotLeadsCount)} Hot
                    </div>
                  </UiButton>
                </div>
              </SurfaceCard>
            </div>

            <div className="lg:col-span-5">
              <HatchedBreakdownCard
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
                    hatchClass: 'kapt-hatch-amber',
                  },
                  {
                    label: 'Stand construction',
                    amountLabel: formatMoney(categoryTotals.get('Stand construction') ?? 0),
                    percent: plannedBudget
                      ? ((categoryTotals.get('Stand construction') ?? 0) / plannedBudget) * 100
                      : 0,
                    hatchClass: 'kapt-hatch-cobalt',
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
                    hatchClass: 'kapt-hatch-emerald',
                  },
                ]}
              />
            </div>
          </div>

          {/* Milestones and insights alongside the marketplace and ROI report */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 space-y-4">
            <SurfaceCard className="space-y-4">
              <CardHeader
                title="Preparation milestones"
                action={
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('tasks')}>
                    Open checklist
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                }
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">Exhibition readiness</span>
                  <span className="font-display text-xl font-semibold tabular-nums">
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
                  <Button variant="primary" size="sm" onClick={handleLoadStarterChecklist}>
                    Load starter checklist
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-secondary">
                  {tasks.slice(0, 5).map((t) => (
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
                        <SemanticStatus
                          tone={t.completed ? 'success' : t.priority === 'High' ? 'warning' : 'neutral'}
                          label={t.completed ? 'Done' : t.priority}
                        />
                      </UiButton>
                    </MovingRow>
                  ))}
                </div>
              )}
            </SurfaceCard>

              <AtmosphericInsightCard slides={insightSlides} />
            </div>
            <div className="lg:col-span-5 space-y-4">
              <ExclusivesWidget onBrowse={() => onTabChange('exclusives')} />
              <SurfaceCard className="space-y-4">
                <div className="flex items-center gap-2">
                  <BarChart3 size={20} aria-hidden="true" />
                  <h2 className="font-display font-semibold">ROI report</h2>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm text-muted-foreground">Estimated pipeline</div>
                    <div className="font-display text-2xl font-semibold tabular-nums break-words">
                      <CountUp>{formatMoney(leadPipelineTotal)}</CountUp>
                    </div>
                    <div className="text-sm text-muted-foreground">{formatPlural(leads.length, 'lead')} captured</div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('reports')}>
                    Open ROI report <ArrowUpRight size={16} aria-hidden="true" />
                  </Button>
                </div>
              </SurfaceCard>
            </div>
          </div>
        </div>
      ) : activeTab === 'tasks' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <SurfaceCard className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm text-muted-foreground tabular-nums">
                <span className="font-semibold text-foreground">{formatPlural(openTasks.length, 'outstanding task')}</span>
                {completedTasksCount > 0 && ` · ${formatNumber(completedTasksCount)} completed`}
              </div>
              {tasks.length === 0 && (
                <Button variant="secondary" size="sm" onClick={handleLoadStarterChecklist}>
                  Load starter checklist
                </Button>
              )}
            </div>

            <form onSubmit={handleCreateTask} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <Input
                required
                minLength={2}
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Add preparation task..."
                aria-label="Task title"
                className="sm:col-span-5 h-10 px-4 rounded-lg border border-border bg-background text-sm"
              />
              <Input
                value={taskCategory}
                onChange={(e) => setTaskCategory(e.target.value)}
                aria-label="Category"
                className="sm:col-span-3 h-10 px-4 rounded-lg border border-border bg-background text-sm"
              />
              <Input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                aria-label="Due date"
                className="sm:col-span-2 h-10 px-2 rounded-lg border border-border bg-background font-mono text-sm"
              />
              <Button type="submit" variant="primary" size="sm" className="sm:col-span-2 h-10">
                <Plus className="w-3.5 h-3.5" />
                Add
              </Button>
            </form>

            <AnimatePresence initial={false}>{tasks.length === 0 ? (
              <EmptyState
                icon={<CheckSquare className="w-6 h-6" aria-hidden="true" />}
                title="No tasks added yet"
                description="Add a custom preparation task above or load the 4-item starter checklist."
              />
            ) : (
              <div key="filled" className="space-y-4">
                {openTasks.length === 0 ? (
                  <div className="py-4 text-center text-sm text-success bg-success-soft rounded-lg border border-success-soft">
                    All preparation tasks are complete.
                  </div>
                ) : (
                  <div className="divide-y divide-secondary">
                    <AnimatePresence propagate initial={false}>{openTasks.map((t) => (
                      <MovingRow as="div" key={t.id}>
                        <div className="py-4 flex items-center justify-between gap-2">
                          <UiButton variant="plain" size="custom"
                            type="button"
                            aria-pressed={t.completed} aria-busy={pendingTask === t.id} aria-disabled={!!pendingTask || lifecycleWindow.isReadOnly}
                            onClick={() => handleToggleTask(t)}
                            className="flex min-h-11 items-start gap-2 text-left cursor-pointer min-w-0 flex-1"
                          >
                            <span className="text-muted-foreground"><MorphIcon active={t.completed} first={Square} second={CheckSquare} size={16}/></span>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-foreground">
                                {t.title}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {t.category} · {t.assignee} · Due {formatDate(t.dueDate)}
                              </div>
                            </div>
                          </UiButton>

                          <UiButton variant="ghost" size="icon"
                            type="button"
                            aria-label={`Delete task ${t.title}`}
                            onClick={() => handleDeleteTask(t.id)}
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-subtle hover:bg-danger-soft hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </UiButton>
                        </div>
                      </MovingRow>
                    ))}</AnimatePresence>
                  </div>
                )}

                {completedTasks.length > 0 && (
                  <div className="pt-2 border-t border-secondary">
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

                    {showCompletedTasks && (
                      <div className="divide-y divide-secondary mt-2">
                        {completedTasks.map((t) => (
                          <MovingRow as="div" key={t.id}>
                            <div className="py-4 flex items-center justify-between gap-2">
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

                              <UiButton variant="ghost" size="icon"
                                type="button"
                                aria-label={`Delete task ${t.title}`}
                                onClick={() => handleDeleteTask(t.id)}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-subtle hover:bg-danger-soft hover:text-danger cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </UiButton>
                            </div>
                          </MovingRow>
                        ))}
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
              value={teamNotes}
              onChange={(e) => setTeamNotes(e.target.value)}
              placeholder="Record shipping reference numbers, contractor contacts, or stand briefing notes..."
              className="w-full p-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex items-center justify-between">
              <span className="text-sm text-success">
                {notesSavedMsg ? 'Notes saved' : ''}
              </span>
              <Button variant="primary" size="sm" onClick={handleSaveNotesAndBudget}>
                <Save className="w-3.5 h-3.5" />
                Save notes
              </Button>
            </div>
          </SurfaceCard>
        </div>
      ) : activeTab === 'budget' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <HatchedBreakdownCard
              title="Committed expenditure"
              heroAmount={formatMoney(totalCommitted)}
              deltaLabel={`${formatPercent(committedPct)} of ${formatMoney(plannedBudget)}`}
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowBudgetLimitEditor((v) => !v)}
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
                  hatchClass: 'kapt-hatch-amber',
                },
                {
                  label: 'Stand construction',
                  amountLabel: formatMoney(categoryTotals.get('Stand construction') ?? 0),
                  percent: plannedBudget
                    ? ((categoryTotals.get('Stand construction') ?? 0) / plannedBudget) * 100
                    : 0,
                  hatchClass: 'kapt-hatch-cobalt',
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
                  hatchClass: 'kapt-hatch-emerald',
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
                  {showBudgetLimitEditor && (
                    <div className="pt-2 flex items-center gap-2">
                      <Input
                        type="number"
                        value={plannedBudget}
                        onChange={(e) => setPlannedBudget(Math.max(0, Number(e.target.value) || 0))}
                        aria-label="Planned total budget"
                        className="min-h-11 flex-1 px-4 rounded-lg border border-border bg-background font-mono text-sm tabular-nums"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={async () => {
                          await handleSaveNotesAndBudget();
                          setShowBudgetLimitEditor(false);
                        }}
                      >
                        Save limit
                      </Button>
                    </div>
                  )}
                </div>
              }
            />
          </div>

          <SurfaceCard className="lg:col-span-7 space-y-4">
            <CardHeader
              title="Expenses"
              subtitle="Log external space fees, travel, and contractor commitments."
            />

            <form onSubmit={handleCreateExpense} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <Input
                required
                minLength={2}
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="Expense description..."
                className="sm:col-span-4 min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
              />
              <select
                aria-label="Expense category"
                value={expCat}
                onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                className="sm:col-span-3 min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <Input
                type="number"
                min={0}
                value={expCommitted}
                onChange={(e) => {
                  setExpCommitted(e.target.value);
                  setExpEstimated(e.target.value);
                  setExpActual(e.target.value);
                }}
                placeholder="$ Amount"
                className="sm:col-span-3 min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm tabular-nums"
              />
              <Button type="submit" variant="primary" size="sm" className="sm:col-span-2 min-h-11">
                <Wallet className="w-3.5 h-3.5" />
                Add expense
              </Button>
            </form>

            <AnimatePresence initial={false}>{expenses.length === 0 ? (
              <EmptyState
                icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
                title="No expenses recorded yet"
                description="Log exhibition space fees, travel, or contractor commitments above."
              />
            ) : (
              <div key="filled" className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-sm font-medium text-muted-foreground">
                      <th className="py-2 pr-4">Item</th>
                      <th className="py-2 px-4">Category</th>
                      <th className="py-2 px-4 text-right">Committed</th>
                      <th className="py-2 pl-4 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-secondary text-sm">
                    <AnimatePresence propagate initial={false}>{expenses.map((ex) => (
                      <MovingRow as="tr" key={ex.id}>
                        <tr className="h-[44px]">
                          <td className="py-2 pr-4 font-medium text-foreground">{ex.title}</td>
                          <td className="py-2 px-4 text-muted-foreground">{ex.category}</td>
                          <td className="py-2 px-4 text-right font-mono text-foreground tabular-nums">
                            {formatMoney(ex.committedAmount)}
                          </td>
                          <td className="py-2 pl-4 text-right">
                            <UiButton variant="ghost" size="icon" aria-label={`Remove expense ${ex.title}`}
                              type="button"
                              onClick={async () => {
                                const result = await confirm({
                                  title: 'Remove expense',
                                  description: `Remove the expense “${ex.title}”? This cannot be undone.`,
                                  confirmLabel: 'Remove expense',
                                  tone: 'danger',
                                });
                                if (!result.confirmed) return;
                                await deleteWorkspaceExpense(workspace.id, ex.id);
                                await loadAll();
                              }}
                              className="inline-flex size-11 items-center justify-center rounded-lg text-subtle hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </UiButton>
                          </td>
                        </tr>
                      </MovingRow>
                    ))}</AnimatePresence>
                  </tbody>
                </table>
              </div>
            )}</AnimatePresence>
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
                  variant={showInviteForm ? 'secondary' : 'primary'}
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
                className="mb-6 p-4 rounded-xl border border-border bg-background grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="tm-name">
                    Full name
                  </label>
                  <Input
                    id="tm-name"
                    required
                    minLength={2}
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="e.g. Jordan Rivera"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                  />
                </div>
                <div className="sm:col-span-4">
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
                <div className="sm:col-span-2">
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
                <div className="sm:col-span-2">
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
            )}
          </SurfaceCard>
        </div>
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
      ) : activeTab === 'connect' ? (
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
      ) : activeTab === 'leads' ? (
        <ExhibitorLeadsPanel
          workspace={workspace}
          leads={leads}
          onMutated={loadAll}
        />
      ) : activeTab === 'reports' ? (
        <ExhibitorReportsPanel
          workspace={workspace}
          exhibition={exhibition}
          plannedBudget={plannedBudget}
          expenses={expenses}
          leads={leads}
          appointments={appointments}
          documents={documents}
        />
      ) : (
        <div className="space-y-6">
          <SurfaceCard>
            <CardHeader
              title="Documents & stand design approvals"
              subtitle="Track floorplans, structural drawings, and shipping manifests with organiser sign-offs."
              action={
                <Button
                  variant={showAddDocForm ? 'secondary' : 'primary'}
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
                className="mb-6 p-4 rounded-xl border border-border bg-background grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="doc-title">
                    Document title
                  </label>
                  <Input
                    id="doc-title"
                    required
                    minLength={2}
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Stand B12 Structural Drawing v2"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-card text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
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
                <div className="sm:col-span-3">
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
                <div className="sm:col-span-2">
                  <Button type="submit" variant="primary" className="w-full min-h-11">
                    <FileText className="w-4 h-4" />
                    Save
                  </Button>
                </div>
              </form>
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
                            label={d.approvalStatus}
                          />
                        </div>
                        <div className="text-sm text-muted-foreground truncate mt-1">
                          {d.category} · {d.referenceUrl}
                        </div>
                      </div>
                      <select
                        aria-label={`Approval status for ${d.title}`}
                        value={d.approvalStatus}
                        onChange={async (e) => {
                          await updateDocumentApprovalStatus(
                            workspace.id,
                            d.id,
                            e.target.value as WorkspaceDocument['approvalStatus']
                          );
                          await loadAll();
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
        </div>
      )}
    </div>
  );
}
