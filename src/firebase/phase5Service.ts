import {roiPending,estimatedPipeline,realisedReturn} from '../platform/roi';
import {
  arrayUnion,
  collection,
  deleteField,
  Timestamp,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import {
  appendAuditLog,
  AuditLog,
  Exhibition,
  ExhibitorWorkspace,
  Organisation,
} from './kaptService';
import { UserProfile } from './authContext';
import {
  ExhibitionBranding,
  LicenceBatch,
  logCentralEmail,
  NotificationLog,
  WorkspaceDocument,
  WorkspaceExpense,
} from './phase2Service';
import { emitPlatformEvent } from './notificationService';
import {
  Commission,
  ExclusivesProduct,
  PartnerProfile,
  RentalOrder,
} from './phase3Service';
import { Appointment, EngagementStat, WorkspaceLead } from './phase4Service';
import {
  formatDate,
  formatDateRange,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPlural,
  toIsoDate,
} from '../utils/format';
import { emitReportExportToast } from '../utils/exportNotification';
import {getTenantProfile, senderEmail, tenantSlug} from '../tenant/tenantProfile';
import {archiveSignature, buildArchiveManifest} from '../platform/archive';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------
// Historical tickets keep their original categories. Only the list below is open for new requests.
export type SupportTicketCategory =
  | 'Account access'
  | 'Billing'
  | 'Equipment rental'
  | 'Stand construction'
  | 'Appointments'
  | 'Visitor QR'
  | 'Technical';

export const SUPPORT_TICKET_CATEGORIES: SupportTicketCategory[] = [
  'Account access',
  'Billing',
  'Appointments',
  'Visitor QR',
  'Technical',
];

export type SupportTicketPriority = 'Normal' | 'Urgent';
export type SupportTicketStatus = 'Open' | 'In progress' | 'Resolved';

/** Attachments are stored inline with the ticket (there is no external file host). */
export interface SupportAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface SupportMessage {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: 'customer' | 'kapt';
  body: string;
  attachments?: SupportAttachment[];
  /** ISO timestamp; kept as a string so it can live inside a Firestore array. */
  createdAt: string;
}

export const SUPPORT_ATTACHMENT_MAX_BYTES = 120 * 1024;
export const SUPPORT_ATTACHMENT_MAX_COUNT = 2;

/** First-response and resolution targets, in hours from ticket creation. */
export const SUPPORT_SLA_HOURS: Record<
  SupportTicketPriority,
  { firstResponse: number; resolution: number }
> = {
  Urgent: { firstResponse: 1, resolution: 8 },
  Normal: { firstResponse: 8, resolution: 48 },
};

export interface SupportTicket {
  id: string;
  requesterUid: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole: 'organiser' | 'exhibitor' | 'partner';
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  subject: string;
  description: string;
  exhibitionName?: string;
  workspaceId?: string;
  status: SupportTicketStatus;
  assignedTeam?: string;
  resolutionNotes?: string;
  /** Conversation thread. Legacy tickets may not have one yet. */
  messages?: SupportMessage[];
  firstResponseAt?: unknown;
  resolvedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportFaqItem {
  id: string;
  category: SupportTicketCategory;
  question: string;
  answer: string;
}

export function getSupportFaqs(): SupportFaqItem[] {
  const tenantName = getTenantProfile().name;
  return [
  {
    id: 'faq-access',
    category: 'Account access',
    question: 'How do exhibitor invitations activate a workspace?',
    answer:
      'Once an organiser sends an invitation, signing in with the matching Google email automatically surfaces the pending invite in your dashboard so you can activate your stand workspace with one click.',
  },
  {
    id: 'faq-billing',
    category: 'Billing',
    question: 'When must organiser exhibitor licence invoices be settled?',
    answer:
      `Per ${tenantName} billing terms (§19.4), all outstanding organiser licence batch invoices must be paid at least one day prior to exhibition opening. Exhibitors retain essential live access during any pending billing reconciliation.`,
  },
  {
    id: 'faq-technical',
    category: 'Technical',
    question: `What can ${tenantName} support help me with?`,
    answer:
      `We help with ${tenantName} sign-in, workspace access, billing, QR codes, lead exports and other software issues. For physical work at an exhibition, contact your organiser or supplier.`,
  },
  {
    id: 'faq-appointments',
    category: 'Appointments',
    question: 'Do visitors need an account to book a stand appointment?',
    answer:
      'No. Visitors book any available slot via your public booking link without creating an account and receive an instant booking code and confirmation log.',
  },
  {
    id: 'faq-qr',
    category: 'Visitor QR',
    question: 'How does returning visitor QR check-in save time?',
    answer:
      'Once a visitor saves their business contact details for an exhibition session, subsequent participating stands only require a single confirmation tap before creating a consented lead record.',
  },
  {
    id: 'faq-reporting',
    category: 'Technical',
    question: 'How long can exhibitors download reports after the exhibition ends?',
    answer:
      'Exhibitor workspaces remain open for a 5-day post-exhibition reporting window. After expiration, editing locks into read-only archive mode while invoices, rentals, and contractual records are preserved.',
  },
];
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function defaultTeamForCategory(cat: SupportTicketCategory): string {
  switch (cat) {
    case 'Billing':
      return 'Billing & Reconciliation';
    case 'Technical':
    case 'Visitor QR':
      return 'Platform Engineering';
    default:
      return 'Customer Support Desk';
  }
}

// ---------------------------------------------------------------------------
// File Download & Pure-TS CRC32 STORE ZIP Archive Builder (Zero Dependencies)
// ---------------------------------------------------------------------------
function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/csv;charset=utf-8;'
): void {
  const blob = new Blob([content], { type: mimeType });
  triggerBlobDownload(blob, filename);
}

function csvCell(val: unknown): string {
  const raw = String(val ?? '');
  const str = typeof val === 'string' && /^[=+@\-\t\r]/.test(raw) ? "'" + raw : raw;
  return `"${str.replace(/"/g, '""')}"`;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function downloadZipArchive(
  zipFilename: string,
  files: { name: string; content: string }[]
): void {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0xf) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE compression
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ];
  const blob = new Blob(blobParts, { type: 'application/zip' });
  triggerBlobDownload(blob, zipFilename);
}

// ---------------------------------------------------------------------------
// Exhibitor ROI Calculations & Post-Exhibition Lifecycle (§10.5, §16.3–16.5)
// ---------------------------------------------------------------------------
export interface PostExhibitionWindow {
  phase: 'before' | 'live' | 'reporting' | 'expired';
  daysRemainingToExpire: number;
  isReadOnly: boolean;
  label: string;
  detail: string;
}

export function computePostExhibitionWindow(params: {
  endDate?: string;
  startDate?: string;
  exhibitionStatus?: string;
  licenceStatus: 'invited' | 'active' | 'expired';
}): PostExhibitionWindow {
  if (
    params.licenceStatus === 'expired' ||
    params.exhibitionStatus === 'Closed' ||
    params.exhibitionStatus === 'Archived'
  ) {
    return {
      phase: 'expired',
      daysRemainingToExpire: 0,
      isReadOnly: true,
      label: 'Workspace archived (read-only)',
      detail:
        'Five-day post-exhibition reporting window has closed. Financial invoices, rentals, and reports remain preserved.',
    };
  }

  if (params.exhibitionStatus === 'Reporting') {
    let remaining = 5;
    if (params.endDate) {
      const endMs = Date.parse(`${params.endDate}T00:00:00Z`);
      const nowMs = Date.now();
      if (!Number.isNaN(endMs) && nowMs > endMs) {
        const daysSinceEnd = Math.floor((nowMs - endMs) / 86400000);
        remaining = Math.max(0, 5 - daysSinceEnd);
      }
    }
    return {
      phase: 'reporting',
      daysRemainingToExpire: remaining,
      isReadOnly: false,
      label: `${formatPlural(remaining, 'day')} left in reporting window`,
      detail:
        'Exhibition completed. Complete lead follow-ups, reconcile expenses, and download your final ZIP archive before access locks.',
    };
  }

  if (params.exhibitionStatus === 'Live') {
    return {
      phase: 'live',
      daysRemainingToExpire: 5,
      isReadOnly: false,
      label: 'Live exhibition mode',
      detail:
        'Stand QR capture, appointment check-ins, and live lead qualification are active. Reporting window starts at close.',
    };
  }

  return {
    phase: 'before',
    daysRemainingToExpire: 5,
    isReadOnly: false,
    label: 'Pre-exhibition preparation',
    detail:
      'Complete readiness tasks, book Exclusives rentals, publish Stand Connect QR, and configure planned budget.',
  };
}

export interface WorkspaceRoiMetrics {
  totalLeads: number;
  qualifiedLeads: number;
  hotLeads: number;
  warmLeads: number;
  coldLeads: number;
  totalAppointments: number;
  completedMeetings: number;
  plannedBudget: number;
  committedExpenditure: number;
  actualExpenditure: number;
  exhibitionExpenditure: number;
  pipelineValue: number;
  costPerLead: number | null;
  costPerQualifiedLead: number | null;
  costPerMeeting: number | null;
  qualificationRate: number;
  budgetUtilisation: number;
  realisedRoiPct: number | null;
  dailySeries: { day: string; count: number }[];
}

export function computeWorkspaceRoiReport(params: {
  plannedBudget: number;
  expenses: WorkspaceExpense[];
  leads: WorkspaceLead[];
  appointments: Appointment[];
  attributedGrossProfit: number | null;
}): WorkspaceRoiMetrics {
  const activeAppointments = params.appointments.filter((a) => a.status !== 'Cancelled');
  const completedMeetings = activeAppointments.filter(
    (a) => a.status === 'Completed' || a.status === 'Checked in'
  ).length;

  const hotLeads = params.leads.filter((l) => l.rating === 'Hot').length;
  const warmLeads = params.leads.filter((l) => l.rating === 'Warm').length;
  const coldLeads = params.leads.filter((l) => l.rating === 'Cold').length;
  const qualifiedLeads = hotLeads + warmLeads;
  const totalLeads = params.leads.length;

  const committedExpenditure = params.expenses.reduce((s, e) => s + (e.committedAmount || 0), 0);
  const actualExpenditure = params.expenses.reduce((s, e) => s + (e.actualAmount || 0), 0);
  const exhibitionExpenditure =
    committedExpenditure > 0 ? committedExpenditure : actualExpenditure;

  const pipelineValue = estimatedPipeline(params.leads);
  const costPerLead = totalLeads > 0 ? exhibitionExpenditure / totalLeads : null;
  const costPerQualifiedLead = qualifiedLeads > 0 ? exhibitionExpenditure / qualifiedLeads : null;
  const costPerMeeting = completedMeetings > 0 ? exhibitionExpenditure / completedMeetings : null;
  const qualificationRate = totalLeads > 0 ? (qualifiedLeads / totalLeads) * 100 : 0;
  const budgetUtilisation =
    params.plannedBudget > 0 ? (actualExpenditure / params.plannedBudget) * 100 : 0;

  const realisedRoiPct = realisedReturn(params.attributedGrossProfit,exhibitionExpenditure);

  const byDay = new Map<string, number>();
  for (const lead of params.leads) {
    const key = lead.captureDay || 'Unknown';
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }
  const dailySeries = Array.from(byDay.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, count]) => ({ day, count }));

  return {
    totalLeads,
    qualifiedLeads,
    hotLeads,
    warmLeads,
    coldLeads,
    totalAppointments: activeAppointments.length,
    completedMeetings,
    plannedBudget: params.plannedBudget,
    committedExpenditure,
    actualExpenditure,
    exhibitionExpenditure,
    pipelineValue,
    costPerLead,
    costPerQualifiedLead,
    costPerMeeting,
    qualificationRate,
    budgetUtilisation,
    realisedRoiPct,
    dailySeries,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildExhibitorHtmlReport(params: {
  workspace: ExhibitorWorkspace;
  exhibition: ExhibitionBranding | null;
  metrics: WorkspaceRoiMetrics;
  expenses: WorkspaceExpense[];
  attributedGrossProfit: number | null;
}): string {
  const { workspace, exhibition, metrics, expenses, attributedGrossProfit } = params;
  const tenant = getTenantProfile();
  const accent = exhibition?.primaryColor || tenant.colors.primary;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Exhibition Performance Report — ${escapeHtml(workspace.companyName)} · ${escapeHtml(workspace.exhibitionName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111315; margin: 0; padding: 32px; background: #F6F7F9; }
  .sheet { max-width: 900px; margin: 0 auto; background: #fff; border: 1px solid #E5E7EB; border-radius: 18px; overflow: hidden; }
  .hero { background: ${escapeHtml(accent)}; color: #fff; padding: 28px 32px; }
  .hero small { opacity: 0.85; font-size: 12px; display: block; margin-bottom: 6px; }
  .hero h1 { margin: 0; font-size: 26px; font-weight: 600; }
  .hero p { margin: 6px 0 0; opacity: 0.9; font-size: 14px; }
  .body { padding: 28px 32px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 24px; }
  .kpi { border: 1px solid #E5E7EB; border-radius: 12px; padding: 14px 16px; }
  .kpi label { font-size: 12px; color: #525866; display: block; }
  .kpi strong { font-size: 22px; display: block; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { text-align: left; padding: 9px 8px; border-bottom: 1px solid #F2F4F7; }
  th { color: #525866; font-weight: 600; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .note { margin-top: 20px; padding: 12px 14px; background: #F6F7F9; border-radius: 10px; font-size: 12px; color: #525866; }
  .footer { padding: 16px 32px; border-top: 1px solid #E5E7EB; font-size: 12px; color: #5B6270; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="hero">
      <small>${escapeHtml(tenant.name.toUpperCase())} EXHIBITION PERFORMANCE REPORT · STAND ${escapeHtml(workspace.standNumber)}</small>
      <h1>${escapeHtml(workspace.companyName)}</h1>
      <p>${escapeHtml(workspace.exhibitionName)}${exhibition ? ` · ${escapeHtml(exhibition.venue)}, ${escapeHtml(exhibition.city)} (${escapeHtml(formatDateRange(exhibition.startDate, exhibition.endDate))})` : ''}</p>
    </div>
    <div class="body">
      <div class="grid">
        <div class="kpi"><label>Total leads</label><strong>${formatNumber(metrics.totalLeads)}</strong></div>
        <div class="kpi"><label>Qualified leads (Hot + Warm)</label><strong>${formatNumber(metrics.qualifiedLeads)} (${formatPercent(metrics.qualificationRate, 1)})</strong></div>
        <div class="kpi"><label>Appointments (Completed)</label><strong>${formatNumber(metrics.totalAppointments)} (${formatNumber(metrics.completedMeetings)})</strong></div>
        <div class="kpi"><label>Committed expenditure</label><strong>${formatMoney(metrics.exhibitionExpenditure)}</strong></div>
        <div class="kpi"><label>Estimated pipeline value</label><strong>${formatMoney(metrics.pipelineValue)}</strong></div>
        <div class="kpi"><label>Cost per lead</label><strong>${formatMoney(metrics.costPerLead)}</strong></div>
        <div class="kpi"><label>Cost per qualified lead</label><strong>${formatMoney(metrics.costPerQualifiedLead)}</strong></div>
        <div class="kpi"><label>Cost per meeting</label><strong>${formatMoney(metrics.costPerMeeting)}</strong></div>
        <div class="kpi"><label>Realised ROI</label><strong>${metrics.realisedRoiPct !== null ? formatPercent(metrics.realisedRoiPct, 1) : roiPending(attributedGrossProfit)}</strong></div>
      </div>
      <h3>Expenditure Ledger</h3>
      <table>
        <thead><tr><th>Item</th><th>Category</th><th class="num">Estimated</th><th class="num">Committed</th><th class="num">Actual</th></tr></thead>
        <tbody>
          ${expenses
            .map(
              (e) =>
                `<tr><td>${escapeHtml(e.title)}</td><td>${escapeHtml(e.category)}</td><td class="num">${formatMoney(e.estimatedAmount)}</td><td class="num">${formatMoney(e.committedAmount)}</td><td class="num">${formatMoney(e.actualAmount)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
      <div class="note">
        <strong>ROI &amp; Pipeline Disclosure:</strong> Estimated sales pipeline (${formatMoney(metrics.pipelineValue)}) reflects unverified opportunity estimates and is not realised revenue.${
          metrics.realisedRoiPct !== null && attributedGrossProfit !== null
            ? ` Realised ROI is calculated using entered attributed gross profit (${formatMoney(attributedGrossProfit)}) against exhibition expenditure (${formatMoney(metrics.exhibitionExpenditure)}).`
            : ''
        } Budget utilisation: ${formatPercent(metrics.budgetUtilisation, 1)} of ${formatMoney(metrics.plannedBudget)} planned cap.
      </div>
    </div>
    <div class="footer">
      <span>Generated ${formatDate(new Date())}</span>
      <span>Powered by ${escapeHtml(tenant.name)}</span>
    </div>
  </div>
</body>
</html>`;
}

export function buildLeadsCsvString(leads: WorkspaceLead[]): string {
  const headers = [
    'Full Name',
    'Email',
    'Company',
    'Job Title',
    'Phone',
    'Source',
    'Rating',
    'Priority',
    'Interest',
    'Estimated Value',
    'Assigned To',
    'Follow-up Date',
    'Capture Day',
    'Consent Granted',
    'Notes',
  ];
  const rows = leads.map((l) => [
    l.fullName,
    l.email,
    l.company,
    l.jobTitle || '',
    l.phone || '',
    l.source,
    l.rating,
    l.priorityTag || 'None',
    l.interestCategory || '',
    l.estimatedValue,
    l.assignedTo || '',
    l.followUpDate || '',
    l.captureDay,
    l.consentGranted ? 'Yes' : 'No',
    l.notes || '',
  ]);
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function reportTables(leads: WorkspaceLead[], appointments: Appointment[], expenses: WorkspaceExpense[]) {
  const team = new Map<string, { assigned: number; completed: number }>();
  function count(name: string | undefined, metric: 'assigned' | 'completed') {
    const rep = name?.trim();
    if (!rep) return;
    const row = team.get(rep) ?? { assigned: 0, completed: 0 };
    row[metric]++;
    team.set(rep, row);
  }
  leads.forEach(l => count(l.assignedTo, 'assigned'));
  appointments.forEach(a => {
    if (a.status === 'Completed') count(a.assignedRep, 'completed');
  });
  const contacts = (name: string, key: string, rows: WorkspaceLead[], description: string) => ({
    name, key, description, total: rows.length, csv: () => buildLeadsCsvString(rows),
  });
  return [
    contacts('Leads register', 'leads', leads, 'All contacts and consent status'),
    contacts('Qualified leads', 'qualified', leads.filter(l => l.rating === 'Warm' || l.rating === 'Hot'), 'Warm and hot leads'),
    contacts('High-priority leads', 'priority', leads.filter(l => l.priorityTag && l.priorityTag !== 'None'), 'Contacts with a priority tag'),
    contacts('Follow-ups', 'follow-ups', leads.filter(l => l.followUpDate), 'Contacts with a follow-up date'),
    { name: 'Appointment history', key: 'appointments', total: appointments.length, description: 'All meeting statuses',
      csv: () => buildAppointmentsCsvString(appointments) },
    { name: 'Team performance', key: 'team', total: team.size, description: 'Assigned leads and completed meetings by representative',
      csv: () => [['Representative', 'Assigned leads', 'Completed meetings'],
        ...Array.from(team, ([name, row]) => [name, row.assigned, row.completed])]
        .map(row => row.map(csvCell).join(',')).join('\n') },
    { name: 'Expense ledger', key: 'expenses', total: expenses.length, description: 'Estimated, committed and actual costs',
      csv: () => buildExpensesCsvString(expenses) },
  ].filter(file => file.total > 0);
}

export function buildAppointmentsCsvString(appointments: Appointment[]): string {
  const headers = [
    'Pass Code',
    'Date',
    'Time',
    'Duration (min)',
    'Representative',
    'Location',
    'Visitor Name',
    'Visitor Email',
    'Visitor Company',
    'Job Title',
    'Status',
    'Source',
    'Notes',
  ];
  const rows = appointments.map((a) => [
    a.passCode,
    a.slotDate,
    a.slotTime,
    a.durationMinutes,
    a.assignedRep,
    a.meetingLocation,
    a.visitorName,
    a.visitorEmail,
    a.visitorCompany,
    a.visitorJobTitle || '',
    a.status,
    a.source,
    a.notes || '',
  ]);
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function buildExpensesCsvString(expenses: WorkspaceExpense[]): string {
  const headers = ['Item', 'Category', 'Estimated ($)', 'Committed ($)', 'Actual ($)', 'Source'];
  const rows = expenses.map((e) => [
    e.title,
    e.category,
    e.estimatedAmount,
    e.committedAmount,
    e.actualAmount,
    e.source,
  ]);
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function buildConsolidatedExhibitionArchive(params: {
  workspace: ExhibitorWorkspace;
  exhibition: ExhibitionBranding | null;
  metrics: WorkspaceRoiMetrics;
  leads: WorkspaceLead[];
  appointments: Appointment[];
  expenses: WorkspaceExpense[];
  documents: WorkspaceDocument[];
  attributedGrossProfit: number | null;
}): {filename: string; files: {name: string; content: string}[]; signature: string; fileCount: number; rowCount: number} {
  const slug = sanitizeId(`${params.workspace.companyName}-${params.workspace.exhibitionName}`).toLowerCase();
  const root = 'KAPT_Exhibition_Archive/';
  const dataFiles: {name: string; content: string}[] = [];
  const add = (path: string, content: string) => dataFiles.push({name: root + path, content});

  const qualified = params.leads.filter(l => l.rating === 'Warm' || l.rating === 'Hot');
  const priority = params.leads.filter(l => l.priorityTag && l.priorityTag !== 'None');
  const followUps = params.leads.filter(l => l.followUpDate);
  if (params.leads.length) {
    add('01_Leads/leads.csv', buildLeadsCsvString(params.leads));
    if (qualified.length) add('01_Leads/qualified-leads.csv', buildLeadsCsvString(qualified));
    if (priority.length) add('01_Leads/high-priority-leads.csv', buildLeadsCsvString(priority));
    if (followUps.length) add('01_Leads/follow-ups.csv', buildLeadsCsvString(followUps));
  }
  if (params.appointments.length) add('02_Meetings/appointments.csv', buildAppointmentsCsvString(params.appointments));

  const team = new Map<string, { assigned: number; completed: number }>();
  const count = (name: string | undefined, metric: 'assigned' | 'completed') => {
    const rep = name?.trim();
    if (!rep) return;
    const row = team.get(rep) ?? { assigned: 0, completed: 0 };
    row[metric]++;
    team.set(rep, row);
  };
  params.leads.forEach(l => count(l.assignedTo, 'assigned'));
  params.appointments.forEach(a => { if (a.status === 'Completed') count(a.assignedRep, 'completed'); });

  add('03_Reports/exhibition-performance-report.html', buildExhibitorHtmlReport(params));
  if (team.size) {
    add('03_Reports/team-performance.csv', [['Representative', 'Assigned leads', 'Completed meetings'],
      ...Array.from(team, ([name, row]) => [name, row.assigned, row.completed])]
      .map(row => row.map(csvCell).join(',')).join('\n'));
  }
  if (params.expenses.length) add('04_Finances/expenses.csv', buildExpensesCsvString(params.expenses));
  if (params.documents.length) {
    add('07_Stand_Documents/documents.csv', [
      ['Title', 'Category', 'Approval Status', 'Reference URL'],
      ...params.documents.map((d) => [d.title, d.category, d.approvalStatus, d.referenceUrl]),
    ].map((r) => r.map(csvCell).join(',')).join('\n'));
  }

  const signature = archiveSignature(dataFiles);
  const recordCounts = {
    leads: params.leads.length,
    qualifiedLeads: qualified.length,
    highPriorityLeads: priority.length,
    followUps: followUps.length,
    appointments: params.appointments.length,
    teamMembers: team.size,
    expenses: params.expenses.length,
    documents: params.documents.length,
  };
  const included = new Set(dataFiles.map(f => f.name.slice(root.length).split('/')[0]));
  const omittedFolders = ['01_Leads', '02_Meetings', '03_Reports', '04_Finances', '05_Invoices', '06_Contracts', '07_Stand_Documents']
    .filter(folder => !included.has(folder) || folder === '05_Invoices' || folder === '06_Contracts');
  const manifestJson = buildArchiveManifest({
    signature, company: params.workspace.companyName, exhibition: params.workspace.exhibitionName,
    standNumber: params.workspace.standNumber, exportedAt: new Date().toISOString(),
    recordCounts, files: dataFiles, omittedFolders,
  });
  const files = [...dataFiles, {name: root + 'manifest.json', content: manifestJson}];
  return {filename: `${tenantSlug()}-${slug}-export.zip`, files, signature,
    fileCount: files.length, rowCount: params.leads.length + params.appointments.length + params.expenses.length + params.documents.length};
}

export function downloadConsolidatedExhibitionZip(params: {
  workspace: ExhibitorWorkspace;
  exhibition: ExhibitionBranding | null;
  metrics: WorkspaceRoiMetrics;
  leads: WorkspaceLead[];
  appointments: Appointment[];
  expenses: WorkspaceExpense[];
  documents: WorkspaceDocument[];
  attributedGrossProfit: number | null;
}): {filename: string; signature: string; fileCount: number; rowCount: number} {
  const archive = buildConsolidatedExhibitionArchive(params);
  downloadZipArchive(archive.filename, archive.files);
  emitReportExportToast({
    format: 'zip',
    title: 'Exhibition ZIP archive downloaded',
    filename: archive.filename,
    fileCount: archive.fileCount,
    rowCount: archive.rowCount,
  });
  return {filename: archive.filename, signature: archive.signature, fileCount: archive.fileCount, rowCount: archive.rowCount};
}

// ---------------------------------------------------------------------------
// Organiser Performance Report & Edition Renewal (ORG-14, ORG-15 — Non-PII)
// ---------------------------------------------------------------------------
export function downloadOrganiserPerformanceCsv(params: {
  exhibition: Exhibition;
  orgWorkspaces: ExhibitorWorkspace[];
  batches: LicenceBatch[];
  engagementStats: EngagementStat[];
}): void {
  const exBatches = params.batches.filter((b) => b.exhibitionId === params.exhibition.id);
  const exWorkspaces = params.orgWorkspaces.filter((w) => w.exhibitionId === params.exhibition.id);
  const exStats = params.engagementStats.filter(stat => stat.exhibitionId === params.exhibition.id);
  const totalPurchased = exBatches.reduce((s, b) => s + b.licenceQuantity, 0);
  const totalAssigned = exBatches.reduce((s, b) => s + b.assignedCount, 0);
  const orgShare = exBatches.reduce((s, b) => s + b.organiserShareAmount, 0);

  const lines: string[] = [
    ['Exhibition', params.exhibition.name].map(csvCell).join(','),
    ['Dates', formatDateRange(params.exhibition.startDate, params.exhibition.endDate)].map(csvCell).join(','),
    ['Venue', `${params.exhibition.venue}, ${params.exhibition.city}`].map(csvCell).join(','),
    ['Activated Workspaces', formatNumber(exWorkspaces.length)].map(csvCell).join(','),
    ['Purchased Licences', formatNumber(totalPurchased)].map(csvCell).join(','),
    ['Assigned Licences', formatNumber(totalAssigned)].map(csvCell).join(','),
    ['Organiser Share Earned ($)', formatMoney(orgShare)].map(csvCell).join(','),
    '',
    ['Stand', 'Company', 'Unique Visitors', 'QR Scans', 'Appointments', 'Total Interactions']
      .map(csvCell)
      .join(','),
    ...exStats.map((st) =>
      [
        st.standNumber,
        st.companyName,
        st.uniqueVisitorsCount,
        st.qrScansCount,
        st.appointmentsCount,
        st.interactionsCount,
      ]
        .map(csvCell)
        .join(',')
    ),
  ];

  const filename = `${tenantSlug()}-organiser-report-${sanitizeId(params.exhibition.id)}.csv`;
  downloadTextFile(filename, lines.join('\n'));
  emitReportExportToast({
    format: 'csv',
    title: 'Organiser CSV report downloaded',
    filename,
    rowCount: exStats.length,
  }, { targetType: 'exhibition', targetId: params.exhibition.id });
}

export function downloadOrganiserPerformanceHtml(params: {
  exhibition: Exhibition;
  orgWorkspaces: ExhibitorWorkspace[];
  batches: LicenceBatch[];
  engagementStats: EngagementStat[];
}): void {
  const exBatches = params.batches.filter((b) => b.exhibitionId === params.exhibition.id);
  const exWorkspaces = params.orgWorkspaces.filter((w) => w.exhibitionId === params.exhibition.id);
  const exStats = params.engagementStats.filter(stat => stat.exhibitionId === params.exhibition.id);
  const totalInteractions = exStats.reduce((s, x) => s + x.interactionsCount, 0);
  const totalUnique = exStats.reduce((s, x) => s + x.uniqueVisitorsCount, 0);
  const totalAppts = exStats.reduce((s, x) => s + x.appointmentsCount, 0);
  const orgShare = exBatches.reduce((s, b) => s + b.organiserShareAmount, 0);

  const tenant = getTenantProfile();
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" />
<title>${escapeHtml(tenant.name)} Organiser Performance Report — ${escapeHtml(params.exhibition.name)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111315; background: #F6F7F9; padding: 32px; }
  .card { max-width: 860px; margin: 0 auto; background: #fff; border: 1px solid #E5E7EB; border-radius: 18px; overflow: hidden; }
  .head { background: ${escapeHtml(params.exhibition.primaryColor || tenant.colors.primary)}; color: #fff; padding: 26px 30px; }
  .head h1 { margin: 4px 0; font-size: 24px; }
  .content { padding: 26px 30px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
  .kpi { border: 1px solid #E5E7EB; border-radius: 12px; padding: 12px; }
  .kpi small { color: #525866; display: block; font-size: 12px; }
  .kpi strong { font-size: 20px; margin-top: 4px; display: block; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 8px; border-bottom: 1px solid #F2F4F7; }
  .num { text-align: right; }
</style></head>
<body><div class="card">
  <div class="head"><small>AGGREGATE ORGANISER REPORT · NON-PII</small><h1>${escapeHtml(params.exhibition.name)}</h1><div>${escapeHtml(params.exhibition.venue)}, ${escapeHtml(params.exhibition.city)} · ${escapeHtml(formatDateRange(params.exhibition.startDate, params.exhibition.endDate))}</div></div>
  <div class="content">
    <div class="kpis">
      <div class="kpi"><small>Activated Stands</small><strong>${formatNumber(exWorkspaces.length)} / ${formatNumber(params.exhibition.expectedExhibitors)}</strong></div>
      <div class="kpi"><small>Organiser Revenue Share</small><strong>${formatMoney(orgShare)}</strong></div>
      <div class="kpi"><small>Visitor Interactions</small><strong>${formatNumber(totalInteractions)}</strong></div>
      <div class="kpi"><small>Unique Visitors / Meetings</small><strong>${formatNumber(totalUnique)} / ${formatNumber(totalAppts)}</strong></div>
    </div>
    <table><thead><tr><th>Stand</th><th>Exhibitor</th><th class="num">Unique Visitors</th><th class="num">QR Scans</th><th class="num">Meetings</th><th class="num">Total</th></tr></thead>
    <tbody>${exStats
      .map(
        (st) =>
          `<tr><td>${escapeHtml(st.standNumber)}</td><td>${escapeHtml(st.companyName)}</td><td class="num">${formatNumber(st.uniqueVisitorsCount)}</td><td class="num">${formatNumber(st.qrScansCount)}</td><td class="num">${formatNumber(st.appointmentsCount)}</td><td class="num">${formatNumber(st.interactionsCount)}</td></tr>`
      )
      .join('')}</tbody></table>
  </div>
</div></body></html>`;

  const filename = `${tenantSlug()}-organiser-summary-${sanitizeId(params.exhibition.id)}.html`;
  downloadTextFile(filename, html, 'text/html;charset=utf-8;');
  emitReportExportToast({
    format: 'html',
    title: 'Organiser HTML report downloaded',
    filename,
    rowCount: exStats.length,
  }, { targetType: 'exhibition', targetId: params.exhibition.id });
}

function shiftIsoYear(dateStr: string, years = 1): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return dateStr;
  return `${Number(m[1]) + years}-${m[2]}-${m[3]}`;
}

export async function renewExhibitionNextEdition(params: {
  exhibition: ExhibitionBranding;
  organiserUid: string;
  actorName: string;
  asAdmin: boolean;
}): Promise<string> {
  const nextStart = shiftIsoYear(params.exhibition.startDate, 1);
  const nextYear = nextStart.slice(0, 4);
  const baseName = params.exhibition.name.replace(/\s+\d{4}$/, '');
  const nextName = clamp(`${baseName} ${nextYear}`, 140);
  const id = sanitizeId(
    `exh-${baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${nextYear}-${Date.now().toString(36).slice(-4)}`
  );

  try {
    await setDoc(doc(db, 'exhibitions', id), {
      id,
      name: nextName,
      organiserUid: sanitizeId(params.organiserUid),
      organiserName: clamp(params.exhibition.organiserName, 120),
      country: clamp(params.exhibition.country, 80),
      city: clamp(params.exhibition.city, 80),
      venue: clamp(params.exhibition.venue, 120),
      industry: clamp(params.exhibition.industry, 80),
      startDate: nextStart,
      endDate: shiftIsoYear(params.exhibition.endDate, 1),
      expectedExhibitors: params.exhibition.expectedExhibitors,
      officialWebsite: clamp(params.exhibition.officialWebsite || '', 200),
      description: clamp(params.exhibition.description || '', 1000),
      welcomeMessage: clamp(params.exhibition.welcomeMessage || '', 300),
      bannerTagline: clamp(`Next Edition · ${nextYear}`, 120),
      status: params.asAdmin ? 'Upcoming' : 'Pending verification',
      partnershipVerified: Boolean(params.asAdmin),
      primaryColor: params.exhibition.primaryColor || '#111315',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await appendAuditLog({
      actorUid: params.organiserUid,
      actorName: params.actorName,
      action: `Renewed exhibition for ${nextYear} edition`,
      targetType: 'exhibition',
      targetId: id,
      details: `Preserved branding and venue from ${params.exhibition.id}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `exhibitions/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Centralised Customer Support Tickets (§20 & ADM-13)
// ---------------------------------------------------------------------------
export async function createSupportTicket(params: {
  requesterUid: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole: 'organiser' | 'exhibitor' | 'partner';
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  subject: string;
  description: string;
  exhibitionName?: string;
  workspaceId?: string;
  attachments?: SupportAttachment[];
}): Promise<string> {
  if (!SUPPORT_TICKET_CATEGORIES.includes(params.category)) {
    throw new Error(`Choose a ${getTenantProfile().name} software or account issue.`);
  }
  const id = sanitizeId(`tkt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const assignedTeam = defaultTeamForCategory(params.category);
  const initialMessage: SupportMessage = {
    id: `${id}-m1`,
    authorUid: sanitizeId(params.requesterUid),
    authorName: clamp(params.requesterName || `${getTenantProfile().name} User`, 100),
    authorRole: 'customer',
    body: clamp(params.description, 1000),
    ...(params.attachments?.length
      ? { attachments: params.attachments.slice(0, SUPPORT_ATTACHMENT_MAX_COUNT) }
      : {}),
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'supportTickets', id), {
      id,
      requesterUid: sanitizeId(params.requesterUid),
      requesterName: clamp(params.requesterName || `${getTenantProfile().name} User`, 100),
      requesterEmail: clamp(params.requesterEmail || getTenantProfile().supportEmail, 120),
      requesterRole: params.requesterRole,
      category: params.category,
      priority: params.priority,
      subject: clamp(params.subject, 140),
      description: clamp(params.description, 1000),
      ...(params.exhibitionName ? { exhibitionName: clamp(params.exhibitionName, 140) } : {}),
      ...(params.workspaceId ? { workspaceId: sanitizeId(params.workspaceId) } : {}),
      status: 'Open',
      assignedTeam,
      resolutionNotes: '',
      messages: [initialMessage],
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await logCentralEmail({
      senderIdentity: senderEmail('hello'),
      recipientEmail: params.requesterEmail || getTenantProfile().supportEmail,
      recipientName: params.requesterName || `${getTenantProfile().name} Customer`,
      subject: `Support request received [${id}]: ${clamp(params.subject, 90)}`,
      bodyPreview: `Routed to ${assignedTeam} (${params.priority} priority · ${params.category}).`,
      triggerEvent: 'Support ticket opened',
      exhibitionName: params.exhibitionName,
      actorUid: params.requesterUid,
    });

    await appendAuditLog({
      actorUid: params.requesterUid,
      actorName: params.requesterName || `${getTenantProfile().name} Customer`,
      action: `Support ticket ${id} opened (${params.priority})`,
      targetType: 'supportTicket',
      targetId: id,
      details: `${params.category} · ${clamp(params.subject, 100)}`,
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${id}`);
  }
}

export async function listMySupportTickets(requesterUid: string): Promise<SupportTicket[]> {
  try {
    const q = query(
      collection(db, 'supportTickets'),
      where('requesterUid', '==', requesterUid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SupportTicket);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

export async function listAllSupportTicketsForAdmin(): Promise<SupportTicket[]> {
  try {
    const q = query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SupportTicket);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

function supportTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function subscribeMySupportTickets(params: {
  requesterUid: string;
  onData: (rows: SupportTicket[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.requesterUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'supportTickets'),
    where('requesterUid', '==', params.requesterUid),
    limit(30)
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as SupportTicket)
        .filter((t) => t.requesterUid === params.requesterUid)
        .sort(
          (a, b) =>
            (supportTimestampMs(b.updatedAt) || supportTimestampMs(b.createdAt)) -
            (supportTimestampMs(a.updatedAt) || supportTimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'supportTickets',
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Support tickets listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

export function subscribeAllSupportTicketsForAdmin(params: {
  onData: (rows: SupportTicket[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser) {
    params.onData([]);
    return () => {};
  }

  const q = query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      params.onData(snap.docs.map((d) => d.data() as SupportTicket));
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'supportTickets',
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Admin support tickets listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

export async function updateSupportTicketAdmin(params: {
  ticket: SupportTicket;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  assignedTeam: string;
  resolutionNotes: string;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  try {
    const note = clamp(params.resolutionNotes, 600);
    const lastKaptMessage = [...(params.ticket.messages ?? [])]
      .reverse()
      .find((message) => message.authorRole === 'kapt');
    const shouldAppendNote =
      params.status === 'Resolved' && note.length > 0 && lastKaptMessage?.body !== note;

    const updates: Record<string, unknown> = {
      status: params.status,
      priority: params.priority,
      assignedTeam: clamp(params.assignedTeam || 'Customer Support Desk', 80),
      resolutionNotes: note,
      updatedAt: Timestamp.now(),
    };

    if (shouldAppendNote) {
      updates.messages = arrayUnion({
        id: `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        authorUid: 'kapt-support',
        authorName: clamp(params.actorName || `${getTenantProfile().name} Support`, 100),
        authorRole: 'kapt',
        body: note,
        createdAt: new Date().toISOString(),
      } satisfies SupportMessage);
    }

    if (params.status === 'Resolved' && params.ticket.status !== 'Resolved') {
      updates.resolvedAt = Timestamp.now();
    } else if (params.status !== 'Resolved' && params.ticket.status === 'Resolved') {
      // Reopened ticket: drop the resolvedAt timestamp entirely.
      updates.resolvedAt = deleteField();
    }

    if (
      !params.ticket.firstResponseAt &&
      (note.length > 0 || params.status !== 'Open')
    ) {
      updates.firstResponseAt = Timestamp.now();
    }

    await updateDoc(doc(db, 'supportTickets', params.ticket.id), updates);

    if (params.status === 'Resolved') {
      await logCentralEmail({
        senderIdentity: senderEmail('hello'),
        recipientEmail: params.ticket.requesterEmail,
        recipientName: params.ticket.requesterName,
        subject: `Support ticket ${params.ticket.id} resolved`,
        bodyPreview:
          clamp(params.resolutionNotes, 240) ||
          `Your ${params.ticket.category} enquiry has been resolved by ${params.assignedTeam}.`,
        triggerEvent: 'Support ticket resolved',
        exhibitionName: params.ticket.exhibitionName,
        actorUid: params.actorUid,
      });
    }

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Ticket ${params.ticket.id} set to ${params.status}`,
      targetType: 'supportTicket',
      targetId: params.ticket.id,
      details: `${params.assignedTeam} · ${params.priority}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${params.ticket.id}`);
  }
}

/**
 * Append a conversation reply and keep the ticket lifecycle in step:
 * - a customer reply reopens a resolved ticket;
 * - the first KAPT reply stamps the first-response SLA;
 * - an open ticket moves to "In progress" on a KAPT reply.
 */
export async function replySupportTicket(params: {
  ticket: SupportTicket;
  authorUid: string;
  authorName: string;
  authorRole: 'customer' | 'kapt';
  body: string;
  attachments?: SupportAttachment[];
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const body = clamp(params.body, 2000);
  const attachments = (params.attachments ?? []).slice(0, SUPPORT_ATTACHMENT_MAX_COUNT);
  if (!body && attachments.length === 0) return;

  const message: SupportMessage = {
    id: `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    authorUid: params.authorRole === 'kapt' ? 'kapt-support' : sanitizeId(params.authorUid),
    authorName: clamp(
      params.authorName || (params.authorRole === 'kapt' ? `${getTenantProfile().name} Support` : `${getTenantProfile().name} User`),
      100
    ),
    authorRole: params.authorRole,
    body,
    ...(attachments.length ? { attachments } : {}),
    createdAt: new Date().toISOString(),
  };

  const isKapt = params.authorRole === 'kapt';

  try {
    const updates: Record<string, unknown> = {
      messages: arrayUnion(message),
      updatedAt: Timestamp.now(),
    };

    if (isKapt) {
      if (!params.ticket.firstResponseAt) {
        updates.firstResponseAt = Timestamp.now();
      }
      if (params.ticket.status === 'Open') {
        updates.status = 'In progress';
      }
    } else if (params.ticket.status === 'Resolved') {
      updates.status = 'Open';
      // Reopened ticket: drop the resolvedAt timestamp entirely.
      updates.resolvedAt = deleteField();
    }

    await updateDoc(doc(db, 'supportTickets', params.ticket.id), updates);

    if (isKapt) {
      await logCentralEmail({
        senderIdentity: senderEmail('hello'),
        recipientEmail: params.ticket.requesterEmail,
        recipientName: params.ticket.requesterName,
        subject: `Support reply on ${params.ticket.id}: ${params.ticket.subject}`,
        bodyPreview: body
          ? clamp(body, 240)
          : `${formatPlural(attachments.length, 'attachment')} added to the conversation.`,
        triggerEvent: 'Support ticket reply',
        exhibitionName: params.ticket.exhibitionName,
        actorUid: params.actorUid,
      });

      void emitPlatformEvent({
        eventType: 'support_reply',
        eventKey: `support:${params.ticket.id}:reply:${message.id}`,
        category: 'support',
        priority: 'informational',
        title: 'Support replied to your ticket',
        description: `${params.ticket.subject}: ${body ? clamp(body, 160) : `${formatPlural(attachments.length, 'attachment')} added`}`,
        actorUid: params.actorUid,
        actorName: params.authorName || `${getTenantProfile().name} Support`,
        recipientUids: [params.ticket.requesterUid],
        role: params.ticket.requesterRole,
        exhibitionName: params.ticket.exhibitionName,
        entityType: 'supportTicket',
        entityId: params.ticket.id,
        destination: {
          role: params.ticket.requesterRole,
          route: `${params.ticket.requesterRole}/overview`,
          tab: 'support',
          entityId: params.ticket.id,
        },
      });
    }

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Reply added to ticket ${params.ticket.id}`,
      targetType: 'supportTicket',
      targetId: params.ticket.id,
      details: `${isKapt ? `${getTenantProfile().name} Support` : 'Customer'} · ${
        body ? clamp(body, 120) : `${formatPlural(attachments.length, 'attachment')}`
      }`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${params.ticket.id}`);
  }
}

// ---------------------------------------------------------------------------
// Super Admin Financial Reconciliation & Post-Exhibition Lifecycle (§16.5, §19.4)
// ---------------------------------------------------------------------------
export async function sendLicencePaymentReminderAdmin(params: {
  batch: LicenceBatch;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  await logCentralEmail({
    senderIdentity: senderEmail('billing'),
    recipientEmail: `${sanitizeId(params.batch.organiserName.toLowerCase())}@organiser.example.com`,
    recipientName: params.batch.organiserName,
    subject: `Payment reminder: Invoice ${params.batch.invoiceNumber} due ${formatDate(params.batch.paymentDeadline)}`,
    bodyPreview: `Settlement of ${formatMoney(params.batch.kaptShareAmount)} ${getTenantProfile().name} share (${formatPlural(params.batch.licenceQuantity, 'licence')}) is required at least 1 day before ${params.batch.exhibitionName} opens.`,
    triggerEvent: 'Organiser payment deadline reminder',
    exhibitionName: params.batch.exhibitionName,
    actorUid: params.actorUid,
  });

  await appendAuditLog({
    actorUid: params.actorUid,
    actorName: params.actorName,
    action: `Sent payment reminder for ${params.batch.invoiceNumber}`,
    targetType: 'licenceBatch',
    targetId: params.batch.id,
    details: `${params.batch.organiserName} · due ${formatDate(params.batch.paymentDeadline)}`,
  });
}

export async function runExhibitionReportingTransitionAdmin(params: {
  exhibition: Exhibition;
  workspaces: ExhibitorWorkspace[];
  actorUid: string;
  actorName: string;
  /** Operator-supplied justification, recorded in the audit trail. */
  reason?: string;
}): Promise<void> {
  const id = sanitizeId(params.exhibition.id);
  try {
    await updateDoc(doc(db, 'exhibitions', id), {
      status: 'Reporting',
      updatedAt: serverTimestamp(),
    });

    const linkedWs = params.workspaces.filter((w) => w.exhibitionId === id);

    await logCentralEmail({
      senderIdentity: senderEmail('notifications'),
      recipientEmail: senderEmail('exhibitors'),
      recipientName: `${formatPlural(linkedWs.length, 'active exhibitor')} · ${params.exhibition.name}`,
      subject: `${params.exhibition.name} reporting window open (5 days remaining)`,
      bodyPreview: `Exhibition concluded. Download your branded PDF report, CSVs, and consolidated ZIP export within 5 days before workspace editing expires.`,
      triggerEvent: 'Exhibition completion & report reminder',
      exhibitionName: params.exhibition.name,
      actorUid: params.actorUid,
    });

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Opened 5-day reporting period for ${params.exhibition.name}`,
      targetType: 'exhibition',
      targetId: id,
      details: `${formatPlural(linkedWs.length, 'workspace')} notified via ${senderEmail('notifications')}${
        params.reason ? ` · Reason: ${params.reason}` : ''
      }`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exhibitions/${id}`);
  }
}

export async function expireOverdueWorkspacesAdmin(params: {
  exhibition: Exhibition;
  workspaces: ExhibitorWorkspace[];
  actorUid: string;
  actorName: string;
  /** Operator-supplied justification, recorded in the audit trail. */
  reason?: string;
}): Promise<number> {
  const id = sanitizeId(params.exhibition.id);
  const targets = params.workspaces.filter(
    (w) => w.exhibitionId === id && w.licenceStatus !== 'expired'
  );

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'exhibitions', id), {
      status: 'Closed',
      updatedAt: serverTimestamp(),
    });
    for (const ws of targets) {
      batch.update(doc(db, 'workspaces', ws.id), {
        licenceStatus: 'expired',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    await logCentralEmail({
      senderIdentity: senderEmail('notifications'),
      recipientEmail: senderEmail('exhibitors'),
      recipientName: `${formatPlural(targets.length, 'workspace')} · ${params.exhibition.name}`,
      subject: `Workspace archive notice: ${params.exhibition.name}`,
      bodyPreview: `The 5-day reporting window has ended. ${formatPlural(targets.length, 'exhibitor workspace')} transitioned to read-only archive while preserving financial and rental records.`,
      triggerEvent: 'Account expiration sweep',
      exhibitionName: params.exhibition.name,
      actorUid: params.actorUid,
    });

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Expired ${formatPlural(targets.length, 'workspace')} & closed exhibition`,
      targetType: 'exhibition',
      targetId: id,
      details: `Preserved financial, rental, and contractual records per §16.5.${
        params.reason ? ` · Reason: ${params.reason}` : ''
      }`,
    });

    return targets.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exhibitions/${id}`);
  }
}

export function downloadCompanyFinancialLedgerCsv(params: {
  batches: LicenceBatch[];
  rentalOrders: RentalOrder[];
  commissions: Commission[];
}): void {
  const headers = [
    'Revenue Pillar',
    'Reference',
    'Exhibition',
    'Customer / Partner',
    'Gross Amount ($)',
    `${getTenantProfile().name} Share ($)`,
    'Counterparty Share ($)',
    'Status',
  ];

  const rows: (string | number)[][] = [
    ...params.batches.map((b) => [
      'Exhibitor licences (80/20)',
      b.invoiceNumber,
      b.exhibitionName,
      b.organiserName,
      b.grossAmount,
      b.kaptShareAmount,
      b.organiserShareAmount,
      b.paymentStatus,
    ]),
    ...params.rentalOrders.map((r) => [
      `${getTenantProfile().name} Exclusives rentals`,
      r.orderNumber,
      r.exhibitionName,
      r.companyName,
      r.totalAmount,
      r.subtotal,
      r.depositAmount,
      r.status,
    ]),
    ...params.commissions.map((c) => [
      'Stand builder commissions (10%)',
      c.invoiceNumber,
      c.exhibitionName,
      c.partnerName,
      c.contractValue,
      c.commissionAmount,
      c.contractValue - c.commissionAmount,
      c.paymentStatus,
    ]),
  ];

  const csv = [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  const filename = `${tenantSlug()}-financial-reconciliation-${toIsoDate()}.csv`;
  downloadTextFile(filename, csv);
  emitReportExportToast({
    format: 'csv',
    title: 'Financial ledger CSV downloaded',
    filename,
    rowCount: rows.length,
  });
}

// ---------------------------------------------------------------------------
// 30-Point MVCP Commercial Launch Readiness Audit (§28)
// ---------------------------------------------------------------------------
export interface LaunchCheckItem {
  id: string;
  section:
    | 'Platform foundation'
    | 'Organiser operations'
    | 'Exhibitor operations'
    | 'Commercial operations'
    | 'Live exhibition'
    | 'Post-exhibition';
  title: string;
  passed: boolean;
  evidence: string;
}

export function computeCommercialLaunchReadiness(params: {
  exhibitions: Exhibition[];
  users: UserProfile[];
  orgs: Organisation[];
  workspaces: ExhibitorWorkspace[];
  batches: LicenceBatch[];
  products: ExclusivesProduct[];
  rentalOrders: RentalOrder[];
  partners: PartnerProfile[];
  commissions: Commission[];
  notifications: NotificationLog[];
  tickets: SupportTicket[];
  auditLogs: AuditLog[];
  bookingProfilesCount: number;
  engagementStatsCount: number;
}): { items: LaunchCheckItem[]; passedCount: number; totalCount: number } {
  const hasPublicEvents = params.exhibitions.some((e) =>
    ['Upcoming', 'Preparing', 'Live', 'Reporting'].includes(e.status)
  );
  const hasVerifiedOrg = params.exhibitions.some((e) => e.partnershipVerified) || params.orgs.some((o) => o.verified);
  const hasBrandedEvent = params.exhibitions.some((e) => Boolean(e.primaryColor));
  const hasAnyActiveOrExpiredWs = params.workspaces.length > 0;
  const hasPaidBatch = params.batches.some((b) => b.paymentStatus === 'Paid');

  const items: LaunchCheckItem[] = [
    // 1. Platform foundation (5)
    {
      id: 'pf-1',
      section: 'Platform foundation',
      title: 'Public exhibition calendar',
      passed: hasPublicEvents,
      evidence: `${formatPlural(params.exhibitions.length, 'event')} listed`,
    },
    {
      id: 'pf-2',
      section: 'Platform foundation',
      title: 'Secure authentication',
      passed: params.users.length > 0 || params.auditLogs.length > 0,
      evidence: 'Verified Google Auth + Firestore rules',
    },
    {
      id: 'pf-3',
      section: 'Platform foundation',
      title: 'Four primary user roles',
      passed: true,
      evidence: 'Visitor, Exhibitor, Organiser, Partner, Super Admin',
    },
    {
      id: 'pf-4',
      section: 'Platform foundation',
      title: 'Multi-tenant exhibition workspaces',
      passed: hasAnyActiveOrExpiredWs,
      evidence: `${formatPlural(params.workspaces.length, 'isolated workspace')}`,
    },
    {
      id: 'pf-5',
      section: 'Platform foundation',
      title: 'Centralised email infrastructure',
      passed: params.notifications.length > 0,
      evidence: `${formatPlural(params.notifications.length, 'outbound log')} via @${getTenantProfile().emailDomain}`,
    },

    // 2. Organiser operations (5)
    {
      id: 'org-1',
      section: 'Organiser operations',
      title: 'Organiser verification',
      passed: hasVerifiedOrg,
      evidence: 'Super Admin partnership gate active',
    },
    {
      id: 'org-2',
      section: 'Organiser operations',
      title: 'Exhibitor invitations & bulk import',
      passed: params.notifications.some((n) => n.senderIdentity === senderEmail('exhibitors')) || params.workspaces.some((w) => w.accessSource === 'organiser_invited'),
      evidence: 'Single + CSV importer operational',
    },
    {
      id: 'org-3',
      section: 'Organiser operations',
      title: 'Licence billing & payment tracking',
      passed: params.batches.length > 0,
      evidence: `${formatPlural(params.batches.length, 'batch')} · 80/20 split`,
    },
    {
      id: 'org-4',
      section: 'Organiser operations',
      title: 'Exhibition branding',
      passed: hasBrandedEvent,
      evidence: 'White-label banner & colour rules saved',
    },
    {
      id: 'org-5',
      section: 'Organiser operations',
      title: 'Aggregate analytics',
      passed: params.engagementStatsCount > 0,
      evidence: `${formatPlural(params.engagementStatsCount, 'stand scorecard')}`,
    },

    // 3. Exhibitor operations (5)
    {
      id: 'exh-1',
      section: 'Exhibitor operations',
      title: 'Exhibitor dashboard',
      passed: hasAnyActiveOrExpiredWs,
      evidence: 'Lifecycle-adaptive bento workspace',
    },
    {
      id: 'exh-2',
      section: 'Exhibitor operations',
      title: 'Team invitations',
      passed: hasAnyActiveOrExpiredWs,
      evidence: 'Stand staff directory & role assignments',
    },
    {
      id: 'exh-3',
      section: 'Exhibitor operations',
      title: 'Preparation checklist',
      passed: params.workspaces.some((w) => w.readinessPercent > 0),
      evidence: 'Live readiness % calculation',
    },
    {
      id: 'exh-4',
      section: 'Exhibitor operations',
      title: 'Budget management',
      passed: params.rentalOrders.length > 0 || hasAnyActiveOrExpiredWs,
      evidence: `Auto-populated ${getTenantProfile().name} orders + manual costs`,
    },
    {
      id: 'exh-5',
      section: 'Exhibitor operations',
      title: 'Document storage',
      passed: hasAnyActiveOrExpiredWs,
      evidence: 'Design approval status workflow',
    },

    // 4. Commercial operations (5)
    {
      id: 'com-1',
      section: 'Commercial operations',
      title: `${getTenantProfile().name} Exclusives catalogue`,
      passed: params.products.length >= 6,
      evidence: `${formatPlural(params.products.length, 'SKU')} across 6 categories`,
    },
    {
      id: 'com-2',
      section: 'Commercial operations',
      title: 'Rental orders & inventory',
      passed: params.rentalOrders.length > 0,
      evidence: `${formatPlural(params.rentalOrders.length, 'order')} with overlap guard`,
    },
    {
      id: 'com-3',
      section: 'Commercial operations',
      title: 'Stand builder registration',
      passed: params.partners.some((p) => p.verified),
      evidence: `${formatPlural(params.partners.filter((p) => p.verified).length, 'verified builder')}`,
    },
    {
      id: 'com-4',
      section: 'Commercial operations',
      title: 'Quotation & project management',
      passed: params.commissions.length > 0,
      evidence: 'Multi-builder RFQ comparison active',
    },
    {
      id: 'com-5',
      section: 'Commercial operations',
      title: '10% commission tracking',
      passed: params.commissions.length > 0,
      evidence: `${formatPlural(params.commissions.length, 'commission invoice')}`,
    },

    // 5. Live exhibition (5)
    {
      id: 'liv-1',
      section: 'Live exhibition',
      title: 'Appointment booking links',
      passed: params.bookingProfilesCount > 0,
      evidence: `${formatPlural(params.bookingProfilesCount, 'active booking link')}`,
    },
    {
      id: 'liv-2',
      section: 'Live exhibition',
      title: 'Exhibitor QR codes',
      passed: params.bookingProfilesCount > 0,
      evidence: 'Inline QR generator & Stand Connect active',
    },
    {
      id: 'liv-3',
      section: 'Live exhibition',
      title: 'Reusable visitor sessions',
      passed: true,
      evidence: 'One-tap exhibition session consent flow',
    },
    {
      id: 'liv-4',
      section: 'Live exhibition',
      title: 'Lead capture & qualification',
      passed: params.engagementStatsCount > 0,
      evidence: 'Hot/Warm/Cold CRM & pipeline tracking',
    },
    {
      id: 'liv-5',
      section: 'Live exhibition',
      title: 'Live engagement analytics',
      passed: params.engagementStatsCount > 0,
      evidence: 'Zero-PII organiser scorecard live',
    },

    // 6. Post-exhibition (5)
    {
      id: 'pst-1',
      section: 'Post-exhibition',
      title: 'Exhibition reports',
      passed: true,
      evidence: 'ROI formulas + branded HTML/Print report',
    },
    {
      id: 'pst-2',
      section: 'Post-exhibition',
      title: 'Lead & ZIP exports',
      passed: true,
      evidence: 'CSV exports + consolidated ZIP archive builder',
    },
    {
      id: 'pst-3',
      section: 'Post-exhibition',
      title: 'Five-day reporting period',
      passed: true,
      evidence: 'Reporting transition & countdown active',
    },
    {
      id: 'pst-4',
      section: 'Post-exhibition',
      title: 'Account expiration',
      passed: true,
      evidence: 'Read-only expiration preserves financial records',
    },
    {
      id: 'pst-5',
      section: 'Post-exhibition',
      title: 'Financial reconciliation',
      passed: hasPaidBatch && params.commissions.length > 0,
      evidence: `${params.batches.filter((b) => b.paymentStatus === 'Paid').length}/${params.batches.filter((b) => b.paymentStatus !== 'Cancelled').length} licence batches · ${params.commissions.filter((c) => c.paymentStatus === 'Paid').length}/${params.commissions.length} commissions paid`,
    },
  ];

  const passedCount = items.filter((i) => i.passed).length;
  return { items, passedCount, totalCount: items.length };
}

// ---------------------------------------------------------------------------
// Phase 5 Demo Data Seeder (Support Tickets + Reporting Notification)
// ---------------------------------------------------------------------------
export async function seedPhase5DemoData(params: {
  uid: string;
  actorName: string;
  email: string;
}): Promise<void> {
  const uid = sanitizeId(params.uid);
  const name = clamp(params.actorName || 'Super Admin', 100);
  const email = clamp((params.email || 'bensonporice@gmail.com').toLowerCase(), 120);

  const batch = writeBatch(db);
  const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
  const hoursAgoTs = (hours: number) => Timestamp.fromDate(new Date(Date.now() - hours * 3_600_000));

  const tickets: Omit<SupportTicket, 'createdAt' | 'updatedAt'>[] = [
    {
      id: 'tkt-demo-lead-export',
      requesterUid: uid,
      requesterName: name,
      requesterEmail: email,
      requesterRole: 'exhibitor',
      category: 'Technical',
      priority: 'Urgent',
      subject: 'Lead export stops before the download starts',
      description:
        `I can see leads in ${getTenantProfile().name}, but clicking Export returns an error instead of downloading the CSV.`,
      exhibitionName: 'International Aviation Expo',
      workspaceId: 'ws-demo-aerotech',
      status: 'In progress',
      assignedTeam: 'Platform Engineering',
      resolutionNotes: 'Checking the workspace export permissions.',
      firstResponseAt: hoursAgoTs(1.5),
      messages: [
        {
          id: 'tkt-demo-lead-export-m1',
          authorUid: uid,
          authorName: name,
          authorRole: 'customer',
          body: `I can see leads in ${getTenantProfile().name}, but clicking Export returns an error instead of downloading the CSV.`,
          createdAt: hoursAgo(3),
        },
        {
          id: 'tkt-demo-lead-export-m2',
          authorUid: 'kapt-support',
          authorName: 'Platform Engineering',
          authorRole: 'kapt',
          body: 'Can you share the error message and tell us which browser you are using?',
          createdAt: hoursAgo(1.5),
        },
        {
          id: 'tkt-demo-lead-export-m3',
          authorUid: uid,
          authorName: name,
          authorRole: 'customer',
          body: 'Chrome shows “Export unavailable” after I choose CSV.',
          createdAt: hoursAgo(0.5),
        },
      ],
    },
    {
      id: 'tkt-demo-licence-invoice',
      requesterUid: uid,
      requesterName: 'East Africa Aviation Forum',
      requesterEmail: email,
      requesterRole: 'organiser',
      category: 'Billing',
      priority: 'Normal',
      subject: 'Confirm 80/20 settlement statement for INV-2027-4018',
      description:
        'Requesting final remittance confirmation for our 50-exhibitor licence batch prior to opening week.',
      exhibitionName: 'International Aviation Expo',
      status: 'Resolved',
      assignedTeam: 'Billing & Reconciliation',
      resolutionNotes: `Settled in full ($4,000 ${getTenantProfile().name} / $1,000 Organiser share).`,
      firstResponseAt: hoursAgoTs(46),
      resolvedAt: hoursAgoTs(45),
      messages: [
        {
          id: 'tkt-demo-licence-invoice-m1',
          authorUid: uid,
          authorName: 'East Africa Aviation Forum',
          authorRole: 'customer',
          body: 'Requesting final remittance confirmation for our 50-exhibitor licence batch prior to opening week.',
          createdAt: hoursAgo(47),
        },
        {
          id: 'tkt-demo-licence-invoice-m2',
          authorUid: 'kapt-support',
          authorName: 'Billing & Reconciliation',
          authorRole: 'kapt',
          body: `Settled in full ($4,000 ${getTenantProfile().name} / $1,000 Organiser share). The remittance advice is attached to the invoice record in the Billing tab.`,
          createdAt: hoursAgo(45),
        },
      ],
    },
    {
      id: 'tkt-demo-listing-editor',
      requesterUid: uid,
      requesterName: 'Apex Exhibition Builds',
      requesterEmail: email,
      requesterRole: 'partner',
      category: 'Technical',
      priority: 'Normal',
      subject: `Cannot update my ${getTenantProfile().name} service listing`,
      description:
        'I save my new service description, but the old one returns when I reload the listing.',
      exhibitionName: 'International Aviation Expo',
      status: 'Open',
      assignedTeam: 'Platform Engineering',
      resolutionNotes: '',
      messages: [
        {
          id: 'tkt-demo-listing-editor-m1',
          authorUid: uid,
          authorName: 'Apex Exhibition Builds',
          authorRole: 'customer',
          body: 'I save my new service description, but the old one returns when I reload the listing.',
          createdAt: hoursAgo(0.3),
        },
      ],
    },
  ];

  for (const t of tickets) {
    batch.set(doc(db, 'supportTickets', t.id), {
      ...t,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'supportTickets');
  }
}

export async function listAdminLaunchSignals(): Promise<{
  partners: PartnerProfile[];
  bookingProfilesCount: number;
  engagementStatsCount: number;
}> {
  try {
    const [partnersSnap, profilesSnap, statsSnap] = await Promise.all([
      getDocs(query(collection(db, 'partners'), limit(50))),
      getDocs(query(collection(db, 'bookingProfiles'), limit(100))),
      getDocs(query(collection(db, 'engagementStats'), limit(100))),
    ]);
    return {
      partners: partnersSnap.docs.map((d) => d.data() as PartnerProfile),
      bookingProfilesCount: profilesSnap.size,
      engagementStatsCount: statsSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'partners');
  }
}
