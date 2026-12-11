import React, { useEffect, useState } from 'react';
import { LogOut, Database, Check } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, DemoRole, useAuth } from './firebase/authContext';
import { seedFullDemoSuite } from './firebase/phase3Service';
import { KaptLogo, Button } from './design-system/components/Primitives';
import { PublicCalendarPage } from './pages/PublicCalendarPage';
import { OnboardingView } from './pages/OnboardingView';
import { RoleWorkspacePage } from './pages/RoleWorkspacePage';
import { AdminTab, SuperAdminPage } from './pages/SuperAdminPage';
import { OrganiserTab } from './components/OrganiserOperationsPanel';
import { ExhibitorTab } from './components/ExhibitorPlanWorkspace';
import { PartnerTab } from './components/PartnerDashboardPanel';
import {
  FoundationsSection,
  TypographyAndSpatialSection,
  SignatureDataVizSection,
  ComponentsAndTablesSection,
} from './sections/DesignSystemSections';
import { RoleBlueprintsSection } from './sections/RoleBlueprintsSection';

type AppPage = 'calendar' | 'workspace' | 'onboarding' | 'admin' | 'design-system';

const ROLE_SWITCHER_OPTIONS: { id: DemoRole | 'design-system'; label: string }[] = [
  { id: 'super_admin', label: 'Super Admin' },
  { id: 'organiser', label: 'Organiser demo' },
  { id: 'exhibitor', label: 'Exhibitor demo' },
  { id: 'partner', label: 'Partner demo' },
  { id: 'visitor', label: 'Visitor calendar' },
  { id: 'default', label: 'My account' },
  { id: 'design-system', label: 'Design system' },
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
  { id: 'builders', label: 'Builders' },
  { id: 'connect', label: 'Connect' },
  { id: 'leads', label: 'Leads' },
  { id: 'reports', label: 'Reports' },
  { id: 'team', label: 'Team' },
  { id: 'documents', label: 'Docs' },
];

const PARTNER_NAV: { id: PartnerTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'enquiries', label: 'Enquiries' },
  { id: 'quotations', label: 'Quotations' },
  { id: 'projects', label: 'Projects' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'profile', label: 'Profile' },
];

const ADMIN_NAV: { id: AdminTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'exhibitions', label: 'Exhibitions' },
  { id: 'accounts', label: 'Accounts' },
  { id: 'billing', label: 'Licences' },
  { id: 'exclusives', label: 'Exclusives' },
  { id: 'commissions', label: 'Commissions' },
  { id: 'communications', label: 'Emails' },
  { id: 'support', label: 'Support' },
  { id: 'launch', label: 'Launch' },
  { id: 'audit', label: 'Audit' },
];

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
  const [activePage, setActivePage] = useState<AppPage>('calendar');
  const [organiserTab, setOrganiserTab] = useState<OrganiserTab>('overview');
  const [exhibitorTab, setExhibitorTab] = useState<ExhibitorTab>('overview');
  const [partnerTab, setPartnerTab] = useState<PartnerTab>('overview');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [seeding, setSeeding] = useState(false);
  const [seedDone, setSeedDone] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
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
    setVisitorTarget(null);
    setDemoRole(nextRole);
    setOrganiserTab('overview');
    setExhibitorTab('overview');
    setPartnerTab('overview');
    setAdminTab('overview');

    if (nextRole === 'visitor') {
      setActivePage('calendar');
    } else if (nextRole === 'super_admin' || (nextRole === 'default' && isSuperAdmin)) {
      setActivePage('admin');
    } else {
      setActivePage('workspace');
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
      setTimeout(() => setSeedDone(false), 3000);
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
                  label: 'Design System',
                  active: activePage === 'design-system',
                  onClick: () => setActivePage('design-system'),
                },
              ]
            : []),
        ];

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (inRoleDashboard) {
      setOrganiserTab('overview');
      setExhibitorTab('overview');
      setPartnerTab('overview');
      setAdminTab('overview');
    } else if (user && effectiveRole !== 'visitor' && activePage === 'design-system') {
      setActivePage(effectiveRole === 'super_admin' ? 'admin' : 'workspace');
    } else {
      setActivePage('calendar');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111315] flex flex-col">
      {/* Single 3-zone Top Bar: swaps seamlessly between Role Dashboard Navigation and Public Visitor Calendar */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-[#E5E7EB]/80 sticky top-0 z-30">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={handleLogoClick}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] rounded-lg shrink-0"
          >
            <KaptLogo
              variant={inRoleDashboard && activePage === 'admin' ? 'admin' : 'default'}
            />
          </a>

          <nav
            aria-label={inRoleDashboard ? 'Dashboard modules' : 'Primary navigation'}
            className="hidden md:flex items-center gap-1 overflow-x-auto"
          >
            {roleNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                  item.active
                    ? 'bg-[#111315] text-white'
                    : 'text-[#525866] hover:text-[#111315] hover:bg-[#F2F4F7]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {!authReady ? (
              <span className="text-[13px] text-[#868E9C]">Loading...</span>
            ) : !user ? (
              <Button variant="primary" size="sm" onClick={handlePrimaryAuthAction}>
                Sign in
              </Button>
            ) : (
              <>
                {isSuperAdmin && (
                  <>
                    <select
                      aria-label="Switch role view"
                      value={activePage === 'design-system' ? 'design-system' : demoRole}
                      onChange={(e) => handleRoleSelectChange(e.target.value)}
                      className="h-8 px-2.5 rounded-[9px] border border-[#E5E7EB] bg-[#F6F7F9] text-[12px] font-medium text-[#111315] cursor-pointer"
                    >
                      {ROLE_SWITCHER_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={seeding}
                      onClick={handleSeedAllRoles}
                    >
                      {seedDone ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                          <span className="hidden sm:inline">Seeded</span>
                        </>
                      ) : (
                        <>
                          <Database className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">
                            {seeding ? 'Seeding...' : 'Seed data'}
                          </span>
                        </>
                      )}
                    </Button>
                  </>
                )}

                {!isSuperAdmin && profile && (
                  <span className="hidden lg:inline text-[12px] font-medium text-[#525866] truncate max-w-[160px]">
                    {profile.organisationName}
                  </span>
                )}

                <Button variant="secondary" size="sm" onClick={signOutUser}>
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Mobile nav strip */}
        {roleNavItems.length > 0 && (
          <div className="md:hidden border-t border-[#F2F4F7] px-4 py-2 flex items-center gap-1 overflow-x-auto">
            {roleNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium whitespace-nowrap shrink-0 ${
                  item.active ? 'bg-[#111315] text-white' : 'text-[#525866]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-8 py-8">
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
          <RoleWorkspacePage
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
          <div className="space-y-16">
            <FoundationsSection />
            <TypographyAndSpatialSection />
            <SignatureDataVizSection />
            <ComponentsAndTablesSection />
            <RoleBlueprintsSection />
          </div>
        )}
      </main>

      <footer className="border-t border-[#E5E7EB]/80 bg-white mt-12">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[#525866]">
          <span>kapt. · Everything exhibition. One place.</span>
          <span>Powered by KAPT</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <KaptAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
