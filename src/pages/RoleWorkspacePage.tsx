import { notify, useConfirm } from '../design-system/components/Feedback';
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
import { Button, CardHeader, Drawer, Field, SurfaceCard, fieldControlProps } from '../design-system/components/Primitives';
import { formatDate, normaliseUrl, toIsoDate } from '../utils/format';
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
  const confirm = useConfirm();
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
  const [joinErrors, setJoinErrors] = useState<Record<string, string>>({});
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
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  const CREATE_DRAFT_KEY = 'kapt.createExhibitionDraft';

  const createSnapshot = () => ({
    eventName,
    industry,
    expectedExhibitors,
    country,
    city,
    venue,
    startDate,
    endDate,
    website,
    description,
    primaryColor,
  });

  const createDirty =
    eventName.trim() !== '' ||
    venue.trim() !== '' ||
    description.trim() !== '' ||
    website.trim() !== '' ||
    industry !== 'Technology' ||
    country !== 'Kenya' ||
    city !== 'Nairobi' ||
    startDate !== '2027-08-18' ||
    endDate !== '2027-08-20' ||
    expectedExhibitors !== '250' ||
    primaryColor !== '#1D4ED8';

  const todayIso = () => toIsoDate();

  const validateCreateEvent = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (eventName.trim().length < 3) errs.eventName = 'Enter an exhibition name (at least 3 characters).';
    if (!industry.trim()) errs.industry = 'Enter an industry.';
    if (!country.trim()) errs.country = 'Enter a country.';
    if (!city.trim()) errs.city = 'Enter a city.';
    if (!venue.trim()) errs.venue = 'Enter a venue.';
    if (!startDate) errs.startDate = 'Choose a start date.';
    if (!endDate) errs.endDate = 'Choose an end date.';
    if (startDate && startDate < todayIso()) errs.startDate = 'Start date can’t be in the past.';
    if (startDate && endDate && endDate < startDate) errs.endDate = 'End date must be on or after the start date.';
    if (website.trim() && !normaliseUrl(website)) errs.website = 'Enter a valid website URL.';
    const expected = Number(expectedExhibitors);
    if (!Number.isFinite(expected) || expected < 1) errs.expectedExhibitors = 'Enter at least 1 exhibitor.';
    return errs;
  };

  const clearCreateDraft = () => {
    try { window.localStorage.removeItem(CREATE_DRAFT_KEY); } catch { /* ignore */ }
  };

  // Restore any saved local draft when the create form opens.
  useEffect(() => {
    if (!showCreateForm) return;
    try {
      const raw = window.localStorage.getItem(CREATE_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as Partial<ReturnType<typeof createSnapshot>>;
      if (draft.eventName) setEventName(draft.eventName);
      if (draft.industry) setIndustry(draft.industry);
      if (draft.expectedExhibitors) setExpectedExhibitors(draft.expectedExhibitors);
      if (draft.country) setCountry(draft.country);
      if (draft.city) setCity(draft.city);
      if (draft.venue) setVenue(draft.venue);
      if (draft.startDate) setStartDate(draft.startDate);
      if (draft.endDate) setEndDate(draft.endDate);
      if (draft.website) setWebsite(draft.website);
      if (draft.description) setDescription(draft.description);
      if (draft.primaryColor) setPrimaryColor(draft.primaryColor);
    } catch { /* ignore */ }
  }, [showCreateForm]);

  // Persist a local draft while editing.
  useEffect(() => {
    if (!showCreateForm || !createDirty) return;
    try { window.localStorage.setItem(CREATE_DRAFT_KEY, JSON.stringify(createSnapshot())); } catch { /* ignore */ }
  }, [
    showCreateForm, createDirty, eventName, industry, expectedExhibitors, country, city, venue,
    startDate, endDate, website, description, primaryColor,
  ]);

  const requestCloseCreate = async () => {
    if (createDirty) {
      const result = await confirm({
        title: 'Close without submitting?',
        description: 'Your entries are saved as a draft on this device, so you can pick up where you left off.',
        confirmLabel: 'Close form',
      });
      if (!result.confirmed) return;
    }
    setShowCreateForm(false);
  };

  const handleOrganiserTabChange = async (nextTab: OrganiserTab) => {
    if (showCreateForm && createDirty) {
      const result = await confirm({
        title: 'Switch tab?',
        description: 'Your exhibition draft is saved on this device.',
        confirmLabel: 'Switch tab',
      });
      if (!result.confirmed) return;
      setShowCreateForm(false);
    }
    onOrganiserTabChange(nextTab);
  };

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
    if (!user) return;
    const errs = validateCreateEvent();
    setCreateErrors(errs);
    if (Object.keys(errs).length > 0) return;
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
        officialWebsite: website.trim() ? normaliseUrl(website) || website.trim() : '',
        description: description.trim(),
        primaryColor,
        submitForVerification: true,
        asAdmin: isSuperAdmin,
      });
      setShowCreateForm(false);
      setEventName('');
      setVenue('');
      setDescription('');
      setWebsite('');
      setCreateErrors({});
      clearCreateDraft();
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

  const joinDirty = joinStandNumber.trim() !== '';

  const requestCloseJoin = async () => {
    if (joinDirty) {
      const result = await confirm({
        title: 'Close without joining?',
        description: 'Your stand number has not been submitted yet.',
        confirmLabel: 'Close form',
      });
      if (!result.confirmed) return;
    }
    setShowJoinPanel(false);
  };

  const handleJoinExhibition = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetExhibition = publicExhibitions.find((ex) => ex.id === joinExhibitionId);
    if (!targetExhibition) return;

    const errs: Record<string, string> = {};
    if (!joinExhibitionId) errs.exhibition = 'Choose an exhibition.';
    if (!joinStandNumber.trim()) errs.standNumber = 'Enter your stand number.';
    if (joinStandNumber.trim().length > 24) errs.standNumber = 'Stand number is too long.';

    if (!errs.standNumber && joinStandNumber.trim()) {
      const standLc = joinStandNumber.trim().toLowerCase();
      const conflict = [...orgWorkspaces, ...myWorkspaces].some(
        (w) =>
          w.exhibitionId === joinExhibitionId &&
          w.standNumber?.trim().toLowerCase() === standLc
      );
      if (conflict) errs.standNumber = 'That stand number is already assigned in this exhibition.';
    }

    setJoinErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setJoining(true);
    try {
      const wsId = await joinExhibitionWorkspace({
        exhibition: targetExhibition,
        ownerUid: user.uid,
        companyName: activeOrgName,
        standNumber: joinStandNumber.trim(),
      });
      setSelectedWsId(wsId);
      setShowJoinPanel(false);
      setJoinStandNumber('');
      setJoinErrors({});
      await loadWorkspaceData();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setJoining(false);
    }
  };

  const handleExhibitorTabChange = async (nextTab: ExhibitorTab) => {
    if (showJoinPanel && joinDirty) {
      const result = await confirm({
        title: 'Switch tab?',
        description: 'Your stand number has not been submitted yet.',
        confirmLabel: 'Switch tab',
      });
      if (!result.confirmed) return;
      setShowJoinPanel(false);
    }
    onExhibitorTabChange(nextTab);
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
          aria-haspopup="dialog"
          aria-expanded={showSupportPanel}
          onClick={() => setShowSupportPanel((v) => !v)}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          {showSupportPanel ? 'Close Support Desk' : 'Help & Support'}
        </Button>
      </div>

      <Drawer
        open={showSupportPanel}
        onClose={() => setShowSupportPanel(false)}
        title="Help & Support"
        ariaLabel="Help and Support"
        widthClass="w-[min(94vw,520px)]"
      >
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
      </Drawer>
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
              <Button variant="ghost" size="sm" onClick={() => { void requestCloseCreate(); }}>
                <X className="w-4 h-4" />
                Close
              </Button>
            }
          />
          <form onSubmit={handleCreateEvent} className="space-y-5" noValidate>
            {Object.keys(createErrors).length > 0 && (
              <div
                role="alert"
                className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#DC2626]"
              >
                Please fix the highlighted fields below.
              </div>
            )}

            <fieldset>
              <legend className="text-[12px] font-semibold uppercase tracking-wide text-[#525866] mb-3">
                Event
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field id="ev-name" label="Exhibition name" required error={createErrors.eventName} className="sm:col-span-2">
                  <input
                    id="ev-name"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="e.g. East Africa Manufacturing Expo"
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('ev-name', { error: createErrors.eventName })}
                  />
                </Field>

                <Field id="ev-industry" label="Industry" required error={createErrors.industry}>
                  <input
                    id="ev-industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('ev-industry', { error: createErrors.industry })}
                  />
                </Field>

                <div className="grid grid-cols-2 gap-4 sm:col-span-1">
                  <Field id="ev-start" label="Start date" required error={createErrors.startDate}>
                    <input
                      id="ev-start"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                      {...fieldControlProps('ev-start', { error: createErrors.startDate })}
                    />
                  </Field>

                  <Field id="ev-end" label="End date" required error={createErrors.endDate}>
                    <input
                      id="ev-end"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                      {...fieldControlProps('ev-end', { error: createErrors.endDate })}
                    />
                  </Field>
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-[12px] font-semibold uppercase tracking-wide text-[#525866] mb-3">
                Venue
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field id="ev-country" label="Country" required error={createErrors.country}>
                  <input
                    id="ev-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('ev-country', { error: createErrors.country })}
                  />
                </Field>

                <Field id="ev-city" label="City" required error={createErrors.city}>
                  <input
                    id="ev-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('ev-city', { error: createErrors.city })}
                  />
                </Field>

                <Field id="ev-venue" label="Venue" required error={createErrors.venue}>
                  <input
                    id="ev-venue"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Convention Centre"
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('ev-venue', { error: createErrors.venue })}
                  />
                </Field>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-[12px] font-semibold uppercase tracking-wide text-[#525866] mb-3">
                Commercials
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field id="ev-expected" label="Expected exhibitors" required error={createErrors.expectedExhibitors}>
                  <input
                    id="ev-expected"
                    type="number"
                    min={1}
                    max={50000}
                    value={expectedExhibitors}
                    onChange={(e) => setExpectedExhibitors(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('ev-expected', { error: createErrors.expectedExhibitors })}
                  />
                </Field>

                <Field id="ev-color" label="Brand accent colour">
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
                </Field>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field id="ev-web" label="Official website (optional)" error={createErrors.website}>
                    <input
                      id="ev-web"
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://exhibition.com"
                      className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                      {...fieldControlProps('ev-web', { error: createErrors.website })}
                    />
                  </Field>

                  <Field id="ev-desc" label="Summary (optional)">
                    <input
                      id="ev-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Brief overview for discovering exhibitors"
                      className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    />
                  </Field>
                </div>
              </div>
            </fieldset>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => { void requestCloseCreate(); }}>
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
          onTabChange={handleOrganiserTabChange}
          onNewExhibition={() => { if (showCreateForm) { void requestCloseCreate(); } else setShowCreateForm(true); }}
        />
      )}

      {/* Exhibitor Inline Join Exhibition Panel */}
      {effectiveRole === 'exhibitor' && showJoinPanel && (
        <SurfaceCard>
          <CardHeader
            title="Join an exhibition workspace"
            subtitle="Select an upcoming exhibition and enter your stand allocation to open a preparation workspace."
            action={
              <Button variant="ghost" size="sm" onClick={() => { void requestCloseJoin(); }}>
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
            <form onSubmit={handleJoinExhibition} className="space-y-3" noValidate>
              {Object.keys(joinErrors).length > 0 && (
                <div role="alert" className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#DC2626]">
                  {joinErrors.exhibition ?? joinErrors.standNumber ?? 'Please correct the highlighted fields.'}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <Field id="join-ex" label="Exhibition" required error={joinErrors.exhibition} className="sm:col-span-6">
                  <select
                    id="join-ex"
                    value={joinExhibitionId}
                    onChange={(e) => setJoinExhibitionId(e.target.value)}
                    className="w-full h-10 px-3 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px] focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('join-ex', { error: joinErrors.exhibition })}
                  >
                    {publicExhibitions.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.city} · {formatDate(ex.startDate)})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="join-stand" label="Stand number" required error={joinErrors.standNumber} className="sm:col-span-3">
                  <input
                    id="join-stand"
                    value={joinStandNumber}
                    onChange={(e) => setJoinStandNumber(e.target.value)}
                    placeholder="e.g. B12"
                    className="w-full h-10 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('join-stand', { error: joinErrors.standNumber })}
                  />
                </Field>
                <div className="sm:col-span-3">
                  <Button type="submit" variant="primary" className="w-full min-h-11" disabled={joining}>
                    <Plus className="w-4 h-4" />
                    {joining ? 'Activating...' : 'Open workspace'}
                  </Button>
                </div>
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
            onTabChange={handleExhibitorTabChange}
            onWorkspaceMutated={loadWorkspaceData}
            onOpenVisitorFlow={onOpenVisitorFlow}
            refreshNonce={refreshNonce}
          />
        ) : (
          <SurfaceCard className="py-12 text-center space-y-4">
            <Building2 className="w-8 h-8 text-[#5B6270] mx-auto" />
            <div className="space-y-1">
              <h2 className="font-display text-[20px] font-semibold text-[#111315]">
                No exhibition workspace active
              </h2>
              <p className="text-[14px] text-[#525866] max-w-md mx-auto">
                Join a published exhibition to open a preparation workspace.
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



