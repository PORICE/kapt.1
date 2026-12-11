import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useState } from 'react';
import { Building2, Mail, ArrowRight, Plus, X, HelpCircle } from 'lucide-react';
import { useAuth } from '../firebase/authContext';
import {
  createExhibition,
  Exhibition,
  ExhibitorWorkspace,
  joinExhibitionWorkspace,
  listExhibitionWorkspaces,
  listMyWorkspaces,
  listOrganisationsForOwner,
  listOrganiserExhibitions,
  listPublicExhibitions,
  Organisation,
} from '../firebase/kaptService';
import {
  acceptInvitation,
  Invitation,
  listPendingInvitationsForEmail,
} from '../firebase/phase2Service';
import {
  Button,
  CardHeader,
  SurfaceCard,
} from '../design-system/components/Primitives';
import { OrganiserOperationsPanel, OrganiserTab } from '../components/OrganiserOperationsPanel';
import { ExhibitorPlanWorkspace, ExhibitorTab } from '../components/ExhibitorPlanWorkspace';
import { PartnerDashboardPanel, PartnerTab } from '../components/PartnerDashboardPanel';
import { SupportCenterPanel } from '../components/SupportCenterPanel';

export function RoleWorkspacePage({
  onStartOnboarding,
  organiserTab,
  onOrganiserTabChange,
  exhibitorTab,
  onExhibitorTabChange,
  partnerTab,
  onPartnerTabChange,
  onOpenVisitorFlow,
  refreshNonce = 0,
}: {
  onStartOnboarding: () => void;
  organiserTab: OrganiserTab;
  onOrganiserTabChange: (tab: OrganiserTab) => void;
  exhibitorTab: ExhibitorTab;
  onExhibitorTabChange: (tab: ExhibitorTab) => void;
  partnerTab: PartnerTab;
  onPartnerTabChange: (tab: PartnerTab) => void;
  onOpenVisitorFlow?: (exhibitionId: string, workspaceId: string) => void;
  refreshNonce?: number;
}) {
  const {
    user,
    profile,
    isSuperAdmin,
    demoRole,
    effectiveRole,
    signInWithGoogle,
  } = useAuth();
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [myWorkspaces, setMyWorkspaces] = useState<ExhibitorWorkspace[]>([]);
  const [orgWorkspaces, setOrgWorkspaces] = useState<ExhibitorWorkspace[]>([]);
  const [, setOrganisations] = useState<Organisation[]>([]);
  const [pendingInvites, setPendingInvites] = useState<Invitation[]>([]);
  const [selectedWsId, setSelectedWsId] = useState(() => new URLSearchParams(location.search).get('workspace') ?? '');
  const [loading, setLoading] = useState(false);

  // Join exhibition modal/panel for Exhibitor without leaving dashboard
  const [showJoinPanel, setShowJoinPanel] = useState(false);
  const [publicExhibitions, setPublicExhibitions] = useState<Exhibition[]>([]);
  const [joinExhibitionId, setJoinExhibitionId] = useState('');
  const [joinStandNumber, setJoinStandNumber] = useState('');
  const [joining, setJoining] = useState(false);
  const [showSupportPanel, setShowSupportPanel] = useState(false);

  // Organiser event creation form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [eventName, setEventName] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [city, setCity] = useState('Nairobi');
  const [venue, setVenue] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [startDate, setStartDate] = useState('2027-08-18');
  const [endDate, setEndDate] = useState('2027-08-20');
  const [expectedExhibitors, setExpectedExhibitors] = useState('250');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#1D4ED8');
  const [submitting, setSubmitting] = useState(false);

  const loadWorkspaceData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [orgs, wsMine, invitesForMe] = await Promise.all([
        listOrganisationsForOwner(user.uid),
        listMyWorkspaces(user.uid),
        user.email ? listPendingInvitationsForEmail(user.email) : Promise.resolve([]),
      ]);
      setOrganisations(orgs);
      setMyWorkspaces(wsMine);
      setPendingInvites(invitesForMe.filter((i) => i.status === 'sent'));

      if (wsMine.length > 0 && !wsMine.some((w) => w.id === selectedWsId)) {
        setSelectedWsId(wsMine[0].id);
      }

      if (effectiveRole === 'organiser' || effectiveRole === 'super_admin' || isSuperAdmin) {
        const [orgEvents, eventWs] = await Promise.all([
          listOrganiserExhibitions(user.uid),
          listExhibitionWorkspaces(user.uid),
        ]);
        setExhibitions(orgEvents);
        setOrgWorkspaces(eventWs);
      }

      if (effectiveRole === 'exhibitor') {
        const pubEvents = await listPublicExhibitions();
        setPublicExhibitions(pubEvents);
        if (pubEvents.length > 0 && !joinExhibitionId) {
          setJoinExhibitionId(pubEvents[0].id);
        }
      }
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && (profile || isSuperAdmin || demoRole !== 'default')) {
      loadWorkspaceData();
    }
  }, [user?.uid, effectiveRole, refreshNonce]);

  if (!user) {
    return (
      <SurfaceCard className="max-w-xl mx-auto py-12 text-center space-y-4">
        <h1 className="font-display text-[24px] font-semibold text-[#111315]">
          Sign in to access your dashboard
        </h1>
        <p className="text-[14px] text-[#525866] max-w-md mx-auto">
          Organisers, exhibitors, and service partners manage events, preparation, and
          quotations from isolated role dashboards.
        </p>
        <div className="flex justify-center pt-2">
          <Button variant="primary" onClick={signInWithGoogle}>
            Sign in with Google
          </Button>
        </div>
      </SurfaceCard>
    );
  }

  if (!profile && !isSuperAdmin && demoRole === 'default') {
    return (
      <SurfaceCard className="max-w-xl mx-auto py-12 text-center space-y-4">
        <h1 className="font-display text-[24px] font-semibold text-[#111315]">
          Complete role onboarding
        </h1>
        <p className="text-[14px] text-[#525866] max-w-md mx-auto">
          Choose whether you are participating as an organiser, exhibitor, or service provider to
          initialize your account.
        </p>
        <div className="flex justify-center">
          <Button variant="primary" onClick={onStartOnboarding}>
            Select your role
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </SurfaceCard>
    );
  }

  const activeOrgName =
    effectiveRole === 'exhibitor'
      ? myWorkspaces[0]?.companyName || profile?.organisationName || 'Your organisation'
      : effectiveRole === 'partner'
      ? 'Your organisation'
      : profile?.organisationName || 'Your organisation';

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim() || !venue.trim()) return;
    setSubmitting(true);
    try {
      await createExhibition({
        organiserUid: user.uid,
        organiserName: activeOrgName,
        name: eventName.trim(),
        country: country.trim(),
        city: city.trim(),
        venue: venue.trim(),
        industry: industry.trim(),
        startDate,
        endDate,
        expectedExhibitors: Number(expectedExhibitors) || 100,
        officialWebsite: website.trim(),
        description: description.trim(),
        primaryColor,
        submitForVerification: true,
        asAdmin: isSuperAdmin,
      });
      setShowCreateForm(false);
      setEventName('');
      setVenue('');
      setDescription('');
      await loadWorkspaceData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptInvite = async (inv: Invitation) => {
    await acceptInvitation({
      invitation: inv,
      ownerUid: user.uid,
      companyNameOverride: activeOrgName,
    });
    await loadWorkspaceData();
  };

  const handleJoinExhibition = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetExhibition = publicExhibitions.find((ex) => ex.id === joinExhibitionId);
    if (!targetExhibition) return;
    setJoining(true);
    try {
      const wsId = await joinExhibitionWorkspace({
        exhibition: targetExhibition,
        ownerUid: user.uid,
        companyName: activeOrgName,
        standNumber: joinStandNumber.trim() || 'TBD',
      });
      setSelectedWsId(wsId);
      setShowJoinPanel(false);
      await loadWorkspaceData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setJoining(false);
    }
  };

  const activeExhibitorWorkspace =
    myWorkspaces.find((w) => w.id === selectedWsId) ?? myWorkspaces[0] ?? null;

  const supportRole: 'organiser' | 'exhibitor' | 'partner' =
    effectiveRole === 'partner'
      ? 'partner'
      : effectiveRole === 'exhibitor'
      ? 'exhibitor'
      : 'organiser';

  return (
    <div className="space-y-6">
      {/* Compact Help & Support Utility Trigger */}
      <div className="flex items-center justify-end">
        <Button
          variant={showSupportPanel ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setShowSupportPanel((v) => !v)}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          {showSupportPanel ? 'Hide Support Desk' : 'Help & Support'}
        </Button>
      </div>

      {showSupportPanel && (
        <SupportCenterPanel
          role={supportRole}
          organisationName={activeOrgName}
          exhibitionName={
            supportRole === 'exhibitor'
              ? activeExhibitorWorkspace?.exhibitionName
              : exhibitions[0]?.name
          }
          workspaceId={supportRole === 'exhibitor' ? activeExhibitorWorkspace?.id : undefined}
          onClose={() => setShowSupportPanel(false)}
        />
      )}
      {/* Pending Organiser Invitations for this user's email */}
      {pendingInvites.length > 0 && (
        <SurfaceCard>
          <CardHeader
            title="Pending exhibition invitations"
            subtitle="Accept an organiser invitation to activate your branded exhibitor workspace."
          />
          <div className="divide-y divide-[#F2F4F7]">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#111315] mt-1 shrink-0" />
                  <div>
                    <div className="text-[14px] font-semibold text-[#111315]">
                      {inv.exhibitionName}
                    </div>
                    <div className="text-[12px] text-[#525866]">
                      Invited by {inv.organiserName} · {inv.companyName} · Stand {inv.standNumber || 'TBD'}
                    </div>
                  </div>
                </div>
                <Button variant="primary" size="sm" onClick={() => handleAcceptInvite(inv)}>
                  Accept invitation
                </Button>
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* Organiser Create Exhibition Form */}
      {showCreateForm && (effectiveRole === 'organiser' || effectiveRole === 'super_admin') && (
        <SurfaceCard>
          <CardHeader
            title="Create exhibition"
            subtitle="Submitted exhibitions enter Pending verification until confirmed by KAPT Admin."
            action={
              <Button variant="ghost" size="sm" onClick={() => setShowCreateForm(false)}>
                <X className="w-4 h-4" />
                Close
              </Button>
            }
          />
          <form onSubmit={handleCreateEvent} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-name">
                  Exhibition name
                </label>
                <input
                  id="ev-name"
                  required
                  minLength={3}
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g. East Africa Manufacturing Expo"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-industry">
                  Industry
                </label>
                <input
                  id="ev-industry"
                  required
                  minLength={2}
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-expected">
                  Expected exhibitors
                </label>
                <input
                  id="ev-expected"
                  type="number"
                  min={1}
                  max={50000}
                  required
                  value={expectedExhibitors}
                  onChange={(e) => setExpectedExhibitors(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-country">
                  Country
                </label>
                <input
                  id="ev-country"
                  required
                  minLength={2}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-city">
                  City
                </label>
                <input
                  id="ev-city"
                  required
                  minLength={2}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-venue">
                  Venue
                </label>
                <input
                  id="ev-venue"
                  required
                  minLength={2}
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Convention Centre"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-start">
                  Start date
                </label>
                <input
                  id="ev-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-end">
                  End date
                </label>
                <input
                  id="ev-end"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-color">
                  Brand accent colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="ev-color"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-10 w-12 rounded-[8px] border border-[#E5E7EB] bg-white p-1 cursor-pointer"
                  />
                  <span className="font-mono text-[12px] text-[#525866]">{primaryColor}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-web">
                  Official website (optional)
                </label>
                <input
                  id="ev-web"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://exhibition.com"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="ev-desc">
                  Summary (optional)
                </label>
                <input
                  id="ev-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief overview for discovering exhibitors"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setShowCreateForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? 'Saving exhibition...' : 'Submit exhibition'}
              </Button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* Organiser Dashboard */}
      {(effectiveRole === 'organiser' || effectiveRole === 'super_admin') && (
        <OrganiserOperationsPanel
          exhibitions={exhibitions}
          orgWorkspaces={orgWorkspaces}
          onExhibitionUpdated={loadWorkspaceData}
          activeTab={organiserTab}
          onTabChange={onOrganiserTabChange}
          onNewExhibition={() => setShowCreateForm((v) => !v)}
        />
      )}

      {/* Exhibitor Inline Join Exhibition Panel */}
      {effectiveRole === 'exhibitor' && showJoinPanel && (
        <SurfaceCard>
          <CardHeader
            title="Join an exhibition workspace"
            subtitle="Select an upcoming exhibition and enter your stand allocation to open a preparation workspace."
            action={
              <Button variant="ghost" size="sm" onClick={() => setShowJoinPanel(false)}>
                <X className="w-4 h-4" />
                Close
              </Button>
            }
          />
          {publicExhibitions.length === 0 ? (
            <div className="py-6 text-[13px] text-[#525866]">
              No published exhibitions are listed yet. Ask an organiser to publish an event.
            </div>
          ) : (
            <form onSubmit={handleJoinExhibition} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="join-ex">
                  Exhibition
                </label>
                <select
                  id="join-ex"
                  value={joinExhibitionId}
                  onChange={(e) => setJoinExhibitionId(e.target.value)}
                  className="w-full h-10 px-3 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                >
                  {publicExhibitions.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.city} · {ex.startDate})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="join-stand">
                  Stand number
                </label>
                <input
                  id="join-stand"
                  value={joinStandNumber}
                  onChange={(e) => setJoinStandNumber(e.target.value)}
                  placeholder="e.g. B12"
                  className="w-full h-10 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                />
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" variant="primary" className="w-full h-10" disabled={joining}>
                  <Plus className="w-4 h-4" />
                  {joining ? 'Activating...' : 'Open workspace'}
                </Button>
              </div>
            </form>
          )}
        </SurfaceCard>
      )}

      {/* Exhibitor Dashboard (Opens directly into active exhibition workspace) */}
      {effectiveRole === 'exhibitor' && (
        loading && !activeExhibitorWorkspace ? (
          <SurfaceCard className="py-12 text-center text-[14px] text-[#525866]">
            Loading exhibitor dashboard...
          </SurfaceCard>
        ) : activeExhibitorWorkspace ? (
          <ExhibitorPlanWorkspace
            workspace={activeExhibitorWorkspace}
            allWorkspaces={myWorkspaces}
            onSelectWorkspace={(wsId) => {
              setSelectedWsId(wsId);
              const url = new URL(window.location.href);
              url.searchParams.set('workspace', wsId);
              window.history.replaceState(null, '', url);
            }}
            onOpenJoinExhibition={() => setShowJoinPanel(true)}
            activeTab={exhibitorTab}
            onTabChange={onExhibitorTabChange}
            onWorkspaceMutated={loadWorkspaceData}
            onOpenVisitorFlow={onOpenVisitorFlow}
            refreshNonce={refreshNonce}
          />
        ) : (
          <SurfaceCard className="py-12 text-center space-y-4">
            <Building2 className="w-8 h-8 text-[#6B7280] mx-auto" />
            <div className="space-y-1">
              <h2 className="font-display text-[20px] font-semibold text-[#111315]">
                No exhibition workspace active
              </h2>
              <p className="text-[14px] text-[#525866] max-w-md mx-auto">
                Join a published exhibition below or seed demo data from the top bar to explore the full exhibitor dashboard.
              </p>
            </div>
            <div className="flex justify-center">
              <Button variant="primary" onClick={() => setShowJoinPanel(true)}>
                <Plus className="w-4 h-4" />
                Join an exhibition
              </Button>
            </div>
          </SurfaceCard>
        )
      )}

      {/* Partner Dashboard */}
      {effectiveRole === 'partner' && (
        <PartnerDashboardPanel
          isDemoMode={demoRole === 'partner'}
          activeTab={partnerTab}
          onTabChange={onPartnerTabChange}
          refreshNonce={refreshNonce}
        />
      )}
    </div>
  );
}



