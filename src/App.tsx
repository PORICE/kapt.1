import {salesPages,salesPath} from './components/salesNav'
import {SupportMenu} from './components/DashboardUtilities'
import {WorkspacePills} from './components/WorkspacePills'
import {dashboardDesign} from './design-system/rollout'
import DotSpotlightBackground from "@/components/ui/dot-spotlight-background"
import { appendAuditLog } from './firebase/kaptService';
import { registerExportAuditHandler } from './utils/exportNotification';
import { formatPlural } from './utils/format';
import { hasUnsavedNavigation, navigateWithUnsavedCheck } from './components/useUnsavedNavigation';
import {Dialog, DialogContent, DialogDescription, DialogTitle} from './components/ui/dialog'
import { ConnectionNotice } from './components/LoadFailure'
import { light, variables } from './design-system/tokens'
import { applyTenantTheme, getTenantProfile } from './tenant/tenantProfile'

import {adminPages,careLink} from './components/careNavigation'
import { DropdownMenu as RoleMenu } from 'radix-ui'
import { ROLE_SWITCHER_OPTIONS, RolePicker, switchWorkspace } from './components/RolePicker'
import {WorkspaceSearch} from './components/WorkspaceSearch'
import { ViewExportMenu } from './components/ViewExportMenu'
import { MorphIcon } from './components/motion/MorphIcon'
import { GlassRail } from './design-system/GlassRail'
import { MotionProvider } from './components/motion/MotionProvider'
import { Button as UiButton } from '@/components/ui/button'
import { BellBadge, type BellNotification } from '@/components/ui/bell-badge'
import { NotificationCenter, NotificationHistoryList, legacyToCenterItem, platformToCenterItem, type CenterItem } from './components/NotificationCenter'
import { NotificationPreferencesPanel } from './components/NotificationPreferencesPanel'
import { SidebarBadge } from './components/ui/SidebarBadge'
import {ComparisonPages} from './components/ComparisonPages'
import { shouldDeliverInApp, isQuietHours } from './firebase/notificationService';
import { NotificationPage, notificationNavIds, usePlatformNotifications } from './hooks/usePlatformNotifications'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ChromeGlass } from './design-system/Glass'
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { HelpCircle, PanelLeftClose, PanelLeftOpen, Menu, X, LayoutDashboard, Store, CalendarDays, Users, FileText, Wallet, ListChecks, Hammer, ChartColumn, Mail, Briefcase, Package, Contact, Bell, ShieldCheck, UserCheck } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, DemoRole, useAuth } from './firebase/authContext';
import { seedFullDemoSuite } from './firebase/phase3Service';
import {
  useSyncedNotifications,
  type NotificationTarget,
} from './hooks/useSyncedNotifications';
import { KaptLogo, Button, Skeleton } from './design-system/components/Primitives';
import { WorkspaceSkeleton } from './components/Skeletons';
import { ToolkitProvider, notify } from './design-system/components/Feedback';
import { AccountMenu } from './components/AccountMenu';
import { PublicCalendarPage } from './pages/PublicCalendarPage';


import type { AdminTab } from './pages/SuperAdminPage';
import { OrganiserTab } from './components/OrganiserOperationsPanel';
import { ExhibitorTab } from './components/ExhibitorPlanWorkspace';
import { PartnerTab } from './components/PartnerDashboardPanel';

import { LegalAcceptancePanel } from './components/LegalAcceptancePanel';
import { getPublishedLegalVersions } from './firebase/legalService';
import { getErrorMessage } from './utils/errors';

const RoleWorkspacePage = React.lazy(() => import('./pages/RoleWorkspacePage').then(m => ({ default: m.RoleWorkspacePage })))
const SuperAdminPage = React.lazy(() => import('./pages/SuperAdminPage').then(m => ({ default: m.SuperAdminPage })))
const OnboardingView = React.lazy(() => import('./pages/OnboardingView').then(m => ({ default: m.OnboardingView })))
const DesignSystemReference = React.lazy(() => import('./sections/DesignSystemSections'))

type AppPage = 'discovery' | 'workspace' | 'onboarding' | 'admin' | 'design-system';

const ORGANISER_NAV: { id: OrganiserTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'exhibitions', label: 'Exhibitions' },
  { id: 'invitations', label: 'Invitations' },
  { id: 'licences', label: 'Licences' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'branding', label: 'Branding' },
  { id: 'announcements', label: 'Announcements' },
];

const EXHIBITOR_NAV: { id: ExhibitorTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'tasks', label: 'Checklist' },
  { id: 'budget', label: 'Budget' },
  { id: 'orders', label: 'Orders' },
  { id: 'exclusives', label: 'Exclusives' },
  { id: 'builders', label: 'Stand builders' },
  { id: 'leads', label: 'Leads' },
  { id: 'reports', label: 'Reports' },
  { id: 'team', label: 'Team' },
  { id: 'documents', label: 'Documents' },
  { id: 'announcements', label: 'Announcements' },
];

const PARTNER_NAV: { id: PartnerTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'enquiries', label: 'Stand briefs' },
  { id: 'quotations', label: 'Stand quotations' },
  { id: 'service_quotes', label: 'Service quote requests' },
  { id: 'projects', label: 'Projects' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'announcements', label: 'Announcements' },
  { id: 'profile', label: 'Profile' },
];

const adminSections: [string,string[]][] = [
  ['Platform',['overview','exhibitions']],
  ['Access',['accounts','requests']],
  ['Commerce',['marketplace','exclusives']],
  ['Finance',['billing','commissions']],
  ['Operations',['support','communications','launch']],
  ['Governance',['tenant','audit']],
]

const ADMIN_NAV: { id: AdminTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'tenant', label: 'Tenant' },
  { id: 'exhibitions', label: 'Exhibitions' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'requests', label: 'Requests' },
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'billing', label: 'Licences' },
  { id: 'exclusives', label: 'Exclusives' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'communications', label: 'Emails' },
  { id: 'support', label: 'Support' },
  { id: 'launch', label: 'Launch' },
  { id: 'audit', label: 'Audit' },
];

// One resolver for legacy email-log clicks, sidebar counts and page reads.
// Pattern, admin, organiser, exhibitor, partner.
const legacyRoutes: [RegExp, AdminTab, OrganiserTab | 'help', ExhibitorTab | 'help', PartnerTab | 'help'][] = [
  [/\b(report|export)\b/, 'audit', 'analytics', 'reports', 'overview'],
  [/\b(support|ticket|dispute|care)\b/, 'support', 'help', 'help', 'help'],
  [/\b(licence|license|invoice|billing|payment|settlement|batch)\b/, 'billing', 'licences', 'budget', 'commissions'],
  [/\b(invite|invitation|rsvp|reminder)\b/, 'accounts', 'invitations', 'team', 'overview'],
  [/\b(commission|payout)\b/, 'commissions', 'licences', 'budget', 'commissions'],
  [/\b(service\s*quote|service\s*request)\b/, 'marketplace', 'overview', 'exclusives', 'service_quotes'],
  [/\b(quote|quotation)\b/, 'marketplace', 'overview', 'builders', 'quotations'],
  [/\b(stand|brief|builder|project)\b/, 'marketplace', 'overview', 'builders', 'enquiries'],
  [/\b(rental|exclusive|order|deliver|hire)\b/, 'exclusives', 'overview', 'orders', 'overview'],
  [/\b(lead|badge|scan|qr)\b/, 'overview', 'analytics', 'leads', 'overview'],
  [/\b(meeting|appoint|connect|calendar|schedule)\b/, 'exhibitions', 'analytics', 'leads', 'overview'],
  [/\b(task|checklist|deadline)\b/, 'launch', 'announcements', 'tasks', 'projects'],
  [/\b(team|member|colleague)\b/, 'accounts', 'invitations', 'team', 'profile'],
  [/\b(document|floorplan|floor\s*plan|file|approval)\b/, 'audit', 'branding', 'documents', 'projects'],
  [/\b(brand|branding|white-label|logo|tenant)\b/, 'tenant', 'branding', 'overview', 'profile'],
  [/\b(exhibition|event|edition|renew|launch)\b/, 'exhibitions', 'exhibitions', 'overview', 'overview'],
  [/\b(audit|verif|account|role|profile|security)\b/, 'audit', 'overview', 'team', 'profile'],
  [/\b(announcement|broadcast|notice)\b/, 'communications', 'announcements', 'announcements', 'announcements'],
];

function legacyNavId(item: BellNotification, role: string) {
  if (item.source === 'announcement') return role === 'super_admin'
    ? (item.exhibitionId ? 'exhibitions' : 'communications') : 'announcements';
  const text = [item.triggerEvent, item.what, item.who, item.meta, item.rawTarget].filter(Boolean).join(' ').toLowerCase();
  const row = legacyRoutes.find(([pattern]) => pattern.test(text));
  if (!row) return;
  return role === 'super_admin' ? row[1] : role === 'organiser' ? row[2]
    : role === 'exhibitor' ? row[3] : role === 'partner' ? row[4] : undefined;
}

function useDashboardTab<T extends string>(role: string, modules: { id: T }[], fallback: T): [T, (tab: T) => void] {
  const read = () => {
    const [activeRole, module] = window.location.hash.slice(1).split('/');
    const target = role === 'exhibitor' && module === 'services' ? 'exclusives'
      : role === 'exhibitor' && module === 'connect' ? 'leads'
      : module;
    return activeRole === role ? modules.find(item => item.id === target)?.id ?? fallback : fallback;
  };
  const [tab, setTab] = useState<T>(read);
  const tabRef = React.useRef(tab);
  tabRef.current = tab;
  useEffect(() => {
    const sync = (event: HashChangeEvent) => {
      const next = read();
      if (next === tabRef.current) return;
      if (role !== 'exhibitor' || next === tab || !hasUnsavedNavigation()) {
        setTab(next);
        return;
      }
      const destination = window.location.hash;
      const current = new URL(window.location.href);
      current.hash = new URL(event.oldURL).hash;
      history.replaceState(history.state, '', current);
      navigateWithUnsavedCheck(() => {
        window.location.hash = destination;
        setTab(next);
      });
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [role, modules, fallback, tab]);
  const select = React.useCallback((next: T) => {
    const navigate = () => {
      window.location.hash = role + '/' + next;
      setTab(next);
    };
    if (next !== tab && role === 'exhibitor') navigateWithUnsavedCheck(navigate);
    else navigate();
  }, [role, tab]);
  return [tab, select];
}

const moduleIcons: Record<string, typeof LayoutDashboard> = {
  overview: LayoutDashboard, tenant: Briefcase, tasks: ListChecks, budget: Wallet, exclusives: Package, builders: Hammer,
  leads: Contact, reports: ChartColumn, team: Users, documents: FileText,
  exhibitions: CalendarDays, invitations: Mail, licences: Wallet, analytics: ChartColumn, branding: Briefcase,
  announcements: Bell, enquiries: Mail, quotations: FileText, service_quotes: Mail, projects: Briefcase,
  commissions: Wallet, profile: Contact, accounts: Users, requests: UserCheck, marketplace: Store, billing: Wallet,
  communications: Mail, support: Contact, launch: ListChecks, audit: ShieldCheck,
};

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  organiser: 'Organiser',
  exhibitor: 'Exhibitor',
  partner: 'Partner',
  visitor: 'Visitor',
  default: 'My account',
};

function readBooleanStorage(key: string, fallback = false): boolean {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return false;
  }
}

function writeBooleanStorage(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, value ? '1' : '0');
  } catch {
    /* storage unavailable */
  }
}

import {WorkspaceTip} from './pages/onboarding/WorkspaceTip'
import {EntryContext,readEntry,type Checks} from './pages/onboarding/workspaceEntry'
const WorkspaceReveal=React.lazy(()=>import('./pages/onboarding/WorkspaceReveal'))
function KaptAppShell() {
  const tenant = getTenantProfile()
  const [, setTenantRevision] = React.useState(0)
  React.useEffect(() => {
    const sync = () => setTenantRevision((value) => value + 1)
    window.addEventListener('kapt:tenant-updated', sync)
    return () => window.removeEventListener('kapt:tenant-updated', sync)
  }, [])
  const [entry,setEntry]=useState(readEntry)
  const [checks,reportEntry]=React.useReducer((state:Checks,patch:Partial<Checks>)=>({...state,...patch}),
    {context:false,configuration:false,dashboard:false,failed:false})
  const {
    user,
    profile,
    authReady,
    isSuperAdmin,
    demoRole,
    effectiveRole,
    setDemoRole,
    signOutUser,
  } = useAuth();
  const [tablet, setTablet] = useState(() => window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches);
  const [tabletExpanded, setTabletExpanded] = useState(false);
  React.useEffect(() => {
    const query = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
    const sync = () => setTablet(query.matches);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  const [collapsed, setCollapsed] = useState(() => readBooleanStorage('kapt.sidebarCollapsed', true));
  const [demoMode, setDemoMode] = useState(() => readBooleanStorage('kapt.demoMode'));
  const mainRef = useRef<HTMLElement | null>(null);
  const drawer = React.useRef<HTMLDialogElement>(null);
  const [desktopView, setDesktopView] = useState(() => matchMedia('(min-width: 768px)').matches);
  useEffect(() => {
    const desktop = matchMedia('(min-width: 768px)');
    const close = () => { setDesktopView(desktop.matches); if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);
  useEffect(() => {
    writeBooleanStorage('kapt.sidebarCollapsed', collapsed);
  }, [collapsed]);

  // Move keyboard focus to the main region when a dashboard tab or page
  // changes, so screen-reader/virtual users land on fresh content.
  const setupParams = new URLSearchParams(location.search)
  const partnerEntry=location.pathname==='/onboarding' && setupParams.get('setup')==='partner'
  const organiserEntry=location.pathname==='/onboarding' && setupParams.get('setup')==='organiser'
  const exhibitorEntry = location.pathname==='/onboarding' && (setupParams.has('invite') || setupParams.get('setup')==='exhibitor')
  const [activePage, setPage] = useState<AppPage>(()=>location.pathname === '/onboarding' ? 'onboarding' : 'discovery');
  const setActivePage = (page: AppPage) => {
    if (page !== activePage) navigateWithUnsavedCheck(() => setPage(page));
  };
  const [supportOpen, setSupportOpen] = useState(false);
  const publicSupportTrigger = useRef<HTMLButtonElement>(null);
  const [supportTicket, setSupportTicket] = useState<string>();
  const openSupport = (ticketId?: string) => {
    setSupportTicket(ticketId);
    setSupportOpen(true);
  };
  useEffect(() => setSupportOpen(false), [activePage, effectiveRole, user?.uid]);
  const [organiserTab, setOrganiserTab] = useDashboardTab<OrganiserTab>('organiser', ORGANISER_NAV, 'overview');
  const [exhibitorTab, setExhibitorTab] = useDashboardTab<ExhibitorTab>('exhibitor', EXHIBITOR_NAV, 'overview');
  const [partnerTab, setPartnerTab] = useDashboardTab<PartnerTab>('partner', PARTNER_NAV, 'overview');
  const [adminTab, setAdminTab] = useDashboardTab<AdminTab>('admin', ADMIN_NAV, 'overview');
  const [routeRole, setRouteRole] = useState(() => location.hash.slice(1).split('/')[0]);
  const routeRoleRef = React.useRef(routeRole);
  useEffect(() => {
    const sync = () => {
      const next = location.hash.slice(1).split('/')[0];
      if (next === routeRoleRef.current) return;
      routeRoleRef.current = next;
      setRouteRole(next);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const requestedRole = routeRole === 'admin' ? 'super_admin' :
    routeRole === 'organiser' || routeRole === 'partner' || routeRole === 'exhibitor' ? routeRole : null;
  const focusKey = [activePage, effectiveRole, organiserTab, exhibitorTab, partnerTab, adminTab];
  useEffect(() => {
    const element = mainRef.current;
    if (!element) return;
    element.scrollTop = 0;
    if (document.activeElement && document.activeElement !== document.body) return;
    element.focus({preventScroll:dashboardDesign==='current' && element.hasAttribute('data-dashboard')});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, focusKey);

  const [seeding, setSeeding] = useState(false);
  const [seedDone, setSeedDone] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [publishedLegalVersions, setPublishedLegalVersions] = useState<{
    terms: string;
    privacy: string;
  } | null>(null);
  const [legalPanelOpen, setLegalPanelOpen] = useState(false);

  // Keep the published legal versions in view so an account that has not
  // accepted the current version can be asked to re-consent.
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    const load = async () => {
      try {
        const versions = await getPublishedLegalVersions();
        if (!cancelled) setPublishedLegalVersions(versions);
      } catch {
        /* the bundled versions are used until the published ones can be read */
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, refreshNonce]);

  const {
    bellItems,
    syncedAnnouncements,
    availableExhibitions,
    unreadAnnouncementsCount,
    markRead: markNotificationsRead,
    toggleRead: toggleNotificationRead,
    dismiss: dismissNotifications,
    markAnnouncementsRead,
    toggleAnnouncementRead,
    markAllAnnouncementsRead,
    autoRemoveMs: notificationAutoRemoveMs,
  } = useSyncedNotifications({
    role: effectiveRole,
    authReady,
    userUid: user?.uid,
    userEmail: user?.email,
    isAdmin: isSuperAdmin,
    refreshNonce,
  });
  const platformNotifications = usePlatformNotifications({
    uid: user?.uid,
    role: effectiveRole,
    authReady,
  });
  const [notificationView, setNotificationView] = useState<'history' | 'preferences' | null>(null);
  const navigationTarget = useRef<{ tab: string; event?: string } | null>(null);
  const [notificationTarget, setNotificationTarget] = useState<NotificationTarget | null>(null);

  useEffect(() => {
    navigationTarget.current = null;
    setNotificationTarget(null);
    setNotificationView(null);
  }, [user?.uid, effectiveRole]);

  const legacyCenterItems = useMemo(() => {
    const platformAnnouncementIds = new Set(
      [...platformNotifications.items, ...platformNotifications.archivedItems]
        .filter((item) => item.eventType === 'announcement_published' && item.eventId)
        .map((item) => item.destination?.entityId || item.entityId)
    );
    const legacyTypes = new Map([
      ['Stand quotation submitted', 'quotation_submitted'],
      ['Stand project awarded', 'project_awarded'],
      ['Support ticket reply', 'support_reply'],
    ]);
    return bellItems
      .filter((item) => {
        if (item.source === 'announcement' && item.announcementId && platformAnnouncementIds.has(item.announcementId)) {
          return false;
        }
        const eventType = legacyTypes.get(String(item.triggerEvent || ''));
        if (eventType && item.createdAt && item.exhibitionId) {
          return ![...platformNotifications.items, ...platformNotifications.archivedItems].some(row =>
            row.eventType === eventType && row.exhibitionId === item.exhibitionId &&
            row.title === item.what && row.createdAtMs === item.createdAt);
        }
        return true;
      })
      .map(legacyToCenterItem)
      .map(item => {
        const prefs = platformNotifications.preferences;
        if (item.category === 'legacy' || ['support', 'system', 'announcements'].includes(item.category)) return item;
        const muted = prefs.uid !== user?.uid || !shouldDeliverInApp({ category: item.category, priority: item.priority }, prefs)
          || (!!item.createdAtMs && isQuietHours(prefs.quietHours, new Date(item.createdAtMs)));
        return { ...item, muted };
      });
  }, [bellItems, platformNotifications.items, platformNotifications.archivedItems, platformNotifications.preferences, user?.uid]);

  const centerItems = useMemo(
    () => [...platformNotifications.roleItems, ...platformNotifications.archivedItems]
      .map(platformToCenterItem)
      .concat(legacyCenterItems)
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)),
    [platformNotifications.roleItems, platformNotifications.archivedItems, legacyCenterItems]
  );

  const bellItemsForCenter = useMemo(
    () => centerItems.filter((item) => !item.archived),
    [centerItems]
  );
  const bellUnreadCount = useMemo(
    () => bellItemsForCenter.filter((item) => !item.read && !item.muted).length,
    [bellItemsForCenter]
  );
  const bellActionCount = useMemo(
    () => bellItemsForCenter.filter((item) => item.actionStatus === 'pending' && !item.muted).length,
    [bellItemsForCenter]
  );
  const [mountedPage, reportPage] = useState<{ tab: string; event: string } | null>(null);
  const scopedPage = effectiveRole === 'organiser' || effectiveRole === 'exhibitor';
  const sidebarItems = useMemo(() => bellItemsForCenter.flatMap(item => {
    const target = item.destination?.exhibitionId || item.platform?.exhibitionId || item.legacy?.exhibitionId;
    if (scopedPage && (target ? target !== mountedPage?.event : !!item.exhibitionName)) return [];
    const tab = item.platform ? notificationNavIds(item.platform, effectiveRole)[0]
      : item.legacy && legacyNavId(item.legacy, effectiveRole);
    return tab ? [{ item, tab }] : [];
  }), [bellItemsForCenter, effectiveRole, scopedPage, mountedPage]);
  const sidebarCounts: Record<string, number> = {};
  const urgentTabs = new Set<string>();
  for (const { item, tab } of sidebarItems) {
    if (item.read || item.muted) continue;
    sidebarCounts[tab] = (sidebarCounts[tab] ?? 0) + 1;
    if (item.priority === 'urgent') urgentTabs.add(tab);
  }

  const handleCenterOpen = (item: CenterItem) => {
    if (item.platform) {
      platformNotifications.open(item.platform);
      const dest = item.platform.destination;
      if (dest?.explanation) {
        notify.info(dest.explanation);
        return;
      }
      if (!dest) {
        notify.info('This notification no longer has a linked destination.');
        return;
      }
      const routeRole = dest.route.split('/')[0];
      if ((dest.role && dest.role !== effectiveRole) || routeRole !== (effectiveRole === 'super_admin' ? 'admin' : effectiveRole)) {
        notify.info(`This item belongs to a different ${getTenantProfile().name} role. Switch to that workspace to view it.`);
        return;
      }
      if (routeRole === 'admin') setActivePage('admin');
      else if (routeRole === 'organiser' || routeRole === 'exhibitor' || routeRole === 'partner') setActivePage('workspace');
      const tab = notificationNavIds(item.platform, effectiveRole)[0];
      if (tab === 'help') {
        openSupport(dest.entityId || item.platform.entityId);
        return;
      }
      navigationTarget.current = { tab, event: dest.exhibitionId || item.platform.exhibitionId };
      if (routeRole === 'admin' && ADMIN_NAV.some((entry) => entry.id === tab)) setAdminTab(tab as AdminTab);
      if (routeRole === 'organiser' && ORGANISER_NAV.some((entry) => entry.id === tab)) setOrganiserTab(tab as OrganiserTab);
      if (routeRole === 'exhibitor' && EXHIBITOR_NAV.some((entry) => entry.id === tab)) setExhibitorTab(tab as ExhibitorTab);
      if (routeRole === 'partner' && PARTNER_NAV.some((entry) => entry.id === tab)) setPartnerTab(tab as PartnerTab);
      window.location.hash = dest.route;
      setNotificationTarget({
        nonce: Date.now(),
        exhibitionId: dest.exhibitionId || item.platform.exhibitionId,
        announcementId: item.platform.eventType === 'announcement_published' ? dest.entityId || item.platform.entityId : undefined,
        entityId: dest.entityId || item.platform.entityId,
        conversationId: dest.conversationId,
        folderId: dest.folderId,
      });
      return;
    }
    if (item.legacy) {
      markNotificationsRead([String(item.legacy.id)]);
      resolveNotificationDestination(item.legacy);
    }
  };

  const resolveNotificationDestination = (item: BellNotification) => {
    const id = String(item.id);
    if (item.exhibitionId || item.announcementId) {
      setNotificationTarget({
        nonce: Date.now(),
        exhibitionId: item.exhibitionId,
        announcementId: item.announcementId,
      });
    } else {
      setNotificationTarget(null);
    }

    const goAdmin = (tab: AdminTab, messageId?: string) => {
      setActivePage('admin');
      setAdminTab(tab);
      if (tab === 'communications' && messageId) {
        window.location.hash = 'admin/communications/' + encodeURIComponent(messageId);
      }
    };
    const goOrganiser = (tab: OrganiserTab) => {
      setActivePage('workspace');
      setOrganiserTab(tab);
    };
    const goExhibitor = (tab: ExhibitorTab) => {
      setActivePage('workspace');
      setExhibitorTab(tab);
    };
    const goPartner = (tab: PartnerTab) => {
      setActivePage('workspace');
      setPartnerTab(tab);
    };

    const tab = legacyNavId(item, effectiveRole);
    if (tab === 'help') return openSupport();
    navigationTarget.current = tab ? { tab, event: item.exhibitionId } : null;
    if (effectiveRole === 'super_admin') goAdmin((tab || 'communications') as AdminTab,
      !tab && item.source === 'notification' && !id.startsWith('test-') ? id : undefined);
    else if (effectiveRole === 'organiser') goOrganiser((tab || 'announcements') as OrganiserTab);
    else if (effectiveRole === 'exhibitor') goExhibitor((tab || 'announcements') as ExhibitorTab);
    else if (effectiveRole === 'partner') goPartner((tab || 'enquiries') as PartnerTab);
  };

  const handleNotificationClick = (item: BellNotification) => {
    const id = String(item.id);
    if (!id.startsWith('test-')) {
      markNotificationsRead([id]);
    }
    resolveNotificationDestination(item);
  };

  const needsLegalAcceptance = Boolean(
    profile &&
      publishedLegalVersions &&
      (profile.termsVersion !== publishedLegalVersions.terms ||
        profile.privacyVersion !== publishedLegalVersions.privacy)
  );
  const [visitorTarget, setVisitorTarget] = useState<{
    exhibitionId?: string;
    workspaceId?: string;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const q = new URLSearchParams(window.location.search);
    const exId = q.get('exhibition') || undefined;
    const wsId = q.get('ws') || undefined;
    return exId ? { exhibitionId: exId, workspaceId: wsId } : null;
  });

  // Automatically enter the active role's dashboard once authenticated (unless opening a shared stand/exhibition deep link)
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      if (activePage !== 'design-system' && location.pathname !== '/onboarding') {
        setPage('discovery');
      }
      return;
    }
    if (activePage === 'design-system') return;
    if (!user.emailVerified) {
      if (location.pathname !== '/onboarding') setActivePage('onboarding');
      return;
    }
    if (visitorTarget?.exhibitionId && activePage === 'discovery') return;

    if(((partnerEntry && profile?.role==='partner')||(organiserEntry && profile?.role==='organiser')||(exhibitorEntry && profile?.role==='exhibitor')) && !isSuperAdmin) return
    if (!profile && !isSuperAdmin && demoRole === 'default') {
      setActivePage('onboarding');
      return;
    }

    if (effectiveRole === 'visitor') {
      setActivePage('discovery');
    } else if (effectiveRole === 'super_admin') {
      setActivePage('admin');
    } else {
      setActivePage('workspace');
    }
  }, [authReady, user?.uid, profile?.role, isSuperAdmin, demoRole, effectiveRole]);

  const inRoleDashboard = Boolean(
    user &&
      effectiveRole !== 'visitor' &&
      activePage !== 'onboarding' &&
      activePage !== 'design-system' &&
      activePage !== 'discovery'
  );

  const handlePrimaryAuthAction = async () => {
    if (!user) {
      setActivePage('onboarding');
    } else if (!profile && !isSuperAdmin) {
      setActivePage('onboarding');
    } else if (effectiveRole === 'super_admin') {
      setActivePage('admin');
    } else {
      setActivePage('workspace');
    }
  };

  const recordRolePreview = (next: DemoRole, source: string) => {
    if (!user || !isSuperAdmin || demoRole === next) return;
    const action = next === 'default' ? 'Role preview ended' :
      demoRole === 'default' ? 'Role preview started' : 'Role preview switched';
    void appendAuditLog({
      actorUid: user.uid,
      actorName: user.displayName || 'Super Admin',
      action,
      targetType: 'user',
      targetId: user.uid,
      details: source + ' · ' + ROLE_LABELS[demoRole] + ' → ' + ROLE_LABELS[next],
    }).catch(() => notify.error('Role view changed, but the audit entry could not be saved.'));
  };

  const handleRoleSelectChange = (value: string) => navigateWithUnsavedCheck(() => {
    if (value === 'design-system') {
      setActivePage('design-system');
      return;
    }
    if (!isSuperAdmin || !ROLE_SWITCHER_OPTIONS.some(option => option.id === value)) return;
    if (value === 'sales' || value === 'care') {
      switchWorkspace(value)
      return
    }
    const nextRole = value as DemoRole;
    // Selecting a demo role switches to demo mode so the product chrome
    // that is demo-only is visible; returning to My account exits it.
    setVisitorTarget(null);
    setDemoMode(nextRole !== 'default');
    setDemoRole(nextRole);
    recordRolePreview(nextRole, 'Dashboard role selector');
    window.location.hash = 'top';

    if (nextRole === 'visitor') {
      setActivePage('discovery');
    } else if (nextRole === 'super_admin' || (nextRole === 'default' && isSuperAdmin)) {
      setActivePage('admin');
    } else {
      setActivePage('workspace');
    }
  });

  useEffect(()=>{
    if(!authReady||!isSuperAdmin||!location.hash.startsWith('#switch/'))return
    const target=location.hash.slice(8)
    if(!ROLE_SWITCHER_OPTIONS.some(option=>option.id===target))return
    history.replaceState(history.state,'',location.pathname+location.search+'#top')
    handleRoleSelectChange(target)
  },[authReady,isSuperAdmin])

  const handleToggleDemoMode = () => {
    if (demoMode) {
      navigateWithUnsavedCheck(() => {
        setDemoMode(false);
        setDemoRole('default');
        recordRolePreview('default', 'Demo mode control');
      });
    } else {
      setDemoMode(true);
    }
  };

  const handleSeedAllRoles = async () => {
    if (!user) return;
    setSeeding(true);
    setSeedDone(false);
    try {
      await seedFullDemoSuite({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Super Admin',
      });
      setRefreshNonce((n) => n + 1);
      setSeedDone(true);
      notify.success('Demo data seeded for all roles.');
      setTimeout(() => setSeedDone(false), 3000);
    } catch (err) {
      notify.error('Seeding demo data failed.', getErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  // Shared destinations for the rail, workspace search and mobile shortcuts.
  const roleNavItems: { id: string; label: string; active: boolean; onClick: () => void }[] =
    inRoleDashboard
      ? effectiveRole === 'super_admin' && activePage === 'admin'
        ? ADMIN_NAV.map((item) => ({
            id: item.id,
            label: item.label,
            active: adminTab === item.id,
            onClick: () => setAdminTab(item.id),
          }))
        : effectiveRole === 'organiser'
        ? ORGANISER_NAV.map((item) => ({
            id: item.id,
            label: item.label,
            active: organiserTab === item.id,
            onClick: () => setOrganiserTab(item.id),
          }))
        : effectiveRole === 'exhibitor'
        ? EXHIBITOR_NAV.map((item) => ({
            id: item.id,
            label: item.label,
            active: exhibitorTab === item.id,
            onClick: () => setExhibitorTab(item.id),
          }))
        : effectiveRole === 'partner'
        ? PARTNER_NAV.map((item) => ({
            id: item.id,
            label: item.label,
            active: partnerTab === item.id,
            onClick: () => setPartnerTab(item.id),
          }))
        : []
      : [
          ...(user && effectiveRole !== 'visitor'
            ? [
                {
                  id: 'back-to-dashboard',
                  label: 'Dashboard',
                  active: false,
                  onClick: () =>
                    setActivePage(effectiveRole === 'super_admin' ? 'admin' : 'workspace'),
                },
              ]
            : []),
          ...(!user
            ? [
                {
                  id: 'design-system',
                  label: 'Design system reference',
                  active: activePage === 'design-system',
                  onClick: () => setActivePage('design-system'),
                },
              ]
            : []),
        ];

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (inRoleDashboard) {
      window.location.hash = 'top';
    } else if (user && effectiveRole !== 'visitor' && activePage === 'design-system') {
      setActivePage(effectiveRole === 'super_admin' ? 'admin' : 'workspace');
    } else {
      setActivePage('discovery');
    }
  };

  const compactSidebar = tablet ? !tabletExpanded : collapsed;

  function sidebarContents(compact: boolean, mobile: boolean) {
    const exhibitorDesktopGroups = [
      ['', ['overview']], ['Prepare', ['tasks', 'budget', 'team', 'documents']],
      ['Source services', ['exclusives', 'orders', 'builders']], ['Run the event', ['leads', 'announcements']],
      ['Report', ['reports']],
    ] as const;
    const desktopGroups: [string, string[]][] =
      effectiveRole === 'super_admin' ? [
        ['', ['overview']], ['Management', ['tenant', 'exhibitions', 'accounts', 'requests', 'marketplace']],
        ['Commercial', ['billing', 'exclusives', 'commissions']], ['Operations', ['communications', 'support', 'launch', 'audit']],
      ] : effectiveRole === 'organiser' ? [
        ['', ['overview']], ['Management', ['exhibitions', 'invitations', 'licences']],
        ['Engagement', ['analytics', 'branding', 'announcements']],
      ] : [
        ['', ['overview']], ['Requests', ['enquiries', 'quotations', 'service_quotes', 'announcements']],
        ['Business', ['projects', 'commissions', 'profile']],
      ];
    const groups = effectiveRole === 'exhibitor' ? exhibitorDesktopGroups : desktopGroups;
    return <React.Fragment>
      <div className="rail-head" data-glass-host="">
        <ChromeGlass />
      <div className="flex shrink-0 items-center justify-between px-2">
        {isSuperAdmin ? (
          <RolePicker compact={compact} mobile={mobile} value={demoRole} onChange={value=>{
            if (mobile) drawer.current?.close()
            handleRoleSelectChange(value)
          }}/>
        ) : <span className="rail-brand pl-2 font-display text-xl font-semibold tracking-tight">{tenant.name}</span>}
        {mobile && <UiButton variant="ghost" size="icon" aria-label="Close navigation" className="inline-flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => drawer.current?.close()}><X size={20} aria-hidden="true" /></UiButton>}
      </div>

      </div>
      <GlassRail current={roleNavItems.find(item => item.active)?.id} className={`flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto overscroll-contain p-2 ${compact ? '[scrollbar-width:none]' : '[scrollbar-width:thin]'}`}>
        <p aria-hidden={compact} className="shrink-0 px-3 py-2 text-xs font-semibold text-foreground capitalize">{effectiveRole === 'super_admin' ? 'Super Admin' : effectiveRole} workspace</p>
        {groups.map(([label, ids]) => {
          const renderItems = ids.map(id => {
            const item = roleNavItems.find(entry => entry.id === id);
            if (!item) return null;
            const Icon = moduleIcons[id] ?? FileText;
            const badgeCount = sidebarCounts[id] ?? 0;
            const control = <UiButton variant="plain" size="custom" key={id} aria-label={item.label}
              aria-current={item.active ? 'page' : undefined} onClick={() => { item.onClick(); drawer.current?.close(); }}
              className={`flex min-h-7 w-full shrink basis-11 items-center gap-2 rounded-full px-3 text-left text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${compact ? 'justify-center' : 'justify-start'} ${item.active ? 'relative isolate font-medium text-card' : 'text-foreground hover:bg-secondary'}`}>
              <span className="relative inline-flex shrink-0">
                <Icon size={20} aria-hidden />
                {compact && (
                  <SidebarBadge
                    count={badgeCount}
                    compact
                    urgent={urgentTabs.has(id)}
                    label={`${badgeCount} unread in ${item.label}`}
                  />
                )}
              </span>
              {!compact && (
                <>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <SidebarBadge count={badgeCount} label={`${badgeCount} unread in ${item.label}`} />
                </>
              )}
            </UiButton>;
            return <Tooltip key={id}><TooltipTrigger asChild>{control}</TooltipTrigger>{compact && <TooltipContent side="right">{badgeCount > 0 ? `${item.label} (${badgeCount > 99 ? '99+' : badgeCount} unread)` : item.label}</TooltipContent>}</Tooltip>;
          });

          return <React.Fragment key={label}>
            {label && <p aria-hidden={compact} className="shrink-0 px-3 pb-1 pt-2 text-xs uppercase tracking-wider font-semibold text-foreground/65">{label}</p>}
            {renderItems}
          </React.Fragment>;
        })}
      </GlassRail>
      <div className="rail-foot flex flex-col gap-0 p-2" data-glass-host="">
        <ChromeGlass />
      {isSuperAdmin && effectiveRole === 'super_admin' && (mobile ?
        <select aria-label="Sales Management" defaultValue="" className="min-h-11 w-full rounded-xl bg-card px-3 text-foreground"
          onChange={event=>{if(event.target.value)location.hash=event.target.value}}>
          <option value="" disabled>Sales Management</option>
          {salesPages.map(page=><option key={page} value={salesPath(page)}>{page}</option>)}
        </select> :
        <RoleMenu.Root>
          <RoleMenu.Trigger aria-label="Sales Management" title="Sales Management" className={`flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-full px-3 hover:bg-secondary ${compact ? 'justify-center' : 'justify-start'}`}>
            <Users size={20} aria-hidden="true" />{!compact && 'Sales Management'}
          </RoleMenu.Trigger>
          <RoleMenu.Portal>
            <RoleMenu.Content side="right" align="end" sideOffset={8} className="z-[150] max-h-[80dvh] min-w-52 overflow-auto rounded-2xl border border-border bg-card p-2 text-foreground shadow-lg">
              <RoleMenu.Label className="p-3 text-sm font-semibold">Sales Management</RoleMenu.Label>
              {salesPages.map(page=><RoleMenu.Item key={page} asChild>
                <a className="flex min-h-11 items-center rounded-xl px-3 text-sm outline-none data-[highlighted]:bg-secondary" href={salesPath(page)}>{page}</a>
              </RoleMenu.Item>)}
            </RoleMenu.Content>
          </RoleMenu.Portal>
        </RoleMenu.Root>
      )}
      {isSuperAdmin && effectiveRole === 'super_admin' && (mobile ?
        <select aria-label="Customer Care" defaultValue="" className="min-h-11 w-full rounded-xl bg-card px-3 text-foreground"
          onChange={event=>{if(event.target.value)location.hash=event.target.value}}>
          <option value="" disabled>Customer Care</option>
          {adminPages.map(page=><option key={page} value={careLink(page)}>{page}</option>)}
        </select> :
        <RoleMenu.Root>
          <RoleMenu.Trigger aria-label="Customer Care" title="Customer Care" className={`flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-full px-3 hover:bg-secondary ${compact ? 'justify-center' : 'justify-start'}`}>
            <Contact size={20} aria-hidden="true" />{!compact && 'Customer Care'}
          </RoleMenu.Trigger>
          <RoleMenu.Portal>
            <RoleMenu.Content side="right" align="end" sideOffset={8} className="z-[150] max-h-[80dvh] min-w-52 overflow-auto rounded-2xl border border-border bg-card p-2 text-foreground shadow-lg">
              <RoleMenu.Label className="p-3 text-sm font-semibold">Customer Care</RoleMenu.Label>
              {adminPages.map(page=><RoleMenu.Item key={page} asChild>
                <a className="flex min-h-11 items-center rounded-xl px-3 text-sm outline-none data-[highlighted]:bg-secondary" href={careLink(page)}>{page}</a>
              </RoleMenu.Item>)}
            </RoleMenu.Content>
          </RoleMenu.Portal>
        </RoleMenu.Root>
      )}
      {(activePage === 'workspace' || activePage === 'admin') && (
        <UiButton variant="plain" size="custom"
          type="button"
          aria-label="Help & Support"
          data-compact-label={compact ? "Help & Support" : undefined}
          aria-haspopup="dialog"
          aria-expanded={supportOpen}
          onClick={() => {
            if (mobile) drawer.current?.close();
            openSupport();
          }}
          className={`flex min-h-11 w-full items-center gap-2 rounded-full px-3 text-sm font-medium text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${compact ? 'justify-center' : 'justify-start'}`}
        >
          <HelpCircle size={20} aria-hidden="true" />
          {!compact && 'Help & Support'}
          {!!sidebarCounts.help && <SidebarBadge count={sidebarCounts.help} compact={compact} label={sidebarCounts.help + ' unread support notifications'} />}
        </UiButton>
      )}

      {!mobile && <UiButton variant="plain" size="custom" data-compact-label={compact ? "Expand sidebar" : undefined} aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => tablet ? setTabletExpanded(compact) : setCollapsed(!compact)}
        className={`flex min-h-11 w-full items-center gap-2 rounded-full px-3 text-xs text-foreground hover:bg-secondary ${compact ? 'justify-center' : 'justify-start'}`}>
        <MorphIcon active={compact} first={PanelLeftClose} second={PanelLeftOpen} size={20} />{!compact && "Collapse sidebar"}
      </UiButton>}
      </div>
    </React.Fragment>;
  }

  const roleLabel = effectiveRole ? ROLE_LABELS[effectiveRole] ?? effectiveRole : 'My account';

  const currentNavId = roleNavItems.find(item => item.active)?.id;
  const visit = useRef<{ route: string; event?: string; before: number; seen: Set<string> } | null>(null);
  const noticeTab = supportOpen ? 'help' : currentNavId;
  const eventId = mountedPage?.tab === currentNavId ? mountedPage?.event : undefined;
  React.useLayoutEffect(() => {
    if (!authReady || !user || !inRoleDashboard || !noticeTab) {
      visit.current = null;
      return;
    }
    const route = JSON.stringify([user.uid, effectiveRole, noticeTab]);
    // Freeze the boundary before a lazy dashboard mounts or the inbox hydrates.
    // Never consume a notification arriving after entry or a manual unread toggle.
    if (visit.current?.route !== route || (eventId && visit.current.event && visit.current.event !== eventId)) {
      visit.current = { route, before: Date.now(), seen: new Set() };
    }
    if (scopedPage && !eventId) return;
    const entry = visit.current;
    // A deep link can render the requested tab once in the previous workspace.
    const pending = navigationTarget.current;
    if (scopedPage && pending?.tab === noticeTab && pending.event && pending.event !== eventId) return;
    navigationTarget.current = null;
    entry.event = eventId;
    const platform: string[] = [];
    const legacy: string[] = [];
    for (const { item, tab } of sidebarItems) {
      if (tab !== noticeTab) continue;
      const key = (item.platform ? 'platform:' : 'legacy:') + item.id;
      if (entry.seen.has(key)) continue;
      entry.seen.add(key);
      if (item.read || item.muted || !item.createdAtMs || item.createdAtMs >= entry.before) continue;
      (item.platform ? platform : legacy).push(item.id);
    }
    if (platform.length) platformNotifications.markRead(platform);
    if (legacy.length) markNotificationsRead(legacy);
  }, [authReady, user, effectiveRole, inRoleDashboard, noticeTab, eventId, notificationTarget, scopedPage, sidebarItems, platformNotifications.markRead, markNotificationsRead]);

  useEffect(() => {
    if (platformNotifications.loadError) notify.error('Could not sync notifications. Reload to retry.');
  }, [platformNotifications.loadError]);
  const shortcutOrder = effectiveRole === 'exhibitor'
    ? ['overview', 'leads', 'tasks', 'budget', 'exclusives']
    : effectiveRole === 'partner'
      ? ['overview', 'enquiries', 'quotations', 'service_quotes', 'projects', 'commissions']
      : effectiveRole === 'organiser'
        ? ['overview', 'exhibitions', 'invitations', 'licences', 'analytics', 'announcements']
        : ['overview', 'exhibitions', 'accounts', 'marketplace', 'billing', 'support'];
  const shortcutItems = shortcutOrder.flatMap(id => roleNavItems.filter(item => item.id === id));
  const shortcutBar = React.useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = shortcutBar.current;
    const active = bar?.querySelector<HTMLElement>('[aria-current=page]');
    if (bar && active) bar.scrollLeft = active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2;
  }, [currentNavId, effectiveRole, desktopView]);
  const currentNavLabel = roleNavItems.find(item => item.active)?.label;
  useEffect(() => {
    if (!inRoleDashboard || !currentNavLabel || !user || !user.emailVerified) return;
    // Reports supplies a more specific audit entry for each format and workspace.
    if (effectiveRole === 'exhibitor' && currentNavId === 'reports') return;

    registerExportAuditHandler(({ format, rowCount, target }) => {
      const details = [roleLabel + ' / ' + currentNavLabel, format.toUpperCase()];
      if (rowCount !== undefined) details.push(formatPlural(rowCount, 'record'));
      void appendAuditLog({
        actorUid: user.uid,
        actorName: user.displayName || `${getTenantProfile().name} user`,
        action: 'Export initiated',
        // A view may contain several records. Attribute that export to its operator.
        targetType: target?.targetType ?? 'user',
        targetId: target?.targetId ?? user.uid,
        details: details.join(' · '),
      }).catch(() => notify.error('Download started, but the audit entry could not be saved.'));
    });

    return () => registerExportAuditHandler(null);
  }, [inRoleDashboard, effectiveRole, currentNavId, currentNavLabel, roleLabel, user]);

  const workspaceSearch = inRoleDashboard && (
    <WorkspaceSearch
      expanded={false}
      key={effectiveRole}
      storageKey={`${user?.uid || 'anon'}.${effectiveRole}`}
      items={roleNavItems}
      help={() => openSupport()}
    />
  );
  const accountMenu = user && <AccountMenu
    compact={!desktopView || (inRoleDashboard && dashboardDesign==='current')}
    dashboard={inRoleDashboard}
    onReviewTerms={needsLegalAcceptance ? () => setLegalPanelOpen(true) : undefined}
    name={user.displayName || user.email || `${getTenantProfile().name} user`}
    email={user.email ?? undefined}
    photoUrl={user.photoURL ?? undefined}
    organisationName={profile?.organisationName}
    roleLabel={roleLabel}
    isSuperAdmin={isSuperAdmin}
    demoMode={demoMode}
    onToggleDemoMode={handleToggleDemoMode}
    roleOptions={ROLE_SWITCHER_OPTIONS}
    demoRoleValue={activePage === 'design-system' ? 'design-system' : demoRole}
    onRoleChange={handleRoleSelectChange}
    onSeedDemo={handleSeedAllRoles}
    seeding={seeding}
    seedDone={seedDone}
    onOpenDashboard={() => setActivePage(inRoleDashboard ? (effectiveRole === 'super_admin' ? 'admin' : 'workspace') : 'discovery')}
    onOpenDesignSystem={() => setActivePage('design-system')}
    onSignOut={signOutUser}
  />;

  if (activePage === 'onboarding') {
    return <React.Suspense fallback={<p role="status">Loading setup…</p>}>
      {authReady && (!profile || !user?.emailVerified || (partnerEntry && profile.role==='partner') || (organiserEntry && profile.role==='organiser') || (exhibitorEntry && profile.role==='exhibitor')) && (!isSuperAdmin || (!!user && !user.emailVerified)) && <OnboardingView key={user?.uid || 'guest'}
        onComplete={()=>setPage('workspace')}
        onBrowseVisitor={()=>{
          if(location.pathname==='/onboarding') history.replaceState(null,'','/'+location.search)
          setPage('discovery')
        }}/>}
    </React.Suspense>
  }

  return (
    <div data-design={inRoleDashboard ? dashboardDesign : undefined} data-session={authReady ? "ready" : "pending"} data-page={activePage} className={`kapt-shell min-h-screen bg-background text-foreground flex flex-col ${inRoleDashboard && dashboardDesign === 'classic' ? (compactSidebar ? 'dock-compact' : 'dock-expanded') : ''}`}>
      {entry&&(!authReady||(user?.uid===entry.uid&&effectiveRole===entry.role))&&
        <React.Suspense fallback={null}><WorkspaceReveal entry={entry} checks={checks}
          permissions={authReady&&effectiveRole===entry.role} profile={!!profile} navigation={inRoleDashboard&&!!currentNavId}
          close={()=>setEntry(null)}/></React.Suspense>}
      {/* Skip to content */}
      <a
        href="#kapt-main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-[130] focus:m-4 focus:rounded-lg focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-none"
      >
        Skip to content
      </a>

      {inRoleDashboard && dashboardDesign === 'classic' && <aside className={`kapt-dock fixed inset-y-4 left-4 z-40 hidden flex-col rounded-full bg-card py-2 text-foreground md:flex w-(--dock-width)`}>
          {sidebarContents(compactSidebar, false)}
        </aside>}
      {inRoleDashboard && (
        <dialog ref={drawer} aria-label="Dashboard navigation" onClick={event => { if (event.target === event.currentTarget) drawer.current?.close(); }}
          className="kapt-dock fixed inset-y-3 left-3 m-0 h-[calc(100dvh-1.5rem)] max-h-none w-72 max-w-[85vw] rounded-2xl border-0 bg-card p-0 text-foreground backdrop:bg-black/35">
          <div className="flex h-full flex-col">{sidebarContents(false, true)}</div>
        </dialog>
      )}
      {inRoleDashboard && <ComparisonPages items={roleNavItems}/>}
      {((!inRoleDashboard && activePage !== 'discovery') || dashboardDesign === 'classic') && <DotSpotlightBackground fixed />}
      <header className="kapt-topbar w-full z-30">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 min-h-16 flex flex-wrap md:flex-nowrap items-center justify-between gap-2 sm:gap-4">
          {inRoleDashboard && <KaptLogo />}
          {!inRoleDashboard && <a
            href="#top"
            onClick={handleLogoClick}
            className="inline-flex min-h-11 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg shrink-0"
          >
            <KaptLogo
              variant={inRoleDashboard && activePage === 'admin' ? 'admin' : 'default'}
            />
          </a>}

          {inRoleDashboard && dashboardDesign==='current' && desktopView
            ? <WorkspacePills sections={effectiveRole==='super_admin'?adminSections:undefined} counts={sidebarCounts} items={roleNavItems} preferred={shortcutOrder}/>
            : inRoleDashboard && (
            <nav ref={shortcutBar} className="workspace-pills relative flex max-md:order-last max-md:w-full overflow-x-auto [scrollbar-width:none]" aria-label="Workspace shortcuts">
              {shortcutItems.map(item=>(
                <button key={item.id} type="button" aria-label={'Go to '+item.label}
                  aria-current={item.active ? 'page' : undefined} onClick={item.onClick}>
                  {item.id === 'service_quotes' ? 'Service requests' : item.id === 'quotations' ? 'Quotes' : item.label}
                </button>
              ))}
            </nav>
          )}
          {!inRoleDashboard && <nav
            data-glass-host="" aria-label="Primary navigation"
            className="hidden md:flex items-center gap-2 overflow-x-auto"
          >
            <ChromeGlass />
            {roleNavItems.map((item) => (
              <UiButton variant="plain" size="custom"
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`inline-flex min-h-11 items-center px-4 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  item.active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                }`}
              >
                {item.label}
              </UiButton>
            ))}
          </nav>}

          <div className="flex items-center gap-2 shrink-0" data-glass-host="">
            <ChromeGlass />
            {!inRoleDashboard && <UiButton ref={publicSupportTrigger} variant="ghost" size="icon" aria-label="Help & Support"
              aria-haspopup="dialog" aria-expanded={supportOpen} onClick={() => openSupport()}><HelpCircle size={20} /></UiButton>}
            {dashboardDesign==='current' && currentNavId==='leads' && <div id="lead-tools-slot"/>}
            <ViewExportMenu />
            {workspaceSearch}
            {inRoleDashboard && dashboardDesign==='current' && <SupportMenu role={effectiveRole} admin={activePage==='admin'}
              openTickets={activePage==='admin'?()=>setAdminTab('support'):()=>openSupport()}/>}
            {!authReady ? (
              <div role="status" aria-label="Checking session…">
                <span className="sr-only">Checking session…</span>
                <Skeleton className="h-9 w-28" />
              </div>
            ) : !user ? (
              <Button variant="primary" size="sm" onClick={handlePrimaryAuthAction}>
                Sign in
              </Button>
            ) : (
              <>
                {!inRoleDashboard && isSuperAdmin && (
                  <div className="hidden md:flex"><RolePicker value={activePage === 'design-system' ? 'design-system' : demoRole} onChange={handleRoleSelectChange}/></div>
                )}
                <NotificationCenter
                  items={bellItemsForCenter}
                  categories={platformNotifications.categories}
                  unreadCount={bellUnreadCount}
                  actionCount={bellActionCount}
                  onOpenItem={handleCenterOpen}
                  onMarkRead={(ids) => {
                    const platformIds = ids.filter(id => centerItems.some(item => item.platform && item.id === id));
                    const legacyIds = ids.filter((id) => legacyCenterItems.some((item) => item.id === id));
                    if (platformIds.length) platformNotifications.markRead(platformIds);
                    if (legacyIds.length) markNotificationsRead(legacyIds);
                  }}
                  onMarkUnread={id => platformNotifications.markRead([id], false)}
                  onToggleRead={toggleNotificationRead}
                  onMarkAllRead={() => {
                    platformNotifications.markAllRead();
                    markNotificationsRead(legacyCenterItems.map(item => item.id));
                  }}
                  onArchive={(id, archived) => {
                    if (platformNotifications.items.some((item) => item.id === id)) {
                      platformNotifications.archive(id, archived);
                    } else {
                      dismissNotifications([id]);
                    }
                  }}
                  onResolveAction={platformNotifications.resolveAction}
                  onOpenHistory={() => setNotificationView('history')}
                  onOpenPreferences={() => setNotificationView('preferences')}
                  showSimulate={demoMode}
                />
                {accountMenu}
              </>
            )}
          </div>
        </div>

        {/* Mobile nav strip */}
        {roleNavItems.length > 1 && !inRoleDashboard && (
          <div data-glass-host="" className="md:hidden border-t border-secondary px-4 py-2 flex items-center gap-2 overflow-x-auto">
            <ChromeGlass />
            {roleNavItems.map((item) => (
              <UiButton variant="plain" size="custom"
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`inline-flex min-h-11 items-center px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  item.active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                }`}
              >
                {item.label}
              </UiButton>
            ))}
          </div>
        )}
      </header>

      <NotificationPage.Provider value={reportPage}>
      <main
        data-dashboard={inRoleDashboard || undefined}
        data-workspace-role={inRoleDashboard ? effectiveRole : undefined}
        data-module={inRoleDashboard ? currentNavId : undefined}
        id="kapt-main"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8 outline-none focus:outline-none"
      >
        <ConnectionNotice />

        {user&&activePage==='workspace'&&!entry&&demoRole==='default'&&currentNavId&&
          <WorkspaceTip key={user.uid+effectiveRole+currentNavId} uid={user.uid} section={effectiveRole+'/'+currentNavId}/>}
        <Dialog open={notificationView !== null} onOpenChange={(open) => { if (!open) setNotificationView(null); }}>
          <DialogContent onCloseAutoFocus={event => {
            event.preventDefault();
            document.querySelector<HTMLButtonElement>('[data-notification-trigger]')?.focus();
          }} className="max-h-[90dvh] w-[calc(100%-2rem)] sm:max-w-4xl overflow-y-auto [grid-template-columns:minmax(0,1fr)]">
            {notificationView === 'history' && (
              <>
                <DialogTitle>Notification history</DialogTitle>
                <DialogDescription>
                  Full record of your {tenant.name} activity, including archived items and unresolved actions.
                </DialogDescription>
                <NotificationHistoryList
                  items={centerItems}
                  categories={platformNotifications.categories}
                  onOpenItem={(item) => { handleCenterOpen(item); setNotificationView(null); }}
                  onMarkRead={(ids) => {
                    const platformIds = ids.filter(id => centerItems.some(item => item.platform && item.id === id));
                    const legacyIds = ids.filter((id) => legacyCenterItems.some((item) => item.id === id));
                    if (platformIds.length) platformNotifications.markRead(platformIds);
                    if (legacyIds.length) markNotificationsRead(legacyIds);
                  }}
                  onArchive={(id, archived) => {
                    if (platformNotifications.items.some((item) => item.id === id) ||
                        platformNotifications.archivedItems.some((item) => item.id === id)) {
                      platformNotifications.archive(id, archived);
                    } else {
                      dismissNotifications([id]);
                    }
                  }}
                  onResolveAction={platformNotifications.resolveAction}
                />
              </>
            )}
            {notificationView === 'preferences' && (
              <>
                <DialogTitle>Notification preferences</DialogTitle>
                <DialogDescription>
                  Control how {tenant.name} reaches you across all dashboards. Essential security, support and exhibition announcements cannot be disabled.
                </DialogDescription>
                <NotificationPreferencesPanel key={user?.uid} uid={user?.uid ?? ''} />
              </>
            )}
          </DialogContent>
        </Dialog>
        {activePage !== 'workspace' && (
          <Dialog open={supportOpen} onOpenChange={setSupportOpen}>
            <DialogContent onCloseAutoFocus={(event) => {
              if (!publicSupportTrigger.current) return;
              event.preventDefault();
              publicSupportTrigger.current.focus();
            }}>
              <DialogTitle>Help & Support</DialogTitle>
              <DialogDescription>
                {activePage === 'admin'
                  ? 'Review ' + tenant.name + ' account, billing and software requests.'
                  : 'For help with ' + tenant.name + ' sign-in, registration or workspace access, include the exhibition name and the step where you got stuck. Leave out passwords and payment details.'}
              </DialogDescription>
              {activePage === 'admin' && isSuperAdmin && (
                <UiButton onClick={() => { setSupportOpen(false); setAdminTab('support'); }}>Open support queue</UiButton>
              )}
              <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={'mailto:' + tenant.supportEmail}>Email {tenant.supportEmail}</a>
            </DialogContent>
          </Dialog>
        )}
        {authReady && requestedRole && requestedRole !== effectiveRole && (inRoleDashboard || !user) && (
          <section role="status" className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-card p-4">
            <div>
              <h2 className="font-semibold">{ROLE_LABELS[requestedRole]} access required</h2>
              <p className="text-sm text-muted-foreground">
                {user ? 'This link belongs to another role. You are viewing your ' + roleLabel + ' workspace.' : 'Sign in with an account that has this role.'}
              </p>
            </div>
            {!user ? (
              <UiButton onClick={handlePrimaryAuthAction}>Sign in</UiButton>
            ) : isSuperAdmin ? (
              <UiButton onClick={() => handleRoleSelectChange(requestedRole)}>
                {requestedRole === 'super_admin' ? 'Open Super Admin' : 'Open ' + ROLE_LABELS[requestedRole] + ' demo'}
              </UiButton>
            ) : (
              <a className="inline-flex min-h-11 items-center underline underline-offset-4"
                href={'mailto:' + tenant.supportEmail + '?subject=' + encodeURIComponent('Request ' + ROLE_LABELS[requestedRole] + ' access')}>
                Request access by email
              </a>
            )}
          </section>
        )}
        <React.Suspense fallback={<WorkspaceSkeleton withHeader label="Loading workspace…" />}>
        {authReady && activePage === 'discovery' && (
          <PublicCalendarPage
            onNavigateWorkspace={() => {
              setVisitorTarget(null);
              setActivePage(
                effectiveRole === 'super_admin'
                  ? 'admin'
                  : profile || isSuperAdmin
                  ? 'workspace'
                  : 'onboarding'
              );
            }}
            onTriggerOnboarding={() => setActivePage('onboarding')}
            refreshNonce={refreshNonce}
            initialExhibitionId={visitorTarget?.exhibitionId}
            initialWorkspaceId={visitorTarget?.workspaceId}
            onClearInitialTarget={() => setVisitorTarget(null)}
          />
        )}


        {activePage === 'workspace' && (
          <EntryContext.Provider value={entry?reportEntry:undefined}>
          <RoleWorkspacePage key={user?.uid + String(effectiveRole)}
            supportOpen={supportOpen}
            supportTicket={supportTicket}
            onOpenTicket={openSupport}
            onCloseSupport={() => setSupportOpen(false)}
            onStartOnboarding={() => setActivePage('onboarding')}
            organiserTab={organiserTab}
            onOrganiserTabChange={setOrganiserTab}
            exhibitorTab={exhibitorTab}
            onExhibitorTabChange={setExhibitorTab}
            partnerTab={partnerTab}
            onPartnerTabChange={setPartnerTab}
            onOpenVisitorFlow={(exhibitionId, workspaceId) => {
              setVisitorTarget({ exhibitionId, workspaceId });
              setActivePage('discovery');
            }}
            refreshNonce={refreshNonce}
            notificationTarget={notificationTarget}
            syncedAnnouncements={syncedAnnouncements}
            availableExhibitions={availableExhibitions}
            unreadAnnouncementsCount={unreadAnnouncementsCount}
            onMarkAnnouncementsRead={markAnnouncementsRead}
            onToggleAnnouncementRead={toggleAnnouncementRead}
            onMarkAllAnnouncementsRead={markAllAnnouncementsRead}
          />
          </EntryContext.Provider>
        )}

        {activePage === 'admin' && isSuperAdmin && effectiveRole === 'super_admin' && (
          adminTab === 'requests' ? <ApprovalQueue/> : <SuperAdminPage
            activeTab={adminTab}
            onTabChange={setAdminTab}
            refreshNonce={refreshNonce}
            notificationTarget={notificationTarget}
          />
        )}

        {activePage === 'design-system' && <DesignSystemReference />}
        </React.Suspense>
      </main>
      </NotificationPage.Provider>

      {!(inRoleDashboard && effectiveRole === 'exhibitor') && <footer className="border-t border-border/80 bg-card mt-8">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <span>{tenant.wordmark} · {tenant.tagline}</span>
          <span>Powered by {tenant.name}</span>
        </div>
      </footer>}

      {inRoleDashboard && !desktopView && (
        <nav className="workspace-shortcuts" data-glass-host="" aria-label="Mobile navigation">
          <ChromeGlass />
          {shortcutItems.slice(0,4).map(item => {
            const Icon = moduleIcons[item.id] ?? FileText
            return <UiButton key={item.id} variant="plain" size="custom"
              aria-label={item.label} aria-current={item.active ? 'page' : undefined}
              onClick={item.onClick}><Icon size={20} aria-hidden /></UiButton>
          })}
          <UiButton variant="plain" size="custom" aria-label="Open navigation"
            aria-haspopup="dialog"
            data-current={roleNavItems.some(item=>item.active && !shortcutItems.slice(0,4).includes(item)) || undefined}
            onClick={()=>drawer.current?.showModal()}>
            <Menu size={20} aria-hidden />
          </UiButton>
        </nav>
      )}

      <LegalAcceptancePanel
        open={legalPanelOpen}
        onClose={() => setLegalPanelOpen(false)}
        onAccepted={() => {
          setLegalPanelOpen(false);
          setRefreshNonce((value) => value + 1);
        }}
        requiredVersions={
          publishedLegalVersions ?? undefined
        }
      />
    </div>
  );
}

const Sales = React.lazy(() => import('./components/Sales'))
const Care = React.lazy(() => import('./components/CustomerCare'))
import {localRole} from './localCare'
const StaffAccess=React.lazy(()=>import('./components/StaffAccess'))
const ApprovalQueue=React.lazy(()=>import('./components/StaffAccess').then(m=>({default:m.ApprovalQueue})))
function WorkspaceRoute() {
  const {authReady,user,isSuperAdmin}=useAuth()
  const [hash,setHash] = useState(location.hash)
  useEffect(() => {
    const sync = () => setHash(location.hash)
    window.addEventListener('hashchange',sync)
    return () => window.removeEventListener('hashchange',sync)
  },[])
  const section=hash.split('/')[0]
  const sales=section==='#sales', care=section==='#care'
  const role=sales?'sales':care?'care':'admin'
  const gated=sales?!hash.startsWith('#sales/activate/'):care?localRole!=='customer':isSuperAdmin||section==='#admin'
  const view=sales?<Sales/>:care?<Care/>:<KaptAppShell/>
  return <React.Suspense fallback={<p role="status">Opening {getTenantProfile().name}…</p>}>
    {gated?(authReady?<StaffAccess key={role+user?.uid} role={role}>{view}</StaffAccess>:<p role="status">Checking sign-in…</p>):view}
  </React.Suspense>
}

export default function App() {
  React.useLayoutEffect(() => {
    const root = document.documentElement
    try {
      localStorage.removeItem('kapt.theme')
    } catch {
      /* ignore */
    }
    delete root.dataset.theme
    Object.entries(variables(light)).forEach(([key, value]) =>
      root.style.setProperty(key, String(value))
    )
    applyTenantTheme(getTenantProfile())
  }, [])

  return (
    <ErrorBoundary>
      <AuthProvider>
        <MotionProvider><ToolkitProvider>
          <WorkspaceRoute />
        </ToolkitProvider></MotionProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
