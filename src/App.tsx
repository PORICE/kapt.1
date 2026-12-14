import { NavigationIcon } from './components/NavigationIcon'
import { ChevronsUpDown, UserRoundCog } from 'lucide-react'
import {WorkspaceSearch} from './components/WorkspaceSearch'
import { MorphIcon } from './components/motion/MorphIcon'
import { Indicator } from '@/components/motion/Indicator'
import { MotionProvider } from './components/motion/MotionProvider'
import { Button as UiButton } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, PanelLeftClose, PanelLeftOpen, Menu, X, LayoutDashboard, Store, CalendarDays, Users, FileText, Wallet, ListChecks, Hammer, ChartColumn, Mail, Briefcase, Package, Contact, Bell, ShieldCheck } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, DemoRole, useAuth } from './firebase/authContext';
import { seedFullDemoSuite } from './firebase/phase3Service';
import { KaptLogo, Button, SemanticStatus, Skeleton, SurfaceCard } from './design-system/components/Primitives';
import { WorkspaceSkeleton, ListSkeleton } from './components/Skeletons';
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

const ComponentLab = React.lazy(() => import('./components/ComponentLab'))
const RoleWorkspacePage = React.lazy(() => import('./pages/RoleWorkspacePage').then(m => ({ default: m.RoleWorkspacePage })))
const SuperAdminPage = React.lazy(() => import('./pages/SuperAdminPage').then(m => ({ default: m.SuperAdminPage })))
const OnboardingView = React.lazy(() => import('./pages/OnboardingView').then(m => ({ default: m.OnboardingView })))
const FoundationsSection = React.lazy(() => import('./sections/DesignSystemSections').then(m => ({ default: m.FoundationsSection })))
const TypographyAndSpatialSection = React.lazy(() => import('./sections/DesignSystemSections').then(m => ({ default: m.TypographyAndSpatialSection })))
const SignatureDataVizSection = React.lazy(() => import('./sections/DesignSystemSections').then(m => ({ default: m.SignatureDataVizSection })))
const ComponentsAndTablesSection = React.lazy(() => import('./sections/DesignSystemSections').then(m => ({ default: m.ComponentsAndTablesSection })))
const RoleBlueprintsSection = React.lazy(() => import('./sections/RoleBlueprintsSection').then(m => ({ default: m.RoleBlueprintsSection })))

type AppPage = 'calendar' | 'workspace' | 'onboarding' | 'admin' | 'design-system';

const ROLE_SWITCHER_OPTIONS: { id: DemoRole | 'design-system'; label: string }[] = [
  { id: 'super_admin', label: 'Super Admin' },
  { id: 'organiser', label: 'Organiser demo' },
  { id: 'exhibitor', label: 'Exhibitor demo' },
  { id: 'partner', label: 'Partner demo' },
  { id: 'visitor', label: 'Visitor calendar' },
  { id: 'default', label: 'My account' },
  { id: 'design-system', label: 'Design system reference' },
];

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
  { id: 'exclusives', label: 'Exclusives' },
  { id: 'builders', label: 'Stand builders' },
  { id: 'connect', label: 'Connect' },
  { id: 'leads', label: 'Leads' },
  { id: 'reports', label: 'Reports' },
  { id: 'team', label: 'Team' },
  { id: 'documents', label: 'Documents' },
];

const PARTNER_NAV: { id: PartnerTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'enquiries', label: 'Stand briefs' },
  { id: 'quotations', label: 'Stand quotations' },
  { id: 'service_quotes', label: 'Service quote requests' },
  { id: 'projects', label: 'Projects' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'profile', label: 'Profile' },
];

const ADMIN_NAV: { id: AdminTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'exhibitions', label: 'Exhibitions' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'marketplace', label: 'Marketplace' },
  { id: 'billing', label: 'Licences' },
  { id: 'exclusives', label: 'Exclusives' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'communications', label: 'Emails' },
  { id: 'support', label: 'Support' },
  { id: 'launch', label: 'Launch' },
  { id: 'audit', label: 'Audit' },
];

function useDashboardTab<T extends string>(role: string, modules: { id: T }[], fallback: T): [T, (tab: T) => void] {
  const read = () => {
    const [activeRole, module] = window.location.hash.slice(1).split('/');
    const target = role === 'exhibitor' && module === 'services' ? 'exclusives' : module;
    return activeRole === role ? modules.find(item => item.id === target)?.id ?? fallback : fallback;
  };
  const [tab, setTab] = useState<T>(read);
  useEffect(() => {
    const sync = () => setTab(read());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [role, modules, fallback]);
  return [tab, next => {
    window.location.hash = role + '/' + next;
    setTab(next);
  }];
}

const moduleIcons: Record<string, typeof LayoutDashboard> = {
  overview: LayoutDashboard, tasks: ListChecks, budget: Wallet, exclusives: Package, builders: Hammer,
  connect: CalendarDays, leads: Contact, reports: ChartColumn, team: Users, documents: FileText,
  exhibitions: CalendarDays, invitations: Mail, licences: Wallet, analytics: ChartColumn, branding: Briefcase,
  announcements: Bell, enquiries: Mail, quotations: FileText, service_quotes: Mail, projects: Briefcase,
  commissions: Wallet, profile: Contact, accounts: Users, marketplace: Store, billing: Wallet,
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

function KaptAppShell() {
  const {
    user,
    profile,
    authReady,
    isSuperAdmin,
    demoRole,
    effectiveRole,
    setDemoRole,
    signInWithGoogle,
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
  const [activePage, setActivePage] = useState<AppPage>('calendar');
  const [supportOpen, setSupportOpen] = useState(false);
  useEffect(() => setSupportOpen(false), [activePage, effectiveRole, user?.uid]);
  const [organiserTab, setOrganiserTab] = useDashboardTab<OrganiserTab>('organiser', ORGANISER_NAV, 'overview');
  const [exhibitorTab, setExhibitorTab] = useDashboardTab<ExhibitorTab>('exhibitor', EXHIBITOR_NAV, 'overview');
  const [partnerTab, setPartnerTab] = useDashboardTab<PartnerTab>('partner', PARTNER_NAV, 'overview');
  const [adminTab, setAdminTab] = useDashboardTab<AdminTab>('admin', ADMIN_NAV, 'overview');
  const focusKey = [activePage, organiserTab, exhibitorTab, partnerTab, adminTab];
  useEffect(() => {
    const element = mainRef.current;
    if (!element) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    element.focus();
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
      if (activePage !== 'design-system') {
        setActivePage('calendar');
      }
      return;
    }
    if (activePage === 'design-system') return;
    if (visitorTarget?.exhibitionId && activePage === 'calendar') return;

    if (!profile && !isSuperAdmin && demoRole === 'default') {
      setActivePage('onboarding');
      return;
    }

    if (effectiveRole === 'visitor') {
      setActivePage('calendar');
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
      activePage !== 'calendar'
  );

  const handlePrimaryAuthAction = async () => {
    if (!user) {
      await signInWithGoogle();
    } else if (!profile && !isSuperAdmin) {
      setActivePage('onboarding');
    } else if (effectiveRole === 'super_admin') {
      setActivePage('admin');
    } else {
      setActivePage('workspace');
    }
  };

  const handleRoleSelectChange = (value: string) => {
    if (value === 'design-system') {
      setActivePage('design-system');
      return;
    }
    const nextRole = value as DemoRole;
    // Selecting a demo role switches to demo mode so the product chrome
    // that is demo-only is visible; returning to My account exits it.
    setVisitorTarget(null);
    setDemoMode(nextRole !== 'default');
    setDemoRole(nextRole);
    window.location.hash = 'top';

    if (nextRole === 'visitor') {
      setActivePage('calendar');
    } else if (nextRole === 'super_admin' || (nextRole === 'default' && isSuperAdmin)) {
      setActivePage('admin');
    } else {
      setActivePage('workspace');
    }
  };

  const handleToggleDemoMode = () => {
    if (demoMode) {
      setDemoMode(false);
      setDemoRole('default');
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

  // Compute Center Navigation Items based on whether user is inside a Role Dashboard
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
          {
            id: 'calendar',
            label: 'Calendar',
            active: activePage === 'calendar',
            onClick: () => setActivePage('calendar'),
          },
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
      setActivePage('calendar');
    }
  };

  const compactSidebar = tablet ? !tabletExpanded : collapsed;

  function sidebarContents(compact: boolean, mobile: boolean) {
    const exhibitorDesktopGroups = [
      ['', ['overview']], ['Prepare', ['tasks', 'budget', 'team', 'documents']],
      ['Source services', ['exclusives', 'builders']], ['Run the event', ['connect', 'leads']],
      ['Report', ['reports']],
    ] as const;
    const desktopGroups: [string, string[]][] =
      effectiveRole === 'super_admin' ? [
        ['', ['overview']], ['Management', ['exhibitions', 'accounts', 'marketplace']],
        ['Commercial', ['billing', 'exclusives', 'commissions']], ['Operations', ['communications', 'support', 'launch', 'audit']],
      ] : effectiveRole === 'organiser' ? [
        ['', ['overview']], ['Management', ['exhibitions', 'invitations', 'licences']],
        ['Engagement', ['analytics', 'branding', 'announcements']],
      ] : [
        ['', ['overview']], ['Requests', ['enquiries', 'quotations', 'service_quotes']],
        ['Business', ['projects', 'commissions', 'profile']],
      ];
    const groups = effectiveRole === 'exhibitor' ? exhibitorDesktopGroups : desktopGroups;
    return <React.Fragment>
      {(!compact || isSuperAdmin) && <div className={`flex shrink-0 items-center justify-between px-2 ${compact ? 'pb-1' : 'h-16 border-b border-white/15'}`}>
        {isSuperAdmin ? (
          <label className="relative flex h-11 min-w-0 flex-1 items-center justify-center rounded-full text-white hover:bg-white/10 focus-within:ring-2 focus-within:ring-white"
            title={compact ? 'Switch role view' : undefined}>
            {compact && <UserRoundCog size={20} aria-hidden="true" />}
            <select
              aria-label="Switch role view"
              className={`h-11 w-full cursor-pointer appearance-none border-0 bg-transparent text-sm font-semibold text-white [color-scheme:dark] ${compact ? 'absolute inset-0 opacity-0' : 'truncate pl-3 pr-8'}`}
              value={demoRole}
              onChange={event => {
                if (mobile) drawer.current?.close();
                handleRoleSelectChange(event.target.value);
              }}
            >
              {ROLE_SWITCHER_OPTIONS.map(option => (
                <option key={option.id} value={option.id} className="bg-black text-white">{option.label}</option>
              ))}
            </select>
            {!compact && <ChevronsUpDown className="pointer-events-none absolute right-3" size={16} aria-hidden="true" />}
          </label>
        ) : <span className="pl-2 font-display text-xl font-bold tracking-tight">KAPT</span>}
        {mobile && <UiButton variant="ghost" size="icon" aria-label="Close navigation" className="inline-flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={() => drawer.current?.close()}><X size={20} aria-hidden="true" /></UiButton>}
      </div>}
      {!mobile && <div className="flex justify-center px-2">{workspaceSearch}</div>}
      <nav aria-label="Dashboard modules" className={`flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto overscroll-contain p-2 ${compact ? '[scrollbar-width:none]' : '[scrollbar-width:thin]'}`}>
        {!compact && <p className="shrink-0 px-3 py-2 text-xs font-semibold text-white capitalize">{effectiveRole === 'super_admin' ? 'Super Admin' : effectiveRole} workspace</p>}
        {groups.map(([label, ids]) => {
          const renderItems = ids.map(id => {
            const item = roleNavItems.find(entry => entry.id === id);
            if (!item) return null;
            const Icon = moduleIcons[id] ?? FileText;
            const control = <UiButton variant="plain" size="custom" key={id} aria-label={item.label}
              aria-current={item.active ? 'page' : undefined} onClick={() => { item.onClick(); drawer.current?.close(); }}
              className={`flex min-h-7 w-full shrink basis-11 items-center gap-2 rounded-full px-3 text-left text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${compact ? 'justify-center' : 'justify-start'} ${item.active ? 'relative isolate font-semibold text-white' : 'text-white hover:bg-white/10'}`}>
              {item.active && <Indicator group={mobile ? "mobile-nav" : "desktop-nav"} className="bg-white/20" />}
              <NavigationIcon icon={Icon} active={item.active} />{!compact && item.label}
            </UiButton>;
            return compact ? <Tooltip key={id}><TooltipTrigger asChild>{control}</TooltipTrigger><TooltipContent side="right">{item.label}</TooltipContent></Tooltip> : control;
          });

          return <React.Fragment key={label}>
            {label && !compact && <p className="shrink-0 px-3 pb-1 pt-2 text-[11px] uppercase tracking-wider font-semibold text-white/65">{label}</p>}
            {renderItems}
          </React.Fragment>;
        })}
      </nav>
      <Separator className="mx-3 w-auto! bg-white/20!" />
      {activePage === 'workspace' && (profile || isSuperAdmin || demoRole !== 'default') && (
        <div className="shrink-0 px-2 pt-1">
          <UiButton variant="plain" size="custom"
            type="button"
            aria-label="Help & Support"
            data-compact-label={compact ? "Help & Support" : undefined}
            aria-haspopup="dialog"
            aria-expanded={supportOpen}
            onClick={() => {
              if (mobile) drawer.current?.close();
              setSupportOpen(true);
            }}
            className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white cursor-pointer ${compact ? 'justify-center' : 'justify-start'}`}
          >
            <HelpCircle size={18} aria-hidden="true" />
            {!compact && 'Help & Support'}
          </UiButton>
        </div>
      )}
      {!mobile && accountMenu && <div className="flex justify-center px-2 py-1">{accountMenu}</div>}
      {!mobile && <UiButton variant="plain" size="custom" data-compact-label={compact ? "Expand sidebar" : undefined} aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => tablet ? setTabletExpanded(compact) : setCollapsed(!compact)}
        className="mx-2 flex min-h-11 items-center justify-center gap-2 rounded-full text-xs text-white hover:bg-white/10">
        <MorphIcon active={compact} first={PanelLeftClose} second={PanelLeftOpen} />{!compact && "Collapse sidebar"}
      </UiButton>}
    </React.Fragment>;
  }

  const roleLabel = effectiveRole ? ROLE_LABELS[effectiveRole] ?? effectiveRole : 'My account';

  const workspaceSearch = inRoleDashboard && <WorkspaceSearch expanded={desktopView && !compactSidebar} key={effectiveRole} items={roleNavItems}
              help={activePage==='workspace' ? ()=>setSupportOpen(true):undefined}/>;
  const accountMenu = user && <AccountMenu
    compact={inRoleDashboard && desktopView && compactSidebar}
    dashboard={inRoleDashboard}
    onReviewTerms={needsLegalAcceptance ? () => setLegalPanelOpen(true) : undefined}
    name={user.displayName || user.email || 'KAPT user'}
    email={user.email ?? undefined}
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
    onOpenCalendar={() => setActivePage('calendar')}
    onOpenDashboard={() => setActivePage(inRoleDashboard ? (effectiveRole === 'super_admin' ? 'admin' : 'workspace') : 'calendar')}
    onOpenDesignSystem={() => setActivePage('design-system')}
    onSignOut={signOutUser}
  />;

  return (
    <div className={`kapt-shell min-h-screen bg-[#F6F7F9] text-[#111315] flex flex-col ${inRoleDashboard ? (compactSidebar ? 'dock-compact' : 'dock-expanded') : ''}`}>
      {/* Skip to content */}
      <a
        href="#kapt-main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-[130] focus:m-4 focus:rounded-[10px] focus:border focus:border-[#E5E7EB] focus:bg-white focus:px-4 focus:py-2 focus:text-[13px] focus:font-medium focus:text-[#111315] focus:shadow-[0_4px_16px_rgba(17,19,21,0.12)]"
      >
        Skip to content
      </a>

      {inRoleDashboard && <aside className={`kapt-dock fixed inset-y-4 left-4 z-40 hidden flex-col rounded-[30px] bg-black py-2 text-white shadow-xl md:flex w-(--dock-width)`}>
          {sidebarContents(compactSidebar, false)}
        </aside>}
      {inRoleDashboard && (
        <dialog ref={drawer} aria-label="Dashboard navigation" onClick={event => { if (event.target === event.currentTarget) drawer.current?.close(); }}
          className="kapt-dock fixed inset-y-3 left-3 m-0 h-[calc(100dvh-1.5rem)] max-h-none w-72 max-w-[85vw] rounded-[30px] border-0 bg-black p-0 text-white backdrop:bg-black/35">
          <div className="flex h-full flex-col">{sidebarContents(false, true)}</div>
        </dialog>
      )}
      {/* Single 3-zone Top Bar: swaps seamlessly between Role Dashboard Navigation and Public Visitor Calendar */}
      {(!inRoleDashboard || !desktopView) && <header className="w-full bg-white/95 backdrop-blur-md border-b border-[#E5E7EB]/80 sticky top-0 z-30">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          {inRoleDashboard && <UiButton variant="ghost" size="icon" aria-label="Open navigation" aria-haspopup="dialog" className="inline-flex h-11 w-11 items-center justify-center rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] md:hidden" onClick={() => drawer.current?.showModal()}><Menu size={18} aria-hidden="true" /></UiButton>}
          {inRoleDashboard && <span className="min-w-0 flex-1 truncate text-sm font-semibold md:hidden">{roleNavItems.find(item => item.active)?.label}</span>}
          {!inRoleDashboard && <a
            href="#top"
            onClick={handleLogoClick}
            className="inline-flex min-h-11 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] rounded-lg shrink-0"
          >
            <KaptLogo
              variant={inRoleDashboard && activePage === 'admin' ? 'admin' : 'default'}
            />
          </a>}

          {!inRoleDashboard && <nav
            aria-label={inRoleDashboard ? 'Dashboard modules' : 'Primary navigation'}
            className="hidden md:flex items-center gap-2 overflow-x-auto"
          >
            {roleNavItems.map((item) => (
              <UiButton variant="plain" size="custom"
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`inline-flex min-h-11 items-center px-4 rounded-[10px] text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                  item.active
                    ? 'bg-[#111315] text-white'
                    : 'text-[#525866] hover:text-[#111315] hover:bg-[#F2F4F7]'
                }`}
              >
                {item.label}
              </UiButton>
            ))}
          </nav>}

          <div className="flex items-center gap-2 shrink-0">
            {workspaceSearch}
            {!authReady ? (
              <div role="status" aria-label="Checking session…">
                <span className="sr-only">Checking session…</span>
                <Skeleton className="h-9 w-28" />
              </div>
            ) : !user ? (
              <Button variant="primary" size="sm" onClick={handlePrimaryAuthAction}>
                Sign in<span className="hidden sm:inline">with Google</span>
              </Button>
            ) : (
              <>
                {!inRoleDashboard && isSuperAdmin && (
                  <select
                    aria-label="Switch role view"
                    value={activePage === 'design-system' ? 'design-system' : demoRole}
                    onChange={(event) => handleRoleSelectChange(event.target.value)}
                    className="hidden md:inline-flex min-h-11 items-center px-2 rounded-[9px] border border-[#E5E7EB] bg-[#F6F7F9] text-[12px] font-medium text-[#111315] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
                  >
                    {ROLE_SWITCHER_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                )}
                {accountMenu}
              </>
            )}
          </div>
        </div>

        {/* Mobile nav strip */}
        {roleNavItems.length > 0 && !inRoleDashboard && (
          <div className="md:hidden border-t border-[#F2F4F7] px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {roleNavItems.map((item) => (
              <UiButton variant="plain" size="custom"
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`inline-flex min-h-11 items-center px-3 rounded-[8px] text-[12px] font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                  item.active ? 'bg-[#111315] text-white' : 'text-[#525866]'
                }`}
              >
                {item.label}
              </UiButton>
            ))}
          </div>
        )}
      </header>}

      <main
        data-dashboard={inRoleDashboard || undefined}
        id="kapt-main"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8 outline-none focus:outline-none"
      >
        <React.Suspense fallback={<WorkspaceSkeleton withHeader label="Loading workspace…" />}>
        {activePage === 'calendar' && (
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

        {activePage === 'onboarding' && (
          <OnboardingView
            onComplete={() => setActivePage('workspace')}
            onBrowseVisitor={() => setActivePage('calendar')}
          />
        )}

        {activePage === 'workspace' && (
          <RoleWorkspacePage key={user?.uid + String(effectiveRole)}
            supportOpen={supportOpen}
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
              setActivePage('calendar');
            }}
            refreshNonce={refreshNonce}
          />
        )}

        {activePage === 'admin' && (
          <SuperAdminPage
            activeTab={adminTab}
            onTabChange={setAdminTab}
            refreshNonce={refreshNonce}
          />
        )}

        {activePage === 'design-system' && (
          <div className="space-y-6">
            <section
              aria-labelledby="design-system-reference-title"
              className="rounded-[20px] border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(17,19,21,0.03)] sm:p-8"
            >
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#525866]">
                Reference only · not production
              </p>
              <h1
                id="design-system-reference-title"
                className="font-display text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-1"
              >
                Design system reference
              </h1>
              <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-[#525866]">
                This page documents KAPT’s tokens, components, data visualisation, and role blueprints
                for product teams. It is <strong className="font-semibold text-[#111315]">not</strong> a
                production workspace, customer-data view, or operational dashboard. Example names, KPIs,
                counts, statuses, dates, and chart data are{' '}
                <strong className="font-semibold text-[#111315]">illustrative sample content</strong>;
                embedded controls demonstrate component behaviour only.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-2 py-1 text-[12px] font-medium text-[#525866]">
                  Sample data
                </span>
                <span className="rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-2 py-1 text-[12px] font-medium text-[#525866]">
                  No production writes
                </span>
                <span className="rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-2 py-1 text-[12px] font-medium text-[#525866]">
                  Reference only
                </span>
              </div>
            </section>

            <SurfaceCard className="space-y-4">
              <h2 className="text-xl font-semibold">Workspace patterns</h2>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2 text-sm text-[#525866]">
                  <p>Navigation uses a 232px expanded sidebar, a 64px floating rail on tablets and a drawer on phones. Keep the current page visible.</p>
                  <p>Use 44px controls, 16px phone inputs, 16px legal copy and 14px table rows. Pair statuses with text and icons.</p>
                  <p>Show feedback beside the affected content. Keep retry actions local and use a labelled restricted state for unavailable views.</p>
                  <p>Use 150–240ms transitions and respect reduced motion. Dialogs restore keyboard focus when dismissed.</p>
                </div>
                <div className="space-y-2 rounded-[14px] border border-[#E5E7EB] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold">Stand photography</h3>
                    <SemanticStatus tone="success" label="Quote received" />
                  </div>
                  <p className="text-sm text-[#525866]">Sample provider · Nairobi</p>
                  <div className="rounded-xl bg-[#F6F7F9] p-3">
                    <p className="text-[13px] text-[#525866]">Quoted amount</p>
                    <p className="text-2xl font-semibold tabular-nums">KES 45,000</p>
                    <p className="mt-3 text-sm">Delivery within two days.</p>
                  </div>
                </div>
              </div>
            </SurfaceCard>
            <React.Suspense fallback={<ListSkeleton rows={3} label="Loading preview…" />}><ComponentLab /></React.Suspense>
            <FoundationsSection />
            <TypographyAndSpatialSection />
            <SignatureDataVizSection />
            <ComponentsAndTablesSection />
            <RoleBlueprintsSection />
          </div>
        )}
        </React.Suspense>
      </main>

      {!(inRoleDashboard && effectiveRole === 'exhibitor') && <footer className="border-t border-[#E5E7EB]/80 bg-white mt-8">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[#525866]">
          <span>kapt. · Everything exhibition. One place.</span>
          <span>Powered by KAPT</span>
        </div>
      </footer>}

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

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MotionProvider><ToolkitProvider>
          <KaptAppShell />
        </ToolkitProvider></MotionProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
