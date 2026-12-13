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
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Total leads</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{stats.total}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1">
            Isolated to Stand {workspace.standNumber || 'TBD'}
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Hot leads</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatNumber(stats.hotCount)}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1 tabular-nums">
            {formatMoney(stats.hotValue)} priority value
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Stand QR & bookings</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatNumber(stats.qrOrBookingCount)}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1">
            {formatNumber(stats.qrCount)} QR · {formatNumber(stats.bookedCount)} booked
          </div>
        </SurfaceCard>

        <SurfaceCard padding="p-4">
          <div className="text-[12px] text-[#525866]">Est. Pipeline</div>
          <div className="font-display text-[28px] font-semibold tabular-nums text-[#111315] mt-2">
            <CountUp>{formatMoney(stats.pipeline)}</CountUp>
          </div>
          <div className="text-[12px] text-[#5B6270] mt-1">
            100% private to {workspace.companyName}
          </div>
        </SurfaceCard>
      </div>

      {/* Bento Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7">
          <DotMatrixActivityChart
            title="Lead capture mix"
            heroValue={`${formatNumber(stats.total)}`}
            comparisonText={`${formatNumber(stats.qrOrBookingCount)} captured directly on floor`}
            peakLabel={`${formatNumber(stats.hotCount)} Hot · ${formatNumber(stats.warmCount)} Warm`}
            columns={dotColumns}
            accent="emerald"
          />
        </div>

        <div className="lg:col-span-5">
          <HatchedBreakdownCard
            title="Qualification pipeline"
            heroAmount={formatMoney(stats.pipeline)}
            deltaLabel={`${formatNumber(stats.total)} qualified contacts`}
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

      {bannerMsg && (
        <div className="p-4 rounded-[12px] bg-[#DCFCE7] text-[#15803D] text-[13px] font-medium flex items-center justify-between">
          <span>{bannerMsg}</span>
          <UiButton variant="plain" size="custom" type="button" onClick={() => setBannerMsg('')} className="text-[12px] underline cursor-pointer">
            Dismiss
          </UiButton>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-[12px] bg-[#FEE2E2] text-[#DC2626] text-[13px] font-medium flex items-center justify-between">
          <span>{errorMsg}</span>
          <UiButton variant="plain" size="custom" type="button" onClick={() => setErrorMsg('')} className="text-[12px] underline cursor-pointer">
            Dismiss
          </UiButton>
        </div>
      )}

      {/* Filter & Export Toolbar */}
      <SurfaceCard padding="p-4" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5B6270] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contacts or companies..."
                aria-label="Search leads"
                className="h-9 pl-6 pr-4 w-64 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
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
              disabled={leads.length === 0}
              onClick={() => exportLeadsToCsv(filteredLeads.length ? filteredLeads : leads, workspace.companyName)}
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
          <form data-reveal="" onSubmit={handleCreateManualLead} className="pt-4 border-t border-[#F2F4F7] grid grid-cols-1 sm:grid-cols-12 gap-2">
            {leadDraft.notice()}
            <Input
              required
              minLength={2}
              value={manName}
              onChange={(e) => setManName(e.target.value)}
              placeholder="Full name"
              className="sm:col-span-3 h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
            />
            <Input
              required
              type="email"
              value={manEmail}
              onChange={(e) => setManEmail(e.target.value)}
              placeholder="Work email"
              className="sm:col-span-3 h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
            />
            <Input
              required
              value={manCompany}
              onChange={(e) => setManCompany(e.target.value)}
              placeholder="Company"
              className="sm:col-span-3 h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
            />
            <select
              value={manRating}
              onChange={(e) => setManRating(e.target.value as LeadRating)}
              className="sm:col-span-3 h-9 px-2 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
            >
              <option value="Hot">Hot priority</option>
              <option value="Warm">Warm priority</option>
              <option value="Cold">Cold priority</option>
            </select>

            <Input
              value={manJobTitle}
              onChange={(e) => setManJobTitle(e.target.value)}
              placeholder="Job title"
              className="sm:col-span-3 h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
            />
            <Input
              value={manCategory}
              onChange={(e) => setManCategory(e.target.value)}
              placeholder="Interest area"
              className="sm:col-span-3 h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
            />
            <Input
              type="number"
              min={0}
              value={manValue}
              onChange={(e) => setManValue(e.target.value)}
              placeholder="Est. value ($)"
              className="sm:col-span-2 h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[13px]"
            />
            <Input
              value={manNotes}
              onChange={(e) => setManNotes(e.target.value)}
              placeholder="Conversation notes..."
              className="sm:col-span-2 h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
            />
            <Button type="submit" variant="primary" size="sm" loading={savingLead} className="sm:col-span-2">
              <UserPlus className="w-3.5 h-3.5" />
              {savingLead ? 'Saving...' : 'Save lead'}
            </Button>
          </form>
        )}

        {showCsvForm && (
          <form data-reveal="" onSubmit={handleImportCsv} className="pt-4 border-t border-[#F2F4F7] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12px] text-[#525866]">
                Paste CSV rows (<span className="font-mono">Name, Email, Company, Job Title, Rating, Value</span>). Duplicate emails are automatically skipped.
              </div>
              <UiButton variant="plain" size="custom"
                type="button"
                onClick={() =>
                  setCsvText(
                    'Claire Njoroge,claire@riftvalleylogistics.example.com,Rift Valley Logistics,Procurement Director,Hot,68000\nTariq Hassan,thassan@gulfhangars.example.com,Gulf Hangar Systems,Operations VP,Warm,42000'
                  )
                }
                className="text-[12px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Load sample CSV
              </UiButton>
            </div>
            <Textarea
              rows={3}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Jane Doe,jane@company.com,Acme Aviation,VP Procurement,Hot,85000"
              className="w-full p-4 rounded-[12px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[12px]"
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
            <div className="py-6 text-center text-[13px] text-[#525866]">
              No leads match your current filter. Share your Stand QR or add a lead above.
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {filteredLeads.map((lead) => {
                const active = selectedLead?.id === lead.id;
                return (
                  <MovingRow as="UiButton" key={lead.id}>
                    <UiButton variant="plain" size="custom"
                      type="button"
                      onClick={() => setSelectedLeadId(lead.id)}
                      className={`w-full py-4 px-4 -mx-4 rounded-[12px] text-left flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        active ? 'bg-[#F6F7F9]' : 'hover:bg-[#F9FAFB]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#111315] truncate">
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
                        <div className="text-[12px] text-[#525866] truncate mt-1">
                          {lead.company}
                          {lead.jobTitle ? ` · ${lead.jobTitle}` : ''} · {lead.source}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-[13px] font-semibold text-[#111315] tabular-nums">
                          {formatMoney(lead.estimatedValue || 0)}
                        </div>
                        <div className="font-mono text-[12px] text-[#5B6270] tabular-nums">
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
            <div className="py-6 text-center text-[13px] text-[#525866]">
              {leads.length ? 'Choose a lead to review consent and qualification.' : 'Add a lead or import a CSV to start tracking follow-up.'}
            </div>
          ) : (
            <form onSubmit={handleUpdateDetail} className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-[18px] font-semibold text-[#111315]">
                    {selectedLead.fullName}
                  </h3>
                  <div className="text-[13px] text-[#525866]">
                    {selectedLead.company}
                    {selectedLead.jobTitle ? ` · ${selectedLead.jobTitle}` : ''}
                  </div>
                </div>
                <SemanticStatus
                  tone={selectedLead.consentGranted ? 'success' : 'warning'}
                  label={selectedLead.consentGranted ? 'Consent recorded' : 'Pending'}
                />
              </div>

              <div className="p-4 rounded-[12px] bg-[#F6F7F9] space-y-2 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#525866]">Email</span>
                  <span className="font-mono text-[#111315]">{selectedLead.email}</span>
                </div>
                {selectedLead.phone && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#525866]">Phone</span>
                    <span className="font-mono text-[#111315]">{selectedLead.phone}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#525866]">Source</span>
                  <span className="font-medium text-[#111315]">{selectedLead.source}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#525866]">Consent scope</span>
                  <span className="inline-flex items-center gap-2 text-[#15803D] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Direct stand data share ({formatDate(selectedLead.captureDay)})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Rating
                  </label>
                  <select
                    value={editRating}
                    onChange={(e) => setEditRating(e.target.value as LeadRating)}
                    className="w-full h-9 px-2 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
                  >
                    <option value="Hot">Hot</option>
                    <option value="Warm">Warm</option>
                    <option value="Cold">Cold</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Est. deal value ($)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[13px] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Interest category
                  </label>
                  <Input
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#525866] mb-1">
                    Assigned owner
                  </label>
                  <Input
                    value={editAssignee}
                    onChange={(e) => setEditAssignee(e.target.value)}
                    className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1">
                  Follow-up date
                </label>
                <Input
                  type="date"
                  value={editFollowUp}
                  onChange={(e) => setEditFollowUp(e.target.value)}
                  className="w-full h-9 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#525866] mb-1">
                  Qualification notes
                </label>
                <Textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full p-2 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px]"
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
