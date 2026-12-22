import { FilterToolbar } from '@/components/FilterToolbar'
import {AmountInput} from '@/components/AmountInput'
import {trackSync} from './pendingSync'
import { ValidatedForm, FormField } from './ValidatedForm'
import {cleanName, cleanEmail, cleanPhone} from '@/utils/contact'
import {useDraft} from './useDraft'
import { MovingRow } from '@/components/motion/MovingRow'
import { CountUp } from '@/components/motion/CountUp'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDate, formatMoney, formatNumber, formatPlural } from '../utils/format';
import { useExportSource } from '../utils/viewExport';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CalendarClock,
  Download,
  FileSpreadsheet,
  Flame,
  Plus,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import { useAuth } from '../firebase/authContext';
import {
  bulkImportLeadsCsv,
  createManualLead,
  exportLeadsToCsv,
  LeadRating,
  LeadSource,
  updateWorkspaceLead,
  saveLeadNotes,
  WorkspaceLead,
} from '../firebase/phase4Service';
import {
  Button,
  CardHeader,
  EmptyState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
  ToolbarDropdown,
} from '../design-system/components/Primitives';

const SORT_OPTIONS = [
  { value: 'Newest', label: 'Newest first' },
  { value: 'Hot', label: 'Hot first' },
  { value: 'Value', label: 'Highest value' },
  { value: 'Follow-up', label: 'Follow-up due' },
] as const;

export function ExhibitorLeadsPanel({
  workspace,
  leads,
  onMutated,
  showStats = true,
  initialTarget,
}: {
  workspace: ExhibitorWorkspace;
  leads: WorkspaceLead[];
  onMutated: () => Promise<void>;
  showStats?: boolean;
  initialTarget?: { id: string | null; create: boolean } | null;
}) {
  const { user } = useAuth();
  const actor = user && { actorUid: user.uid, actorName: user.displayName || 'Workspace member' };
  const leadSearch = React.useRef<HTMLInputElement>(null);
  const addLeadButton = React.useRef<HTMLButtonElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<'All' | LeadRating>('All');
  const [sourceFilter, setSourceFilter] = useState<'All sources' | LeadSource>('All sources');
  const [sortBy, setSortBy] = useState<'Newest' | 'Hot' | 'Value' | 'Follow-up'>('Newest');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(initialTarget?.id ?? null);
  const [showAddForm, setShowAddForm] = useState(false);
  useEffect(() => {
    if (!initialTarget) return;
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById(initialTarget.create ? 'manual-lead-1' : 'lead-details');
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: initialTarget.create ? 'center' : 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialTarget]);
  const [showCsvForm, setShowCsvForm] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Manual lead state
  const leadDraft = useDraft('lead.'+workspace.ownerUid+'.'+workspace.id, {manName:'',manEmail:'',manCompany:'',manJobTitle:'',manPhone:'',manRating:'Warm' as LeadRating,manCategory:'Stand enquiry',manValue:'25000',manNotes:''})
  const [manName, setManName] = leadDraft.field('manName');
  const [manEmail, setManEmail] = leadDraft.field('manEmail');
  const [manCompany, setManCompany] = leadDraft.field('manCompany');
  const [manJobTitle, setManJobTitle] = leadDraft.field('manJobTitle');
  const [manPhone, setManPhone] = leadDraft.field('manPhone');
  const [manRating, setManRating] = leadDraft.field('manRating');
  const [manCategory, setManCategory] = leadDraft.field('manCategory');
  const [manValue, setManValue] = leadDraft.field('manValue');
  const [manNotes, setManNotes] = leadDraft.field('manNotes');
  const [savingLead, setSavingLead] = useState(false);

  // CSV bulk import state
  const [csvText, setCsvText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);

  // Detail qualification edit state
  const originalQualification = React.useRef<WorkspaceLead | null>(null);
  const [editRating, setEditRating] = useState<LeadRating>('Warm');
  const [editCategory, setEditCategory] = useState('');
  const [editValue, setEditValue] = useState('0');
  const [editAssignee, setEditAssignee] = useState('');
  const [editFollowUp, setEditFollowUp] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [updatingDetail, setUpdatingDetail] = useState(false);
  const [savedQualificationVersion, setSavedQualificationVersion] = useState(0);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matching = leads.filter((l) => {
      if (ratingFilter !== 'All' && l.rating !== ratingFilter) return false;
      if (sourceFilter !== 'All sources' && l.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        (l.interestCategory ?? '').toLowerCase().includes(q) ||
        (l.notes ?? '').toLowerCase().includes(q)
      );
    });

    const ratingRank: Record<string, number> = { Hot: 0, Warm: 1, Cold: 2 };
    return [...matching].sort((a, b) => {
      if (sortBy === 'Hot') {
        return (
          ratingRank[a.rating] - ratingRank[b.rating] ||
          (b.estimatedValue || 0) - (a.estimatedValue || 0)
        );
      }
      if (sortBy === 'Value') return (b.estimatedValue || 0) - (a.estimatedValue || 0);
      if (sortBy === 'Follow-up') {
        return (a.followUpDate || '9999-12-31').localeCompare(b.followUpDate || '9999-12-31');
      }
      return (b.captureDay || '').localeCompare(a.captureDay || '');
    });
  }, [leads, ratingFilter, sourceFilter, searchQuery, sortBy]);

  const selectedLead = useMemo(
    () =>
      filteredLeads.find((l) => l.id === selectedLeadId) ??
      leads.find((l) => l.id === selectedLeadId) ??
      null,
    [filteredLeads, leads, selectedLeadId]
  );

  useEffect(() => {
    if (selectedLead) {
      originalQualification.current = { ...selectedLead };
      setEditRating(selectedLead.rating);
      setEditCategory(selectedLead.interestCategory ?? '');
      setEditValue(String(selectedLead.estimatedValue ?? 0));
      setEditAssignee(selectedLead.assignedTo ?? '');
      setEditFollowUp(selectedLead.followUpDate ?? '');
      setEditNotes(selectedLead.notes ?? '');
    }
  }, [selectedLead?.id, savedQualificationVersion]);

  const showLeadDetails = selectedLead && filteredLeads.some((lead) => lead.id === selectedLead.id);
  const today = new Date().toISOString().slice(0, 10);
  const sortLabel = SORT_OPTIONS.find((option) => option.value === sortBy)?.label ?? 'Newest first';

  const stats = useMemo(() => {
    const hot = leads.filter((l) => l.rating === 'Hot');
    const warm = leads.filter((l) => l.rating === 'Warm');
    const cold = leads.filter((l) => l.rating === 'Cold');
    const pipeline = leads.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
    const today = new Date().toISOString().slice(0, 10);
    const scheduled = leads.filter((l) => !!l.followUpDate);
    const overdue = scheduled.filter((l) => (l.followUpDate ?? '') < today).length;
    const dueToday = scheduled.filter((l) => l.followUpDate === today).length;
    return {
      total: leads.length,
      hotCount: hot.length,
      warmCount: warm.length,
      coldCount: cold.length,
      pipeline,
      hotValue: hot.reduce((sum, l) => sum + (l.estimatedValue || 0), 0),
      qrCount: leads.filter((l) => l.source === 'Stand QR code').length,
      bookedCount: leads.filter((l) => l.source === 'Appointment booking').length,
      manualCount: leads.filter((l) => l.source === 'Manual entry').length,
      dueCount: overdue + dueToday,
      overdueCount: overdue,
      unscheduledCount: leads.length - scheduled.length,
    };
  }, [leads]);

  useExportSource(() => {
    const filters: string[] = [];
    if (searchQuery.trim()) filters.push(`Search: "${searchQuery.trim()}"`);
    if (ratingFilter !== 'All') filters.push(`Rating: ${ratingFilter}`);
    if (sourceFilter !== 'All sources') filters.push(`Source: ${sourceFilter}`);
    const scope = `${workspace.companyName} · Stand ${workspace.standNumber} · ${workspace.exhibitionName}`;
    return {
      title: `Stand Leads — ${workspace.companyName}`,
      subtitle: filters.length > 0 ? `${scope} (${filters.join(' · ')})` : scope,
      filename: `kapt-leads-${workspace.exhibitionName}`,
      summary: [
        { label: 'Matching leads', value: formatNumber(filteredLeads.length) },
        { label: 'Hot leads', value: formatNumber(filteredLeads.filter((l) => l.rating === 'Hot').length) },
        { label: 'Warm leads', value: formatNumber(filteredLeads.filter((l) => l.rating === 'Warm').length) },
        { label: 'Pipeline value', value: formatMoney(filteredLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0)) },
      ],
      columns: ['Full name', 'Company', 'Email', 'Job title', 'Source', 'Rating', 'Interest', 'Est. value', 'Follow-up date', 'Consent'],
      rows: filteredLeads.map((l) => [
        l.fullName,
        l.company,
        l.email,
        l.jobTitle ?? '',
        l.source,
        l.rating,
        l.interestCategory ?? '',
        l.estimatedValue ?? 0,
        l.followUpDate ?? '',
        l.consentGranted ? 'Granted' : 'No',
      ]),
    };
  }, 3);

  function clearLeadFilters() {
    setSearchQuery('');
    setRatingFilter('All');
    setSourceFilter('All sources');
    setSortBy('Newest');
    leadSearch.current?.focus();
  }

  function toggleAddLead() {
    setShowAddForm(!showAddForm);
    setShowCsvForm(false);
    requestAnimationFrame(() => {
      if (showAddForm) addLeadButton.current?.focus();
      else document.getElementById('manual-lead-1')?.focus();
    });
  }

  function checkLeadEmail(input: HTMLInputElement) {
    const email = cleanEmail(input.value).toLowerCase();
    const duplicate = leads.some(lead => lead.email.toLowerCase() === email);
    input.setCustomValidity(duplicate ? 'This email is already on your lead list. Open the existing lead or enter another email.' : '');
  }

  const handleCreateManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !cleanName(manName) || !cleanEmail(manEmail) || !manCompany.trim()) return;
    setErrorMsg('');
    setBannerMsg('');
    setSavingLead(true);
    try {
      const res = await createManualLead({
        workspace,
        actor,
        existingLeads: leads,
        fullName: cleanName(manName),
        email: cleanEmail(manEmail),
        company: manCompany.trim(),
        jobTitle: manJobTitle.trim(),
        phone: cleanPhone(manPhone),
        rating: manRating,
        interestCategory: manCategory.trim(),
        estimatedValue: Number(manValue) || 0,
        notes: manNotes.trim(),
      });
      if (res.status === 'duplicate') {
        setErrorMsg(`Duplicate detected: ${cleanEmail(manEmail).toLowerCase()} is already saved in this stand's lead list.`);
        return;
      }
      leadDraft.clear()
      setShowAddForm(false);
      notify.success('Lead saved', cleanName(manName));
      if (res.leadId) setSelectedLeadId(res.leadId);
      await onMutated();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSavingLead(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !csvText.trim()) return;
    setErrorMsg('');
    setBannerMsg('');
    setImportingCsv(true);
    try {
      const lines = csvText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      const parsed: {
        fullName: string;
        email: string;
        company: string;
        jobTitle?: string;
        rating?: LeadRating;
        estimatedValue?: number;
      }[] = [];

      for (const line of lines) {
        if (line.toLowerCase().startsWith('name,') || line.toLowerCase().startsWith('full name,')) {
          continue;
        }
        const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
        if (parts.length < 3) continue;
        const [fullName, email, company, jobTitle, ratingRaw, valueRaw] = parts;
        if (!email.includes('@')) continue;
        const rating: LeadRating =
          ratingRaw === 'Hot' || ratingRaw === 'Warm' || ratingRaw === 'Cold'
            ? ratingRaw
            : 'Warm';
        parsed.push({
          fullName,
          email,
          company,
          jobTitle: jobTitle || '',
          rating,
          estimatedValue: Number(valueRaw) || 0,
        });
      }

      if (parsed.length === 0) {
        setErrorMsg('No valid rows detected. Format: Name, Email, Company, Job Title, Rating, Estimated Value');
        return;
      }

      const result = await bulkImportLeadsCsv({
        workspace,
        actor,
        existingLeads: leads,
        rows: parsed,
      });
      setCsvText('');
      setShowCsvForm(false);
      setBannerMsg(
        `Imported ${formatPlural(result.imported, 'lead')}${
          result.duplicatesSkipped > 0
            ? ` (${formatPlural(result.duplicatesSkipped, 'duplicate email')} skipped)`
            : ''
        }.`
      );
      await onMutated();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setImportingCsv(false);
    }
  };

  const handleUpdateDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    const original = originalQualification.current;
    if (!actor || !selectedLead || original?.id !== selectedLead.id) return;
    const changes = {
      ...(editRating !== original.rating && {rating: editRating}),
      ...(editCategory !== (original.interestCategory ?? '') && {interestCategory: editCategory}),
      ...(Number(editValue) !== (original.estimatedValue ?? 0) && {estimatedValue: Number(editValue) || 0}),
      ...(editAssignee !== (original.assignedTo ?? '') && {assignedTo: editAssignee}),
      ...(editFollowUp !== (original.followUpDate ?? '') && {followUpDate: editFollowUp}),
    };
    const otherChanges = Object.keys(changes).length > 0;
    const notesChanged = editNotes !== (original.notes ?? '');
    if (!otherChanges && !notesChanged) return;
    if(!navigator.onLine && otherChanges){
      notify.error('Only notes can sync offline. Reconnect before saving other qualification changes.')
      return
    }
    setUpdatingDetail(true);
    setBannerMsg('');
    try {
      if(!otherChanges){
        await trackSync(saveLeadNotes(workspace.id, selectedLead.id, editNotes, actor));
      } else {
        await updateWorkspaceLead({
          workspaceId: workspace.id,
          leadId: selectedLead.id,
          actor,
          changes: { ...changes, ...(notesChanged && { notes: editNotes }) },
        });
      }
      setBannerMsg(`Updated qualification for ${selectedLead.fullName}.`);
      await onMutated();
      setSavedQualificationVersion(version => version + 1);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setUpdatingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI strip — same metric-card language as the dashboard */}
      {showStats && leads.length > 0 && (
        <div className="kapt-tiles kapt-metrics grid gap-4">
          <SurfaceCard className="kapt-featured" padding="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">Leads captured</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
              <CountUp>{formatNumber(stats.total)}</CountUp>
            </div>
            <div className="mt-1 text-sm text-subtle tabular-nums">
              {formatNumber(stats.qrCount)} QR · {formatNumber(stats.bookedCount)} booked · {formatNumber(stats.manualCount)} manual
            </div>
          </SurfaceCard>

          <SurfaceCard padding="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">Hot leads</span>
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${stats.hotCount > 0 ? 'bg-danger/10 text-danger' : 'bg-secondary text-muted-foreground'}`}>
                <Flame className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
              <CountUp>{formatNumber(stats.hotCount)}</CountUp>
            </div>
            <div className="mt-1 text-sm text-subtle tabular-nums">
              {stats.hotCount > 0 ? `${formatMoney(stats.hotValue)} hot pipeline` : 'No hot leads yet'}
            </div>
          </SurfaceCard>

          <SurfaceCard padding="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">Pipeline value</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground [overflow-wrap:anywhere]">
              {formatMoney(stats.pipeline)}
            </div>
            <div className="mt-1 text-sm text-subtle tabular-nums">
              {formatNumber(stats.warmCount)} warm · {formatNumber(stats.coldCount)} cold
            </div>
          </SurfaceCard>

          <SurfaceCard padding="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">Follow-ups due</span>
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${stats.overdueCount > 0 ? 'bg-danger/10 text-danger' : 'bg-secondary text-muted-foreground'}`}>
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className={`mt-2 font-display text-3xl font-semibold tabular-nums ${stats.overdueCount > 0 ? 'text-danger' : 'text-foreground'}`}>
              <CountUp>{formatNumber(stats.dueCount)}</CountUp>
            </div>
            <div className={`mt-1 text-sm tabular-nums ${stats.overdueCount > 0 ? 'text-danger' : 'text-subtle'}`}>
              {stats.overdueCount > 0
                ? `${formatNumber(stats.overdueCount)} overdue`
                : 'Nothing overdue'}{' · '}{formatNumber(stats.unscheduledCount)} unscheduled
            </div>
          </SurfaceCard>
        </div>
      )}

      {bannerMsg && (
        <div className="p-4 rounded-lg bg-success-soft text-success text-sm font-medium flex items-center justify-between">
          <span>{bannerMsg}</span>
          <UiButton variant="plain" size="custom" type="button" onClick={() => setBannerMsg('')} className="text-sm underline cursor-pointer">
            Dismiss
          </UiButton>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-lg bg-danger-soft text-danger text-sm font-medium flex items-center justify-between">
          <span>{errorMsg}</span>
          <UiButton variant="plain" size="custom" type="button" onClick={() => setErrorMsg('')} className="text-sm underline cursor-pointer">
            Dismiss
          </UiButton>
        </div>
      )}

      {/* Filter & Export Toolbar */}
      <SurfaceCard padding="p-4" className="space-y-4">
        <FilterToolbar dense label="Filters & tools"
          active={[ratingFilter !== 'All' && ratingFilter, sourceFilter !== 'All sources' && sourceFilter, sortBy !== 'Newest' && sortLabel]}
          reset={clearLeadFilters}
          primary={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-32">
                <Search className="w-3.5 h-3.5 text-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  ref={leadSearch}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contacts or companies..."
                  aria-label="Search leads"
                  className="h-9 pl-8 pr-4 w-full rounded-lg border border-border bg-background text-sm"
                />
              </div>
              {(leads.length > 0 || showAddForm) && (
                <Button ref={addLeadButton} variant="primary" size="sm"
                  data-create={showAddForm ? undefined : ""} aria-expanded={showAddForm} onClick={toggleAddLead}>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add lead
                </Button>
              )}
            </div>
          }>
            <SegmentedTabs
              value={ratingFilter}
              onChange={setRatingFilter}
              options={[
                { value: 'All', label: 'All' },
                { value: 'Hot', label: 'Hot' },
                { value: 'Warm', label: 'Warm' },
                { value: 'Cold', label: 'Cold' },
              ]}
            />

            <ToolbarDropdown
              label="Source filter"
              value={sourceFilter}
              onChange={(v) => setSourceFilter(v as 'All sources' | LeadSource)}
              options={[
                'All sources',
                'Stand QR code',
                'Appointment booking',
                'Manual entry',
                'CSV import',
                'Public exhibitor page',
              ]}
            />

            <ToolbarDropdown
              icon={<ArrowUpDown size={16} aria-hidden="true" />}
              label="Sort leads"
              value={sortLabel}
              onChange={(v) => {
                const match = SORT_OPTIONS.find((option) => option.label === v);
                if (match) setSortBy(match.value);
              }}
              options={SORT_OPTIONS.map((option) => option.label)}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={filteredLeads.length === 0}
              onClick={() => exportLeadsToCsv(filteredLeads, workspace.companyName)}
            >
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowCsvForm((v) => !v);
                setShowAddForm(false);
              }}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import
            </Button>
        </FilterToolbar>

        {showAddForm && (
          <ValidatedForm data-reveal="" onSubmit={handleCreateManualLead}
            onSubmitCapture={event => {
              const email = event.currentTarget.querySelector<HTMLInputElement>('#manual-lead-2');
              if (email) checkLeadEmail(email);
            }} className="pt-4 border-t border-secondary max-w-2xl grid grid-cols-1 gap-4">
            {leadDraft.notice()}
            <FormField label="Full name">
              <Input id="manual-lead-1" data-create="" autoComplete="name" maxLength={100}
              required
              minLength={2}
              value={manName}
              onChange={(e) => setManName(e.target.value)}
              placeholder="Full name"
              className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            </FormField>
            <FormField label="Work email">
              <Input id="manual-lead-2" autoComplete="email" maxLength={120}
              required
              type="email"
              value={manEmail}
              onBlur={event => checkLeadEmail(event.currentTarget)}
              onChange={event => {
                checkLeadEmail(event.currentTarget);
                setManEmail(event.target.value);
              }}
              placeholder="Work email"
              className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            </FormField>
            <FormField label="Company">
              <Input id="manual-lead-3" autoComplete="organization" maxLength={120}
              required
              value={manCompany}
              onChange={(e) => setManCompany(e.target.value)}
              placeholder="Company"
              className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            </FormField>
            <FormField label="Lead priority rating">
              <select id="manual-lead-4"
              aria-label="Lead priority rating"
              value={manRating}
              onChange={(e) => setManRating(e.target.value as LeadRating)}
              className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
            >
              <option value="Hot">Hot priority</option>
              <option value="Warm">Warm priority</option>
              <option value="Cold">Cold priority</option>
            </select>
            </FormField>

            <FormField label="Job title">
              <Input id="manual-lead-5" autoComplete="organization-title" maxLength={100}
              value={manJobTitle}
              onChange={(e) => setManJobTitle(e.target.value)}
              placeholder="Job title"
              className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            </FormField>
            <FormField label="Interest area">
              <Input id="manual-lead-6" maxLength={80}
              value={manCategory}
              onChange={(e) => setManCategory(e.target.value)}
              placeholder="Interest area"
              className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            </FormField>
            <FormField label="Estimated value (USD)">
              <AmountInput id="manual-lead-7"
              type="number"
              min={0} max={10000000}
              value={manValue}
              onChange={(e) => setManValue(e.target.value)}
              placeholder="Estimated value"
              className="min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
            />
            </FormField>
            <FormField label="Conversation notes" hint={manNotes.length + ' / 600 characters'}>
              <Textarea id="manual-lead-8" rows={3} maxLength={600}
              value={manNotes}
              onChange={(e) => setManNotes(e.target.value)}
              placeholder="Conversation notes..."
              className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            </FormField>
            <Button type="submit" variant="primary" size="sm" loading={savingLead} className="justify-self-end min-h-11">
              <UserPlus className="w-3.5 h-3.5" />
              {savingLead ? 'Saving...' : 'Save lead'}
            </Button>
          </ValidatedForm>
        )}

        {showCsvForm && (
          <form data-reveal="" onSubmit={handleImportCsv} className="pt-4 border-t border-secondary space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm text-muted-foreground">
                Paste CSV rows (<span className="font-mono">Name, Email, Company, Job Title, Rating, Value</span>). Duplicate emails are automatically skipped.
              </div>
              <UiButton variant="plain" size="custom"
                type="button"
                onClick={() =>
                  setCsvText(
                    'Claire Njoroge,claire@riftvalleylogistics.example.com,Rift Valley Logistics,Procurement Director,Hot,68000\nTariq Hassan,thassan@gulfhangars.example.com,Gulf Hangar Systems,Operations VP,Warm,42000'
                  )
                }
                className="text-sm font-medium text-brand hover:underline cursor-pointer"
              >
                Load sample CSV
              </UiButton>
            </div>
            <Textarea
              rows={3}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Jane Doe,jane@company.com,Acme Aviation,VP Procurement,Hot,85000"
              className="w-full p-4 rounded-lg border border-border bg-background font-mono text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowCsvForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={importingCsv}>
                {importingCsv ? 'Importing...' : 'Import contacts'}
              </Button>
            </div>
          </form>
        )}
      </SurfaceCard>

      {/* Main Split: Lead list + qualification editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <SurfaceCard className={filteredLeads.length ? "lg:col-span-7 space-y-4" : "lg:col-span-12 space-y-4"}>
          <CardHeader
            title="Lead pipeline"
            subtitle={`Showing ${formatNumber(filteredLeads.length)} of ${formatNumber(stats.total)} leads · private to ${workspace.companyName}.`}
          />

          {filteredLeads.length === 0 ? (
            <EmptyState
              icon={<UserPlus className="w-6 h-6" aria-hidden="true" />}
              title={leads.length ? 'No matching leads' : 'No leads captured yet'}
              description={leads.length
                ? 'Clear your search and filters to see the full lead list.'
                : 'Contacts appear here after a Stand QR capture, appointment booking, manual entry or import.'}
              action={leads.length ? (
                <Button variant="secondary" size="sm" onClick={clearLeadFilters}>Clear filters</Button>
              ) : !showAddForm && (
                <Button ref={addLeadButton} variant="primary" size="sm" data-create="" onClick={toggleAddLead}>Add lead</Button>
              )}
            />
          ) : (
            <div className="divide-y divide-border/60">
              {filteredLeads.map((lead) => {
                const active = selectedLead?.id === lead.id;
                const overdue = !!lead.followUpDate && lead.followUpDate < today;
                return (
                  <MovingRow as="UiButton" key={lead.id}>
                    <UiButton variant="plain" size="custom"
                      type="button"
                      aria-pressed={active}
                      disabled={updatingDetail}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className={`w-full py-4 px-4 -mx-4 rounded-xl border text-left flex items-center justify-between gap-4 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        active ? 'bg-secondary border-border' : 'border-transparent hover:bg-secondary/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground truncate">
                            {lead.fullName}
                          </span>
                          <SemanticStatus
                            tone={
                              lead.rating === 'Hot'
                                ? 'danger'
                                : lead.rating === 'Warm'
                                ? 'warning'
                                : 'neutral'
                            }
                            label={lead.rating}
                          />
                        </div>
                        <div className="text-sm text-muted-foreground truncate mt-1">
                          {lead.company}
                          {lead.jobTitle ? ` · ${lead.jobTitle}` : ''} · {lead.source}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-semibold text-foreground tabular-nums">
                          {formatMoney(lead.estimatedValue || 0)}
                        </div>
                        <div
                          className={`text-sm tabular-nums ${
                            overdue ? 'text-danger font-medium' : 'text-subtle'
                          }`}
                        >
                          {lead.followUpDate
                            ? `${overdue ? 'Overdue ·' : lead.followUpDate === today ? 'Due today ·' : 'Follow up'} ${formatDate(lead.followUpDate)}`
                            : `Captured ${formatDate(lead.captureDay)}`}
                        </div>
                      </div>
                    </UiButton>
                  </MovingRow>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        {filteredLeads.length > 0 && <SurfaceCard className="lg:col-span-5 space-y-4">
          {!selectedLead || !showLeadDetails ? (
            <EmptyState
              icon={<ShieldCheck className="w-6 h-6" aria-hidden="true" />}
              title="Select a lead"
              description="Choose a lead from the list to review contact details, consent, and next follow-up."
            />
          ) : (
            <form id="lead-details" data-reveal="" tabIndex={-1} onSubmit={handleUpdateDetail} className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Lead details</div>
                  <h3 className="mt-1 font-display text-xl font-semibold text-foreground break-words">
                    {selectedLead.fullName}
                  </h3>
                  <div className="text-sm text-muted-foreground break-words">
                    {selectedLead.company}
                    {selectedLead.jobTitle ? ` · ${selectedLead.jobTitle}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                  <SemanticStatus
                    tone={selectedLead.rating === 'Hot' ? 'danger' : selectedLead.rating === 'Warm' ? 'warning' : 'neutral'}
                    label={selectedLead.rating}
                  />
                  <SemanticStatus
                    tone={selectedLead.consentGranted ? 'success' : 'warning'}
                    label={selectedLead.consentGranted ? 'Consent recorded' : 'Consent pending'}
                  />
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedLeadId(null)}>
                    Close
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Contact
                </div>
                <div className="p-4 kapt-panel space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-mono text-foreground truncate">{selectedLead.email}</span>
                  </div>
                  {selectedLead.phone && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Phone</span>
                      <span className="font-mono text-foreground">{selectedLead.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Source</span>
                    <span className="font-medium text-foreground">{selectedLead.source}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">Consent scope</span>
                    <span className="inline-flex items-center gap-2 text-success font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Direct stand data share ({formatDate(selectedLead.captureDay)})
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Qualification
                </div>
                <div className="grid gap-4">
                  <div>
                    <label htmlFor="editRating" className="block text-sm font-medium text-foreground mb-1">
                      Rating
                    </label>
                    <select id="editRating" disabled={updatingDetail}
                      aria-label="Edit lead rating"
                      value={editRating}
                      onChange={(e) => setEditRating(e.target.value as LeadRating)}
                      className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                    >
                      <option value="Hot">Hot</option>
                      <option value="Warm">Warm</option>
                      <option value="Cold">Cold</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="editValue" className="block text-sm font-medium text-foreground mb-1">
                      Estimated deal value (USD)
                    </label>
                    <AmountInput id="editValue" disabled={updatingDetail}
                      type="number"
                      min={0} max={10000000}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="editCategory" className="block text-sm font-medium text-foreground mb-1">
                    Interest category
                  </label>
                  <Input id="editCategory" disabled={updatingDetail}
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Follow-up
                </div>
                <div className="grid gap-4">
                  <div>
                    <label htmlFor="editAssignee" className="block text-sm font-medium text-foreground mb-1">
                      Assigned owner
                    </label>
                    <Input id="editAssignee" disabled={updatingDetail}
                      value={editAssignee}
                      onChange={(e) => setEditAssignee(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="editFollowUp" className="block text-sm font-medium text-foreground mb-1">
                      Follow-up date
                    </label>
                    <Input id="editFollowUp" disabled={updatingDetail}
                      type="date"
                      value={editFollowUp}
                      onChange={(e) => setEditFollowUp(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Notes
                </div>
                <Textarea
                  rows={3}
                  aria-label="Lead notes" maxLength={600} readOnly={updatingDetail}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full p-2 rounded-lg border border-border bg-background text-sm"
                />
              </div>

              <Button type="submit" variant="primary" size="sm" loading={updatingDetail} className="w-full">
                <Save className="w-3.5 h-3.5" />
                {updatingDetail ? 'Saving qualification...' : 'Save qualification'}
              </Button>
            </form>
          )}
        </SurfaceCard>}
      </div>
    </div>
  );
}
