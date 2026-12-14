import {cleanName, cleanEmail, cleanPhone} from '@/utils/contact'
import {useDraft} from './useDraft'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { formatDate, formatMoney, formatNumber, formatPlural } from '../utils/format';
import { useExportSource } from '../utils/viewExport';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import {
  bulkImportLeadsCsv,
  createManualLead,
  exportLeadsToCsv,
  LeadRating,
  LeadSource,
  updateWorkspaceLead,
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
import {
  DotMatrixActivityChart,
  HatchedBreakdownCard,
} from '../design-system/components/DataViz';

export function ExhibitorLeadsPanel({
  workspace,
  leads,
  onMutated,
}: {
  workspace: ExhibitorWorkspace;
  leads: WorkspaceLead[];
  onMutated: () => Promise<void>;
}) {
  // All React hooks strictly at top before any return
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<'All' | LeadRating>('All');
  const [sourceFilter, setSourceFilter] = useState<'All sources' | LeadSource>('All sources');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(leads[0]?.id ?? null);
  const [showAddForm, setShowAddForm] = useState(false);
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
  const [editRating, setEditRating] = useState<LeadRating>('Warm');
  const [editCategory, setEditCategory] = useState('');
  const [editValue, setEditValue] = useState('0');
  const [editAssignee, setEditAssignee] = useState('');
  const [editFollowUp, setEditFollowUp] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [updatingDetail, setUpdatingDetail] = useState(false);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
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
  }, [leads, ratingFilter, sourceFilter, searchQuery]);

  const selectedLead = useMemo(
    () =>
      filteredLeads.find((l) => l.id === selectedLeadId) ??
      leads.find((l) => l.id === selectedLeadId) ??
      filteredLeads[0] ??
      null,
    [filteredLeads, leads, selectedLeadId]
  );

  useEffect(() => {
    if (selectedLead) {
      setEditRating(selectedLead.rating);
      setEditCategory(selectedLead.interestCategory ?? '');
      setEditValue(String(selectedLead.estimatedValue ?? 0));
      setEditAssignee(selectedLead.assignedTo ?? '');
      setEditFollowUp(selectedLead.followUpDate ?? '');
      setEditNotes(selectedLead.notes ?? '');
    }
  }, [selectedLead?.id]);

  const stats = useMemo(() => {
    const hot = leads.filter((l) => l.rating === 'Hot');
    const warm = leads.filter((l) => l.rating === 'Warm');
    const cold = leads.filter((l) => l.rating === 'Cold');
    const qrOrBooking = leads.filter(
      (l) => l.source === 'Stand QR code' || l.source === 'Appointment booking'
    );
    const pipeline = leads.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
    const hotValue = hot.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
    const warmValue = warm.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
    const coldValue = cold.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
    return {
      total: leads.length,
      hotCount: hot.length,
      warmCount: warm.length,
      coldCount: cold.length,
      qrOrBookingCount: qrOrBooking.length,
      pipeline,
      hotValue,
      warmValue,
      coldValue,
      qrCount: leads.filter((l) => l.source === 'Stand QR code').length,
      bookedCount: leads.filter((l) => l.source === 'Appointment booking').length,
      manualCount: leads.filter((l) => l.source === 'Manual entry').length,
      csvCount: leads.filter((l) => l.source === 'CSV import').length,
    };
  }, [leads]);

  const dotColumns = useMemo(() => {
    const buckets = [
      { label: 'QR', count: stats.qrCount },
      { label: 'Booked', count: stats.bookedCount },
      { label: 'Manual', count: stats.manualCount },
      { label: 'CSV', count: stats.csvCount },
      { label: 'Hot', count: stats.hotCount },
      { label: 'Warm', count: stats.warmCount },
      { label: 'Cold', count: stats.coldCount },
    ];
    const maxCount = Math.max(...buckets.map((b) => b.count), 1);
    const peakCount = Math.max(...buckets.map((b) => b.count));
    return buckets.map((b) => ({
      label: b.label,
      count: b.count,
      dots: b.count === 0 ? 1 : Math.max(1, Math.min(6, Math.round((b.count / maxCount) * 6))),
      isPeak: b.count > 0 && b.count === peakCount,
    }));
  }, [stats]);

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

  const handleCreateManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanName(manName) || !cleanEmail(manEmail) || !manCompany.trim()) return;
    setErrorMsg('');
    setBannerMsg('');
    setSavingLead(true);
    try {
      const res = await createManualLead({
        workspace,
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
      setBannerMsg('Lead saved and verified with consent metadata.');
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
    if (!csvText.trim()) return;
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
    if (!selectedLead) return;
    setUpdatingDetail(true);
    setBannerMsg('');
    try {
      await updateWorkspaceLead({
        workspaceId: workspace.id,
        leadId: selectedLead.id,
        rating: editRating,
        interestCategory: editCategory,
        estimatedValue: Number(editValue) || 0,
        assignedTo: editAssignee,
        followUpDate: editFollowUp,
        notes: editNotes,
      });
      setBannerMsg(`Updated qualification for ${selectedLead.fullName}.`);
      await onMutated();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setUpdatingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Consolidated Analytics (hidden when zero leads recorded) */}
      {leads.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7">
            <DotMatrixActivityChart
              title="Lead capture mix"
              heroValue={`${formatNumber(stats.total)}`}
              comparisonText={`${formatNumber(stats.qrOrBookingCount)} floor (${formatNumber(stats.qrCount)} QR · ${formatNumber(stats.bookedCount)} booked)`}
              peakLabel={`${formatNumber(stats.hotCount)} Hot · ${formatNumber(stats.warmCount)} Warm · ${formatNumber(stats.coldCount)} Cold`}
              columns={dotColumns}
              accent="emerald"
            />
          </div>

          <div className="lg:col-span-5">
            <HatchedBreakdownCard
              title="Qualification pipeline"
              heroAmount={formatMoney(stats.pipeline)}
              deltaLabel={`${formatNumber(stats.total)} contacts · Stand ${workspace.standNumber || 'TBD'}`}
              rows={[
                {
                  label: `Hot (${formatNumber(stats.hotCount)})`,
                  amountLabel: formatMoney(stats.hotValue),
                  percent: stats.pipeline ? (stats.hotValue / stats.pipeline) * 100 : 0,
                  hatchClass: 'kapt-hatch-rose',
                },
                {
                  label: `Warm (${formatNumber(stats.warmCount)})`,
                  amountLabel: formatMoney(stats.warmValue),
                  percent: stats.pipeline ? (stats.warmValue / stats.pipeline) * 100 : 0,
                  hatchClass: 'kapt-hatch-amber',
                },
                {
                  label: `Cold (${formatNumber(stats.coldCount)})`,
                  amountLabel: formatMoney(stats.coldValue),
                  percent: stats.pipeline ? (stats.coldValue / stats.pipeline) * 100 : 0,
                  hatchClass: 'kapt-hatch-cobalt',
                },
              ]}
            />
          </div>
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
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="w-3.5 h-3.5 text-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contacts or companies..."
                aria-label="Search leads"
                className="h-9 pl-6 pr-4 w-full sm:w-64 rounded-lg border border-border bg-background text-sm"
              />
            </div>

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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={filteredLeads.length === 0}
              onClick={() => exportLeadsToCsv(filteredLeads, workspace.companyName)}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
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
              Import CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setShowAddForm((v) => !v);
                setShowCsvForm(false);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add lead
            </Button>
          </div>
        </div>

        {showAddForm && (
          <form data-reveal="" onSubmit={handleCreateManualLead} className="pt-4 border-t border-secondary grid grid-cols-1 sm:grid-cols-12 gap-2">
            {leadDraft.notice()}
            <Input
              required
              minLength={2}
              value={manName}
              onChange={(e) => setManName(e.target.value)}
              placeholder="Full name"
              className="sm:col-span-3 min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            <Input
              required
              type="email"
              value={manEmail}
              onChange={(e) => setManEmail(e.target.value)}
              placeholder="Work email"
              className="sm:col-span-3 min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            <Input
              required
              value={manCompany}
              onChange={(e) => setManCompany(e.target.value)}
              placeholder="Company"
              className="sm:col-span-3 min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            <select
              aria-label="Lead priority rating"
              value={manRating}
              onChange={(e) => setManRating(e.target.value as LeadRating)}
              className="sm:col-span-3 min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
            >
              <option value="Hot">Hot priority</option>
              <option value="Warm">Warm priority</option>
              <option value="Cold">Cold priority</option>
            </select>

            <Input
              value={manJobTitle}
              onChange={(e) => setManJobTitle(e.target.value)}
              placeholder="Job title"
              className="sm:col-span-3 min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            <Input
              value={manCategory}
              onChange={(e) => setManCategory(e.target.value)}
              placeholder="Interest area"
              className="sm:col-span-3 min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            <Input
              type="number"
              min={0}
              value={manValue}
              onChange={(e) => setManValue(e.target.value)}
              placeholder="Est. value ($)"
              className="sm:col-span-2 min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
            />
            <Input
              value={manNotes}
              onChange={(e) => setManNotes(e.target.value)}
              placeholder="Conversation notes..."
              className="sm:col-span-2 min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
            />
            <Button type="submit" variant="primary" size="sm" loading={savingLead} className="sm:col-span-2 min-h-11">
              <UserPlus className="w-3.5 h-3.5" />
              {savingLead ? 'Saving...' : 'Save lead'}
            </Button>
          </form>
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

      {/* Main Split: Lead Table + Qualification Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <SurfaceCard className="lg:col-span-7 space-y-4">
          <CardHeader
            title={`Captured leads (${formatNumber(filteredLeads.length)})`}
            subtitle="Private company CRM queue. Neither the organiser nor other exhibitors can view these records."
          />

          {filteredLeads.length === 0 ? (
            <EmptyState
              icon={<UserPlus className="w-6 h-6" aria-hidden="true" />}
              title="No matching leads"
              description="No leads match your current filter. Share your Stand QR or add a lead above."
            />
          ) : (
            <div className="divide-y divide-border/60">
              {filteredLeads.map((lead) => {
                const active = selectedLead?.id === lead.id;
                return (
                  <MovingRow as="UiButton" key={lead.id}>
                    <UiButton variant="plain" size="custom"
                      type="button"
                      aria-pressed={active}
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
                        <div className="font-mono text-sm text-subtle tabular-nums">
                          {formatDate(lead.captureDay)}
                        </div>
                      </div>
                    </UiButton>
                  </MovingRow>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-5 space-y-4">
          {!selectedLead ? (
            <EmptyState
              icon={<ShieldCheck className="w-6 h-6" aria-hidden="true" />}
              title={leads.length ? 'Select a lead' : 'No leads captured yet'}
              description={leads.length ? 'Choose a lead to review consent and qualification.' : 'Add a lead or import a CSV to start tracking follow-up.'}
            />
          ) : (
            <form onSubmit={handleUpdateDetail} className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-semibold text-foreground">
                    {selectedLead.fullName}
                  </h3>
                  <div className="text-sm text-muted-foreground">
                    {selectedLead.company}
                    {selectedLead.jobTitle ? ` · ${selectedLead.jobTitle}` : ''}
                  </div>
                </div>
                <SemanticStatus
                  tone={selectedLead.consentGranted ? 'success' : 'warning'}
                  label={selectedLead.consentGranted ? 'Consent recorded' : 'Pending'}
                />
              </div>

              <div className="p-4 kapt-panel space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-mono text-foreground">{selectedLead.email}</span>
                </div>
                {selectedLead.phone && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Phone</span>
                    <span className="font-mono text-foreground">{selectedLead.phone}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Source</span>
                  <span className="font-medium text-foreground">{selectedLead.source}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Consent scope</span>
                  <span className="inline-flex items-center gap-2 text-success font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Direct stand data share ({formatDate(selectedLead.captureDay)})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">
                    Rating
                  </label>
                  <select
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
                  <label className="block text-sm font-medium text-muted-foreground mb-1">
                    Est. deal value ($)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">
                    Interest category
                  </label>
                  <Input
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">
                    Assigned owner
                  </label>
                  <Input
                    value={editAssignee}
                    onChange={(e) => setEditAssignee(e.target.value)}
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Follow-up date
                </label>
                <Input
                  type="date"
                  value={editFollowUp}
                  onChange={(e) => setEditFollowUp(e.target.value)}
                  className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Qualification notes
                </label>
                <Textarea
                  rows={3}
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
        </SurfaceCard>
      </div>
    </div>
  );
}
