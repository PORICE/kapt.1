import {useContext} from 'react'
import {EntryContext} from './onboarding/workspaceEntry'
import { navigateWithUnsavedCheck } from '../components/useUnsavedNavigation';
import {useSearchSource} from '../components/WorkspaceSearch'
import { subscribeMySupportTickets, type SupportTicket } from '../firebase/phase5Service'
import {defaultExhibitionColor} from '../design-system/tokens'
import {useSelection} from '@/components/useSelection'
import {getTenantProfile} from '../tenant/tenantProfile'
import { WorkspaceSkeleton } from '@/components/Skeletons'
import { LoadFailure } from '@/components/LoadFailure'
import { venueZone, zones } from '@/utils/venueTime'
import { DateField } from '@/components/ui/date-field'
import { Input } from '@/components/ui/input';
import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useState } from 'react';
import type { NotificationTarget, SyncedAnnouncement } from '../hooks/useSyncedNotifications';
import { Building2, Mail, ArrowRight, Plus, X } from 'lucide-react';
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
  Invitation,
  listPendingInvitationsForEmail,
} from '../firebase/phase2Service';
import { Button, CardHeader, Drawer, Field, SurfaceCard, fieldControlProps } from '../design-system/components/Primitives';
import { formatDate, normaliseUrl, toIsoDate } from '../utils/format';
import { OrganiserOperationsPanel, OrganiserTab } from '../components/OrganiserOperationsPanel';
import { ExhibitorPlanWorkspace, ExhibitorTab } from '../components/ExhibitorPlanWorkspace';
import { PartnerDashboardPanel, PartnerTab } from '../components/PartnerDashboardPanel';
import { FormErrorSummary } from '../components/ValidatedForm';
import { SupportCenterPanel } from '../components/SupportCenterPanel';

const startDateHint = 'Choose today or a future date.';
const exhibitorCountHint = 'Enter a whole number from 1 to 50,000. Use an estimate if the final count is unknown.';
const websiteHint = 'Use the public exhibition website, such as https://exhibition.com.';

const createFormFields = [
  { key: 'eventName', id: 'ev-name', label: 'Exhibition name' },
  { key: 'industry', id: 'ev-industry', label: 'Industry' },
  { key: 'startDate', id: 'ev-start', label: 'Start date' },
  { key: 'endDate', id: 'ev-end', label: 'End date' },
  { key: 'country', id: 'ev-country', label: 'Country' },
  { key: 'city', id: 'ev-city', label: 'City' },
  { key: 'venue', id: 'ev-venue', label: 'Venue' },
  { key: 'expectedExhibitors', id: 'ev-expected', label: 'Expected exhibitors' },
  { key: 'website', id: 'ev-web', label: 'Official website' },
];

export function RoleWorkspacePage({
  supportOpen, supportTicket, onOpenTicket,
  onCloseSupport,
  onStartOnboarding,
  organiserTab,
  onOrganiserTabChange,
  exhibitorTab,
  onExhibitorTabChange,
  partnerTab,
  onPartnerTabChange,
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
  onStartOnboarding: () => void;
  supportOpen: boolean;
  supportTicket?: string;
  onOpenTicket: (id:string) => void;
  onCloseSupport: () => void;
  organiserTab: OrganiserTab;
  onOrganiserTabChange: (tab: OrganiserTab) => void;
  exhibitorTab: ExhibitorTab;
  onExhibitorTabChange: (tab: ExhibitorTab) => void;
  partnerTab: PartnerTab;
  onPartnerTabChange: (tab: PartnerTab) => void;
  onOpenVisitorFlow?: (exhibitionId: string, workspaceId: string) => void;
  refreshNonce?: number;
  notificationTarget?: NotificationTarget | null;
  syncedAnnouncements?: SyncedAnnouncement[];
  availableExhibitions?: { id: string; name: string; status?: string; startDate?: string; endDate?: string }[];
  unreadAnnouncementsCount?: number;
  onMarkAnnouncementsRead?: (ids: string[]) => void;
  onToggleAnnouncementRead?: (id: string) => void;
  onMarkAllAnnouncementsRead?: (ids?: string[]) => void;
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
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);
  useEffect(() => {
    if (!user?.uid) {
      setMyTickets([]);
      return;
    }
    return subscribeMySupportTickets({
      requesterUid: user.uid,
      onData: setMyTickets,
      onError: () => setMyTickets([]),
    });
  }, [user?.uid]);
  useSearchSource(() => myTickets.filter(ticket => ticket.requesterUid === user?.uid).map(ticket => ({
    label: ['Tickets', ticket.subject, ticket.status, ticket.id].join(' · '),
    run: () => onOpenTicket(ticket.id),
  })));
  const [myWorkspaces, setMyWorkspaces] = useState<ExhibitorWorkspace[]>([]);
  const [orgWorkspaces, setOrgWorkspaces] = useState<ExhibitorWorkspace[]>([]);
  const [, setOrganisations] = useState<Organisation[]>([]);
  const [pendingInvites, setPendingInvites] = useState<Invitation[]>([]);
  const [selectedWsId, setSelectedWsId] = useSelection(effectiveRole==='exhibitor' ? user?.uid : undefined,'workspace',myWorkspaces.map(w=>w.id));
  const [loading, setLoading] = useState(false);

  const appliedNotice = React.useRef<number | undefined>(undefined);
  useEffect(() => {
    if (effectiveRole !== 'exhibitor' || !notificationTarget?.exhibitionId || appliedNotice.current === notificationTarget.nonce) return;
    const match = myWorkspaces.find((w) => w.exhibitionId === notificationTarget.exhibitionId);
    if (match) appliedNotice.current = notificationTarget.nonce;
    if (match && match.id !== selectedWsId) {
      setSelectedWsId(match.id);
    }
  }, [effectiveRole, notificationTarget?.nonce, notificationTarget?.exhibitionId, myWorkspaces, selectedWsId, setSelectedWsId]);

  // Join exhibition modal/panel for Exhibitor without leaving dashboard
  const [showJoinPanel, setShowJoinPanel] = useState(false);
  const [publicExhibitions, setPublicExhibitions] = useState<Exhibition[]>([]);
  const [joinExhibitionId, setJoinExhibitionId] = useState('');
  const [joinStandNumber, setJoinStandNumber] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinErrors, setJoinErrors] = useState<Record<string, string>>({});

  // Organiser event creation form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [eventName, setEventName] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [zoneOverride,setZoneOverride] = useState('')
  const [city, setCity] = useState('Nairobi');
  const [venue, setVenue] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [startDate, setStartDate] = useState('2027-08-18');
  const [endDate, setEndDate] = useState('2027-08-20');
  const [expectedExhibitors, setExpectedExhibitors] = useState('250');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [primaryColor, setPrimaryColor] = useState(defaultExhibitionColor);
  const [submitting, setSubmitting] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  const CREATE_DRAFT_KEY = 'kapt.createExhibitionDraft.'+user?.uid;

  const createSnapshot = () => ({
    eventName,
    industry,
    expectedExhibitors,
    country,
    zoneOverride,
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
    primaryColor !== defaultExhibitionColor;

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
    if (website.trim() && !normaliseUrl(website)) errs.website = 'Enter a website address such as https://exhibition.com.';
    const expected = Number(expectedExhibitors);
    if (!Number.isInteger(expected) || expected < 1 || expected > 50000) {
      errs.expectedExhibitors = 'Enter a whole number from 1 to 50,000.';
    }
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
      if (draft.zoneOverride) setZoneOverride(draft.zoneOverride)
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
    showCreateForm, createDirty, eventName, industry, expectedExhibitors, country, city, zoneOverride, venue,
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

  const [loadError,setLoadError] = useState('')
  const reportEntry=useContext(EntryContext)
  const loadWorkspaceData = async () => {
    if (!user) return;
    setLoadError('')
    setLoading(true);
    try {
      const [orgs, wsMine, invitesForMe] = await Promise.all([
        listOrganisationsForOwner(user.uid),
        listMyWorkspaces(user.uid),
        user.email ? listPendingInvitationsForEmail(user.email) : Promise.resolve([]),
      ]);
      reportEntry?.({configuration:true})
      setOrganisations(orgs);
      setMyWorkspaces(wsMine.filter(workspace => workspace.ownerUid === user.uid));
      if(effectiveRole==='partner')reportEntry?.({context:true})
      setPendingInvites(invitesForMe.filter((i) => i.status === 'sent'));



      if (effectiveRole === 'organiser' || effectiveRole === 'super_admin' || isSuperAdmin) {
        const [orgEvents, eventWs] = await Promise.all([
          listOrganiserExhibitions(user.uid),
          listExhibitionWorkspaces(user.uid),
        ]);
        const target=new URLSearchParams(location.search).get('organiserEvent')
        reportEntry?.({context:true,failed:!!target&&!orgEvents.some(e=>e.id===target&&e.organiserUid===user.uid)})
        setExhibitions(orgEvents.filter(event => event.organiserUid === user.uid));
        setOrgWorkspaces(eventWs.filter(workspace => workspace.organiserUid === user.uid));
      }

      if (effectiveRole === 'exhibitor') {
        const pubEvents = await listPublicExhibitions();
        const target=new URLSearchParams(location.search).get('workspace')
        reportEntry?.({context:true,failed:!wsMine.some(w=>w.id===target&&w.ownerUid===user.uid)})
        setPublicExhibitions(pubEvents);
        if (pubEvents.length > 0 && !joinExhibitionId) {
          setJoinExhibitionId(pubEvents[0].id);
        }
      }
    } catch (err) {
      reportEntry?.({failed:true})
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && (profile || isSuperAdmin || demoRole !== 'default')) {
      loadWorkspaceData();
    }
  }, [user?.uid, effectiveRole, refreshNonce]);

  if (loadError) return <LoadFailure operation="your workspace" error={loadError} retry={loadWorkspaceData} />
  if (!user) {
    return (
      <SurfaceCard className="max-w-xl mx-auto py-6 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-foreground">
          Sign in to access your dashboard
        </h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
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
      <SurfaceCard className="max-w-xl mx-auto py-6 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-foreground">
          Complete role onboarding
        </h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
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
    const firstInvalid = createFormFields.find(({key}) => errs[key]);
    if (firstInvalid) {
      requestAnimationFrame(() => document.getElementById(firstInvalid.id)?.focus());
      return;
    }
    setSubmitting(true);
    try {
      await createExhibition({
        organiserUid: user.uid,
        organiserName: activeOrgName,
        name: eventName.trim(),
        country: country.trim(),
        city: city.trim(),
        timeZone:zoneOverride || venueZone({country,city}),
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
    const url=new URL('/onboarding',location.origin)
    url.searchParams.set('invite',inv.id)
    if(new URLSearchParams(location.search).get('salesLocal')==='buyer')url.searchParams.set('salesLocal','buyer')
    location.assign(url)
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
      {/* Pending Organiser Invitations for this user's email */}
      {pendingInvites.length > 0 && (
        <SurfaceCard>
          <CardHeader
            title="Pending exhibition invitations"
            subtitle="Accept an organiser invitation to activate your branded exhibitor workspace."
          />
          <div className="divide-y divide-secondary">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-2">
                  <Mail className="w-4 h-4 text-foreground mt-1 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      {inv.exhibitionName}
                    </div>
                    <div className="text-xs text-muted-foreground">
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
            subtitle={`Submitted exhibitions enter Pending verification until confirmed by ${getTenantProfile().name} Admin.`}
            action={
              <Button variant="ghost" size="sm" onClick={() => { void requestCloseCreate(); }}>
                <X className="w-4 h-4" />
                Close
              </Button>
            }
          />
          <form data-reveal="" onSubmit={handleCreateEvent} className="max-w-2xl space-y-4" noValidate>
            <FormErrorSummary errors={Object.fromEntries(
              createFormFields.filter(({key}) => createErrors[key])
                .map(({key, id, label}) => [id, { label, message: createErrors[key] }])
            )} />

            <fieldset>
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-4">
                Event
              </legend>
              <div className="space-y-4">
                <Field id="ev-name" label="Exhibition name" required error={createErrors.eventName}>
                  <Input
                    id="ev-name" data-create="" required
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="e.g. East Africa Manufacturing Expo"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('ev-name', { error: createErrors.eventName })}
                  />
                </Field>

                <Field id="ev-industry" label="Industry" required error={createErrors.industry}>
                  <Input
                    id="ev-industry" required
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('ev-industry', { error: createErrors.industry })}
                  />
                </Field>

                <Field id="ev-start" label="Start date" required hint={startDateHint} error={createErrors.startDate}>
                  <DateField id="ev-start" required label="start date" value={startDate} onValueChange={setStartDate}
                    {...fieldControlProps('ev-start', { hint: startDateHint, error: createErrors.startDate })}
                  />
                </Field>

                <Field id="ev-end" label="End date" required error={createErrors.endDate}>
                  <DateField id="ev-end" required label="end date" value={endDate} onValueChange={setEndDate}
                    {...fieldControlProps('ev-end', { error: createErrors.endDate })}
                  />
                </Field>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-4">
                Venue
              </legend>
              <div className="space-y-4">
                <Field id="ev-country" label="Country" required error={createErrors.country}>
                  <Input
                    id="ev-country" required
                    value={country}
                    onChange={(e) => {setCountry(e.target.value);setZoneOverride('')}}
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('ev-country', { error: createErrors.country })}
                  />
                </Field>

                <Field id="ev-city" label="City" required error={createErrors.city}>
                  <Input
                    id="ev-city" required
                    value={city}
                    onChange={(e) => {setCity(e.target.value);setZoneOverride('')}}
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('ev-city', { error: createErrors.city })}
                  />
                </Field>

                <Field id="ev-zone" label="Venue time zone" required>
                  <select id="ev-zone" required aria-label="Venue time zone" className="block w-full min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer" value={zoneOverride || venueZone({country,city})}
                    onChange={e=>setZoneOverride(e.target.value)}>
                    <option value="">Select a time zone</option>
                    {zones.map(z=><option key={z} value={z}>{z}</option>)}
                  </select>
                </Field>
                <Field id="ev-venue" label="Venue" required error={createErrors.venue}>
                  <Input
                    id="ev-venue" required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Convention Centre"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('ev-venue', { error: createErrors.venue })}
                  />
                </Field>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-4">
                Commercials
              </legend>
              <div className="space-y-4">
                <Field id="ev-expected" label="Expected exhibitors" required hint={exhibitorCountHint} error={createErrors.expectedExhibitors}>
                  <Input
                    id="ev-expected" required
                    type="number"
                    min={1}
                    max={50000}
                    value={expectedExhibitors}
                    onChange={(e) => setExpectedExhibitors(e.target.value)}
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm tabular-nums focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('ev-expected', { hint: exhibitorCountHint, error: createErrors.expectedExhibitors })}
                  />
                </Field>

                <Field id="ev-color" label="Brand accent colour">
                  <div className="flex items-center gap-2">
                    <input
                      id="ev-color"
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-10 w-12 rounded-md border border-border bg-card p-1 cursor-pointer"
                    />
                    <span className="font-mono text-xs text-muted-foreground">{primaryColor}</span>
                  </div>
                </Field>

                <Field id="ev-web" label="Official website (optional)" hint={websiteHint} error={createErrors.website}>
                  <Input
                    id="ev-web"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://exhibition.com"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('ev-web', { hint: websiteHint, error: createErrors.website })}
                  />
                </Field>

                <Field id="ev-desc" label="Summary (optional)">
                  <Input
                    id="ev-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief overview for discovering exhibitors"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </Field>
              </div>
            </fieldset>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => { void requestCloseCreate(); }}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                {submitting ? 'Saving exhibition...' : 'Submit exhibition'}
              </Button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* Organiser Dashboard */}
      {(effectiveRole === 'organiser' || effectiveRole === 'super_admin') && (
        loading && exhibitions.length === 0 ? (
          <WorkspaceSkeleton label="Loading organiser dashboard…" />
        ) : (
        <OrganiserOperationsPanel
          exhibitions={exhibitions}
          orgWorkspaces={orgWorkspaces}
          onExhibitionUpdated={loadWorkspaceData}
          activeTab={organiserTab}
          onTabChange={handleOrganiserTabChange}
          onNewExhibition={() => {
            if(profile?.role==='organiser' && demoRole==='default' && !isSuperAdmin){
              location.assign('/onboarding?setup=organiser'+(new URLSearchParams(location.search).get('salesLocal')==='buyer'?'&salesLocal=buyer':''))
              return
            }
            if (showCreateForm) { void requestCloseCreate(); } else setShowCreateForm(true); }}
          notificationTarget={notificationTarget}
        />
        )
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
            <div className="py-6 text-sm text-muted-foreground">
              No published exhibitions are listed yet. Ask an organiser to publish an event.
            </div>
          ) : (
            <form data-reveal="" onSubmit={handleJoinExhibition} className="space-y-2" noValidate>
              {Object.keys(joinErrors).length > 0 && (
                <div role="alert" className="p-4 rounded-lg bg-danger-soft border border-danger-soft text-sm text-danger">
                  {joinErrors.exhibition ?? joinErrors.standNumber ?? 'Please correct the highlighted fields.'}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <Field id="join-ex" label="Exhibition" required error={joinErrors.exhibition} className="sm:col-span-6">
                  <select
                    id="join-ex"
                    value={joinExhibitionId}
                    onChange={(e) => setJoinExhibitionId(e.target.value)}
                    className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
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
                  <Input
                    id="join-stand"
                    value={joinStandNumber}
                    onChange={(e) => setJoinStandNumber(e.target.value)}
                    placeholder="e.g. B12"
                    className="w-full h-10 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
                    {...fieldControlProps('join-stand', { error: joinErrors.standNumber })}
                  />
                </Field>
                <div className="sm:col-span-3">
                  <Button type="submit" variant="primary" className="w-full min-h-11" loading={joining}>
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
          <WorkspaceSkeleton label="Loading exhibitor dashboard…" />
        ) : activeExhibitorWorkspace ? (
          <ExhibitorPlanWorkspace key={activeExhibitorWorkspace.id}
            workspace={activeExhibitorWorkspace}
            allWorkspaces={myWorkspaces}
            onSelectWorkspace={id => {
              if (id !== selectedWsId) navigateWithUnsavedCheck(() => setSelectedWsId(id));
            }}
            onOpenJoinExhibition={() => setShowJoinPanel(true)}
            activeTab={exhibitorTab}
            onTabChange={handleExhibitorTabChange}
            onWorkspaceMutated={loadWorkspaceData}
            onOpenVisitorFlow={onOpenVisitorFlow}
            refreshNonce={refreshNonce}
            notificationTarget={notificationTarget}
            syncedAnnouncements={syncedAnnouncements}
            availableExhibitions={availableExhibitions}
            unreadAnnouncementsCount={unreadAnnouncementsCount}
            onMarkAnnouncementsRead={onMarkAnnouncementsRead}
            onToggleAnnouncementRead={onToggleAnnouncementRead}
            onMarkAllAnnouncementsRead={onMarkAllAnnouncementsRead}
          />
        ) : (
          <SurfaceCard className="py-6 text-center space-y-4">
            <Building2 className="w-8 h-8 text-subtle mx-auto" />
            <div className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-foreground">
                No exhibition workspace active
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Join a published exhibition to open a preparation workspace.
              </p>
            </div>
            <div className="flex justify-center">
              <Button variant="primary" data-create="" aria-expanded={showJoinPanel} onClick={() => setShowJoinPanel(true)}>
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
          syncedAnnouncements={syncedAnnouncements}
          availableExhibitions={availableExhibitions}
          unreadAnnouncementsCount={unreadAnnouncementsCount}
          onMarkAnnouncementsRead={onMarkAnnouncementsRead}
          onToggleAnnouncementRead={onToggleAnnouncementRead}
          onMarkAllAnnouncementsRead={onMarkAllAnnouncementsRead}
          notificationTarget={notificationTarget}
        />
      )}
      <Drawer
        open={supportOpen}
        onClose={onCloseSupport}
        title="Help & Support"
        ariaLabel="Help and Support"
        widthClass="w-[min(94vw,520px)]"
      >
        <SupportCenterPanel
          initialTicketId={supportTicket}
          eventId={supportRole==='organiser' ? (exhibitions.find(event=>event.id===new URLSearchParams(location.search).get('organiserEvent')) ?? exhibitions[0])?.id : undefined}
          role={supportRole}
          organisationName={activeOrgName}
          page={supportRole==='organiser' ? organiserTab : supportRole==='exhibitor' ? exhibitorTab : partnerTab}
          exhibitionName={supportRole === 'exhibitor' ? activeExhibitorWorkspace?.exhibitionName :
            supportRole==='organiser' ? (exhibitions.find(event=>event.id===new URLSearchParams(location.search).get('organiserEvent')) ?? exhibitions[0])?.name : undefined}
          workspaceId={supportRole === 'exhibitor' ? activeExhibitorWorkspace?.id : undefined}
          onClose={onCloseSupport}
        />
      </Drawer>
    </div>
  );
}
