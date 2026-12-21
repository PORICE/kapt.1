import DotSpotlightBackground from "@/components/ui/dot-spotlight-background"
import { appendAuditLog } from './firebase/kaptService';
import { registerExportAuditHandler } from './utils/exportNotification';
import { formatPlural } from './utils/format';
import { hasUnsavedNavigation, navigateWithUnsavedCheck } from './components/useUnsavedNavigation';
import {Dialog, DialogContent, DialogDescription, DialogTitle} from './components/ui/dialog'
import { ConnectionNotice } from './components/LoadFailure'
import { light, variables } from './design-system/tokens'

import {adminPages,careLink} from './components/careNavigation'
import { DropdownMenu as RoleMenu } from 'radix-ui'
import { useMotionPreference } from './components/motion/useMotionPreference'
import { Check as RoleCheck, ChevronsUpDown, UserRoundCog } from 'lucide-react'
import {WorkspaceSearch} from './components/WorkspaceSearch'
import { ViewExportMenu } from './components/ViewExportMenu'
import { MorphIcon } from './components/motion/MorphIcon'
import { GlassRail } from './design-system/GlassRail'
import { MotionProvider } from './components/motion/MotionProvider'
import { Button as UiButton } from '@/components/ui/button'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ChromeGlass } from './design-system/Glass'
import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, PanelLeftClose, PanelLeftOpen, Menu, X, LayoutDashboard, Store, CalendarDays, Users, FileText, Wallet, ListChecks, Hammer, ChartColumn, Mail, Briefcase, Package, Contact, Bell, ShieldCheck } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, DemoRole, useAuth } from './firebase/authContext';
import { seedFullDemoSuite } from './firebase/phase3Service';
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

const ROLE_SWITCHER_OPTIONS: { id: DemoRole | 'design-system'; label: string }[] = [
  { id: 'super_admin', label: 'Super Admin' },
  { id: 'organiser', label: 'Organiser demo' },
  { id: 'exhibitor', label: 'Exhibitor demo' },
  { id: 'partner', label: 'Partner demo' },
  { id: 'visitor', label: 'Visitor' },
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
  { id: 'orders', label: 'Orders' },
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
    const sync = (event: HashChangeEvent) => {
      const next = read();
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
  return [tab, next => {
    const navigate = () => {
      window.location.hash = role + '/' + next;
      setTab(next);
    };
    if (next !== tab && role === 'exhibitor') navigateWithUnsavedCheck(navigate);
    else navigate();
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
  const [activePage, setPage] = useState<AppPage>('discovery');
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
  useEffect(() => {
    const sync = () => setRouteRole(location.hash.slice(1).split('/')[0]);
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
        setPage('discovery');
      }
      return;
    }
    if (activePage === 'design-system') return;
    if (visitorTarget?.exhibitionId && activePage === 'discovery') return;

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
      await signInWithGoogle();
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
      <div className="rail-head" data-glass-host="">
        <ChromeGlass />
      {(!compact || isSuperAdmin) && <div className={`flex shrink-0 items-center justify-between px-2 ${compact ? 'pb-1' : 'h-16 border-b border-white/15'}`}>
        {isSuperAdmin ? (
          <RolePicker compact={compact} mobile={mobile} value={demoRole} onChange={value=>{
            if (mobile) drawer.current?.close()
            handleRoleSelectChange(value)
          }}/>
        ) : <span className="pl-2 font-display text-xl font-semibold tracking-tight">KAPT</span>}
        {mobile && <UiButton variant="ghost" size="icon" aria-label="Close navigation" className="inline-flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => drawer.current?.close()}><X size={20} aria-hidden="true" /></UiButton>}
      </div>}

      </div>
      <GlassRail current={roleNavItems.find(item => item.active)?.id} className={`flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto overscroll-contain p-2 ${compact ? '[scrollbar-width:none]' : '[scrollbar-width:thin]'}`}>
        {!compact && <p className="shrink-0 px-3 py-2 text-xs font-semibold text-foreground capitalize">{effectiveRole === 'super_admin' ? 'Super Admin' : effectiveRole} workspace</p>}
        {groups.map(([label, ids]) => {
          const renderItems = ids.map(id => {
            const item = roleNavItems.find(entry => entry.id === id);
            if (!item) return null;
            const Icon = moduleIcons[id] ?? FileText;
            const control = <UiButton variant="plain" size="custom" key={id} aria-label={item.label}
              aria-current={item.active ? 'page' : undefined} onClick={() => { item.onClick(); drawer.current?.close(); }}
              className={`flex min-h-7 w-full shrink basis-11 items-center gap-2 rounded-full px-3 text-left text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${compact ? 'justify-center' : 'justify-start'} ${item.active ? 'relative isolate font-medium text-card' : 'text-foreground hover:bg-secondary'}`}>
              <Icon size={20} aria-hidden />{!compact && item.label}
            </UiButton>;
            return compact ? <Tooltip key={id}><TooltipTrigger asChild>{control}</TooltipTrigger><TooltipContent side="right">{item.label}</TooltipContent></Tooltip> : control;
          });

          return <React.Fragment key={label}>
            {label && !compact && <p className="shrink-0 px-3 pb-1 pt-2 text-xs uppercase tracking-wider font-semibold text-foreground/65">{label}</p>}
            {renderItems}
          </React.Fragment>;
        })}
      </GlassRail>
      <div className="rail-foot flex flex-col" data-glass-host="">
        <ChromeGlass />
      {isSuperAdmin && effectiveRole === 'super_admin' && (mobile ?
        <select aria-label="Customer Care" defaultValue="" className="mx-2 min-h-11 rounded-xl bg-card px-3 text-foreground"
          onChange={event=>{if(event.target.value)location.hash=event.target.value}}>
          <option value="" disabled>Customer Care</option>
          {adminPages.map(page=><option key={page} value={careLink(page)}>{page}</option>)}
        </select> :
        <RoleMenu.Root>
          <RoleMenu.Trigger aria-label="Customer Care" title="Customer Care" className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 hover:bg-secondary">
            <Contact size={20}/>{!compact && 'Customer Care'}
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
        <div className="shrink-0 px-2 pt-1">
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
            className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-foreground hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${compact ? 'justify-center' : 'justify-start'}`}
          >
            <HelpCircle size={20} aria-hidden="true" />
            {!compact && 'Help & Support'}
          </UiButton>
        </div>
      )}

      {!mobile && <UiButton variant="plain" size="custom" data-compact-label={compact ? "Expand sidebar" : undefined} aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => tablet ? setTabletExpanded(compact) : setCollapsed(!compact)}
        className="mx-2 flex min-h-11 items-center justify-center gap-2 rounded-full text-xs text-foreground hover:bg-secondary">
        <MorphIcon active={compact} first={PanelLeftClose} second={PanelLeftOpen} />{!compact && "Collapse sidebar"}
      </UiButton>}
      </div>
    </React.Fragment>;
  }

  const roleLabel = effectiveRole ? ROLE_LABELS[effectiveRole] ?? effectiveRole : 'My account';

  const currentNavId = roleNavItems.find(item => item.active)?.id;
  const shortcutOrder = effectiveRole === 'exhibitor'
    ? ['overview', 'leads', 'connect', 'tasks', 'budget', 'exclusives']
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
        actorName: user.displayName || 'KAPT user',
        action: 'Export initiated',
        // A view may contain several records. Attribute that export to its operator.
        targetType: target?.targetType ?? 'user',
        targetId: target?.targetId ?? user.uid,
        details: details.join(' · '),
      }).catch(() => notify.error('Download started, but the audit entry could not be saved.'));
    });

    return () => registerExportAuditHandler(null);
  }, [inRoleDashboard, effectiveRole, currentNavId, currentNavLabel, roleLabel, user]);

  const workspaceSearch = inRoleDashboard && <WorkspaceSearch expanded={false} key={effectiveRole} items={roleNavItems}
              help={() => openSupport()}/>;
  const accountMenu = user && <AccountMenu
    compact={!desktopView}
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
    onOpenDashboard={() => setActivePage(inRoleDashboard ? (effectiveRole === 'super_admin' ? 'admin' : 'workspace') : 'discovery')}
    onOpenDesignSystem={() => setActivePage('design-system')}
    onSignOut={signOutUser}
  />;

  return (
    <div data-session={authReady ? "ready" : "pending"} data-page={activePage} className={`kapt-shell min-h-screen bg-background text-foreground flex flex-col ${inRoleDashboard ? (compactSidebar ? 'dock-compact' : 'dock-expanded') : ''}`}>
      {/* Skip to content */}
      <a
        href="#kapt-main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-[130] focus:m-4 focus:rounded-lg focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-none"
      >
        Skip to content
      </a>

      {inRoleDashboard && <aside className={`kapt-dock fixed inset-y-4 left-4 z-40 hidden flex-col rounded-full bg-card py-2 text-foreground md:flex w-(--dock-width)`}>
          {sidebarContents(compactSidebar, false)}
        </aside>}
      {inRoleDashboard && (
        <dialog ref={drawer} aria-label="Dashboard navigation" onClick={event => { if (event.target === event.currentTarget) drawer.current?.close(); }}
          className="kapt-dock fixed inset-y-3 left-3 m-0 h-[calc(100dvh-1.5rem)] max-h-none w-72 max-w-[85vw] rounded-2xl border-0 bg-card p-0 text-foreground backdrop:bg-black/35">
          <div className="flex h-full flex-col">{sidebarContents(false, true)}</div>
        </dialog>
      )}
      {/* The dashboard rail owns module navigation on desktop. */}
      <DotSpotlightBackground fixed />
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

          {inRoleDashboard && (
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
            <ViewExportMenu />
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
                  <div className="hidden md:flex"><RolePicker value={activePage === 'design-system' ? 'design-system' : demoRole} onChange={handleRoleSelectChange}/></div>
                )}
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

      <main
        data-dashboard={inRoleDashboard || undefined}
        id="kapt-main"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8 outline-none focus:outline-none"
      >
        <ConnectionNotice />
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
                  ? 'Review KAPT account, billing and software requests.'
                  : 'For help with KAPT sign-in, registration or workspace access, include the exhibition name and the step where you got stuck. Leave out passwords and payment details.'}
              </DialogDescription>
              {activePage === 'admin' && isSuperAdmin && (
                <UiButton onClick={() => { setSupportOpen(false); setAdminTab('support'); }}>Open support queue</UiButton>
              )}
              <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="mailto:support@kapt.com">Email support@kapt.com</a>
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
                href={'mailto:support@kapt.com?subject=' + encodeURIComponent('Request ' + ROLE_LABELS[requestedRole] + ' access')}>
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

        {activePage === 'onboarding' && (
          <OnboardingView
            onComplete={() => setActivePage('workspace')}
            onBrowseVisitor={() => setActivePage('discovery')}
          />
        )}

        {activePage === 'workspace' && (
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
          />
        )}

        {activePage === 'admin' && isSuperAdmin && effectiveRole === 'super_admin' && (
          <SuperAdminPage
            activeTab={adminTab}
            onTabChange={setAdminTab}
            refreshNonce={refreshNonce}
          />
        )}

        {activePage === 'design-system' && <DesignSystemReference />}
        </React.Suspense>
      </main>

      {!(inRoleDashboard && effectiveRole === 'exhibitor') && <footer className="border-t border-border/80 bg-card mt-8">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <span>kapt. · Everything exhibition. One place.</span>
          <span>Powered by KAPT</span>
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

const Care = React.lazy(() => import('./components/CustomerCare'))
function WorkspaceRoute() {
  const [care,setCare] = useState(location.hash.startsWith('#care/'))
  useEffect(() => {
    const sync = () => setCare(location.hash.startsWith('#care/'))
    window.addEventListener('hashchange',sync)
    return () => window.removeEventListener('hashchange',sync)
  },[])
  return care ? <React.Suspense fallback={<p role="status">Loading Customer Care…</p>}><Care/></React.Suspense> : <KaptAppShell/>
}

export default function App() {
  React.useLayoutEffect(() => {
    const root = document.documentElement
    Object.entries(variables(light)).forEach(([key, value]) => root.style.setProperty(key, String(value)))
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


function RolePicker({value,onChange,compact=false,mobile=false}:{
  value:string;onChange:(value:string)=>void;compact?:boolean;mobile?:boolean
}) {
  const reduced=useMotionPreference()
  const label=ROLE_SWITCHER_OPTIONS.find(option=>option.id===value)?.label
  const control=compact ? <UserRoundCog size={20} aria-hidden/> :
    <><span className="truncate">{label}</span><ChevronsUpDown size={16} aria-hidden/></>
  // Native dialog drawers live above body portals. Keep their OS picker accessible.
  if(mobile || reduced) return <label className="kapt-role" title={label}>
    {control}
    <select className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Switch role view"
      value={value} onChange={e=>onChange(e.target.value)}>
      {ROLE_SWITCHER_OPTIONS.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
  </label>
  // Paint the choices immediately, independently of the glass renderer.
  return <RoleMenu.Root>
    <RoleMenu.Trigger asChild>
      <button type="button" className="kapt-role" aria-label="Switch role view" title={label}>{control}</button>
    </RoleMenu.Trigger>
    <RoleMenu.Portal>
      <RoleMenu.Content aria-label="Role views" side="right" align="start" sideOffset={12}
        collisionPadding={12} className="kapt-role-list">
        <RoleMenu.RadioGroup value={value} onValueChange={onChange}>
          {ROLE_SWITCHER_OPTIONS.map(option=>
            <RoleMenu.RadioItem key={option.id} value={option.id}>
              {option.label}
              <RoleMenu.ItemIndicator><RoleCheck size={16} aria-hidden/></RoleMenu.ItemIndicator>
            </RoleMenu.RadioItem>
          )}
        </RoleMenu.RadioGroup>
      </RoleMenu.Content>
    </RoleMenu.Portal>
  </RoleMenu.Root>
}
