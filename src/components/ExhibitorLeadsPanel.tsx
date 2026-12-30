import { FilterToolbar } from '@/components/FilterToolbar'
import { tenantSlug } from '../tenant/tenantProfile'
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
import { LeadSectorAnalyticsWidget } from './LeadSectorAnalyticsWidget';
import { LeadConversionFunnelWidget } from './LeadConversionFunnelWidget';
import { ExhibitorLeadsKanban } from './ExhibitorLeadsKanban';
import { SalesPicker } from './SalesPicker';
import { dashboardDesign } from '../design-system/rollout';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Download,
  FileSpreadsheet,
  Flame,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Star,
  StickyNote,
  Tag,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from './ui/sheet';
import {
  buildMailtoHref,
  getLeadEmailTemplate,
  LEAD_FOLLOW_UP_EMAIL_TEMPLATES,
  LeadFollowUpEmailTemplateId,
  renderLeadEmailTemplate,
} from '../utils/leadEmailTemplates';
import { ExhibitorWorkspace } from '../firebase/kaptService';
import { useAuth } from '../firebase/authContext';
import {
  Appointment,
  bulkImportLeadsCsv,
  createManualLead,
  deleteWorkspaceLead,
  exportLeadsToCsv,
  LEAD_BOOTH_INTEREST_PRESETS,
  LEAD_BUYER_TAG_PRESETS,
  LEAD_PRIORITY_TAGS,
  LEAD_SECTOR_TAG_PRESETS,
  LEAD_TAG_COLORS,
  LeadPriorityTag,
  LeadRating,
  LeadSource,
  LeadTag,
  LeadTagColor,
  mergeLeadTags,
  normalizeLeadPriorityTag,
  normalizeLeadTags,
  removeLeadTagByLabel,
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

const QUICK_TAKEAWAY_PRESETS: readonly string[] = [
  'Requested pricing quote',
  'Needs live demo',
  'Sent brochure & specs',
  'Looping in decision maker',
  'Budget approved',
  'Follow up post-show',
];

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

type TagGroupKey = 'sector' | 'interest' | 'buyer';

const TAG_PRESET_GROUPS: readonly { key: TagGroupKey; label: string; tags: readonly LeadTag[] }[] = [
  { key: 'sector', label: 'Industry sector', tags: LEAD_SECTOR_TAG_PRESETS },
  { key: 'interest', label: 'Booth interest', tags: LEAD_BOOTH_INTEREST_PRESETS },
  { key: 'buyer', label: 'Buyer & status', tags: LEAD_BUYER_TAG_PRESETS },
];

const SECTOR_LABEL_SET = new Set(LEAD_SECTOR_TAG_PRESETS.map((t) => t.label.toLowerCase()));
const INTEREST_LABEL_SET = new Set(LEAD_BOOTH_INTEREST_PRESETS.map((t) => t.label.toLowerCase()));

function PriorityTagBadge({ tag }: { tag?: LeadPriorityTag }) {
  const normalized = normalizeLeadPriorityTag(tag);
  if (normalized === 'None') return null;
  const style = PRIORITY_TAG_STYLES[normalized];
  return (
    <span
      key={normalized}
      className={`kapt-badge-in inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs leading-none shrink-0 ${style.chip}`}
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
      className={`kapt-badge-in inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs font-medium leading-none transition-colors duration-150 ${style.chip}`}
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
  const [activeGroup, setActiveGroup] = useState<TagGroupKey>('sector');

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

        <div className="space-y-2">
          <SegmentedTabs
            value={activeGroup}
            onChange={(next) => setActiveGroup(next as TagGroupKey)}
            options={TAG_PRESET_GROUPS.map((group) => ({
              value: group.key,
              label: group.label,
            }))}
          />
          <div className="flex flex-wrap items-center gap-2">
            {(TAG_PRESET_GROUPS.find((g) => g.key === activeGroup)?.tags ?? LEAD_SECTOR_TAG_PRESETS).map((preset) => {
              const active = tags.some((t) => t.label.toLowerCase() === preset.label.toLowerCase());
              const style = TAG_COLOR_STYLES[preset.color];
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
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
  owners = [],
  leads,
  appointments = [],
  onMutated,
  showStats = true,
  initialTarget,
}: {
  workspace: ExhibitorWorkspace;
  owners?: string[];
  leads: WorkspaceLead[];
  appointments?: Appointment[];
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
  const [selectedTagFilters, setSelectedTagFilters] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<'any' | 'all'>('any');
  const [showTagFilterPanel, setShowTagFilterPanel] = useState(false);
  const [tagFilterQuery, setTagFilterQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'All sources' | LeadSource>('All sources');
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>('All follow-ups');
  const [sortBy, setSortBy] = useState<'Newest' | 'Hot' | 'Value' | 'Follow-up'>('Newest');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(initialTarget?.id ?? null);
  const [pipelineView, setPipelineView] = useState<'list' | 'kanban'>('list');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [bulkActionTab, setBulkActionTab] = useState<'status' | 'tags'>('status');
  const [bulkStatusRating, setBulkStatusRating] = useState<'' | LeadRating>('');
  const [bulkStatusPriority, setBulkStatusPriority] = useState<'' | LeadPriorityTag>('');
  const [bulkStatusFollowUpMode, setBulkStatusFollowUpMode] = useState<'keep' | 'date' | 'clear'>('keep');
  const [bulkStatusFollowUpDate, setBulkStatusFollowUpDate] = useState('');
  const [bulkStatusAssignee, setBulkStatusAssignee] = useState('');
  const [confirmBulkStatus, setConfirmBulkStatus] = useState(false);
  const [bulkStatusBusy, setBulkStatusBusy] = useState(false);
  const [bulkTagSelection, setBulkTagSelection] = useState<LeadTag[]>([]);
  const [bulkTagGroup, setBulkTagGroup] = useState<TagGroupKey>('sector');
  const [bulkDraftLabel, setBulkDraftLabel] = useState('');
  const [bulkDraftColor, setBulkDraftColor] = useState<LeadTagColor>('sky');
  const [bulkTagBusy, setBulkTagBusy] = useState(false);
  const [confirmBulkRemoveTag, setConfirmBulkRemoveTag] = useState<string | null>(null);
  const [quickNoteLeadId, setQuickNoteLeadId] = useState<string | null>(null);
  const [quickNoteMode, setQuickNoteMode] = useState<'append' | 'replace'>('append');
  const [quickNoteDraft, setQuickNoteDraft] = useState('');
  const [quickNoteFullDraft, setQuickNoteFullDraft] = useState('');
  const [quickNoteFollowUp, setQuickNoteFollowUp] = useState('');
  const [quickNoteBusy, setQuickNoteBusy] = useState(false);
  const [confirmDiscardQuickNote, setConfirmDiscardQuickNote] = useState(false);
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

  // Post-scan follow-up email template state inside lead capture form
  const [showEmailTemplateComposer, setShowEmailTemplateComposer] = useState(true);
  const [emailTemplateId, setEmailTemplateId] = useState<LeadFollowUpEmailTemplateId>('thank-you');
  const [emailSubjectOverride, setEmailSubjectOverride] = useState<string | null>(null);
  const [emailBodyOverride, setEmailBodyOverride] = useState<string | null>(null);
  const [attachEmailTemplateNote, setAttachEmailTemplateNote] = useState(true);
  const [copiedEmailTemplate, setCopiedEmailTemplate] = useState(false);
  const [lastCapturedLeadEmail, setLastCapturedLeadEmail] = useState<{
    fullName: string;
    email: string;
    company: string;
    templateLabel: string;
    subject: string;
    body: string;
  } | null>(null);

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
  const [triagingLeadId, setTriagingLeadId] = useState<string | null>(null);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);
  const [confirmDeleteLeadId, setConfirmDeleteLeadId] = useState<string | null>(null);
  const [confirmDiscardDirty, setConfirmDiscardDirty] = useState(false);
  const [pendingLeadSwitchId, setPendingLeadSwitchId] = useState<string | null>(null);
  const [copiedContactField, setCopiedContactField] = useState<'email' | 'phone' | null>(null);
  const [savedQualificationVersion, setSavedQualificationVersion] = useState(0);
  const today = new Date().toISOString().slice(0, 10);

  const tagCatalog = useMemo(() => {
    const countByKey = new Map<string, number>();
    const metaByKey = new Map<string, LeadTag>();
    for (const preset of [...LEAD_SECTOR_TAG_PRESETS, ...LEAD_BOOTH_INTEREST_PRESETS, ...LEAD_BUYER_TAG_PRESETS]) {
      const key = preset.label.toLowerCase();
      metaByKey.set(key, preset);
      countByKey.set(key, 0);
    }
    for (const lead of leads) {
      const seenOnLead = new Set<string>();
      for (const t of lead.tags ?? []) {
        const clean = t.label.trim();
        const key = clean.toLowerCase();
        if (!key || seenOnLead.has(key)) continue;
        seenOnLead.add(key);
        if (!metaByKey.has(key)) {
          metaByKey.set(key, { label: clean, color: t.color });
        }
        countByKey.set(key, (countByKey.get(key) ?? 0) + 1);
      }
    }
    const q = tagFilterQuery.trim().toLowerCase();
    const matches = (tag: LeadTag) => !q || tag.label.toLowerCase().includes(q);
    const sector = LEAD_SECTOR_TAG_PRESETS.filter(matches).map((t) => ({
      ...t,
      count: countByKey.get(t.label.toLowerCase()) ?? 0,
    }));
    const interest = LEAD_BOOTH_INTEREST_PRESETS.filter(matches).map((t) => ({
      ...t,
      count: countByKey.get(t.label.toLowerCase()) ?? 0,
    }));
    const other: (LeadTag & { count: number })[] = [];
    for (const [key, tag] of metaByKey.entries()) {
      if (SECTOR_LABEL_SET.has(key) || INTEREST_LABEL_SET.has(key)) continue;
      if (!matches(tag)) continue;
      other.push({ ...tag, count: countByKey.get(key) ?? 0 });
    }
    other.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { sector, interest, other, countByKey, metaByKey };
  }, [leads, tagFilterQuery]);

  const toggleTagFilter = (label: string) => {
    const key = label.trim().toLowerCase();
    setSelectedTagFilters((prev) =>
      prev.some((item) => item.toLowerCase() === key)
        ? prev.filter((item) => item.toLowerCase() !== key)
        : [...prev, label.trim()]
    );
  };

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeFilterKeys = selectedTagFilters.map((label) => label.toLowerCase());
    const matching = leads.filter((l) => {
      if (ratingFilter !== 'All' && l.rating !== ratingFilter) return false;
      const pTag = normalizeLeadPriorityTag(l.priorityTag);
      if (priorityFilter === 'Any priority' && pTag === 'None') return false;
      if (priorityFilter !== 'All priorities' && priorityFilter !== 'Any priority' && pTag !== priorityFilter) {
        return false;
      }
      if (activeFilterKeys.length > 0) {
        const leadKeys = new Set((l.tags ?? []).map((t) => t.label.trim().toLowerCase()));
        const matchesTags =
          tagMatchMode === 'all'
            ? activeFilterKeys.every((key) => leadKeys.has(key))
            : activeFilterKeys.some((key) => leadKeys.has(key));
        if (!matchesTags) return false;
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
  }, [leads, ratingFilter, priorityFilter, selectedTagFilters, tagMatchMode, sourceFilter, followUpFilter, searchQuery, sortBy, today]);

  const selectedBulkLeads = useMemo(
    () => leads.filter((l) => selectedLeadIds.includes(l.id)),
    [leads, selectedLeadIds]
  );

  const selectedBulkSummary = useMemo(() => {
    let hot = 0;
    let warm = 0;
    let cold = 0;
    let vip = 0;
    let overdue = 0;
    for (const lead of selectedBulkLeads) {
      if (lead.rating === 'Hot') hot += 1;
      else if (lead.rating === 'Warm') warm += 1;
      else cold += 1;
      if (normalizeLeadPriorityTag(lead.priorityTag) === 'VIP') vip += 1;
      if (lead.followUpDate && lead.followUpDate < today) overdue += 1;
    }
    return { hot, warm, cold, vip, overdue };
  }, [selectedBulkLeads, today]);

  const bulkStatusPreview = useMemo(() => {
    const items: string[] = [];
    if (bulkStatusRating) items.push(`Rating → ${bulkStatusRating}`);
    if (bulkStatusPriority) items.push(`Priority → ${bulkStatusPriority}`);
    if (bulkStatusFollowUpMode === 'clear') items.push('Follow-up → Cleared');
    else if (bulkStatusFollowUpMode === 'date' && bulkStatusFollowUpDate) {
      items.push(`Follow-up → ${formatDate(bulkStatusFollowUpDate)}`);
    }
    const cleanAssignee = bulkStatusAssignee.trim();
    if (cleanAssignee) items.push(`Owner → ${cleanAssignee}`);

    let affectedCount = 0;
    for (const lead of selectedBulkLeads) {
      const ratingDiff = Boolean(bulkStatusRating && lead.rating !== bulkStatusRating);
      const priorityDiff = Boolean(
        bulkStatusPriority &&
          normalizeLeadPriorityTag(lead.priorityTag) !== bulkStatusPriority
      );
      const followUpDiff =
        (bulkStatusFollowUpMode === 'clear' && Boolean(lead.followUpDate)) ||
        (bulkStatusFollowUpMode === 'date' &&
          Boolean(bulkStatusFollowUpDate) &&
          (lead.followUpDate ?? '') !== bulkStatusFollowUpDate);
      const assigneeDiff = Boolean(
        cleanAssignee && (lead.assignedTo ?? '').trim() !== cleanAssignee
      );
      if (ratingDiff || priorityDiff || followUpDiff || assigneeDiff) {
        affectedCount += 1;
      }
    }
    return {
      items,
      hasSelection: items.length > 0,
      affectedCount,
    };
  }, [
    bulkStatusRating,
    bulkStatusPriority,
    bulkStatusFollowUpMode,
    bulkStatusFollowUpDate,
    bulkStatusAssignee,
    selectedBulkLeads,
  ]);

  const tagsOnSelectedBulkLeads = useMemo(() => {
    const map = new Map<string, LeadTag & { count: number }>();
    for (const lead of selectedBulkLeads) {
      for (const t of lead.tags ?? []) {
        const key = t.label.toLowerCase();
        const prev = map.get(key);
        if (prev) prev.count += 1;
        else map.set(key, { ...t, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [selectedBulkLeads]);

  const selectedLead = useMemo(
    () =>
      filteredLeads.find((l) => l.id === selectedLeadId) ??
      leads.find((l) => l.id === selectedLeadId) ??
      null,
    [filteredLeads, leads, selectedLeadId]
  );

  const quickNoteLead = useMemo(
    () => (quickNoteLeadId ? leads.find((l) => l.id === quickNoteLeadId) ?? null : null),
    [leads, quickNoteLeadId]
  );

  const quickNoteExisting = (quickNoteLead?.notes ?? '').trim();
  const quickNoteCombinedPreview = useMemo(() => {
    if (!quickNoteLead) return '';
    if (quickNoteMode === 'replace') return quickNoteFullDraft.trim().slice(0, 600);
    const addition = quickNoteDraft.trim();
    if (!addition) return quickNoteExisting;
    const stamped = `[${formatDate(today)}] ${addition}`;
    return [quickNoteExisting, stamped].filter(Boolean).join('\n').slice(0, 600);
  }, [quickNoteLead, quickNoteMode, quickNoteFullDraft, quickNoteDraft, quickNoteExisting, today]);

  const isQuickNoteDirty = useMemo(() => {
    if (!quickNoteLead) return false;
    const noteChanged =
      quickNoteMode === 'append'
        ? quickNoteDraft.trim().length > 0
        : quickNoteFullDraft.trim() !== quickNoteExisting;
    const followUpChanged = quickNoteFollowUp !== (quickNoteLead.followUpDate ?? '');
    return noteChanged || followUpChanged;
  }, [quickNoteLead, quickNoteMode, quickNoteDraft, quickNoteFullDraft, quickNoteExisting, quickNoteFollowUp]);

  const openQuickNoteDrawer = (lead: WorkspaceLead) => {
    setQuickNoteLeadId(lead.id);
    setQuickNoteMode('append');
    setQuickNoteDraft('');
    setQuickNoteFullDraft(lead.notes ?? '');
    setQuickNoteFollowUp(lead.followUpDate ?? '');
    setConfirmDiscardQuickNote(false);
  };

  const requestCloseQuickNoteDrawer = () => {
    if (quickNoteBusy) return;
    if (isQuickNoteDirty && !confirmDiscardQuickNote) {
      setConfirmDiscardQuickNote(true);
      return;
    }
    setQuickNoteLeadId(null);
    setQuickNoteDraft('');
    setConfirmDiscardQuickNote(false);
  };

  const handleAppendTakeawayPreset = (preset: string) => {
    if (quickNoteMode === 'append') {
      setQuickNoteDraft((prev) => {
        const trimmed = prev.trim();
        if (!trimmed) return preset;
        if (trimmed.toLowerCase().includes(preset.toLowerCase())) return prev;
        return `${trimmed}. ${preset}`;
      });
    } else {
      setQuickNoteFullDraft((prev) => {
        const trimmed = prev.trim();
        const stamped = `[${formatDate(today)}] ${preset}`;
        if (trimmed.toLowerCase().includes(preset.toLowerCase())) return prev;
        return [trimmed, stamped].filter(Boolean).join('\n').slice(0, 600);
      });
    }
    setConfirmDiscardQuickNote(false);
  };

  const handleSaveQuickNote = async () => {
    if (!actor || !quickNoteLead || quickNoteBusy) return;
    if (!navigator.onLine) {
      notify.error('Reconnect before saving lead notes or reminders.');
      return;
    }
    const nextNotes = quickNoteCombinedPreview;
    const noteChanged = nextNotes !== quickNoteExisting;
    const followUpChanged = quickNoteFollowUp !== (quickNoteLead.followUpDate ?? '');
    if (!noteChanged && !followUpChanged) {
      setQuickNoteLeadId(null);
      return;
    }
    setQuickNoteBusy(true);
    try {
      if (noteChanged && !followUpChanged) {
        await saveLeadNotes(workspace.id, quickNoteLead.id, nextNotes, actor);
      } else {
        await updateWorkspaceLead({
          workspaceId: workspace.id,
          leadId: quickNoteLead.id,
          actor,
          ownerUid: workspace.ownerUid,
          changes: {
            ...(noteChanged ? { notes: nextNotes } : {}),
            ...(followUpChanged ? { followUpDate: quickNoteFollowUp } : {}),
          },
        });
      }
      if (selectedLead?.id === quickNoteLead.id) {
        if (noteChanged) setEditNotes(nextNotes);
        if (followUpChanged) setEditFollowUp(quickNoteFollowUp);
      }
      await onMutated();
      setSavedQualificationVersion((v) => v + 1);
      notify.success(
        'Quick note saved',
        followUpChanged && quickNoteFollowUp
          ? `${quickNoteLead.fullName} · reminder set for ${formatDate(quickNoteFollowUp)}.`
          : `${quickNoteLead.fullName} · conversation takeaway logged.`
      );
      setQuickNoteLeadId(null);
      setQuickNoteDraft('');
      setConfirmDiscardQuickNote(false);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setQuickNoteBusy(false);
    }
  };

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
      setConfirmDiscardDirty(false);
      setPendingLeadSwitchId(null);
      setCopiedContactField(null);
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
    if (selectedTagFilters.length > 0) {
      filters.push(`Tags (${tagMatchMode}): ${selectedTagFilters.join(', ')}`);
    }
    if (sourceFilter !== 'All sources') filters.push(`Source: ${sourceFilter}`);
    const scope = `${workspace.companyName} · Stand ${workspace.standNumber} · ${workspace.exhibitionName}`;
    return {
      title: `Stand Leads — ${workspace.companyName}`,
      subtitle: filters.length > 0 ? `${scope} (${filters.join(' · ')})` : scope,
      filename: `${tenantSlug()}-leads-${workspace.exhibitionName}`,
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
    setSelectedTagFilters([]);
    setTagMatchMode('any');
    setTagFilterQuery('');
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

  const renderedEmailTemplate = useMemo(
    () =>
      renderLeadEmailTemplate(emailTemplateId, {
        fullName: cleanName(manName),
        company: manCompany.trim(),
        jobTitle: manJobTitle.trim(),
        interestCategory: manCategory.trim(),
        rating: manRating,
        priorityTag: manPriority,
        tags: manTags.map((t) => t.label),
        followUpDateLabel: manFollowUp ? formatDate(manFollowUp) : undefined,
        exhibitionName: workspace.exhibitionName,
        standNumber: workspace.standNumber,
        exhibitorCompany: workspace.companyName,
        senderName: actor?.actorName || workspace.companyName,
      }),
    [
      emailTemplateId,
      manName,
      manCompany,
      manJobTitle,
      manCategory,
      manRating,
      manPriority,
      manTags,
      manFollowUp,
      workspace.exhibitionName,
      workspace.standNumber,
      workspace.companyName,
      actor?.actorName,
    ]
  );

  const activeEmailTemplate = useMemo(
    () => getLeadEmailTemplate(emailTemplateId),
    [emailTemplateId]
  );
  const effectiveEmailSubject = emailSubjectOverride ?? renderedEmailTemplate.subject;
  const effectiveEmailBody = emailBodyOverride ?? renderedEmailTemplate.body;
  const hasCustomEmailDraft = emailSubjectOverride !== null || emailBodyOverride !== null;
  const validCaptureEmail = cleanEmail(manEmail);
  const captureMailtoHref = buildMailtoHref(
    validCaptureEmail,
    effectiveEmailSubject,
    effectiveEmailBody
  );

  const handleCopyFollowUpEmail = async (subject: string, body: string) => {
    const text = `Subject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEmailTemplate(true);
      notify.success('Email draft copied', 'Ready to paste into your email client.');
      window.setTimeout(() => setCopiedEmailTemplate(false), 1800);
    } catch {
      notify.error('Could not copy draft. Select and copy the text manually.');
    }
  };

  const handleCreateManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !cleanName(manName) || !cleanEmail(manEmail) || !manCompany.trim()) return;
    setErrorMsg('');
    setBannerMsg('');
    setSavingLead(true);
    try {
      const capturedName = cleanName(manName);
      const capturedEmail = cleanEmail(manEmail);
      const capturedCompany = manCompany.trim();
      const baseNotes = manNotes.trim();
      const templateLine = `Follow-up email prepared: ${activeEmailTemplate.label}`;
      const mergedNotes =
        attachEmailTemplateNote && !baseNotes.includes(templateLine)
          ? (baseNotes ? `${baseNotes}\n${templateLine}` : templateLine).slice(0, 600)
          : baseNotes;

      const res = await createManualLead({
        workspace,
        actor,
        existingLeads: leads,
        fullName: capturedName,
        email: capturedEmail,
        company: capturedCompany,
        jobTitle: manJobTitle.trim(),
        phone: cleanPhone(manPhone),
        rating: manRating,
        priorityTag: manPriority,
        tags: manTags,
        interestCategory: manCategory.trim(),
        estimatedValue: Number(manValue) || 0,
        assignedTo: actor.actorName,
        followUpDate: manFollowUp,
        notes: mergedNotes,
      });
      if (res.status === 'duplicate') {
        setErrorMsg(`Duplicate detected: ${capturedEmail.toLowerCase()} is already saved in this stand's lead list.`);
        return;
      }
      setLastCapturedLeadEmail({
        fullName: capturedName,
        email: capturedEmail,
        company: capturedCompany,
        templateLabel: activeEmailTemplate.label,
        subject: effectiveEmailSubject,
        body: effectiveEmailBody,
      });
      leadDraft.clear();
      setEmailSubjectOverride(null);
      setEmailBodyOverride(null);
      setShowAddForm(false);
      notify.success('Lead saved', `${capturedName} · follow-up email ready`);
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
          ownerUid: workspace.ownerUid,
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

  const resetDetailFormToLead = (lead: WorkspaceLead) => {
    setEditRating(lead.rating);
    setEditPriorityTag(normalizeLeadPriorityTag(lead.priorityTag));
    setEditTags(normalizeLeadTags(lead.tags));
    setEditCategory(lead.interestCategory ?? '');
    setEditValue(String(lead.estimatedValue ?? 0));
    setEditAssignee(lead.assignedTo ?? '');
    setEditFollowUp(lead.followUpDate ?? '');
    setEditNotes(lead.notes ?? '');
    setConfirmDiscardDirty(false);
    setPendingLeadSwitchId(null);
  };

  const requestSelectLead = (nextId: string | null) => {
    if (nextId === selectedLeadId) return;
    if (isDetailDirty && selectedLead) {
      setPendingLeadSwitchId(nextId ?? '__CLOSE__');
      setConfirmDiscardDirty(false);
      setConfirmDeleteLeadId(null);
      return;
    }
    setSelectedLeadId(nextId);
  };

  const handleQuickTriage = async (
    lead: WorkspaceLead,
    changes: { rating?: LeadRating; priorityTag?: LeadPriorityTag; followUpDate?: string; notes?: string },
    successMessage: string
  ) => {
    if (!actor || triagingLeadId || updatingDetail) return;
    if (!navigator.onLine) {
      notify.error('Reconnect before running quick triage actions.');
      return;
    }
    setTriagingLeadId(lead.id);
    setErrorMsg('');
    try {
      await updateWorkspaceLead({
        workspaceId: workspace.id,
        leadId: lead.id,
        actor,
        ownerUid: workspace.ownerUid,
        changes,
      });
      notify.success(successMessage, `${lead.fullName} · audit log & alert updated.`);
      await onMutated();
      if (selectedLead?.id === lead.id) {
        if (changes.rating !== undefined) setEditRating(changes.rating);
        if (changes.priorityTag !== undefined) setEditPriorityTag(changes.priorityTag);
        if (changes.followUpDate !== undefined) setEditFollowUp(changes.followUpDate);
        if (changes.notes !== undefined) setEditNotes(changes.notes);
        setSavedQualificationVersion((version) => version + 1);
      }
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setTriagingLeadId(null);
    }
  };

  const handleCopyContact = async (field: 'email' | 'phone', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedContactField(field);
      notify.success(`${field === 'email' ? 'Email' : 'Phone'} copied`, value);
      setTimeout(() => {
        setCopiedContactField((current) => (current === field ? null : current));
      }, 1800);
    } catch {
      notify.error(`Could not copy ${field}.`);
    }
  };

  const selectedIndex = selectedLead
    ? filteredLeads.findIndex((lead) => lead.id === selectedLead.id)
    : -1;

  const stepSelectedLead = (delta: -1 | 1) => {
    if (filteredLeads.length === 0) return;
    const base = selectedIndex >= 0 ? selectedIndex : 0;
    const nextIdx = (base + delta + filteredLeads.length) % filteredLeads.length;
    requestSelectLead(filteredLeads[nextIdx].id);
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
        ownerUid: workspace.ownerUid,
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

  const toggleBulkLeadSelection = (leadId: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId]
    );
    setConfirmBulkRemoveTag(null);
    setConfirmBulkStatus(false);
  };

  const resetBulkStatusDraft = () => {
    setBulkStatusRating('');
    setBulkStatusPriority('');
    setBulkStatusFollowUpMode('keep');
    setBulkStatusFollowUpDate('');
    setBulkStatusAssignee('');
    setConfirmBulkStatus(false);
  };

  const handleBulkUpdateStatus = async () => {
    if (!actor || bulkStatusBusy || bulkTagBusy || selectedBulkLeads.length === 0) return;
    if (!bulkStatusPreview.hasSelection) return;
    if (!navigator.onLine) {
      notify.error('Reconnect before updating multiple leads.');
      return;
    }
    const cleanAssignee = bulkStatusAssignee.trim();
    const followUpPatch =
      bulkStatusFollowUpMode === 'clear'
        ? ''
        : bulkStatusFollowUpMode === 'date' && bulkStatusFollowUpDate
        ? bulkStatusFollowUpDate
        : undefined;

    setBulkStatusBusy(true);
    let updatedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    try {
      for (const lead of selectedBulkLeads) {
        const changes: {
          rating?: LeadRating;
          priorityTag?: LeadPriorityTag;
          followUpDate?: string;
          assignedTo?: string;
        } = {};
        if (bulkStatusRating && lead.rating !== bulkStatusRating) {
          changes.rating = bulkStatusRating;
        }
        if (
          bulkStatusPriority &&
          normalizeLeadPriorityTag(lead.priorityTag) !== bulkStatusPriority
        ) {
          changes.priorityTag = bulkStatusPriority;
        }
        if (
          followUpPatch !== undefined &&
          (lead.followUpDate ?? '') !== followUpPatch
        ) {
          changes.followUpDate = followUpPatch;
        }
        if (cleanAssignee && (lead.assignedTo ?? '').trim() !== cleanAssignee) {
          changes.assignedTo = cleanAssignee;
        }
        if (Object.keys(changes).length === 0) {
          skippedCount += 1;
          continue;
        }
        try {
          await updateWorkspaceLead({
            workspaceId: workspace.id,
            leadId: lead.id,
            actor,
            ownerUid: workspace.ownerUid,
            changes,
          });
          updatedCount += 1;
          if (selectedLead?.id === lead.id) {
            if (changes.rating !== undefined) setEditRating(changes.rating);
            if (changes.priorityTag !== undefined) setEditPriorityTag(changes.priorityTag);
            if (changes.followUpDate !== undefined) setEditFollowUp(changes.followUpDate);
            if (changes.assignedTo !== undefined) setEditAssignee(changes.assignedTo);
          }
        } catch {
          failedCount += 1;
        }
      }

      await onMutated();
      if (updatedCount > 0) {
        setSavedQualificationVersion((v) => v + 1);
      }
      resetBulkStatusDraft();
      if (failedCount > 0) {
        notify.error(
          `Updated ${formatPlural(updatedCount, 'lead')}, ${formatPlural(failedCount, 'lead')} could not be saved.`
        );
      } else if (updatedCount > 0) {
        notify.success(
          `Updated ${formatPlural(updatedCount, 'lead')}`,
          `${bulkStatusPreview.items.join(' · ')}${skippedCount > 0 ? ` · ${skippedCount} unchanged` : ''} · audit & alerts sent.`
        );
      } else {
        notify.success('Selected leads already matched those statuses.');
      }
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBulkStatusBusy(false);
    }
  };

  const toggleBulkTagOption = (tag: LeadTag) => {
    setBulkTagSelection((prev) =>
      prev.some((t) => t.label.toLowerCase() === tag.label.toLowerCase())
        ? prev.filter((t) => t.label.toLowerCase() !== tag.label.toLowerCase())
        : [...prev, tag]
    );
  };

  const commitBulkCustomTag = () => {
    const clean = bulkDraftLabel.trim().slice(0, 32);
    if (!clean) return;
    if (!bulkTagSelection.some((t) => t.label.toLowerCase() === clean.toLowerCase())) {
      setBulkTagSelection((prev) => [...prev, { label: clean, color: bulkDraftColor }]);
    }
    setBulkDraftLabel('');
  };

  const handleBulkApplyTags = async () => {
    if (!actor || bulkTagBusy || selectedBulkLeads.length === 0 || bulkTagSelection.length === 0) return;
    if (!navigator.onLine) {
      notify.error('Reconnect before applying bulk lead tags.');
      return;
    }
    setBulkTagBusy(true);
    let updatedCount = 0;
    let cappedCount = 0;
    try {
      for (const lead of selectedBulkLeads) {
        const merged = mergeLeadTags(lead.tags, bulkTagSelection);
        if (merged.capped) cappedCount += 1;
        if (merged.added === 0) continue;
        await updateWorkspaceLead({
          workspaceId: workspace.id,
          leadId: lead.id,
          actor,
          ownerUid: workspace.ownerUid,
          changes: { tags: merged.tags },
        });
        updatedCount += 1;
        if (selectedLead?.id === lead.id) {
          setEditTags(merged.tags);
        }
      }
      setBulkTagSelection([]);
      await onMutated();
      if (updatedCount > 0) {
        setSavedQualificationVersion((v) => v + 1);
      }
      notify.success(
        updatedCount > 0
          ? `Applied tags to ${formatPlural(updatedCount, 'lead')}`
          : 'Selected leads already had those tags',
        cappedCount > 0 ? `${formatPlural(cappedCount, 'lead')} reached the 8-tag limit.` : 'Audit entries updated.'
      );
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBulkTagBusy(false);
    }
  };

  const handleBulkRemoveTag = async (label: string) => {
    if (!actor || bulkTagBusy || selectedBulkLeads.length === 0) return;
    if (!navigator.onLine) {
      notify.error('Reconnect before removing bulk lead tags.');
      return;
    }
    setBulkTagBusy(true);
    let updatedCount = 0;
    try {
      const targetKey = label.toLowerCase();
      for (const lead of selectedBulkLeads) {
        if (!(lead.tags ?? []).some((t) => t.label.toLowerCase() === targetKey)) continue;
        const nextTags = removeLeadTagByLabel(lead.tags, label);
        await updateWorkspaceLead({
          workspaceId: workspace.id,
          leadId: lead.id,
          actor,
          ownerUid: workspace.ownerUid,
          changes: { tags: nextTags },
        });
        updatedCount += 1;
        if (selectedLead?.id === lead.id) {
          setEditTags(nextTags);
        }
      }
      setConfirmBulkRemoveTag(null);
      await onMutated();
      if (updatedCount > 0) {
        setSavedQualificationVersion((v) => v + 1);
      }
      notify.success(`Removed "${label}" from ${formatPlural(updatedCount, 'lead')}.`);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBulkTagBusy(false);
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
        ownerUid: workspace.ownerUid,
        leadName: lead.fullName,
        exhibitionId: lead.exhibitionId,
        exhibitionName: lead.exhibitionName,
      });
      setConfirmDeleteLeadId(null);
      setSelectedLeadIds((prev) => prev.filter((id) => id !== lead.id));
      if (selectedLeadId === lead.id) setSelectedLeadId(null);
      notify.success('Lead removed', `${lead.fullName} · audit log & notification recorded.`);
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

      {lastCapturedLeadEmail && (
        <div
          role="status"
          className="kapt-badge-in p-4 rounded-xl border border-border bg-secondary/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
              <Mail className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span>Follow-up ready for {lastCapturedLeadEmail.fullName}</span>
            </div>
            <div className="text-xs text-muted-foreground truncate">
              {lastCapturedLeadEmail.templateLabel} · {lastCapturedLeadEmail.email}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={buildMailtoHref(
                lastCapturedLeadEmail.email,
                lastCapturedLeadEmail.subject,
                lastCapturedLeadEmail.body
              )}
              className="inline-flex min-h-9 items-center gap-2 rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              Open email draft
            </a>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                void handleCopyFollowUpEmail(
                  lastCapturedLeadEmail.subject,
                  lastCapturedLeadEmail.body
                )
              }
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Copy email
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setLastCapturedLeadEmail(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* Filter & Export Toolbar */}
      <SurfaceCard padding="p-4" className="space-y-4">
        <FilterToolbar dense label="Filters & tools"
          active={[
            ratingFilter !== 'All' && ratingFilter,
            priorityFilter !== 'All priorities' && priorityFilter,
            selectedTagFilters.length > 0 &&
              `Tags (${tagMatchMode === 'all' ? 'All' : 'Any'}): ${selectedTagFilters.join(', ')}`,
            sourceFilter !== 'All sources' && sourceFilter,
            followUpFilter !== 'All follow-ups' && followUpFilter,
            sortBy !== 'Newest' && sortLabel,
          ]}
          reset={clearLeadFilters}
          primary={
            <div className="flex flex-wrap items-center gap-2">
              <div className="kapt-search-shell group relative min-w-0 flex-1 basis-32">
                <Search className={`w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none ${searchQuery ? 'text-foreground' : 'text-subtle group-focus-within:text-foreground'}`} aria-hidden="true" />
                <Input
                  ref={leadSearch}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contacts, companies, or tags..."
                  aria-label="Search leads"
                  className="h-9 pl-8 pr-8 w-full rounded-lg border border-border bg-background text-sm transition-colors duration-150"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear lead search"
                    onClick={() => {
                      setSearchQuery('');
                      leadSearch.current?.focus();
                    }}
                    className="kapt-search-clear-in absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

            <Button
              type="button"
              variant={showTagFilterPanel || selectedTagFilters.length > 0 ? 'primary' : 'secondary'}
              size="sm"
              aria-expanded={showTagFilterPanel}
              onClick={() => setShowTagFilterPanel((prev) => !prev)}
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              {selectedTagFilters.length > 0
                ? `Sector & interest (${formatNumber(selectedTagFilters.length)})`
                : 'Sector & interest'}
            </Button>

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

        {selectedTagFilters.length > 0 && !showTagFilterPanel && (
          <div className="kapt-filter-panel-in flex flex-wrap items-center gap-2 pt-2 border-t border-secondary">
            <span className="text-xs text-muted-foreground">
              Active tags ({tagMatchMode === 'all' ? 'Match all' : 'Match any'}):
            </span>
            {selectedTagFilters.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => toggleTagFilter(label)}
                aria-label={`Remove tag filter ${label}`}
                className="kapt-badge-in kapt-chip-transition inline-flex items-center gap-2 px-2 py-1 rounded-md border border-border bg-secondary text-xs font-medium text-foreground hover:bg-card cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{label}</span>
                <X className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
              </button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedTagFilters([])}
            >
              Clear tags
            </Button>
          </div>
        )}

        {showTagFilterPanel && (
          <div data-reveal="" className="kapt-filter-panel-in pt-4 border-t border-secondary space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Filter by industry sector &amp; booth interest
                </span>
                <SegmentedTabs
                  value={tagMatchMode}
                  onChange={(next) => setTagMatchMode(next as 'any' | 'all')}
                  options={[
                    { value: 'any', label: 'Match any' },
                    { value: 'all', label: 'Match all' },
                  ]}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="kapt-search-shell group relative min-w-0 sm:w-48">
                  <Search className={`w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none ${tagFilterQuery ? 'text-foreground' : 'text-subtle group-focus-within:text-foreground'}`} aria-hidden="true" />
                  <Input
                    value={tagFilterQuery}
                    onChange={(e) => setTagFilterQuery(e.target.value)}
                    placeholder="Find a tag..."
                    aria-label="Filter available tags"
                    className="h-9 pl-8 pr-8 w-full rounded-lg border border-border bg-background text-sm transition-colors duration-150"
                  />
                  {tagFilterQuery && (
                    <button
                      type="button"
                      aria-label="Clear tag filter search"
                      onClick={() => setTagFilterQuery('')}
                      className="kapt-search-clear-in absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {selectedTagFilters.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedTagFilters([])}
                  >
                    Clear tags ({formatNumber(selectedTagFilters.length)})
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { key: 'sector', title: 'Industry sector', items: tagCatalog.sector },
                { key: 'interest', title: 'Booth interest', items: tagCatalog.interest },
                { key: 'other', title: 'Buyer & custom tags', items: tagCatalog.other },
              ].map((group) => (
                <div key={group.key} className="space-y-2 rounded-xl border border-border bg-background p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </div>
                  {group.items.length === 0 ? (
                    <p className="text-xs text-subtle">No matching tags.</p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {group.items.map((item) => {
                        const active = selectedTagFilters.some(
                          (f) => f.toLowerCase() === item.label.toLowerCase()
                        );
                        const style = TAG_COLOR_STYLES[item.color] ?? TAG_COLOR_STYLES.slate;
                        return (
                          <button
                            key={item.label}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleTagFilter(item.label)}
                            className={`kapt-chip-transition inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              active
                                ? style.chip
                                : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 transition-transform duration-150 ${active ? 'scale-110' : ''} ${style.dot}`} aria-hidden="true" />
                            <span>{item.label}</span>
                            <span className="tabular-nums opacity-75">({formatNumber(item.count)})</span>
                            {active && <Check className="kapt-badge-in w-3 h-3" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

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

            <div className="p-4 rounded-xl border border-border bg-secondary/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                  <span className="text-sm font-semibold text-foreground">
                    Follow-up email template
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-expanded={showEmailTemplateComposer}
                  onClick={() => setShowEmailTemplateComposer((prev) => !prev)}
                >
                  {showEmailTemplateComposer ? 'Hide composer' : 'Show composer'}
                </Button>
              </div>

              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Preset follow-up email templates"
              >
                {LEAD_FOLLOW_UP_EMAIL_TEMPLATES.map((template) => {
                  const selected = emailTemplateId === template.id;
                  return (
                    <button
                      key={template.id}
                      type="button"
                      aria-pressed={selected}
                      disabled={savingLead}
                      title={template.summary}
                      onClick={() => {
                        setEmailTemplateId(template.id);
                        setEmailSubjectOverride(null);
                        setEmailBodyOverride(null);
                        setShowEmailTemplateComposer(true);
                      }}
                      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        selected
                          ? 'border-foreground bg-foreground text-background'
                          : 'border-border bg-card text-foreground hover:bg-secondary'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" aria-hidden="true" />}
                      <span>{template.label}</span>
                    </button>
                  );
                })}
              </div>

              {showEmailTemplateComposer && (
                <div className="space-y-4 pt-2 border-t border-border/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {activeEmailTemplate.summary}
                      {hasCustomEmailDraft
                        ? ' · Customised draft'
                        : ' · Auto-fills from visitor details and tags'}
                    </span>
                    {hasCustomEmailDraft && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={savingLead}
                        onClick={() => {
                          setEmailSubjectOverride(null);
                          setEmailBodyOverride(null);
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        Reset to template
                      </Button>
                    )}
                  </div>

                  <FormField label="Email subject">
                    <Input
                      id="manual-lead-email-subject"
                      maxLength={160}
                      disabled={savingLead}
                      value={effectiveEmailSubject}
                      onChange={(e) => setEmailSubjectOverride(e.target.value)}
                      placeholder="Follow-up subject"
                      className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                    />
                  </FormField>

                  <FormField label="Email message">
                    <Textarea
                      id="manual-lead-email-body"
                      rows={6}
                      maxLength={2000}
                      disabled={savingLead}
                      value={effectiveEmailBody}
                      onChange={(e) => setEmailBodyOverride(e.target.value)}
                      placeholder="Compose follow-up message..."
                      className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                    />
                  </FormField>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={attachEmailTemplateNote}
                        onChange={(e) => setAttachEmailTemplateNote(e.target.checked)}
                        className="h-4 w-4 rounded border-border accent-foreground cursor-pointer"
                      />
                      <span>Log template summary in notes on save</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={savingLead}
                        onClick={() =>
                          void handleCopyFollowUpEmail(
                            effectiveEmailSubject,
                            effectiveEmailBody
                          )
                        }
                      >
                        {copiedEmailTemplate ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {copiedEmailTemplate ? 'Copied draft' : 'Copy email'}
                      </Button>

                      {validCaptureEmail ? (
                        <a
                          href={captureMailtoHref}
                          className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          Open email draft
                        </a>
                      ) : (
                        <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-secondary px-4 text-xs font-medium text-muted-foreground">
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          Add email to send
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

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

      {/* Conversion Funnel & Industry Sector Capture Analytics */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
        <LeadConversionFunnelWidget
          leads={leads}
          appointments={appointments}
          companyName={workspace.companyName}
          onSelectStage={(stageKey) => {
            if (stageKey === 'captured') {
              clearLeadFilters();
            } else if (stageKey === 'qualified') {
              setRatingFilter('Warm');
              setFollowUpFilter('All follow-ups');
            } else if (stageKey === 'highIntent') {
              setRatingFilter('Hot');
              setFollowUpFilter('All follow-ups');
            } else if (stageKey === 'followUp') {
              setRatingFilter('All');
              setFollowUpFilter('Due & overdue');
            } else if (stageKey === 'meeting') {
              setSourceFilter('Appointment booking');
            }
          }}
        />
        <LeadSectorAnalyticsWidget
          leads={leads}
          selectedTagFilters={selectedTagFilters}
          onToggleSectorFilter={toggleTagFilter}
        />
      </div>

      {/* Main Split: Lead list + qualification editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <SurfaceCard className={filteredLeads.length && pipelineView === 'list' ? "lg:col-span-7 space-y-4" : "lg:col-span-12 space-y-4"}>
          <CardHeader
            title="Lead pipeline"
            subtitle={`Showing ${formatNumber(filteredLeads.length)} of ${formatNumber(stats.total)} leads · private to ${workspace.companyName}.`}
            action={
              filteredLeads.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <SegmentedTabs
                    value={pipelineView}
                    onChange={(next) => setPipelineView(next as 'list' | 'kanban')}
                    options={[
                      { value: 'list', label: 'List' },
                      { value: 'kanban', label: 'Kanban' },
                    ]}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={`Export ${formatPlural(filteredLeads.length, 'filtered visitor record')} as CSV`}
                    onClick={() => exportLeadsToCsv(filteredLeads, workspace.companyName)}
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    {filteredLeads.length < stats.total
                      ? `Export filtered (${formatNumber(filteredLeads.length)})`
                      : `Export CSV (${formatNumber(filteredLeads.length)})`}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const visibleIds = filteredLeads.map((l) => l.id);
                      const allChecked = visibleIds.every((id) => selectedLeadIds.includes(id));
                      if (allChecked) {
                        setSelectedLeadIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                      } else {
                        setSelectedLeadIds(Array.from(new Set([...selectedLeadIds, ...visibleIds])));
                      }
                      setConfirmBulkRemoveTag(null);
                      setConfirmBulkStatus(false);
                    }}
                  >
                    {filteredLeads.every((l) => selectedLeadIds.includes(l.id))
                      ? 'Unselect visible'
                      : `Select visible (${formatNumber(filteredLeads.length)})`}
                  </Button>
                  {selectedLeadIds.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={bulkStatusBusy || bulkTagBusy}
                      onClick={() => {
                        setSelectedLeadIds([]);
                        setBulkTagSelection([]);
                        setConfirmBulkRemoveTag(null);
                        resetBulkStatusDraft();
                      }}
                    >
                      Clear ({formatNumber(selectedLeadIds.length)})
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          />

          {selectedBulkLeads.length > 0 && (
            <div className="kapt-badge-in rounded-xl border border-border bg-secondary/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 space-y-2">
                  <div className="text-sm font-semibold text-foreground">
                    Bulk actions · {formatPlural(selectedBulkLeads.length, 'selected lead')}
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {formatNumber(selectedBulkSummary.hot)} Hot · {formatNumber(selectedBulkSummary.warm)} Warm · {formatNumber(selectedBulkSummary.cold)} Cold
                    {selectedBulkSummary.vip > 0 ? ` · ${formatNumber(selectedBulkSummary.vip)} VIP` : ''}
                    {selectedBulkSummary.overdue > 0 ? ` · ${formatNumber(selectedBulkSummary.overdue)} overdue` : ''}
                  </div>
                </div>
                <SegmentedTabs
                  value={bulkActionTab}
                  onChange={(next) => {
                    setBulkActionTab(next as 'status' | 'tags');
                    setConfirmBulkStatus(false);
                    setConfirmBulkRemoveTag(null);
                  }}
                  options={[
                    { value: 'status', label: 'Status & triage' },
                    { value: 'tags', label: 'Tags' },
                  ]}
                />
              </div>

              {bulkActionTab === 'status' ? (
                <div className="space-y-4 pt-2 border-t border-border/60">
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-muted-foreground">
                      Rating status
                    </div>
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bulk lead rating status">
                      <button
                        type="button"
                        disabled={bulkStatusBusy}
                        aria-pressed={bulkStatusRating === ''}
                        onClick={() => {
                          setBulkStatusRating('');
                          setConfirmBulkStatus(false);
                        }}
                        className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          bulkStatusRating === ''
                            ? 'border-foreground bg-foreground text-background'
                            : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                        }`}
                      >
                        No change
                      </button>
                      {(['Hot', 'Warm', 'Cold'] as LeadRating[]).map((ratingOption) => {
                        const picked = bulkStatusRating === ratingOption;
                        return (
                          <button
                            key={ratingOption}
                            type="button"
                            disabled={bulkStatusBusy}
                            aria-pressed={picked}
                            onClick={() => {
                              setBulkStatusRating(picked ? '' : ratingOption);
                              setConfirmBulkStatus(false);
                            }}
                            className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              picked
                                ? 'border-foreground bg-foreground text-background'
                                : 'border-border bg-card text-foreground hover:bg-secondary'
                            }`}
                          >
                            {picked && <Check className="w-3 h-3" aria-hidden="true" />}
                            <span>{ratingOption}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-muted-foreground">
                      Priority badge
                    </div>
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bulk lead priority badge">
                      <button
                        type="button"
                        disabled={bulkStatusBusy}
                        aria-pressed={bulkStatusPriority === ''}
                        onClick={() => {
                          setBulkStatusPriority('');
                          setConfirmBulkStatus(false);
                        }}
                        className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          bulkStatusPriority === ''
                            ? 'border-foreground bg-foreground text-background'
                            : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                        }`}
                      >
                        No change
                      </button>
                      {LEAD_PRIORITY_TAGS.map((option) => {
                        const picked = bulkStatusPriority === option;
                        const chipClass =
                          option === 'None'
                            ? 'border-foreground bg-foreground text-background'
                            : PRIORITY_TAG_STYLES[option].chip;
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={bulkStatusBusy}
                            aria-pressed={picked}
                            onClick={() => {
                              setBulkStatusPriority(picked ? '' : option);
                              setConfirmBulkStatus(false);
                            }}
                            className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              picked
                                ? chipClass
                                : 'border-border bg-card text-foreground hover:bg-secondary'
                            }`}
                          >
                            {option === 'VIP' && <Crown className="w-3 h-3" aria-hidden="true" />}
                            {option === 'Urgent' && <Flame className="w-3 h-3" aria-hidden="true" />}
                            {option === 'Decision Maker' && <Star className="w-3 h-3" aria-hidden="true" />}
                            {option === 'Key Account' && <Tag className="w-3 h-3" aria-hidden="true" />}
                            <span>{option === 'None' ? 'Clear priority' : option}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-muted-foreground">
                      Follow-up schedule
                    </div>
                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bulk lead follow-up schedule">
                      <button
                        type="button"
                        disabled={bulkStatusBusy}
                        aria-pressed={bulkStatusFollowUpMode === 'keep'}
                        onClick={() => {
                          setBulkStatusFollowUpMode('keep');
                          setBulkStatusFollowUpDate('');
                          setConfirmBulkStatus(false);
                        }}
                        className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          bulkStatusFollowUpMode === 'keep'
                            ? 'border-foreground bg-foreground text-background'
                            : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                        }`}
                      >
                        No change
                      </button>
                      {[
                        { label: 'Today', value: offsetIsoDate(0) },
                        { label: 'Tomorrow', value: offsetIsoDate(1) },
                        { label: '+3 days', value: offsetIsoDate(3) },
                        { label: 'Next week', value: offsetIsoDate(7) },
                      ].map((preset) => {
                        const picked =
                          bulkStatusFollowUpMode === 'date' &&
                          bulkStatusFollowUpDate === preset.value;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            disabled={bulkStatusBusy}
                            aria-pressed={picked}
                            onClick={() => {
                              setBulkStatusFollowUpMode('date');
                              setBulkStatusFollowUpDate(preset.value);
                              setConfirmBulkStatus(false);
                            }}
                            className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              picked
                                ? 'border-foreground bg-foreground text-background'
                                : 'border-border bg-card text-foreground hover:bg-secondary'
                            }`}
                          >
                            {picked && <Check className="w-3 h-3" aria-hidden="true" />}
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        disabled={bulkStatusBusy}
                        aria-pressed={bulkStatusFollowUpMode === 'clear'}
                        onClick={() => {
                          setBulkStatusFollowUpMode('clear');
                          setBulkStatusFollowUpDate('');
                          setConfirmBulkStatus(false);
                        }}
                        className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          bulkStatusFollowUpMode === 'clear'
                            ? 'border-danger bg-danger-soft text-danger'
                            : 'border-border bg-card text-foreground hover:bg-secondary'
                        }`}
                      >
                        Clear date
                      </button>
                      <Input
                        type="date"
                        disabled={bulkStatusBusy}
                        aria-label="Custom bulk follow-up date"
                        value={bulkStatusFollowUpMode === 'date' ? bulkStatusFollowUpDate : ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val) {
                            setBulkStatusFollowUpMode('date');
                            setBulkStatusFollowUpDate(val);
                          } else {
                            setBulkStatusFollowUpMode('keep');
                            setBulkStatusFollowUpDate('');
                          }
                          setConfirmBulkStatus(false);
                        }}
                        className="h-9 px-3 rounded-lg border border-border bg-card font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={bulkStatusAssignee}
                      disabled={bulkStatusBusy}
                      maxLength={80}
                      onChange={(e) => {
                        setBulkStatusAssignee(e.target.value);
                        setConfirmBulkStatus(false);
                      }}
                      placeholder="Reassign owner (optional)..."
                      aria-label="Reassign owner for selected leads"
                      className="h-9 flex-1 basis-48 px-3 rounded-lg border border-border bg-card text-sm"
                    />
                    {actor?.actorName && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={bulkStatusBusy}
                        onClick={() => {
                          setBulkStatusAssignee(actor.actorName);
                          setConfirmBulkStatus(false);
                        }}
                      >
                        Assign to me
                      </Button>
                    )}
                    {bulkStatusPreview.hasSelection && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={bulkStatusBusy}
                        onClick={resetBulkStatusDraft}
                      >
                        Reset
                      </Button>
                    )}
                  </div>

                  {!confirmBulkStatus ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                      <span className="text-xs text-muted-foreground">
                        {bulkStatusPreview.hasSelection
                          ? `${bulkStatusPreview.items.join(' · ')} (${formatPlural(bulkStatusPreview.affectedCount, 'lead')} will change)`
                          : 'Pick one or more status fields above to transition selected leads.'}
                      </span>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        loading={bulkStatusBusy}
                        disabled={
                          bulkStatusBusy ||
                          !bulkStatusPreview.hasSelection ||
                          bulkStatusPreview.affectedCount === 0
                        }
                        onClick={() => setConfirmBulkStatus(true)}
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        Review &amp; apply
                      </Button>
                    </div>
                  ) : (
                    <div
                      role="alert"
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-warning bg-warning-soft p-4"
                    >
                      <span className="text-sm font-medium text-foreground">
                        Transition {formatPlural(bulkStatusPreview.affectedCount, 'selected lead')}: {bulkStatusPreview.items.join(' · ')}? Audit entries and platform alerts will be recorded.
                      </span>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={bulkStatusBusy}
                          onClick={() => setConfirmBulkStatus(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={bulkStatusBusy}
                          onClick={() => void handleBulkUpdateStatus()}
                        >
                          Confirm update
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4 pt-2 border-t border-border/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-medium text-muted-foreground">
                      Apply or remove tags across {formatPlural(selectedBulkLeads.length, 'selected lead')}
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={bulkTagBusy}
                      disabled={bulkTagBusy || bulkTagSelection.length === 0}
                      onClick={() => void handleBulkApplyTags()}
                    >
                      <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                      Apply {bulkTagSelection.length > 0 ? `${formatNumber(bulkTagSelection.length)} ` : ''}tags
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <SegmentedTabs
                      value={bulkTagGroup}
                      onChange={(next) => setBulkTagGroup(next as TagGroupKey)}
                      options={TAG_PRESET_GROUPS.map((g) => ({ value: g.key, label: g.label }))}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {(TAG_PRESET_GROUPS.find((g) => g.key === bulkTagGroup)?.tags ?? LEAD_SECTOR_TAG_PRESETS).map((preset) => {
                        const picked = bulkTagSelection.some((t) => t.label.toLowerCase() === preset.label.toLowerCase());
                        const style = TAG_COLOR_STYLES[preset.color];
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            aria-pressed={picked}
                            disabled={bulkTagBusy}
                            onClick={() => toggleBulkTagOption(preset)}
                            className={`inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              picked
                                ? style.chip
                                : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
                            <span>{preset.label}</span>
                            {picked && <Check className="w-3 h-3" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2" role="group" aria-label="Bulk custom tag color">
                      {LEAD_TAG_COLORS.map((colorKey) => {
                        const info = TAG_COLOR_STYLES[colorKey];
                        const selected = bulkDraftColor === colorKey;
                        return (
                          <button
                            key={colorKey}
                            type="button"
                            disabled={bulkTagBusy}
                            aria-label={`${info.label} bulk tag color`}
                            aria-pressed={selected}
                            onClick={() => setBulkDraftColor(colorKey)}
                            className={`w-6 h-6 rounded-full inline-flex items-center justify-center cursor-pointer ${
                              info.swatch
                            } ${selected ? 'ring-2 ring-foreground ring-offset-2' : 'opacity-80 hover:opacity-100'}`}
                          >
                            {selected && <Check className="w-3 h-3" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                    <Input
                      value={bulkDraftLabel}
                      disabled={bulkTagBusy}
                      maxLength={32}
                      onChange={(e) => setBulkDraftLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitBulkCustomTag();
                        }
                      }}
                      placeholder="Custom tag..."
                      aria-label="Add custom bulk tag"
                      className="h-9 flex-1 basis-36 px-3 rounded-lg border border-border bg-card text-sm"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={bulkTagBusy || !bulkDraftLabel.trim()}
                      onClick={commitBulkCustomTag}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Stage tag
                    </Button>
                  </div>

                  {bulkTagSelection.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">Queued:</span>
                      {bulkTagSelection.map((tag) => (
                        <LeadTagChip
                          key={tag.label}
                          tag={tag}
                          disabled={bulkTagBusy}
                          onRemove={() => toggleBulkTagOption(tag)}
                        />
                      ))}
                    </div>
                  )}

                  {tagsOnSelectedBulkLeads.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-border/60">
                      <div className="text-xs text-muted-foreground">
                        Existing tags on selected leads (click to remove):
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {tagsOnSelectedBulkLeads.map((tag) => (
                          <button
                            key={tag.label}
                            type="button"
                            disabled={bulkTagBusy}
                            onClick={() => setConfirmBulkRemoveTag(tag.label)}
                            className={`inline-flex items-center gap-2 px-2 py-1 rounded-md border text-xs font-medium cursor-pointer hover:opacity-80 ${
                              TAG_COLOR_STYLES[tag.color]?.chip ?? TAG_COLOR_STYLES.slate.chip
                            }`}
                          >
                            <span>{tag.label}</span>
                            <span className="tabular-nums opacity-75">({tag.count})</span>
                            <X className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                      {confirmBulkRemoveTag && (
                        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-4">
                          <span className="text-sm font-medium text-danger">
                            Remove tag “{confirmBulkRemoveTag}” from {formatPlural(selectedBulkLeads.length, 'selected lead')}?
                          </span>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={bulkTagBusy}
                              onClick={() => setConfirmBulkRemoveTag(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              loading={bulkTagBusy}
                              onClick={() => void handleBulkRemoveTag(confirmBulkRemoveTag)}
                            >
                              Remove tag
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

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
                  {stats.dueCount > 0 && followUpFilter !== 'Due & overdue' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        clearLeadFilters();
                        setFollowUpFilter('Due & overdue');
                      }}
                    >
                      <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                      Show due ({formatNumber(stats.dueCount)})
                    </Button>
                  )}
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
          ) : pipelineView === 'kanban' ? (
            <ExhibitorLeadsKanban
              leads={filteredLeads}
              selectedLeadId={selectedLead?.id ?? null}
              selectedLeadIds={selectedLeadIds}
              triagingLeadId={triagingLeadId}
              updatingDetail={updatingDetail}
              today={today}
              onSelectLead={(leadId) => requestSelectLead(leadId)}
              onToggleBulkSelect={toggleBulkLeadSelection}
              onMoveLeadStage={(lead, nextRating) => {
                void handleQuickTriage(lead, { rating: nextRating }, `Moved to ${nextRating}`);
              }}
              onToggleVip={(lead, isVip) => {
                const nextPriority: LeadPriorityTag = isVip ? 'None' : 'VIP';
                void handleQuickTriage(
                  lead,
                  { priorityTag: nextPriority },
                  isVip ? 'VIP tag removed' : 'Flagged as VIP'
                );
              }}
              onOpenQuickNote={openQuickNoteDrawer}
              renderPriorityBadge={(tag) => <PriorityTagBadge tag={tag} />}
              renderTagChip={(tag) => <LeadTagChip tag={tag} />}
            />
          ) : (
            <div
              key={`${ratingFilter}|${priorityFilter}|${selectedTagFilters.join(',')}|${tagMatchMode}|${sourceFilter}|${followUpFilter}|${sortBy}`}
              className="divide-y divide-border/60"
            >
              {filteredLeads.map((lead, index) => {
                const active = selectedLead?.id === lead.id;
                const overdue = !!lead.followUpDate && lead.followUpDate < today;
                const dueToday = !!lead.followUpDate && lead.followUpDate === today;
                const isVip = normalizeLeadPriorityTag(lead.priorityTag) === 'VIP';
                const rowBusy = triagingLeadId === lead.id;
                const leadTags = lead.tags ?? [];
                const visibleTags = leadTags.slice(0, 3);
                const extraTags = leadTags.length - visibleTags.length;
                return (
                  <MovingRow as="div" key={lead.id} staggerDelay={Math.min(index, 8) * 0.035}>
                    <div
                      role="group"
                      aria-label={`Lead ${lead.fullName}`}
                      className={`py-4 px-4 -mx-4 rounded-xl border transition-colors duration-150 space-y-2 ${
                        active ? 'bg-secondary border-border' : 'border-transparent hover:bg-secondary/60'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          checked={selectedLeadIds.includes(lead.id)}
                          onChange={() => toggleBulkLeadSelection(lead.id)}
                          aria-label={`Select ${lead.fullName} for bulk actions`}
                          className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-foreground cursor-pointer"
                        />
                        <button
                          type="button"
                          aria-pressed={active}
                          disabled={updatingDetail}
                          onClick={() => requestSelectLead(lead.id)}
                          className="w-full min-w-0 text-left flex items-center justify-between gap-4 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-foreground truncate">
                                {lead.fullName}
                              </span>
                              <span key={lead.rating} className="kapt-badge-in inline-flex">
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
                              </span>
                              <PriorityTagBadge tag={lead.priorityTag} />
                            </div>
                            <div className="text-sm text-muted-foreground truncate mt-1">
                              {lead.company}
                              {lead.jobTitle ? ` · ${lead.jobTitle}` : ''} · {lead.source}
                            </div>
                            {visibleTags.length > 0 && (
                              <div className="flex flex-wrap items-center gap-2 mt-2">
                                {visibleTags.map((tag) => (
                                  <LeadTagChip key={`${tag.label}:${tag.color}`} tag={tag} />
                                ))}
                                {extraTags > 0 && (
                                  <span key={extraTags} className="kapt-badge-in text-xs font-medium text-subtle">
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
                              ? `${overdue ? 'Overdue ·' : dueToday ? 'Due today ·' : 'Follow up'} ${formatDate(lead.followUpDate)}`
                              : `Captured ${formatDate(lead.captureDay)}`}
                          </div>
                        </div>
                      </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Quick triage for ${lead.fullName}`}>
                          {(['Hot', 'Warm', 'Cold'] as LeadRating[]).map((ratingOption) => (
                            <Button
                              key={ratingOption}
                              type="button"
                              size="sm"
                              variant={lead.rating === ratingOption ? 'primary' : 'ghost'}
                              aria-pressed={lead.rating === ratingOption}
                              disabled={rowBusy || updatingDetail}
                              onClick={() => {
                                if (lead.rating === ratingOption) return;
                                void handleQuickTriage(lead, { rating: ratingOption }, `Marked ${ratingOption}`);
                              }}
                            >
                              {ratingOption}
                            </Button>
                          ))}
                          <Button
                            type="button"
                            size="sm"
                            variant={isVip ? 'primary' : 'ghost'}
                            aria-pressed={isVip}
                            disabled={rowBusy || updatingDetail}
                            onClick={() => {
                              const nextPriority: LeadPriorityTag = isVip ? 'None' : 'VIP';
                              void handleQuickTriage(
                                lead,
                                { priorityTag: nextPriority },
                                isVip ? 'VIP tag removed' : 'Flagged as VIP'
                              );
                            }}
                          >
                            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                            VIP
                          </Button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {(overdue || dueToday) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={rowBusy || updatingDetail}
                              onClick={() => {
                                const nextFollowUp = offsetIsoDate(7);
                                const logLine = `[Followed up ${formatDate(today)}]`;
                                const mergedNotes = [lead.notes?.trim() || '', logLine].filter(Boolean).join('\n').slice(0, 600);
                                void handleQuickTriage(
                                  lead,
                                  { followUpDate: nextFollowUp, notes: mergedNotes },
                                  'Follow-up logged (+7d)'
                                );
                              }}
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Log follow-up
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={rowBusy || updatingDetail}
                            onClick={() => openQuickNoteDrawer(lead)}
                          >
                            <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
                            Quick note
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={updatingDetail}
                            onClick={() => requestSelectLead(lead.id)}
                          >
                            {active ? 'Viewing' : 'Details'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </MovingRow>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        {filteredLeads.length > 0 && (pipelineView === 'list' || selectedLead) && (
          <SurfaceCard className={pipelineView === 'kanban' ? "lg:col-span-12 space-y-4" : "lg:col-span-5 lg:sticky lg:top-6 lg:self-start space-y-4"}>
          {!selectedLead || !showLeadDetails ? (
            <EmptyState
              icon={<ShieldCheck className="w-6 h-6" aria-hidden="true" />}
              title="Select a lead"
              description="Choose a lead from the list to inspect contact details, run qualification updates, and schedule follow-ups side by side."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {(() => {
                    const nextDue = filteredLeads.find((l) => l.followUpDate && l.followUpDate <= today);
                    if (nextDue) {
                      return (
                        <Button type="button" variant="primary" size="sm" onClick={() => setSelectedLeadId(nextDue.id)}>
                          <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                          Review next due follow-up
                        </Button>
                      );
                    }
                    return (
                      <Button type="button" variant="primary" size="sm" onClick={() => setSelectedLeadId(filteredLeads[0].id)}>
                        Inspect first lead
                      </Button>
                    );
                  })()}
                </div>
              }
            />
          ) : (
            <form id="lead-details" data-reveal="" tabIndex={-1} onSubmit={handleUpdateDetail} className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Lead details{selectedIndex >= 0 ? ` · ${selectedIndex + 1} of ${filteredLeads.length}` : ''}
                  </div>
                  <h3 className="mt-1 font-display text-xl font-semibold text-foreground break-words">
                    {selectedLead.fullName}
                  </h3>
                  <div className="text-sm text-muted-foreground break-words">
                    {selectedLead.company}
                    {selectedLead.jobTitle ? ` · ${selectedLead.jobTitle}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                  {filteredLeads.length > 1 && (
                    <div className="flex items-center gap-2" role="group" aria-label="Navigate leads">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-label="Previous lead"
                        onClick={() => stepSelectedLead(-1)}
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-label="Next lead"
                        onClick={() => stepSelectedLead(1)}
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                  <Button type="button" variant="ghost" size="sm" onClick={() => requestSelectLead(null)}>
                    Close
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PriorityTagBadge tag={editPriorityTag} />
                <SemanticStatus
                  tone={editRating === 'Hot' ? 'danger' : editRating === 'Warm' ? 'warning' : 'neutral'}
                  label={editRating}
                />
                <SemanticStatus
                  tone={selectedLead.consentGranted ? 'success' : 'warning'}
                  label={selectedLead.consentGranted ? 'Consent recorded' : 'Consent pending'}
                />
                {isDetailDirty && (
                  <SemanticStatus tone="warning" label="Unsaved edits" />
                )}
              </div>

              {(pendingLeadSwitchId !== null || confirmDiscardDirty) && (
                <div
                  role="alert"
                  className="flex flex-col gap-2 rounded-xl border border-warning bg-warning-soft p-4 text-sm"
                >
                  <span className="font-medium text-foreground">
                    {pendingLeadSwitchId !== null
                      ? 'Discard unsaved qualification edits and switch lead?'
                      : 'Discard all unsaved qualification changes for this lead?'}
                  </span>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setPendingLeadSwitchId(null);
                        setConfirmDiscardDirty(false);
                      }}
                    >
                      Keep editing
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        const target = pendingLeadSwitchId;
                        resetDetailFormToLead(selectedLead);
                        if (target === '__CLOSE__') {
                          setSelectedLeadId(null);
                        } else if (target) {
                          setSelectedLeadId(target);
                        }
                      }}
                    >
                      Discard changes
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Contact
                </div>
                <div className="p-4 kapt-panel space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground shrink-0">Email</span>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-foreground truncate">{selectedLead.email}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Copy email for ${selectedLead.fullName}`}
                        onClick={() => void handleCopyContact('email', selectedLead.email)}
                      >
                        {copiedContactField === 'email' ? (
                          <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </Button>
                    </div>
                  </div>
                  {selectedLead.phone && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground shrink-0">Phone</span>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-foreground">{selectedLead.phone}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          aria-label={`Copy phone for ${selectedLead.fullName}`}
                          onClick={() => void handleCopyContact('phone', selectedLead.phone ?? '')}
                        >
                          {copiedContactField === 'phone' ? (
                            <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </Button>
                      </div>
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
                    {dashboardDesign==='current' ? <SalesPicker
                      owner={editAssignee} choose={setEditAssignee} disabled={updatingDetail}
                      team={[...new Set([actor?.actorName || '', ...owners].map(name=>name.trim()).filter(name=>name && name.length<=80))]}
                    /> : <>
                    <label htmlFor="editAssignee" className="block text-sm font-medium text-foreground mb-1">
                      Assigned owner
                    </label>
                    <Input id="editAssignee" disabled={updatingDetail}
                      value={editAssignee}
                      onChange={(e) => setEditAssignee(e.target.value)}
                      className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                    />
                    </>}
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

              <div className="space-y-2">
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
                        setConfirmDiscardDirty(true);
                        setPendingLeadSwitchId(null);
                        setConfirmDeleteLeadId(null);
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
                    onClick={() => {
                      setConfirmDiscardDirty(false);
                      setPendingLeadSwitchId(null);
                      setConfirmDeleteLeadId(
                        confirmDeleteLeadId === selectedLead.id ? null : selectedLead.id
                      );
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-danger" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Changes automatically record an audit log entry and send platform notifications for priority, rating, and follow-up updates.
                </p>
              </div>

              {confirmDeleteLeadId === selectedLead.id && (
                <div
                  role="alert"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger-soft p-4"
                >
                  <span className="text-sm font-medium text-danger">
                    Remove {selectedLead.fullName} from your stand pipeline? This logs an audit entry and cannot be undone.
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
        </SurfaceCard>)}
      </div>

      <Sheet
        open={Boolean(quickNoteLead)}
        onOpenChange={(open) => {
          if (!open) requestCloseQuickNoteDrawer();
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-md overflow-y-auto flex flex-col gap-4"
        >
          {quickNoteLead && (
            <>
              <SheetHeader className="border-b border-border/60 pb-4">
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  <SheetTitle>{quickNoteLead.fullName}</SheetTitle>
                  <SemanticStatus
                    tone={
                      quickNoteLead.rating === 'Hot'
                        ? 'danger'
                        : quickNoteLead.rating === 'Warm'
                        ? 'warning'
                        : 'neutral'
                    }
                    label={quickNoteLead.rating}
                  />
                  <PriorityTagBadge tag={quickNoteLead.priorityTag} />
                </div>
                <SheetDescription>
                  {quickNoteLead.company}
                  {quickNoteLead.jobTitle ? ` · ${quickNoteLead.jobTitle}` : ''} · Log takeaways and set a follow-up reminder.
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 px-4 space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Quick takeaways
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_TAKEAWAY_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={quickNoteBusy}
                        onClick={() => handleAppendTakeawayPreset(preset)}
                        className="kapt-chip-transition inline-flex items-center gap-2 px-2 py-1 rounded-md border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Plus className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                        <span>{preset}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Conversation notes
                    </span>
                    <SegmentedTabs
                      value={quickNoteMode}
                      onChange={(next) => {
                        setQuickNoteMode(next as 'append' | 'replace');
                        setConfirmDiscardQuickNote(false);
                      }}
                      options={[
                        { value: 'append', label: 'Add takeaway' },
                        { value: 'replace', label: 'Edit all' },
                      ]}
                    />
                  </div>

                  {quickNoteMode === 'append' ? (
                    <div className="space-y-2">
                      <FormField
                        label="New visitor takeaway"
                        hint={`${quickNoteCombinedPreview.length} / 600 total characters (date-stamped automatically)`}
                      >
                        <Textarea
                          id="quick-note-takeaway"
                          rows={4}
                          maxLength={580}
                          disabled={quickNoteBusy}
                          value={quickNoteDraft}
                          onChange={(e) => {
                            setQuickNoteDraft(e.target.value);
                            setConfirmDiscardQuickNote(false);
                          }}
                          placeholder="e.g. Wants Q2 pilot quote for 300 units, confirm lead time..."
                          className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                        />
                      </FormField>
                      {quickNoteExisting && (
                        <div className="rounded-xl border border-border bg-secondary/50 p-4 space-y-2">
                          <div className="text-xs font-medium text-muted-foreground">
                            Existing notes
                          </div>
                          <p className="text-xs text-foreground whitespace-pre-wrap [overflow-wrap:anywhere]">
                            {quickNoteExisting}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <FormField
                      label="Full conversation notes"
                      hint={`${quickNoteFullDraft.length} / 600 characters`}
                    >
                      <Textarea
                        id="quick-note-full"
                        rows={6}
                        maxLength={600}
                        disabled={quickNoteBusy}
                        value={quickNoteFullDraft}
                        onChange={(e) => {
                          setQuickNoteFullDraft(e.target.value);
                          setConfirmDiscardQuickNote(false);
                        }}
                        placeholder="Edit full notes..."
                        className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
                      />
                    </FormField>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-border/60">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Follow-up reminder
                    </span>
                    {quickNoteFollowUp && (
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          quickNoteFollowUp < today
                            ? 'text-danger'
                            : quickNoteFollowUp === today
                            ? 'text-warning'
                            : 'text-muted-foreground'
                        }`}
                      >
                        {quickNoteFollowUp < today
                          ? 'Overdue'
                          : quickNoteFollowUp === today
                          ? 'Due today'
                          : `Scheduled ${formatDate(quickNoteFollowUp)}`}
                      </span>
                    )}
                  </div>
                  <Input
                    id="quick-note-follow-up"
                    type="date"
                    aria-label="Follow-up reminder date"
                    disabled={quickNoteBusy}
                    value={quickNoteFollowUp}
                    onChange={(e) => {
                      setQuickNoteFollowUp(e.target.value);
                      setConfirmDiscardQuickNote(false);
                    }}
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
                        size="sm"
                        variant={quickNoteFollowUp === preset.value ? 'primary' : 'secondary'}
                        disabled={quickNoteBusy}
                        onClick={() => {
                          setQuickNoteFollowUp(preset.value);
                          setConfirmDiscardQuickNote(false);
                        }}
                      >
                        {preset.label}
                      </Button>
                    ))}
                    {quickNoteFollowUp && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={quickNoteBusy}
                        onClick={() => {
                          setQuickNoteFollowUp('');
                          setConfirmDiscardQuickNote(false);
                        }}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>

                {confirmDiscardQuickNote && (
                  <div
                    role="alert"
                    className="kapt-badge-in rounded-xl border border-warning bg-warning-soft p-4 space-y-2"
                  >
                    <p className="text-sm font-medium text-foreground">
                      Discard your unsaved note and reminder changes?
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setConfirmDiscardQuickNote(false)}
                      >
                        Keep editing
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setQuickNoteLeadId(null);
                          setQuickNoteDraft('');
                          setConfirmDiscardQuickNote(false);
                        }}
                      >
                        Discard changes
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <SheetFooter className="border-t border-border/60">
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={quickNoteBusy}
                    onClick={requestCloseQuickNoteDrawer}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={quickNoteBusy}
                    disabled={quickNoteBusy || !isQuickNoteDirty}
                    onClick={() => void handleSaveQuickNote()}
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {quickNoteBusy ? 'Saving...' : 'Save note & reminder'}
                  </Button>
                </div>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
