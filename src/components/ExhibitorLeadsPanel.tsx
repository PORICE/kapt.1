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
  Check,
  Crown,
  Download,
  FileSpreadsheet,
  Flame,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import { useAuth } from '../firebase/authContext';
import {
  bulkImportLeadsCsv,
  createManualLead,
  deleteWorkspaceLead,
  exportLeadsToCsv,
  LEAD_PRIORITY_TAGS,
  LEAD_TAG_COLORS,
  LeadPriorityTag,
  LeadRating,
  LeadSource,
  LeadTag,
  LeadTagColor,
  normalizeLeadPriorityTag,
  normalizeLeadTags,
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

type FollowUpFilter = 'All follow-ups' | 'Due & overdue' | 'Unscheduled' | 'Scheduled upcoming';
type PriorityFilter = 'All priorities' | 'VIP' | 'Any priority' | 'Decision Maker' | 'Key Account' | 'Urgent';

const EMPTY_LEAD_TAGS: LeadTag[] = [];

const TAG_COLOR_STYLES: Record<
  LeadTagColor,
  { label: string; chip: string; dot: string; swatch: string }
> = {
  amber: {
    label: 'Gold',
    chip: 'bg-amber-50 text-amber-900 border-amber-300',
    dot: 'bg-amber-500',
    swatch: 'bg-amber-500 text-amber-950',
  },
  rose: {
    label: 'Rose',
    chip: 'bg-rose-50 text-rose-900 border-rose-300',
    dot: 'bg-rose-500',
    swatch: 'bg-rose-500 text-white',
  },
  emerald: {
    label: 'Emerald',
    chip: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    dot: 'bg-emerald-500',
    swatch: 'bg-emerald-500 text-white',
  },
  sky: {
    label: 'Sky',
    chip: 'bg-sky-50 text-sky-900 border-sky-300',
    dot: 'bg-sky-500',
    swatch: 'bg-sky-500 text-white',
  },
  violet: {
    label: 'Violet',
    chip: 'bg-violet-50 text-violet-900 border-violet-300',
    dot: 'bg-violet-500',
    swatch: 'bg-violet-500 text-white',
  },
  slate: {
    label: 'Slate',
    chip: 'bg-slate-100 text-slate-800 border-slate-300',
    dot: 'bg-slate-500',
    swatch: 'bg-slate-500 text-white',
  },
};

const PRIORITY_TAG_STYLES: Record<
  Exclude<LeadPriorityTag, 'None'>,
  { chip: string }
> = {
  VIP: { chip: 'bg-amber-100 text-amber-950 border-amber-400 font-semibold' },
  Urgent: { chip: 'bg-rose-100 text-rose-900 border-rose-300 font-semibold' },
  'Decision Maker': { chip: 'bg-violet-50 text-violet-900 border-violet-300 font-medium' },
  'Key Account': { chip: 'bg-sky-50 text-sky-900 border-sky-300 font-medium' },
};

const PRESET_CUSTOM_TAGS: readonly LeadTag[] = [
  { label: 'VIP Buyer', color: 'amber' },
  { label: 'Ready to Buy', color: 'emerald' },
  { label: 'Enterprise', color: 'sky' },
  { label: 'Distributor', color: 'violet' },
  { label: 'Urgent Follow-up', color: 'rose' },
  { label: 'Media / Press', color: 'slate' },
];

function PriorityTagBadge({ tag }: { tag?: LeadPriorityTag }) {
  const normalized = normalizeLeadPriorityTag(tag);
  if (normalized === 'None') return null;
  const style = PRIORITY_TAG_STYLES[normalized];
  return (
    <span
      className={`inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs leading-none shrink-0 ${style.chip}`}
    >
      {normalized === 'VIP' && <Crown className="w-3 h-3" aria-hidden="true" />}
      {normalized === 'Urgent' && <Flame className="w-3 h-3" aria-hidden="true" />}
      {normalized === 'Decision Maker' && <Star className="w-3 h-3" aria-hidden="true" />}
      {normalized === 'Key Account' && <Tag className="w-3 h-3" aria-hidden="true" />}
      <span>{normalized}</span>
    </span>
  );
}

function LeadTagChip({
  tag,
  disabled = false,
  onCycleColor,
  onRemove,
}: {
  tag: LeadTag;
  disabled?: boolean;
  onCycleColor?: () => void;
  onRemove?: () => void;
}) {
  const style = TAG_COLOR_STYLES[tag.color] ?? TAG_COLOR_STYLES.slate;
  return (
    <span
      className={`inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs font-medium leading-none ${style.chip}`}
    >
      {onCycleColor ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onCycleColor}
          title="Change tag color"
          aria-label={`Cycle color for ${tag.label} (currently ${style.label})`}
          className={`w-2.5 h-2.5 rounded-full shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${style.dot}`}
        />
      ) : (
        <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      )}
      <span className="truncate max-w-40">{tag.label}</span>
      {onRemove && (
        <button
          type="button"
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Remove tag ${tag.label}`}
          className="inline-flex items-center justify-center rounded hover:opacity-75 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

function LeadTagEditor({
  idPrefix,
  priorityTag,
  onPriorityTagChange,
  tags,
  onTagsChange,
  disabled = false,
}: {
  idPrefix: string;
  priorityTag: LeadPriorityTag;
  onPriorityTagChange: (next: LeadPriorityTag) => void;
  tags: LeadTag[];
  onTagsChange: (next: LeadTag[]) => void;
  disabled?: boolean;
}) {
  const [draftLabel, setDraftLabel] = useState('');
  const [draftColor, setDraftColor] = useState<LeadTagColor>('amber');

  const commitDraftTag = () => {
    const clean = draftLabel.trim().slice(0, 32);
    if (!clean || tags.length >= 8) return;
    if (tags.some((t) => t.label.toLowerCase() === clean.toLowerCase())) {
      setDraftLabel('');
      return;
    }
    onTagsChange([...tags, { label: clean, color: draftColor }]);
    setDraftLabel('');
  };

  const togglePresetTag = (preset: LeadTag) => {
    const exists = tags.some((t) => t.label.toLowerCase() === preset.label.toLowerCase());
    if (exists) {
      const next = tags.filter((t) => t.label.toLowerCase() !== preset.label.toLowerCase());
      onTagsChange(next.length === 0 ? EMPTY_LEAD_TAGS : next);
      return;
    }
    if (tags.length >= 8) return;
    onTagsChange([...tags, preset]);
  };

  const cycleTagColor = (label: string) => {
    onTagsChange(
      tags.map((t) => {
        if (t.label !== label) return t;
        const idx = LEAD_TAG_COLORS.indexOf(t.color);
        const nextColor = LEAD_TAG_COLORS[(idx + 1) % LEAD_TAG_COLORS.length];
        return { ...t, color: nextColor };
      })
    );
  };

  const removeTag = (label: string) => {
    const next = tags.filter((t) => t.label !== label);
    onTagsChange(next.length === 0 ? EMPTY_LEAD_TAGS : next);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-foreground">Priority tag</span>
          <span className="text-xs text-subtle">Flag VIP &amp; high-value visitors</span>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Priority tag">
          {LEAD_PRIORITY_TAGS.map((option) => {
            const active = priorityTag === option;
            return (
              <Button
                key={option}
                type="button"
                size="sm"
                disabled={disabled}
                variant={active ? 'primary' : 'secondary'}
                onClick={() => onPriorityTagChange(option)}
              >
                {option === 'VIP' && <Crown className="w-3.5 h-3.5" aria-hidden="true" />}
                {option === 'None' ? 'Standard' : option}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={`${idPrefix}-custom-tag`} className="text-sm font-medium text-foreground">
            Color-coded custom tags
          </label>
          <span className="text-xs text-subtle tabular-nums">{tags.length}/8 tags</span>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {tags.map((tag) => (
              <LeadTagChip
                key={tag.label}
                tag={tag}
                disabled={disabled}
                onCycleColor={() => cycleTagColor(tag.label)}
                onRemove={() => removeTag(tag.label)}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2" role="group" aria-label="Tag color">
            {LEAD_TAG_COLORS.map((colorKey) => {
              const info = TAG_COLOR_STYLES[colorKey];
              const selected = draftColor === colorKey;
              return (
                <button
                  key={colorKey}
                  type="button"
                  disabled={disabled}
                  aria-label={`${info.label} tag color`}
                  aria-pressed={selected}
                  onClick={() => setDraftColor(colorKey)}
                  className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-transform duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    info.swatch
                  } ${selected ? 'ring-2 ring-foreground ring-offset-2 scale-105' : 'opacity-80 hover:opacity-100'}`}
                >
                  {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <Input
            id={`${idPrefix}-custom-tag`}
            value={draftLabel}
            disabled={disabled || tags.length >= 8}
            maxLength={32}
            onChange={(e) => setDraftLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitDraftTag();
              }
            }}
            placeholder={tags.length >= 8 ? 'Max 8 tags reached' : 'Add tag (e.g. Booth Demo)'}
            className="min-h-11 flex-1 basis-40 px-4 rounded-lg border border-border bg-background text-sm"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled || !draftLabel.trim() || tags.length >= 8}
            onClick={commitDraftTag}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add tag
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PRESET_CUSTOM_TAGS.map((preset) => {
            const active = tags.some((t) => t.label.toLowerCase() === preset.label.toLowerCase());
            const style = TAG_COLOR_STYLES[preset.color];
            return (
              <button
                key={preset.label}
                type="button"
                disabled={disabled || (!active && tags.length >= 8)}
                onClick={() => togglePresetTag(preset)}
                className={`inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? style.chip
                    : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
                <span>{preset.label}</span>
                {active && <Check className="w-3 h-3" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function offsetIsoDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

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
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All priorities');
  const [tagFilter, setTagFilter] = useState<string>('All tags');
  const [sourceFilter, setSourceFilter] = useState<'All sources' | LeadSource>('All sources');
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>('All follow-ups');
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
  const leadDraft = useDraft('lead.'+workspace.ownerUid+'.'+workspace.id, {manName:'',manEmail:'',manCompany:'',manJobTitle:'',manPhone:'',manRating:'Warm' as LeadRating,manPriority:'None' as LeadPriorityTag,manTags:EMPTY_LEAD_TAGS,manCategory:'Stand enquiry',manValue:'25000',manFollowUp:'',manNotes:''})
  const [manName, setManName] = leadDraft.field('manName');
  const [manEmail, setManEmail] = leadDraft.field('manEmail');
  const [manCompany, setManCompany] = leadDraft.field('manCompany');
  const [manJobTitle, setManJobTitle] = leadDraft.field('manJobTitle');
  const [manPhone, setManPhone] = leadDraft.field('manPhone');
  const [manRating, setManRating] = leadDraft.field('manRating');
  const [manPriority, setManPriority] = leadDraft.field('manPriority');
  const [manTags, setManTags] = leadDraft.field('manTags');
  const [manCategory, setManCategory] = leadDraft.field('manCategory');
  const [manValue, setManValue] = leadDraft.field('manValue');
  const [manFollowUp, setManFollowUp] = leadDraft.field('manFollowUp');
  const [manNotes, setManNotes] = leadDraft.field('manNotes');
  const [savingLead, setSavingLead] = useState(false);

  // CSV bulk import state
  const [csvText, setCsvText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);

  // Detail qualification edit state
  const originalQualification = React.useRef<WorkspaceLead | null>(null);
  const [editRating, setEditRating] = useState<LeadRating>('Warm');
  const [editPriorityTag, setEditPriorityTag] = useState<LeadPriorityTag>('None');
  const [editTags, setEditTags] = useState<LeadTag[]>(EMPTY_LEAD_TAGS);
  const [editCategory, setEditCategory] = useState('');
  const [editValue, setEditValue] = useState('0');
  const [editAssignee, setEditAssignee] = useState('');
  const [editFollowUp, setEditFollowUp] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [updatingDetail, setUpdatingDetail] = useState(false);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);
  const [confirmDeleteLeadId, setConfirmDeleteLeadId] = useState<string | null>(null);
  const [savedQualificationVersion, setSavedQualificationVersion] = useState(0);
  const today = new Date().toISOString().slice(0, 10);

  const availableTagLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const lead of leads) {
      for (const t of lead.tags ?? []) {
        const key = t.label.trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, t.label.trim());
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matching = leads.filter((l) => {
      if (ratingFilter !== 'All' && l.rating !== ratingFilter) return false;
      const pTag = normalizeLeadPriorityTag(l.priorityTag);
      if (priorityFilter === 'Any priority' && pTag === 'None') return false;
      if (priorityFilter !== 'All priorities' && priorityFilter !== 'Any priority' && pTag !== priorityFilter) {
        return false;
      }
      if (
        tagFilter !== 'All tags' &&
        !(l.tags ?? []).some((t) => t.label.toLowerCase() === tagFilter.toLowerCase())
      ) {
        return false;
      }
      if (sourceFilter !== 'All sources' && l.source !== sourceFilter) return false;
      if (followUpFilter === 'Due & overdue') {
        if (!l.followUpDate || l.followUpDate > today) return false;
      } else if (followUpFilter === 'Unscheduled') {
        if (l.followUpDate) return false;
      } else if (followUpFilter === 'Scheduled upcoming') {
        if (!l.followUpDate || l.followUpDate <= today) return false;
      }
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        (l.interestCategory ?? '').toLowerCase().includes(q) ||
        (l.notes ?? '').toLowerCase().includes(q) ||
        (pTag !== 'None' && pTag.toLowerCase().includes(q)) ||
        (l.tags ?? []).some((t) => t.label.toLowerCase().includes(q))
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
  }, [leads, ratingFilter, priorityFilter, tagFilter, sourceFilter, followUpFilter, searchQuery, sortBy, today]);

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
      setEditPriorityTag(normalizeLeadPriorityTag(selectedLead.priorityTag));
      setEditTags(normalizeLeadTags(selectedLead.tags));
      setEditCategory(selectedLead.interestCategory ?? '');
      setEditValue(String(selectedLead.estimatedValue ?? 0));
      setEditAssignee(selectedLead.assignedTo ?? '');
      setEditFollowUp(selectedLead.followUpDate ?? '');
      setEditNotes(selectedLead.notes ?? '');
      setConfirmDeleteLeadId(null);
    }
  }, [selectedLead?.id, savedQualificationVersion]);

  const showLeadDetails = selectedLead && filteredLeads.some((lead) => lead.id === selectedLead.id);
  const sortLabel = SORT_OPTIONS.find((option) => option.value === sortBy)?.label ?? 'Newest first';
  const isDetailDirty = Boolean(
    selectedLead &&
      (editRating !== selectedLead.rating ||
        editPriorityTag !== normalizeLeadPriorityTag(selectedLead.priorityTag) ||
        JSON.stringify(normalizeLeadTags(editTags)) !== JSON.stringify(normalizeLeadTags(selectedLead.tags)) ||
        editCategory !== (selectedLead.interestCategory ?? '') ||
        Number(editValue || 0) !== (selectedLead.estimatedValue ?? 0) ||
        editAssignee !== (selectedLead.assignedTo ?? '') ||
        editFollowUp !== (selectedLead.followUpDate ?? '') ||
        editNotes !== (selectedLead.notes ?? ''))
  );

  const stats = useMemo(() => {
    const hot = leads.filter((l) => l.rating === 'Hot');
    const warm = leads.filter((l) => l.rating === 'Warm');
    const cold = leads.filter((l) => l.rating === 'Cold');
    const pipeline = leads.reduce((sum, l) => sum + (l.estimatedValue || 0), 0);
    const today = new Date().toISOString().slice(0, 10);
    const scheduled = leads.filter((l) => !!l.followUpDate);
    const overdue = scheduled.filter((l) => (l.followUpDate ?? '') < today).length;
    const dueToday = scheduled.filter((l) => l.followUpDate === today).length;
    const vipCount = leads.filter((l) => normalizeLeadPriorityTag(l.priorityTag) === 'VIP').length;
    return {
      total: leads.length,
      hotCount: hot.length,
      warmCount: warm.length,
      coldCount: cold.length,
      vipCount,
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
    if (priorityFilter !== 'All priorities') filters.push(`Priority: ${priorityFilter}`);
    if (tagFilter !== 'All tags') filters.push(`Tag: ${tagFilter}`);
    if (sourceFilter !== 'All sources') filters.push(`Source: ${sourceFilter}`);
    const scope = `${workspace.companyName} · Stand ${workspace.standNumber} · ${workspace.exhibitionName}`;
    return {
      title: `Stand Leads — ${workspace.companyName}`,
      subtitle: filters.length > 0 ? `${scope} (${filters.join(' · ')})` : scope,
      filename: `kapt-leads-${workspace.exhibitionName}`,
      summary: [
        { label: 'Matching leads', value: formatNumber(filteredLeads.length) },
        { label: 'VIP visitors', value: formatNumber(filteredLeads.filter((l) => normalizeLeadPriorityTag(l.priorityTag) === 'VIP').length) },
        { label: 'Hot leads', value: formatNumber(filteredLeads.filter((l) => l.rating === 'Hot').length) },
        { label: 'Pipeline value', value: formatMoney(filteredLeads.reduce((s, l) => s + (l.estimatedValue || 0), 0)) },
      ],
      columns: ['Full name', 'Company', 'Email', 'Job title', 'Source', 'Rating', 'Priority tag', 'Custom tags', 'Interest', 'Est. value', 'Follow-up date', 'Consent'],
      rows: filteredLeads.map((l) => [
        l.fullName,
        l.company,
        l.email,
        l.jobTitle ?? '',
        l.source,
        l.rating,
        normalizeLeadPriorityTag(l.priorityTag) === 'None' ? '' : normalizeLeadPriorityTag(l.priorityTag),
        (l.tags ?? []).map((t) => t.label).join(', '),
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
    setPriorityFilter('All priorities');
    setTagFilter('All tags');
    setSourceFilter('All sources');
    setFollowUpFilter('All follow-ups');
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
        priorityTag: manPriority,
        tags: manTags,
        interestCategory: manCategory.trim(),
        estimatedValue: Number(manValue) || 0,
        assignedTo: actor.actorName,
        followUpDate: manFollowUp,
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
        priorityTag?: LeadPriorityTag;
        estimatedValue?: number;
      }[] = [];

      for (const line of lines) {
        if (line.toLowerCase().startsWith('name,') || line.toLowerCase().startsWith('full name,')) {
          continue;
        }
        const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
        if (parts.length < 3) continue;
        const [fullName, email, company, jobTitle, ratingRaw, valueRaw, priorityRaw] = parts;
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
          priorityTag: normalizeLeadPriorityTag(priorityRaw),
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
    const normalizedEditTags = normalizeLeadTags(editTags);
    const normalizedOrigTags = normalizeLeadTags(original.tags);
    const normalizedOrigPriority = normalizeLeadPriorityTag(original.priorityTag);
    const changes = {
      ...(editRating !== original.rating && { rating: editRating }),
      ...(editPriorityTag !== normalizedOrigPriority && { priorityTag: editPriorityTag }),
      ...(JSON.stringify(normalizedEditTags) !== JSON.stringify(normalizedOrigTags) && {
        tags: normalizedEditTags,
      }),
      ...(editCategory !== (original.interestCategory ?? '') && { interestCategory: editCategory }),
      ...(Number(editValue) !== (original.estimatedValue ?? 0) && { estimatedValue: Number(editValue) || 0 }),
      ...(editAssignee !== (original.assignedTo ?? '') && { assignedTo: editAssignee }),
      ...(editFollowUp !== (original.followUpDate ?? '') && { followUpDate: editFollowUp }),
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

  const handleMarkFollowUpDone = async () => {
    if (!actor || !selectedLead || updatingDetail) return;
    if (!navigator.onLine) {
      notify.error('Reconnect before logging a completed follow-up.');
      return;
    }
    const nextFollowUp = offsetIsoDate(7);
    const stamp = formatDate(today);
    const logLine = `[Followed up ${stamp}]`;
    const mergedNotes = [editNotes.trim(), logLine].filter(Boolean).join('\n').slice(0, 600);
    setUpdatingDetail(true);
    try {
      await updateWorkspaceLead({
        workspaceId: workspace.id,
        leadId: selectedLead.id,
        actor,
        changes: {
          followUpDate: nextFollowUp,
          notes: mergedNotes,
          ...(editRating !== selectedLead.rating ? { rating: editRating } : {}),
        },
      });
      setEditFollowUp(nextFollowUp);
      setEditNotes(mergedNotes);
      notify.success('Follow-up logged', `Next check-in scheduled for ${formatDate(nextFollowUp)}.`);
      await onMutated();
      setSavedQualificationVersion(version => version + 1);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setUpdatingDetail(false);
    }
  };

  const handleDeleteLead = async (lead: WorkspaceLead) => {
    if (!actor || deletingLeadId) return;
    setDeletingLeadId(lead.id);
    try {
      await deleteWorkspaceLead({
        workspaceId: workspace.id,
        leadId: lead.id,
        actor,
      });
      setConfirmDeleteLeadId(null);
      if (selectedLeadId === lead.id) setSelectedLeadId(null);
      notify.success('Lead removed', lead.fullName);
      await onMutated();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setDeletingLeadId(null);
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
              {stats.hotCount > 0 ? `${formatMoney(stats.hotValue)} hot` : 'No hot leads yet'}
              {stats.vipCount > 0 ? ` · ${formatNumber(stats.vipCount)} VIP` : ''}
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
          active={[
            ratingFilter !== 'All' && ratingFilter,
            priorityFilter !== 'All priorities' && priorityFilter,
            tagFilter !== 'All tags' && `Tag: ${tagFilter}`,
            sourceFilter !== 'All sources' && sourceFilter,
            followUpFilter !== 'All follow-ups' && followUpFilter,
            sortBy !== 'Newest' && sortLabel,
          ]}
          reset={clearLeadFilters}
          primary={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-32">
                <Search className="w-3.5 h-3.5 text-subtle absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <Input
                  ref={leadSearch}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contacts, companies, or tags..."
                  aria-label="Search leads"
                  className="h-9 pl-8 pr-8 w-full rounded-lg border border-border bg-background text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear lead search"
                    onClick={() => {
                      setSearchQuery('');
                      leadSearch.current?.focus();
                    }}
                    className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <Button
                type="button"
                variant={priorityFilter === 'VIP' ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={priorityFilter === 'VIP'}
                onClick={() =>
                  setPriorityFilter((prev) => (prev === 'VIP' ? 'All priorities' : 'VIP'))
                }
              >
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                VIP{stats.vipCount > 0 ? ` (${formatNumber(stats.vipCount)})` : ''}
              </Button>
              {(leads.length > 0 || showAddForm) && (
                <Button ref={addLeadButton} variant="primary" size="sm"
                  data-create={showAddForm ? undefined : ""} aria-expanded={showAddForm} onClick={toggleAddLead}>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  {showAddForm ? 'Close' : 'Add lead'}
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
              icon={<Crown size={16} aria-hidden="true" />}
              label="Priority filter"
              value={priorityFilter}
              onChange={(v) => setPriorityFilter(v as PriorityFilter)}
              options={[
                'All priorities',
                'VIP',
                'Any priority',
                'Decision Maker',
                'Key Account',
                'Urgent',
              ]}
            />

            {(availableTagLabels.length > 0 || tagFilter !== 'All tags') && (
              <ToolbarDropdown
                icon={<Tag size={16} aria-hidden="true" />}
                label="Custom tag filter"
                value={tagFilter}
                onChange={setTagFilter}
                options={['All tags', ...availableTagLabels]}
              />
            )}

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
              icon={<CalendarClock size={16} aria-hidden="true" />}
              label="Follow-up filter"
              value={followUpFilter}
              onChange={(v) => setFollowUpFilter(v as FollowUpFilter)}
              options={[
                'All follow-ups',
                'Due & overdue',
                'Unscheduled',
                'Scheduled upcoming',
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
            <FormField label="Next follow-up date (optional)">
              <div className="space-y-2">
                <Input
                  id="manual-lead-follow-up"
                  type="date"
                  value={manFollowUp}
                  onChange={(e) => setManFollowUp(e.target.value)}
                  className="min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                />
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: 'Today', value: offsetIsoDate(0) },
                    { label: 'Tomorrow', value: offsetIsoDate(1) },
                    { label: '+3 days', value: offsetIsoDate(3) },
                    { label: 'Next week', value: offsetIsoDate(7) },
                  ].map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      variant={manFollowUp === preset.value ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setManFollowUp(preset.value)}
                    >
                      {preset.label}
                    </Button>
                  ))}
                  {manFollowUp && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setManFollowUp('')}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            </FormField>
            <div className="p-4 rounded-xl border border-border bg-secondary/40">
              <LeadTagEditor
                idPrefix="manual-lead"
                priorityTag={manPriority}
                onPriorityTagChange={setManPriority}
                tags={manTags}
                onTagsChange={setManTags}
                disabled={savingLead}
              />
            </div>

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
                : 'Capture visitors at your stand manually, import a CSV list, or wait for Stand QR check-ins.'}
              action={leads.length ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={clearLeadFilters}>Clear filters</Button>
                  <Button ref={addLeadButton} variant="primary" size="sm" onClick={toggleAddLead}>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add lead
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {!showAddForm && (
                    <Button ref={addLeadButton} variant="primary" size="sm" data-create="" onClick={toggleAddLead}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add lead
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setShowCsvForm(true);
                      setShowAddForm(false);
                    }}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    Import CSV
                  </Button>
                </div>
              )}
            />
          ) : (
            <div className="divide-y divide-border/60">
              {filteredLeads.map((lead) => {
                const active = selectedLead?.id === lead.id;
                const overdue = !!lead.followUpDate && lead.followUpDate < today;
                const leadTags = lead.tags ?? [];
                const visibleTags = leadTags.slice(0, 3);
                const extraTags = leadTags.length - visibleTags.length;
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
                        <div className="flex flex-wrap items-center gap-2">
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
                          <PriorityTagBadge tag={lead.priorityTag} />
                        </div>
                        <div className="text-sm text-muted-foreground truncate mt-1">
                          {lead.company}
                          {lead.jobTitle ? ` · ${lead.jobTitle}` : ''} · {lead.source}
                        </div>
                        {visibleTags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            {visibleTags.map((tag) => (
                              <LeadTagChip key={tag.label} tag={tag} />
                            ))}
                            {extraTags > 0 && (
                              <span className="text-xs font-medium text-subtle">
                                +{extraTags} more
                              </span>
                            )}
                          </div>
                        )}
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
                  <PriorityTagBadge tag={editPriorityTag} />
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
                  VIP segmentation &amp; tags
                </div>
                <div className="p-4 kapt-panel">
                  <LeadTagEditor
                    idPrefix="edit-lead"
                    priorityTag={editPriorityTag}
                    onPriorityTagChange={setEditPriorityTag}
                    tags={editTags}
                    onTagsChange={setEditTags}
                    disabled={updatingDetail}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Follow-up
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={updatingDetail}
                    onClick={() => void handleMarkFollowUpDone()}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Mark followed up
                  </Button>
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

                  <div className="space-y-2">
                    <label htmlFor="editFollowUp" className="block text-sm font-medium text-foreground mb-1">
                      Follow-up date
                    </label>
                    <Input id="editFollowUp" disabled={updatingDetail}
                      type="date"
                      value={editFollowUp}
                      onChange={(e) => setEditFollowUp(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background font-mono text-sm"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {[
                        { label: 'Today', value: offsetIsoDate(0) },
                        { label: 'Tomorrow', value: offsetIsoDate(1) },
                        { label: '+3 days', value: offsetIsoDate(3) },
                        { label: 'Next week', value: offsetIsoDate(7) },
                      ].map((preset) => (
                        <Button
                          key={preset.label}
                          type="button"
                          variant={editFollowUp === preset.value ? 'primary' : 'secondary'}
                          size="sm"
                          disabled={updatingDetail}
                          onClick={() => setEditFollowUp(preset.value)}
                        >
                          {preset.label}
                        </Button>
                      ))}
                      {editFollowUp && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={updatingDetail}
                          onClick={() => setEditFollowUp('')}
                        >
                          Clear
                        </Button>
                      )}
                    </div>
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

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="primary" size="sm" loading={updatingDetail} disabled={!isDetailDirty || updatingDetail} className="flex-1">
                  <Save className="w-3.5 h-3.5" />
                  {updatingDetail ? 'Saving qualification...' : 'Save qualification'}
                </Button>
                {isDetailDirty && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={updatingDetail}
                    onClick={() => {
                      setEditRating(selectedLead.rating);
                      setEditPriorityTag(normalizeLeadPriorityTag(selectedLead.priorityTag));
                      setEditTags(normalizeLeadTags(selectedLead.tags));
                      setEditCategory(selectedLead.interestCategory ?? '');
                      setEditValue(String(selectedLead.estimatedValue ?? 0));
                      setEditAssignee(selectedLead.assignedTo ?? '');
                      setEditFollowUp(selectedLead.followUpDate ?? '');
                      setEditNotes(selectedLead.notes ?? '');
                    }}
                  >
                    Discard
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={updatingDetail || Boolean(deletingLeadId)}
                  aria-label={`Delete lead ${selectedLead.fullName}`}
                  onClick={() =>
                    setConfirmDeleteLeadId(
                      confirmDeleteLeadId === selectedLead.id ? null : selectedLead.id
                    )
                  }
                >
                  <Trash2 className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
                  Delete
                </Button>
              </div>

              {confirmDeleteLeadId === selectedLead.id && (
                <div
                  role="alert"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3"
                >
                  <span className="text-sm font-medium text-danger">
                    Remove {selectedLead.fullName} from your stand pipeline? This cannot be undone.
                  </span>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={Boolean(deletingLeadId)}
                      onClick={() => setConfirmDeleteLeadId(null)}
                    >
                      Keep lead
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      loading={deletingLeadId === selectedLead.id}
                      onClick={() => void handleDeleteLead(selectedLead)}
                    >
                      Remove lead
                    </Button>
                  </div>
                </div>
              )}
            </form>
          )}
        </SurfaceCard>}
      </div>
    </div>
  );
}
