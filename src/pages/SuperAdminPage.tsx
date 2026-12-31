import {WorkspaceOverview} from '../components/WorkspaceOverview'
import {ValidatedForm,FormField} from '@/components/ValidatedForm'
import { getTenantProfile, tenantSlug } from '../tenant/tenantProfile'
import {AmountInput} from '@/components/AmountInput'
import { Ellipsis } from 'lucide-react'
import { Button as TableButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { DashboardHeader, pagePurpose } from '@/design-system/components/DashboardHeader'
import { AvatarPresenceGroup } from '@/components/ui/avatar-presence-group'
import {useSearchSource} from '@/components/WorkspaceSearch'
import { ListSkeleton, TableSkeleton, WorkspaceSkeleton } from '@/components/Skeletons'
import { LoadFailure } from '@/components/LoadFailure'
import { asDate, monthly } from '@/utils/phase9'
import { MovingRow } from '@/components/motion/MovingRow'
import { StaggerGroup } from '@/components/motion/CardReveal'
import { CountUp } from '@/components/motion/CountUp'
import { Button as UiButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input';
import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  CreditCard,
  Download,
  FileText,
  Mail,
  Package,
  Plus,
  Receipt,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth, UserProfile } from '../firebase/authContext';
import {
  AuditLog,
  Exhibition,
  ExhibitionStatus,
  ExhibitorWorkspace,
  listAllExhibitionsForAdmin,
  listAllWorkspacesForAdmin,
  listAuditLogsForAdmin,
  listOrganisationsForAdmin,
  listUsersForAdmin,
  Organisation,
  updateExhibitionByAdmin,
  verifyUserAccount,
} from '../firebase/kaptService';
import {
  InvoicePaymentStatus,
  LicenceBatch,
  listAllLicenceBatchesForAdmin,
  listNotificationsForAdmin,
  NotificationLog,
  updateLicenceBatchPaymentStatus,
} from '../firebase/phase2Service';
import {
  Commission,
  CommissionPaymentStatus,
  EXCLUSIVES_CATEGORIES,
  ExclusivesCategory,
  ExclusivesInventoryStatus,
  ExclusivesProduct,
  listAllCommissionsForAdmin,
  listAllProjectsForAdmin,
  listAllRentalOrdersForAdmin,
  listExclusivesProducts,
  PartnerProfile,
  RentalOrder,
  RentalOrderStatus,
  StandProject,
  updateCommissionPaymentStatus,
  updateRentalOrderStatus,
  upsertExclusivesProduct,
} from '../firebase/phase3Service';
import {
  downloadCompanyFinancialLedgerCsv,
  listAdminLaunchSignals,
  listAllSupportTicketsForAdmin,
  sendLicencePaymentReminderAdmin,
  subscribeAllSupportTicketsForAdmin,
  SupportTicket,
} from '../firebase/phase5Service';
import {
  AdminLaunchReadinessPanel,
  AdminSupportPanel,
} from '../components/AdminLaunchSupportPanels';
import {
  Button,
  CardHeader,
  EmptyState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  PulseBreakdownCard,
  PulsePeriodChart,
} from '../design-system/components/DataViz';
import { AdminDataTable } from '../design-system/components/AdminDataTable';
import { ensureLegalDocumentsPublished, publishLegalDocumentsNow } from '../firebase/legalService';
import { formatDate, formatDateRange, formatMoney, formatNumber, formatPlural, formatTimestamp, toTimestampMillis } from '../utils/format';
import { useExportSource } from '../utils/viewExport';

function RecordHistory({logs, type, id}: {logs: AuditLog[]; type: AuditLog['targetType']; id: string}) {
  const [history, setHistory] = useState<AuditLog[] | null>(null)
  const [retry, setRetry] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    setHistory(null)
    setFailed(false)
    listAuditLogsForAdmin({targetId:id, targetType:type}).then(result => {
      if (!cancelled) setHistory(result)
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [id, type, retry, logs])
  const entries = (history ?? logs).filter(log => log.targetType === type && log.targetId === id)
    .sort((a,b) => (toTimestampMillis(b.createdAt) ?? 0) - (toTimestampMillis(a.createdAt) ?? 0))
  return (
    <section aria-label="Record history">
      <h3 className="text-sm font-semibold text-foreground">History</h3>
      {failed ? <div role="alert">Could not load full history. <Button size="sm" variant="secondary" onClick={() => setRetry(n => n+1)}>Retry</Button></div>
        : !history && !entries.length && <ListSkeleton rows={2} label="Loading history…" />}
      <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
        {entries.map(log => (
          <li key={log.id}>{formatTimestamp(log.createdAt)} — {log.action} · {log.actorName}</li>
        ))}
        {history && !entries.length && <li>No recorded changes yet.</li>}
      </ul>
    </section>
  )
}

const AUDIT_TARGET_TYPES: AuditLog['targetType'][] = [
  'exhibition',
  'user',
  'organisation',
  'workspace',
  'licenceBatch',
  'invitation',
  'rentalOrder',
  'project',
  'commission',
  'product',
  'supportTicket',
];

import { AdminServiceMarketplace } from '../components/ServiceMarketplacePanel';
import { TenantSettingsPanel } from '../components/TenantSettingsPanel';

export type AdminTab =
  | 'overview'
  | 'tenant'
  | 'exhibitions'
  | 'requests'
  | 'accounts'
  | 'marketplace'
  | 'billing'
  | 'exclusives'
  | 'commissions'
  | 'communications'
  | 'support'
  | 'launch'
  | 'audit';

function MailState({status}:{status:NotificationLog['status']}) {
  // Legacy Delivered entries came from sample logs, without provider receipts.
  const label=status==='Queued'||status==='Failed'||status==='Sent'||status==='Bounced' ? status : 'Logged'
  return <SemanticStatus tone={label==='Failed'||label==='Bounced'?'danger':label==='Queued'?'warning':'neutral'} label={label} />
}

const ALL_EVENT_STATUSES: ExhibitionStatus[] = [
  'Draft',
  'Pending verification',
  'Upcoming',
  'Preparing',
  'Live',
  'Reporting',
  'Closed',
  'Archived',
  'Cancelled',
];

const INVOICE_STATUSES: InvoicePaymentStatus[] = [
  'Issued',
  'Partially paid',
  'Paid',
  'Overdue',
  'Cancelled',
];

const RENTAL_ORDER_STATUSES: RentalOrderStatus[] = [
  'Confirmed',
  'In transit',
  'Delivered',
  'In use',
  'Returned',
  'Closed',
  'Cancelled',
];

const PRODUCT_INVENTORY_STATUSES: ExclusivesInventoryStatus[] = [
  'Available',
  'Reserved',
  'Maintenance',
  'Damaged',
  'Retired',
];

const COMMISSION_STATUSES: CommissionPaymentStatus[] = ['Issued', 'Paid', 'Overdue', 'Disputed'];

function SuperAdminPageInner({
  activeTab,
  onTabChange,
  refreshNonce = 0,
  notificationTarget = null,
}: {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  refreshNonce?: number;
  notificationTarget?: { nonce: number; exhibitionId?: string; announcementId?: string } | null;
}) {
  const { user, isSuperAdmin } = useAuth();
  const [focusedExhibitionId, setFocusedExhibitionId] = useState<string | null>(null);
  useEffect(() => {
    if (!notificationTarget?.exhibitionId || activeTab !== 'exhibitions') return;
    setFocusedExhibitionId(notificationTarget.exhibitionId);
  }, [notificationTarget?.nonce, notificationTarget?.exhibitionId, activeTab]);
  const confirm = useConfirm();
  const [exhibitions, setExhibitions] = useState<Exhibition[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orgs, setOrgs] = useState<Organisation[]>([]);
  const [batches, setBatches] = useState<LicenceBatch[]>([]);
  const [products, setProducts] = useState<ExclusivesProduct[]>([]);
  const [rentalOrders, setRentalOrders] = useState<RentalOrder[]>([]);
  const [projects, setProjects] = useState<StandProject[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const groupedMail = useMemo(() => {
    const groups = new Map<string, NotificationLog[]>();
    for (const mail of notifications) {
      const name = mail.exhibitionName?.trim() || 'Platform messages';
      const entries = groups.get(name) ?? [];
      entries.push(mail);
      groups.set(name, entries);
    }
    return Array.from(groups);
  }, [notifications]);
  const [mailHash, setMailHash] = useState(() => location.hash);
  useEffect(() => {
    const sync = () => {
      if (!location.hash.startsWith('#admin/communications')) return;
      setMailHash(location.hash);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const mailRoute = (id: string) => '#admin/communications/' + encodeURIComponent(id);
  const selectedMail = notifications.find(mail => mailRoute(mail.id) === mailHash);
  const preview = React.useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (activeTab === 'communications' && selectedMail) preview.current?.focus();
  }, [activeTab, selectedMail?.id]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  useEffect(() => {
    if (activeTab !== 'audit' || !isSuperAdmin || !user) return;
    let active = true;
    void listAuditLogsForAdmin()
      .then(entries => { if (active) setAuditLogs(entries); })
      .catch(error => { if (active) notify.error(getErrorMessage(error)); });
    return () => { active = false; };
  }, [activeTab, isSuperAdmin, user?.uid]);
  const [workspaces, setWorkspaces] = useState<ExhibitorWorkspace[]>([]);
  const [partners, setPartners] = useState<PartnerProfile[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [bookingProfilesCount, setBookingProfilesCount] = useState(0);
  const [engagementStatsCount, setEngagementStatsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  /** Warn once per session if the legal documents could not be published. */
  const legalPublishWarningShown = React.useRef(false);
  const [publishingLegal, setPublishingLegal] = useState(false);
  const [legalPublishStatus, setLegalPublishStatus] = useState<string | null>(null);

  // Exclusives view & SKU creation state
  const [exclusivesView, setExclusivesView] = useState<'logistics' | 'inventory'>('logistics');
  const [showAddSkuForm, setShowAddSkuForm] = useState(false);
  const [skuName, setSkuName] = useState('');
  const [skuCat, setSkuCat] = useState<ExclusivesCategory>('Electronics');
  const [skuDim, setSkuDim] = useState('120cm × 60cm');
  const [skuPrice, setSkuPrice] = useState('350');
  const [skuStock, setSkuStock] = useState('10');
  const [skuDesc] = useState('Commercial-grade exhibition equipment ready for stand delivery.');
  const [conditionNotesMap, setConditionNotesMap] = useState<Record<string, string>>({});

  const [loadError,setLoadError] = useState('')
  const loadAll = async () => {
    setLoadError('')
    setLoading(true);
    try {
      // Publishing the legal documents is an admin action: it makes the
      // current version the one that accounts must accept. Failures here do
      // not block the rest of the admin page.
      void ensureLegalDocumentsPublished().then(({ failed }) => {
        if (failed.length > 0 && !legalPublishWarningShown.current) {
          legalPublishWarningShown.current = true;
          notify.info(
            'Legal documents were not published',
            'The current version could not be published to Firestore. New accounts will not be able to be created until this succeeds.'
          );
        }
      });
      const [
        exList,
        usrList,
        orgList,
        batchList,
        prodList,
        orderList,
        projList,
        commList,
        mailList,
        logList,
        wsList,
        tktList,
        signals,
      ] = await Promise.all([
        listAllExhibitionsForAdmin(),
        listUsersForAdmin(),
        listOrganisationsForAdmin(),
        listAllLicenceBatchesForAdmin(),
        listExclusivesProducts(true),
        listAllRentalOrdersForAdmin(),
        listAllProjectsForAdmin(),
        listAllCommissionsForAdmin(),
        listNotificationsForAdmin(),
        listAuditLogsForAdmin(),
        listAllWorkspacesForAdmin(),
        listAllSupportTicketsForAdmin(),
        listAdminLaunchSignals(),
      ]);
      setExhibitions(exList);
      setUsers(usrList);
      setOrgs(orgList);
      setBatches(batchList);
      setProducts(prodList);
      setRentalOrders(orderList);
      setProjects(projList);
      setCommissions(commList);
      setNotifications(mailList);
      setAuditLogs(logList);
      setWorkspaces(wsList);
      setTickets(tktList);
      setPartners(signals.partners);
      setBookingProfilesCount(signals.bookingProfilesCount);
      setEngagementStatsCount(signals.engagementStatsCount);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) {
      loadAll();
    }
  }, [isSuperAdmin, refreshNonce]);

  useEffect(() => {
    if (!isSuperAdmin || !user) return;
    return subscribeAllSupportTicketsForAdmin({
      onData: setTickets,
    });
  }, [isSuperAdmin, user?.uid]);

  const pendingAccounts = useMemo(
    () => users.filter((u) => u.verificationStatus === 'pending'),
    [users]
  );
  const pendingExhibitions = useMemo(
    () => exhibitions.filter((e) => e.status === 'Pending verification'),
    [exhibitions]
  );
  const unpaidBatches = useMemo(
    () => batches.filter((b) => b.paymentStatus !== 'Paid' && b.paymentStatus !== 'Cancelled'),
    [batches]
  );
  const unpaidCommissions = useMemo(
    () => commissions.filter((c) => c.paymentStatus !== 'Paid'),
    [commissions]
  );
  const sortedCommissions = useMemo(
    () =>
      [...commissions].sort((a, b) => {
        const aPaid = a.paymentStatus === 'Paid' ? 1 : 0;
        const bPaid = b.paymentStatus === 'Paid' ? 1 : 0;
        return aPaid - bPaid;
      }),
    [commissions]
  );

  const verifiedPartnerships = useMemo(
    () => exhibitions.filter((e) => e.partnershipVerified).length,
    [exhibitions]
  );
  const totalLicenceKapt = useMemo(
    () => batches.filter(b => b.paymentStatus !== "Cancelled").reduce((sum, b) => sum + b.kaptShareAmount, 0),
    [batches]
  );
  const totalRentalsGross = useMemo(
    () => rentalOrders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + o.subtotal, 0),
    [rentalOrders]
  );
  const totalCommissionKapt = useMemo(
    () => commissions.reduce((sum, c) => sum + c.commissionAmount, 0),
    [commissions]
  );
  const totalCommercialRevenue = totalLicenceKapt + totalRentalsGross + totalCommissionKapt;

  const [months, setMonths] = useState(6)
  const invoices = useMemo(() => [
    ...batches.filter(b=>b.paymentStatus !== 'Cancelled').map(b=>({createdAt:b.createdAt, amount:b.kaptShareAmount, status:b.paymentStatus})),
    ...commissions.map(c=>({createdAt:c.createdAt,amount:c.commissionAmount,status:c.paymentStatus}))
  ], [batches, commissions])
  const records = useMemo(() => [...invoices,...rentalOrders.filter(o=>o.status !== 'Cancelled').map(o=>({createdAt:o.createdAt,amount:o.subtotal}))], [invoices, rentalOrders])
  const steppedTrendPoints = useMemo(() => monthly(records, months), [records, months])
  const periodTotal = useMemo(() => steppedTrendPoints.reduce((sum,p)=>sum+p.value,0), [steppedTrendPoints])
  const invoiceTotal = (...statuses:string[]) => formatMoney(invoices.reduce((sum,r)=>sum+(statuses.includes(r.status)?r.amount:0),0))

  useSearchSource(()=>!isSuperAdmin?[]:[
    ...exhibitions.map(e=>({label:'Exhibitions · '+e.name,run:()=>onTabChange('exhibitions')})),
    ...notifications.map(mail => ({
      label: ['Emails', mail.subject, mail.exhibitionName || 'Platform messages', mail.id].join(' · '),
      run: () => { location.hash = mailRoute(mail.id); },
    })),
    ...tickets.map(t=>({label:'Tickets · '+t.subject+' · '+t.status,run:()=>{
      const url=new URL(location.href)
      url.searchParams.set('ticket',t.id)
      history.replaceState(history.state,'',url)
      if(activeTab==='support') window.dispatchEvent(new CustomEvent('kapt:ticket',{detail:t.id}))
      else onTabChange('support')
    }})),
    ...users.map(u=>({label:'Accounts · '+u.displayName+' · '+u.organisationName,run:()=>onTabChange('accounts')})),
    ...batches.map(b=>({label:'Licences · '+b.invoiceNumber,run:()=>onTabChange('billing')})),
    ...commissions.map(b=>({label:'Commissions · '+b.invoiceNumber,run:()=>onTabChange('commissions')}))
  ])

  const canExportAdminTab =
    Boolean(isSuperAdmin && user) &&
    (activeTab === 'overview' ||
      activeTab === 'commissions' ||
      (activeTab === 'exclusives' && exclusivesView === 'logistics'));

  useExportSource(() => {
    if (!canExportAdminTab) return null;

    if (activeTab === 'exclusives' && exclusivesView === 'logistics') {
      return {
        title: 'Super Admin — Exclusives Rental Logistics',
        subtitle: formatPlural(rentalOrders.length, 'rental order'),
        filename: `${tenantSlug()}-admin-exclusives-orders`,
        columns: ['Order #', 'Company', 'Stand', 'Exhibition', 'Start date', 'End date', 'Items', 'Subtotal', 'Status', 'Condition notes'],
        rows: rentalOrders.map((o) => [
          o.orderNumber,
          o.companyName,
          o.standNumber,
          o.exhibitionName,
          o.startDate,
          o.endDate,
          o.itemSummary,
          o.subtotal,
          o.status,
          o.conditionNotes ?? '',
        ]),
      };
    }

    if (activeTab === 'commissions') {
      return {
        title: 'Super Admin — Partner Commissions',
        subtitle: `${formatPlural(unpaidCommissions.length, 'outstanding payment')} (${formatMoney(unpaidCommissions.reduce((s, c) => s + c.commissionAmount, 0))})`,
        filename: `${tenantSlug()}-admin-commissions`,
        summary: [
          { label: 'Total commissions', value: formatNumber(sortedCommissions.length) },
          { label: 'Outstanding', value: formatNumber(unpaidCommissions.length) },
          { label: 'Total fee volume', value: formatMoney(totalCommissionKapt) },
        ],
        columns: ['Invoice', 'Exhibition', 'Stand builder', 'Contract value', `${getTenantProfile().name} 10% fee`, 'Payment status'],
        rows: sortedCommissions.map((c) => [
          c.invoiceNumber,
          c.exhibitionName,
          c.partnerName,
          c.contractValue,
          c.commissionAmount,
          c.paymentStatus,
        ]),
      };
    }

    return {
      title: `${getTenantProfile().name} Super Admin Overview`,
      subtitle: `Last ${months} months UTC volume & platform operations`,
      filename: `${tenantSlug()}-super-admin-overview`,
      summary: [
        { label: 'Total exhibitions', value: formatNumber(exhibitions.length) },
        { label: 'Verified partners', value: formatNumber(verifiedPartnerships) },
        { label: 'Rentals & stand builds', value: formatNumber(rentalOrders.length + projects.length) },
        { label: 'All-time commercial volume', value: formatMoney(totalCommercialRevenue) },
        { label: `${months}-month volume`, value: formatMoney(periodTotal) },
      ],
      sections: [
        {
          title: 'Commercial revenue streams',
          columns: ['Stream', 'Amount'],
          rows: [
            ['Organiser Licences (80%)', formatMoney(totalLicenceKapt)],
            [`${getTenantProfile().name} Exclusives Rentals`, formatMoney(totalRentalsGross)],
            ['Stand Builder Commissions (10%)', formatMoney(totalCommissionKapt)],
            ['Total commercial volume', formatMoney(totalCommercialRevenue)],
          ],
        },
        {
          title: `Monthly volume trend (${months} months)`,
          columns: ['Month', 'Volume'],
          rows: steppedTrendPoints.map((pt) => [pt.label, pt.value]),
        },
        {
          title: 'Operations requiring attention',
          columns: ['Queue', 'Count'],
          rows: [
            ['Pending account verifications', pendingAccounts.length],
            ['Pending exhibition verifications', pendingExhibitions.length],
            ['Open licence batch invoices', unpaidBatches.length],
            ['Unpaid builder commissions', unpaidCommissions.length],
            ['Open support tickets', tickets.filter((t) => t.status !== 'Resolved').length],
          ],
        },
      ],
    };
  }, 2, canExportAdminTab);

  if (!isSuperAdmin || !user) {
    return (
      <SurfaceCard className="max-w-xl mx-auto py-6 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-subtle mx-auto" />
        <h1 className="font-display text-3xl font-semibold text-foreground">
          Super Admin access restricted
        </h1>
        <p className="text-sm text-muted-foreground">
          Internal {getTenantProfile().name} administrative operations are restricted to authorised staff accounts.
        </p>
      </SurfaceCard>
    );
  }

  const handleExhibitionUpdate = async (
    ex: Exhibition,
    status: ExhibitionStatus,
    partnershipVerified: boolean,
    reason?: string
  ) => {
    setBusyId(ex.id);
    try {
      await updateExhibitionByAdmin({
        exhibitionId: ex.id,
        status,
        partnershipVerified,
        actorUid: user.uid,
        actorName: user.displayName || user.email || 'Super Admin',
        reason,
      });
      await loadAll();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  /**
   * Apply a verification change to one account.
   *
   * Returns `true` when the write succeeded so bulk actions can report an
   * accurate count and only offer "Undo" for records that actually changed.
   * Pass `reload = false` when several records are updated in one pass —
   * the caller refreshes the lists once at the end instead of per record.
   */
  const handleVerifyUser = async (
    targetUid: string,
    status: 'verified' | 'rejected' | 'pending',
    reason?: string,
    reload = true,
    expectedStatus?: UserProfile['verificationStatus']
  ): Promise<boolean> => {
    setBusyId(targetUid);
    try {
      await verifyUserAccount({
        targetUid,
        verificationStatus: status,
        expectedStatus,
        actorUid: user.uid,
        actorName: user.displayName || user.email || 'Super Admin',
        reason,
      });
      if (reload) await loadAll();
      return true;
    } catch (err) {
      notify.error(getErrorMessage(err));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const runBulkAccountStatus = async (rows: UserProfile[], nextStatus: 'verified' | 'rejected') => {
    const targets = rows.filter(row => row.verificationStatus !== nextStatus);
    if (!targets.length) {
      notify.info('Every selected account is already ' + nextStatus + '.');
      return;
    }
    const changed: { uid: string; status: UserProfile['verificationStatus'] }[] = [];
    for (const row of targets) {
      const previous = { uid: row.uid, status: row.verificationStatus };
      const reason = nextStatus === 'rejected' ? 'Bulk rejection from the accounts table' : undefined;
      const ok = await handleVerifyUser(row.uid, nextStatus, reason, false, row.verificationStatus);
      if (ok) changed.push(previous);
    }
    await loadAll();
    if (!changed.length) {
      notify.error('No accounts were ' + nextStatus + '.', 'Review the account statuses and try again.');
      return;
    }
    notify.successWithAction(formatPlural(changed.length, 'account') + ' ' + nextStatus, {
      label: 'Undo',
      onClick: async () => {
        let restored = 0;
        for (const row of changed) {
          const ok = await handleVerifyUser(row.uid, row.status, 'Bulk account status change undone', false, nextStatus);
          if (ok) restored += 1;
        }
        await loadAll();
        if (restored === changed.length) {
          notify.success('Bulk change undone', formatPlural(restored, 'account') + ' restored.');
        } else {
          notify.error('Undo did not restore every account', restored + ' of ' + changed.length + ' restored. Review the Accounts table.');
        }
      },
    }, changed.length < targets.length ? 'Some updates failed. Undo applies to the successful updates.' : 'The audit log records each status change.');
  };

  const handleInvoiceStatus = async (
    batch: LicenceBatch,
    nextStatus: InvoicePaymentStatus,
    reason?: string
  ) => {
    setBusyId(batch.id);
    try {
      await updateLicenceBatchPaymentStatus({
        batch,
        paymentStatus: nextStatus,
        actorUid: user.uid,
        actorName: user.displayName || user.email || 'Super Admin',
        reason,
      });
      await loadAll();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishLegalDocuments = async () => {
    setPublishingLegal(true);
    try {
      const result = await publishLegalDocumentsNow();
      if (result.failed.length === 0) {
        const message = `Published: ${result.published.join(', ') || 'none'}.`;
        setLegalPublishStatus(message);
        notify.success('Legal documents published', 'Terms and Privacy Policy are now published in Firestore for acceptance checks.');
      } else {
        const message = `Published: ${result.published.join(', ') || 'none'}. Failed: ${result.failed.map((f) => `${f.id} (${f.message})`).join('; ')}`;
        setLegalPublishStatus(message);
        notify.error('Legal documents not fully published', message);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setLegalPublishStatus(message);
      notify.error('Legal documents publish failed', message);
    } finally {
      setPublishingLegal(false);
    }
  };

  const handleAddSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skuName.trim()) return;
    setBusyId('add-sku');
    try {
      await upsertExclusivesProduct({
        name: skuName.trim(),
        category: skuCat,
        description: skuDesc.trim(),
        dimensions: skuDim.trim(),
        rentalPrice: Number(skuPrice),
        totalStock: Number(skuStock),
        inventoryStatus: 'Available',
        deliveryNotes: 'White-glove delivery to stand 24h prior to show open.',
        actorUid: user.uid,
        actorName: user.displayName || 'Super Admin',
      });
      setSkuName('');
      setShowAddSkuForm(false);
      await loadAll();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const tabTitles: Record<AdminTab, string> = {
    overview: 'Platform administration',
    tenant: 'Tenant settings',
    exhibitions: 'Exhibitions & partnerships',
    requests: 'Requests',
    accounts: 'Account verification',
    billing: 'Organiser licence billing',
    marketplace: 'Service marketplace',
    exclusives: `${getTenantProfile().name} Exclusives logistics & SKUs`,
    commissions: 'Partner 10% commissions',
    communications: 'Transactional email log',
    support: 'Centralised customer support',
    launch: 'Reconciliation & launch readiness',
    audit: 'Immutable audit trail',
  };

  const columnsByTab: Partial<Record<AdminTab, React.ComponentProps<typeof TableSkeleton>['columns']>> = {
    accounts: 6,
    exhibitions: 6,
    billing: 8,
    commissions: 5,
    audit: 4,
  };
  const loadingColumns = columnsByTab[activeTab];

  return (
    <div className="space-y-6">
      <DashboardHeader title={tabTitles[activeTab]} purpose={pagePurpose.admin[activeTab]} />

      {activeTab === 'marketplace' ? (
        <AdminServiceMarketplace />
      ) : activeTab === 'tenant' ? (
        <TenantSettingsPanel />
      ) : loadError ? <LoadFailure operation="platform records" error={loadError} retry={loadAll} /> : loading ? (
        loadingColumns ? (
          <SurfaceCard>
            <TableSkeleton columns={loadingColumns} label={activeTab === 'accounts' ? 'Loading accounts…' : 'Loading ' + tabTitles[activeTab].toLowerCase() + '…'} />
          </SurfaceCard>
        ) : <WorkspaceSkeleton label="Loading platform records…" />
      ) : activeTab === 'overview' ? (
        <WorkspaceOverview role="Super Admin" activity="New accounts" dates={users.map(u=>u.createdAt)}
          schedule={exhibitions.map(e=>({date:e.startDate,title:e.name}))}
          metrics={[
            ['Accounts',users.length,()=>onTabChange('accounts')],
            ['Pending accounts',pendingAccounts.length,()=>onTabChange('accounts')],
            ['Unpaid',unpaidBatches.length,()=>onTabChange('billing')],
            ['Pending events',pendingExhibitions.length,()=>onTabChange('exhibitions')],
            ['Exhibitions',exhibitions.length,()=>onTabChange('exhibitions')],
            ['Partners',verifiedPartnerships,()=>onTabChange('exhibitions')],
            ['Rentals',rentalOrders.length,()=>onTabChange('exclusives')]
          ]}>
        <StaggerGroup className="admin-overview space-y-6">
          <SurfaceCard className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <h2 className="font-display text-lg font-semibold text-foreground">Legal documents</h2>
              <p className="text-sm text-muted-foreground">Publish the bundled Terms and Privacy Policy to Firestore so account legal acceptance checks can succeed.</p>
              {legalPublishStatus && <p className="text-sm text-muted-foreground">{legalPublishStatus}</p>}
            </div>
            <Button variant="secondary" size="sm" loading={publishingLegal} onClick={() => void handlePublishLegalDocuments()}>
              Publish legal documents
            </Button>
          </SurfaceCard>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="kapt-tiles grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SurfaceCard className="kapt-featured" padding="p-4">
                  <div className="text-sm text-muted-foreground">Total exhibitions</div>
                  <div className="font-display text-3xl font-semibold tabular-nums text-foreground mt-2">
                    <CountUp>{formatNumber(exhibitions.length)}</CountUp>
                  </div>
                  <div className="text-sm text-subtle mt-2 tabular-nums">
                    {formatNumber(verifiedPartnerships)} official partners · {formatNumber(orgs.length)} orgs
                  </div>
                </SurfaceCard>

                <SurfaceCard padding="p-4">
                  <div className="text-sm text-muted-foreground">Exclusives & Builds</div>
                  <div className="font-display text-3xl font-semibold tabular-nums text-foreground mt-2">
                    <CountUp>{formatNumber(rentalOrders.length + projects.length)}</CountUp>
                  </div>
                  <div className="text-sm text-subtle mt-2 tabular-nums">
                    {formatNumber(rentalOrders.length)} rentals · {formatNumber(projects.length)} stand builds
                  </div>
                </SurfaceCard>
              </div>

              <div className={periodTotal ? "grid flex-1 grid-rows-[auto_1fr] gap-2" : "flex flex-wrap items-center gap-2"}>
                <label className="flex flex-wrap gap-2 items-center text-sm">Commercial volume · UTC
                  <select className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer" value={months} onChange={e=>setMonths(Number(e.target.value))}>
                    {[3,6,12].map(n=><option key={n} value={n}>Last {n} months</option>)}
                  </select>
                </label>
                {periodTotal ? <PulsePeriodChart
                  title="Volume by month created"
                  highlightValue={formatMoney(periodTotal)}
                  points={steppedTrendPoints}
                  formatValue={formatMoney}
                /> : <p className="text-sm text-muted-foreground">No dated commercial activity in this period.</p>}

              </div>
            </div>

            <div className="lg:col-span-5">
              <PulseBreakdownCard
                title="All-time commercial volume"
                heroAmount={formatMoney(totalCommercialRevenue)}
                deltaLabel={formatPlural(batches.filter(b=>b.paymentStatus!=='Cancelled').length,'licence batch','licence batches')+' · '+formatPlural(commissions.length,'commission')}
                rows={[
                  {
                    label: 'Organiser Licences (80%)',
                    amountLabel: formatMoney(totalLicenceKapt),
                    percent: totalCommercialRevenue
                      ? (totalLicenceKapt / totalCommercialRevenue) * 100
                      : 0,
                  },
                  {
                    label: `${getTenantProfile().name} Exclusives Rentals`,
                    amountLabel: formatMoney(totalRentalsGross),
                    percent: totalCommercialRevenue
                      ? (totalRentalsGross / totalCommercialRevenue) * 100
                      : 0,
                  },
                  {
                    label: 'Stand Builder Commissions (10%)',
                    amountLabel: formatMoney(totalCommissionKapt),
                    percent: totalCommercialRevenue
                      ? (totalCommissionKapt / totalCommercialRevenue) * 100
                      : 0,
                  },
                ]}
              />
            </div>
          </div>

          <SurfaceCard className="space-y-4">
            <CardHeader
              title="Operations requiring attention"
              subtitle="Review pending verifications, invoices, dispatch and support requests."
            />

            <div className="admin-actions divide-y divide-secondary text-sm">
              <div className="py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-foreground">
                    Pending account verifications ({formatNumber(pendingAccounts.length)})
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Organisers and service partners awaiting commercial activation
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => onTabChange('accounts')}>
                  Review
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-foreground">
                    Exhibitions & partnership verification ({formatNumber(pendingExhibitions.length)} pending)
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Review exhibition details and partnership requests
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => onTabChange('exhibitions')}>
                  Manage
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-foreground">
                    Open licence batch invoices ({formatNumber(unpaidBatches.length)})
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Reconcile 50-licence batches before exhibition opening deadlines
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => onTabChange('billing')}>
                  Licences
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>

              <div className="py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-foreground">
                    Exclusives dispatch & partner commissions ({formatNumber(unpaidCommissions.length)} unpaid)
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Track equipment dispatch and reconcile builder fees
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('exclusives')}>
                    Exclusives
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('commissions')}>
                    Commissions
                  </Button>
                </div>
              </div>

              <div className="py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-foreground">
                    Support queue ({tickets.filter((t) => t.status !== 'Resolved').length} open) & Launch audit
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Triage customer tickets, manage 5-day reporting expirations & export ledger CSVs
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('support')}>
                    Support
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('launch')}>
                    Launch audit
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <div className="font-medium">Activity logs</div>
                  <div className="text-sm text-muted-foreground">
                    {formatPlural(notifications.length,'recorded notification')} · {formatPlural(auditLogs.length,'audit event')}. Delivery is unconfirmed.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={()=>onTabChange('communications')}>Emails</Button>
                  <Button variant="secondary" size="sm" onClick={()=>onTabChange('audit')}>Audit</Button>
                </div>
              </div>
            </div>
          </SurfaceCard>
        </StaggerGroup>
        </WorkspaceOverview>
      ) : activeTab === 'exhibitions' ? (
        <SurfaceCard className="space-y-4">
          {focusedExhibitionId && (() => {
            const focused = exhibitions.find((ex) => ex.id === focusedExhibitionId);
            if (!focused) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 p-3">
                <div className="text-sm">
                  <span className="font-semibold text-foreground">{focused.name}</span>
                  <span className="text-muted-foreground"> · {focused.city}, {focused.country} · {focused.status}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setFocusedExhibitionId(null)}>
                  Dismiss
                </Button>
              </div>
            );
          })()}
          {exhibitions.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-6 h-6" aria-hidden="true" />}
              title="No exhibitions found"
              description="Create an exhibition, or enable Demo mode in the account menu to populate sample data."
            />
          ) : (
            <AdminDataTable
              id="admin-exhibitions"
              preset={{ name: 'Unverified partners', facets: {partnership:'unverified'}, sortKey:'dates' }}
              caption="Manage exhibitions & partnership verification"
              rows={exhibitions}
              rowKey={(ex) => ex.id}
              searchPlaceholder="Search exhibitions, organiser, city…"
              defaultSortKey="name"
              savedViewsStorageKey="kapt.admin.exhibitions.views"
              facets={[
                {
                  key: 'status',
                  label: 'Status',
                  options: ALL_EVENT_STATUSES.map((status) => ({ value: status, label: status })),
                  match: (ex, value) => ex.status === value,
                },
                {
                  key: 'partnership',
                  label: 'Partnership',
                  options: [
                    { value: 'verified', label: 'Verified partner' },
                    { value: 'unverified', label: 'Not verified' },
                  ],
                  match: (ex, value) =>
                    value === 'verified' ? ex.partnershipVerified : !ex.partnershipVerified,
                },
              ]}
              csv={{
                filename: `${tenantSlug()}-admin-exhibitions.csv`,
                columns: [
                  { columnKey: 'name', header: 'Exhibition', value: (ex) => ex.name },
                  { columnKey: 'organiser', header: 'Organiser', value: (ex) => ex.organiserName },
                  { columnKey: 'name', header: 'City', value: (ex) => ex.city },
                  { columnKey: 'name', header: 'Country', value: (ex) => ex.country },
                  { columnKey: 'dates', header: 'Start date', value: (ex) => ex.startDate },
                  { columnKey: 'status', header: 'Status', value: (ex) => ex.status },
                  { columnKey: 'partnership', header: 'Verified partner', value: (ex) => (ex.partnershipVerified ? 'Yes' : 'No') },
                ],
              }}
              columns={[
                {
                  key: 'name',
                  header: 'Exhibition',
                  searchValue: (ex) => [ex.name, ex.city, ex.country].join(" "),
                  sortValue: (ex) => ex.name,
                  render: (ex, highlight) => (
                    <div>
                      <div className="font-medium text-foreground">{highlight(ex.name)}</div>
                      <div className="text-sm text-subtle">
                        {highlight(ex.city)}, {highlight(ex.country)}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'organiser',
                  header: 'Organiser',
                  sortValue: (ex) => ex.organiserName,
                  render: (ex, highlight) => <span className="text-muted-foreground">{highlight(ex.organiserName)}</span>,
                },
                {
                  key: 'dates',
                  header: 'Dates',
                  searchValue: (ex) => [formatDateRange(ex.startDate, ex.endDate)].join(" "),
                  sortValue: (ex) => ex.startDate,
                  render: (ex, highlight) => (
                    <span className="font-mono text-sm text-muted-foreground tabular-nums whitespace-nowrap">
                      {highlight(formatDateRange(ex.startDate, ex.endDate))}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Lifecycle Status',
                  detailAction: true,
                  sortValue: (ex) => ex.status,
                  render: (ex) => (
                    <select
                      aria-label={`Status for ${ex.name}`}
                      disabled={busyId === ex.id}
                      value={ex.status}
                      onChange={async (e) => {
                        const select = e.currentTarget;
                        const nextStatus = e.target.value as ExhibitionStatus;
                        if (nextStatus === ex.status) return;
                        const destructive =
                          nextStatus === 'Closed' ||
                          nextStatus === 'Archived' ||
                          nextStatus === 'Cancelled';
                        const result = await confirm({
                          title: destructive
                            ? `Move ${ex.name} to ${nextStatus}?`
                            : `Change ${ex.name} to ${nextStatus}?`,
                          description: destructive
                            ? `${ex.name} will be marked ${nextStatus}. Exhibitors may lose access to booking and workspace editing. This change is recorded in the audit log.${
                                ex.status === 'Live' ? ' The exhibition is currently Live.' : ''
                              }`
                            : `${ex.name} will move from ${ex.status} to ${nextStatus}. This change is recorded in the audit log.`,
                          confirmLabel: `Set ${nextStatus}`,
                          tone: destructive ? 'danger' : 'primary',
                          requireReason: destructive,
                          reasonLabel: 'Reason for status change (required)',
                          reasonPlaceholder:
                            'e.g. Organiser requested postponement pending venue confirmation',
                        });
                        if (!result.confirmed) {
                          // Restore the controlled select if the operator cancelled.
                          select.value = ex.status;
                          return;
                        }
                        await handleExhibitionUpdate(
                          ex,
                          nextStatus,
                          ex.partnershipVerified,
                          result.reason
                        );
                      }}
                      className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                    >
                      {ALL_EVENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  ),
                },
                {
                  key: 'partnership',
                  header: 'Partnership',
                  searchValue: (ex) => [ex.partnershipVerified ? 'Verified partner' : 'Verify partner'].join(" "),
                  detailAction: true,
                  align: 'right',
                  sortValue: (ex) => (ex.partnershipVerified ? 'Verified' : 'Unverified'),
                  render: (ex) => (
                    <Button
                      variant={ex.partnershipVerified ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={busyId === ex.id}
                      onClick={async () => {
                        const nextVerified = !ex.partnershipVerified;
                        const result = await confirm({
                          title: nextVerified
                            ? `Verify ${ex.name} as a ${getTenantProfile().name} partner?`
                            : `Remove verified-partner status from ${ex.name}?`,
                          description: nextVerified
                            ? 'The verified-partner badge becomes visible on the public exhibition directory and the organiser can activate commercial features.'
                            : 'The public verified-partner badge is removed and partnership claims are no longer verified. The audit log keeps the reason.',
                          confirmLabel: nextVerified ? 'Verify partner' : 'Remove verification',
                          tone: nextVerified ? 'primary' : 'danger',
                          requireReason: !nextVerified,
                          reasonLabel: 'Reason for removing verification (required)',
                          reasonPlaceholder:
                            'e.g. Partnership agreement expired; pending renewed contract',
                        });
                        if (!result.confirmed) return;
                        await handleExhibitionUpdate(
                          ex,
                          ex.status,
                          nextVerified,
                          result.reason
                        );
                      }}
                    >
                      {ex.partnershipVerified ? 'Verified partner' : 'Verify partner'}
                    </Button>
                  ),
                },
              ]}
              emptyMessage="No exhibitions match the current filters."
              renderDetail={(ex) => (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-foreground">{ex.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {ex.city}, {ex.country} · {ex.industry}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    {[
                      ['Organiser', ex.organiserName],
                      ['Dates', formatDateRange(ex.startDate, ex.endDate)],
                      ['Status', ex.status],
                      ['Partnership', ex.partnershipVerified ? 'Verified partner' : 'Not verified'],
                      ['Expected exhibitors', formatNumber(ex.expectedExhibitors)],
                      ['Official website', ex.officialWebsite ?? '—'],
                    ].map(([label, value]) => (
                      <div key={label} className="kapt-panel p-4">
                        <dt className="text-sm text-muted-foreground">{label}</dt>
                        <dd className="mt-1 font-medium text-foreground break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {ex.description ? (
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">Description</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{ex.description}</p>
                    </div>
                  ) : null}
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Related records</h3>
                    <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
                      <li>
                        {formatPlural(
                          workspaces.filter((ws) => ws.exhibitionId === ex.id).length,
                          'exhibitor workspace'
                        )}
                      </li>
                      <li>
                        {formatPlural(
                          batches.filter((b) => b.exhibitionId === ex.id).length,
                          'licence batch'
                        )}
                      </li>
                      <li>
                        {formatPlural(
                          tickets.filter((t) => t.exhibitionName === ex.name).length,
                          'support ticket'
                        )}
                      </li>
                    </ul>
                  </div>
                  <RecordHistory logs={auditLogs} type="exhibition" id={ex.id} />
                </div>
              )}
            />
          )}
        </SurfaceCard>
      ) : activeTab === 'accounts' ? (
        <SurfaceCard className="space-y-4">
          {users.length === 0 ? (
            <EmptyState
              icon={<Users className="w-6 h-6" aria-hidden="true" />}
              title="No accounts yet"
              description="Accounts appear here automatically when organisers, exhibitors, and builders finish onboarding."
            />
          ) : (
            <>
              <AvatarPresenceGroup
                size="sm"
                max={6}
                ringClassName="ring-card"
                className="mb-2 items-start"
                summaryLabel={`${users.filter((u) => u.verificationStatus === 'verified').length} verified · ${users.length} accounts`}
                people={users.slice(0, 12).map((u) => ({
                  name: u.displayName || u.organisationName || 'Account',
                  role: u.role.replace('_', ' '),
                  status: u.verificationStatus === 'verified' ? 'online' : u.verificationStatus === 'pending' ? 'away' : 'busy',
                  statusLabel: u.verificationStatus,
                }))}
              />
              <AdminDataTable
              id="admin-accounts"
              preset={{ name: 'Needs verification', facets: {status:'pending'}, sortKey:'name' }}
              caption="Organiser, exhibitor & partner verification"
              rows={users}
              rowKey={(u) => u.uid}
              searchPlaceholder="Search visible fields…"
              defaultSortKey="name"
              savedViewsStorageKey="kapt.admin.accounts.views"
              selectable
              facets={[
                {
                  key: 'role',
                  label: 'Role',
                  options: [
                    { value: 'organiser', label: 'Organiser' },
                    { value: 'exhibitor', label: 'Exhibitor' },
                    { value: 'partner', label: 'Partner' },
                    { value: 'super_admin', label: 'Super Admin' },
                  ],
                  match: (u, value) => u.role === value,
                },
                {
                  key: 'status',
                  label: 'Status',
                  options: [
                    { value: 'pending', label: 'Pending' },
                    { value: 'verified', label: 'Verified' },
                    { value: 'rejected', label: 'Rejected' },
                  ],
                  match: (u, value) => u.verificationStatus === value,
                },
              ]}
              csv={{
                filename: `${tenantSlug()}-admin-accounts.csv`,
                columns: [
                  { columnKey: 'name', header: 'Name', value: (u) => u.displayName ?? '' },
                  { columnKey: 'name', header: 'Organisation', value: (u) => u.organisationName ?? '' },
                  { columnKey: 'role', header: 'Role', value: (u) => u.role },
                  { columnKey: 'status', header: 'Verification status', value: (u) => u.verificationStatus },
                ],
              }}
              bulkActions={[
                {
                  id: 'verify-selected',
                  label: 'Verify selected',
                  confirm: {
                    title: 'Verify the selected accounts?',
                    description: (rows) => (
                      <div>
                        <p>
                          {formatPlural(rows.length, 'account')} will move to verified
                          status. Verified accounts can activate commercial workspace features.
                        </p>
                        <ul className="mt-2 space-y-2 text-sm">
                          {rows.slice(0, 8).map((row) => (
                            <li key={row.uid}>
                              {row.displayName} — {row.organisationName} ({row.role})
                            </li>
                          ))}
                          {rows.length > 8 && <li>…and {rows.length - 8} more</li>}
                        </ul>
                      </div>
                    ),
                    confirmLabel: 'Verify accounts',
                  },
                  onRun: rows => runBulkAccountStatus(rows, 'verified'),
                },
                {
                  id: 'reject-selected',
                  label: 'Reject selected',
                  confirm: {
                    title: 'Reject the selected accounts?',
                    description: (rows) => (
                      <div>
                        <p>
                          {formatPlural(rows.length, 'account')} will be marked rejected
                          and cannot activate commercial features until re-verified. The reason is
                          recorded in the audit log.
                        </p>
                        <ul className="mt-2 space-y-2 text-sm">
                          {rows.slice(0, 8).map((row) => (
                            <li key={row.uid}>
                              {row.displayName} — {row.organisationName} ({row.role})
                            </li>
                          ))}
                          {rows.length > 8 && <li>…and {rows.length - 8} more</li>}
                        </ul>
                      </div>
                    ),
                    confirmLabel: 'Reject accounts',
                    tone: 'danger',
                  },
                  onRun: rows => runBulkAccountStatus(rows, 'rejected'),
                },
              ]}
              columns={[
                {
                  key: 'name',
                  header: 'User & Organisation',
                  searchValue: (u) => [u.displayName, u.organisationName].join(" "),
                  sortValue: (u) => u.displayName ?? '',
                  render: (u, highlight) => (
                    <div>
                      <div className="font-medium text-foreground">{highlight(u.displayName)}</div>
                      <div className="text-sm text-subtle">{highlight(u.organisationName)}</div>
                    </div>
                  ),
                },
                {
                  key: 'role',
                  header: 'Role',
                  sortValue: (u) => u.role,
                  render: (u, highlight) => <span className="text-muted-foreground capitalize">{highlight(u.role)}</span>,
                },
                {
                  key: 'status',
                  header: 'Status',
                  sortValue: (u) => u.verificationStatus,
                  render: (u, highlight) => (
                    <SemanticStatus
                      tone={
                        u.verificationStatus === 'verified'
                          ? 'success'
                          : u.verificationStatus === 'rejected'
                          ? 'danger'
                          : 'warning'
                      }
                      label={highlight(u.verificationStatus)}
                    />
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  detailAction: true,
                  align: 'right',
                  render: (u) => (
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === u.uid || u.verificationStatus === 'verified'}
                        onClick={async () => {
                          const result = await confirm({
                            title: `Verify ${u.displayName}?`,
                            description: `Grant verified status to ${u.organisationName} (${u.role}). Verified accounts can activate commercial workspace features.`,
                            confirmLabel: 'Verify account',
                          });
                          if (result.confirmed) await handleVerifyUser(u.uid, 'verified');
                        }}
                      >
                        <Check className="w-3.5 h-3.5 text-success" />
                        Verify
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <TableButton variant="ghost" size="icon" aria-label={`More actions for ${u.displayName}`}>
                            <Ellipsis aria-hidden="true" />
                          </TableButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={busyId === u.uid || u.verificationStatus === 'rejected'}
                            onSelect={async () => {
                              const result = await confirm({
                                title: `Reject ${u.displayName}?`,
                                description: `${u.organisationName} (${u.role}) will be marked rejected and cannot activate commercial features until re-verified. The reason is recorded in the audit log.`,
                                confirmLabel: 'Reject account',
                                tone: 'danger',
                                requireReason: true,
                                reasonLabel: 'Reason for rejection (required)',
                                reasonPlaceholder:
                                  'e.g. Organisation documents could not be verified',
                              });
                              if (result.confirmed) {
                                await handleVerifyUser(u.uid, 'rejected', result.reason);
                              }
                            }}
                          >
                            <XCircle className="w-3.5 h-3.5 text-danger" />
                            Reject
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ),
                },
              ]}
              emptyMessage="No accounts match the current filters."
              renderDetail={(u) => (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-foreground">
                      {u.displayName}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">{u.organisationName}</p>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    {[
                      ['Role', u.role],
                      ['Verification', u.verificationStatus],
                      ['User id', u.uid],
                      [
                        'Joined',
                        formatTimestamp(u.createdAt, 'Not recorded'),
                      ],
                    ].map(([label, value]) => (
                      <div key={label} className="kapt-panel p-4">
                        <dt className="text-sm text-muted-foreground">{label}</dt>
                        <dd className="mt-1 font-medium text-foreground break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Legal acceptance</h3>
                    <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                      <div className="kapt-panel p-4">
                        <dt className="text-sm text-muted-foreground">Terms of Service</dt>
                        <dd className="mt-1 font-medium text-foreground">
                          {u.termsVersion ?? 'Not accepted'}
                          {u.termsVersion ? (
                            <span className="block text-sm font-normal text-muted-foreground">
                              {formatTimestamp(u.termsAcceptedAt, 'No timestamp recorded')}
                            </span>
                          ) : null}
                        </dd>
                      </div>
                      <div className="kapt-panel p-4">
                        <dt className="text-sm text-muted-foreground">Privacy Policy</dt>
                        <dd className="mt-1 font-medium text-foreground">
                          {u.privacyVersion ?? 'Not accepted'}
                          {u.privacyVersion ? (
                            <span className="block text-sm font-normal text-muted-foreground">
                              {formatTimestamp(u.privacyAcceptedAt, 'No timestamp recorded')}
                            </span>
                          ) : null}
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-sm text-muted-foreground">
                      The version and timestamp are written by the server when the account holder accepts the
                      published legal documents.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Related records</h3>
                    <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
                      <li>
                        {formatPlural(
                          workspaces.filter((ws) => ws.ownerUid === u.uid).length,
                          'exhibitor workspace'
                        )}
                      </li>
                      <li>
                        {formatPlural(
                          exhibitions.filter((ex) => ex.organiserUid === u.uid).length,
                          'exhibition'
                        )}
                      </li>
                      <li>
                        {formatPlural(
                          tickets.filter((t) => t.requesterUid === u.uid).length,
                          'support ticket'
                        )}
                      </li>
                    </ul>
                  </div>
                  <RecordHistory logs={auditLogs} type="user" id={u.uid} />
                </div>
              )}
            />
            </>
          )}
        </SurfaceCard>
      ) : activeTab === 'billing' ? (
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {formatPlural(unpaidBatches.length, 'open batch invoice')} · payment due 1 day prior to opening.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadCompanyFinancialLedgerCsv({
                  batches,
                  rentalOrders,
                  commissions,
                })
              }
            >
              <Download className="w-3.5 h-3.5" />
              Ledger CSV
            </Button>
          </div>
          {batches.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="w-6 h-6" aria-hidden="true" />}
              title="No organiser licence batches yet"
              description="Issued 50-licence batch invoices and payment status controls appear here."
            />
          ) : (
            <AdminDataTable
              id="admin-billing"
              preset={{ name: 'Overdue invoices', facets: {payment:'Overdue'}, sortKey:'deadline' }}
              caption="Organiser licence batch invoices"
              rows={batches}
              rowKey={(b) => b.id}
              searchPlaceholder="Search invoice, exhibition or organiser…"
              defaultSortKey="deadline"
              savedViewsStorageKey="kapt.admin.billing.views"
              selectable
              facets={[
                {
                  key: 'payment',
                  label: 'Payment',
                  options: INVOICE_STATUSES.map((status) => ({ value: status, label: status })),
                  match: (b, value) => b.paymentStatus === value,
                },
              ]}
              csv={{
                filename: `${tenantSlug()}-admin-invoices.csv`,
                columns: [
                  { columnKey: 'invoice', header: 'Invoice', value: (b) => b.invoiceNumber },
                  { columnKey: 'invoice', header: 'Exhibition', value: (b) => b.exhibitionName },
                  { columnKey: 'organiser', header: 'Organiser', value: (b) => b.organiserName },
                  { columnKey: 'licences', header: 'Licences assigned', value: (b) => b.assignedCount },
                  { columnKey: 'licences', header: 'Licences total', value: (b) => b.licenceQuantity },
                  { columnKey: 'deadline', header: 'Payment deadline', value: (b) => b.paymentDeadline },
                  { columnKey: 'share', header: `${getTenantProfile().name} 80% share`, value: (b) => b.kaptShareAmount },
                  { columnKey: 'payment', header: 'Payment status', value: (b) => b.paymentStatus },
                ],
              }}
              bulkActions={[
                {
                  id: 'remind-selected',
                  label: 'Send payment reminders',
                  confirm: {
                    title: 'Send payment reminders for the selected invoices?',
                    description: (rows) => (
                      <div>
                        <p>
                          {formatPlural(rows.length, 'invoice')} will get a payment
                          reminder recorded in the in-app email log. Paid or cancelled invoices are
                          skipped.
                        </p>
                        <ul className="mt-2 space-y-2 text-sm">
                          {rows.slice(0, 8).map((row) => (
                            <MovingRow as="li" key={row.id}>
                              <li>
                                {row.invoiceNumber} — {row.exhibitionName} ({row.paymentStatus})
                              </li>
                            </MovingRow>
                          ))}
                          {rows.length > 8 && <li>…and {rows.length - 8} more</li>}
                        </ul>
                      </div>
                    ),
                    confirmLabel: 'Send reminders',
                  },
                  onRun: async (rows) => {
                    let sent = 0;
                    for (const row of rows) {
                      if (row.paymentStatus === 'Paid' || row.paymentStatus === 'Cancelled') continue;
                      try {
                        await sendLicencePaymentReminderAdmin({
                          batch: row,
                          actorUid: user.uid,
                          actorName: user.displayName || 'Super Admin',
                        });
                        sent += 1;
                      } catch (err) {
                        notify.error(getErrorMessage(err));
                      }
                    }
                    notify.success(
                      `${sent} reminder${sent === 1 ? '' : 's'} logged`,
                      'Reminders are written to the in-app email log; no external email is sent.'
                    );
                  },
                },
              ]}
              columns={[
                {
                  key: 'invoice',
                  header: 'Invoice & Exhibition',
                  searchValue: (b) => [b.invoiceNumber, b.exhibitionName].join(" "),
                  sortValue: (b) => b.invoiceNumber,
                  render: (b, highlight) => (
                    <div>
                      <div className="font-mono font-medium text-foreground">{highlight(b.invoiceNumber)}</div>
                      <div className="text-sm text-subtle">{highlight(b.exhibitionName)}</div>
                    </div>
                  ),
                },
                {
                  key: 'organiser',
                  header: 'Organiser',
                  sortValue: (b) => b.organiserName,
                  render: (b, highlight) => <span className="text-muted-foreground">{highlight(b.organiserName)}</span>,
                },
                {
                  key: 'licences',
                  header: 'Licences',
                  searchValue: (b) => [formatNumber(b.assignedCount), formatNumber(b.licenceQuantity)].join(" / "),
                  sortValue: (b) => b.assignedCount,
                  render: (b, highlight) => (
                    <span className="tabular-nums text-muted-foreground">
                      {highlight(formatNumber(b.assignedCount))} / {highlight(formatNumber(b.licenceQuantity))}
                    </span>
                  ),
                },
                {
                  key: 'deadline',
                  header: 'Deadline',
                  searchValue: (b) => [formatDate(b.paymentDeadline)].join(" "),
                  sortValue: (b) => b.paymentDeadline,
                  render: (b, highlight) => (
                    <span className="font-mono text-sm text-muted-foreground tabular-nums">
                      {highlight(formatDate(b.paymentDeadline))}
                    </span>
                  ),
                },
                {
                  key: 'share',
                  header: `${getTenantProfile().name} 80%`,
                  searchValue: (b) => [formatMoney(b.kaptShareAmount)].join(" "),
                  align: 'right',
                  sortValue: (b) => b.kaptShareAmount,
                  render: (b, highlight) => (
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {highlight(formatMoney(b.kaptShareAmount))}
                    </span>
                  ),
                },
                {
                  key: 'payment',
                  header: 'Payment Status',
                  detailAction: true,
                  align: 'right',
                  sortValue: (b) => b.paymentStatus,
                  render: (b) => (
                    <div className="inline-flex flex-wrap items-center gap-2 justify-end">
                      {b.paymentStatus !== 'Paid' && b.paymentStatus !== 'Cancelled' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId === `rem-${b.id}`}
                          onClick={async () => {
                            setBusyId(`rem-${b.id}`);
                            try {
                              await sendLicencePaymentReminderAdmin({
                                batch: b,
                                actorUid: user.uid,
                                actorName: user.displayName || 'Super Admin',
                              });
                              await loadAll();
                            } catch (err) {
                              notify.error(getErrorMessage(err));
                            } finally {
                              setBusyId(null);
                            }
                          }}
                        >
                          Remind
                        </Button>
                      )}
                      <select
                        aria-label={`Payment status for ${b.invoiceNumber}`}
                        disabled={busyId === b.id}
                        value={b.paymentStatus}
                        onChange={async (e) => {
                          const select = e.currentTarget;
                          const nextStatus = e.target.value as InvoicePaymentStatus;
                          if (nextStatus === b.paymentStatus) return;
                          const financial =
                            nextStatus === 'Paid' || nextStatus === 'Cancelled';
                          const result = await confirm({
                            title: `Mark ${b.invoiceNumber} ${nextStatus}?`,
                            description:
                              nextStatus === 'Paid'
                                ? `Record the ${formatMoney(b.kaptShareAmount)} ${getTenantProfile().name} share for ${b.exhibitionName} as received. Only do this after the bank transfer clears; a receipt is logged for the organiser.`
                                : nextStatus === 'Cancelled'
                                ? `Cancelling stops collection of ${b.invoiceNumber}. Financial records and the audit history are preserved.`
                                : `${b.invoiceNumber} will change from ${b.paymentStatus} to ${nextStatus}.`,
                            confirmLabel: `Mark ${nextStatus}`,
                            tone: nextStatus === 'Cancelled' ? 'danger' : 'primary',
                            requireReason: financial,
                            reasonLabel: 'Reason for payment status change (required)',
                            reasonPlaceholder:
                              nextStatus === 'Paid'
                                ? `e.g. Bank transfer received, reference ${getTenantProfile().name}-88213`
                                : 'e.g. Invoice superseded by a revised licence batch',
                          });
                          if (!result.confirmed) {
                            select.value = b.paymentStatus;
                            return;
                          }
                          await handleInvoiceStatus(b, nextStatus, result.reason);
                        }}
                        className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                      >
                        {INVOICE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  ),
                },
              ]}
              emptyMessage="No invoices match the current filters."
              renderDetail={(b) => (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-foreground">
                      {b.invoiceNumber}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">{b.exhibitionName}</p>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    {[
                      ['Organiser', b.organiserName],
                      ['Licences', `${formatNumber(b.assignedCount)} / ${formatNumber(b.licenceQuantity)}`],
                      ['Gross amount', formatMoney(b.grossAmount)],
                      [`${getTenantProfile().name} 80% share`, formatMoney(b.kaptShareAmount)],
                      ['Organiser 20% share', formatMoney(b.organiserShareAmount)],
                      ['Payment deadline', formatDate(b.paymentDeadline)],
                      ['Payment status', b.paymentStatus],
                      ['Issued', formatTimestamp(b.createdAt, 'Not recorded')],
                    ].map(([label, value]) => (
                      <div key={label} className="kapt-panel p-4">
                        <dt className="text-sm text-muted-foreground">{label}</dt>
                        <dd className="mt-1 font-medium text-foreground break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <RecordHistory logs={auditLogs} type="licenceBatch" id={b.id} />
                </div>
              )}
            />
          )}
        </SurfaceCard>
      ) : activeTab === 'exclusives' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SegmentedTabs
              ariaLabel="Exclusives workspace sections"
              value={exclusivesView}
              onChange={setExclusivesView}
              options={[
                { value: 'logistics', label: `Rental logistics (${formatNumber(rentalOrders.length)})` },
                { value: 'inventory', label: `Equipment inventory (${formatNumber(products.length)})` },
              ]}
            />
            {exclusivesView === 'inventory' && !showAddSkuForm && (
              <Button
                variant="primary"
                size="sm"
                data-create={showAddSkuForm ? undefined : ''}
                aria-expanded={showAddSkuForm}
                onClick={() => setShowAddSkuForm(true)}
              >
                <Plus className="w-3.5 h-3.5" />
                Add SKU
              </Button>
            )}
          </div>

          {exclusivesView === 'logistics' ? (
            <SurfaceCard>
              <CardHeader
                title="Rental logistics & condition inspection"
                subtitle="Advance equipment dispatch from Confirmed through Delivered, Returned, and Closed."
              />
            {rentalOrders.length === 0 ? (
              <EmptyState
                icon={<Package className="w-6 h-6" aria-hidden="true" />}
                title="No Exclusives rental orders yet"
                description="Confirmed equipment reservations and inspection statuses will appear here."
              />
            ) : (
              <div className="divide-y divide-secondary text-sm">
                {rentalOrders.map((ord) => (
                  <MovingRow as="div" key={ord.id}>
                    <div
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="font-semibold text-foreground">
                          {ord.orderNumber} · {ord.companyName} (Stand {ord.standNumber})
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {ord.exhibitionName} ({formatDateRange(ord.startDate, ord.endDate)}) · {ord.itemSummary}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Input
                            value={conditionNotesMap[ord.id] ?? ord.conditionNotes ?? ''}
                            onChange={(e) =>
                              setConditionNotesMap((prev) => ({ ...prev, [ord.id]: e.target.value }))
                            }
                            placeholder="Inspection / delivery notes..."
                            className="min-h-11 w-full sm:w-64 px-4 rounded-md border border-border bg-background text-sm"
                          />
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busyId === ord.id}
                            onClick={async () => {
                              setBusyId(ord.id);
                              try {
                                await updateRentalOrderStatus({
                                  order: ord,
                                  status: ord.status,
                                  conditionNotes: conditionNotesMap[ord.id] ?? ord.conditionNotes ?? '',
                                  actorUid: user.uid,
                                  actorName: user.displayName || 'Super Admin',
                                  isAdminAction: true,
                                });
                                await loadAll();
                              } catch (err) {
                                notify.error(getErrorMessage(err));
                              } finally {
                                setBusyId(null);
                              }
                            }}
                          >
                            Save note
                          </Button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          {formatMoney(ord.subtotal)}
                        </span>
                        <select
                          aria-label={`Order status for ${ord.orderNumber}`}
                          disabled={busyId === ord.id || ord.status === 'Closed'}
                          value={ord.status}
                          onChange={async (e) => {
                            const select = e.currentTarget;
                            const nextStatus = e.target.value as RentalOrderStatus;
                            if (nextStatus === ord.status) return;
                            const destructive =
                              nextStatus === 'Cancelled' || nextStatus === 'Closed';
                            const result = await confirm({
                              title:
                                nextStatus === 'Cancelled'
                                  ? `Cancel rental order ${ord.orderNumber}?`
                                  : nextStatus === 'Closed'
                                  ? `Close rental order ${ord.orderNumber}?`
                                  : `Set ${ord.orderNumber} to ${nextStatus}?`,
                              description: destructive
                                ? `The ${ord.itemSummary} order for ${ord.companyName} (stand ${ord.standNumber}) will be marked ${nextStatus}. Saved inspection notes are kept and the change is recorded in the audit log.`
                                : `${ord.orderNumber} will move from ${ord.status} to ${nextStatus}.`,
                              confirmLabel:
                                nextStatus === 'Cancelled' ? 'Cancel order' : `Set ${nextStatus}`,
                              tone: nextStatus === 'Cancelled' ? 'danger' : 'primary',
                              requireReason: destructive,
                              reasonLabel: 'Reason for order status change (required)',
                              reasonPlaceholder:
                                'e.g. Exhibitor withdrew order; equipment recalled before dispatch',
                            });
                            if (!result.confirmed) {
                              select.value = ord.status;
                              return;
                            }
                            setBusyId(ord.id);
                            try {
                              await updateRentalOrderStatus({
                                order: ord,
                                status: nextStatus,
                                conditionNotes: conditionNotesMap[ord.id] ?? ord.conditionNotes,
                                actorUid: user.uid,
                                actorName: user.displayName || 'Super Admin',
                                isAdminAction: true,
                                reason: result.reason,
                              });
                              await loadAll();
                            } catch (err) {
                              notify.error(getErrorMessage(err));
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                        >
                          {RENTAL_ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </MovingRow>
                ))}
              </div>
            )}
          </SurfaceCard>
          ) : (
            <SurfaceCard className="space-y-4">
              {showAddSkuForm && (
                <ValidatedForm data-reveal="" onSubmit={handleAddSku} className="rounded-lg border border-border bg-background p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-foreground">Add equipment SKU</div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAddSkuForm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 max-w-2xl gap-4">
              <FormField label="Equipment name">
                <Input id="sku-name" data-create=""
                required
                value={skuName}
                onChange={(e) => setSkuName(e.target.value)}
                placeholder="New SKU name..."
                className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
              />
              </FormField>
              <FormField label="Equipment category">
                <select id="sku-category"
                value={skuCat}
                onChange={(e) => setSkuCat(e.target.value as ExclusivesCategory)}
                className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                {EXCLUSIVES_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              </FormField>
              <FormField label="Dimensions">
                <Input id="sku-size"
                value={skuDim}
                onChange={(e) => setSkuDim(e.target.value)}
                placeholder="Dimensions"
                className="min-h-11 px-4 rounded-lg border border-border bg-background text-sm"
              />
              </FormField>
              <FormField label="Rental price (USD)">
                <AmountInput id="sku-price"
                type="number"
                required min={1} max={100000}
                value={skuPrice}
                onChange={(e) => setSkuPrice(e.target.value)}
                placeholder="Rental price"
                className="min-h-11 px-2 rounded-lg border border-border bg-background font-mono text-sm"
              />
              </FormField>
              <FormField label="Stock quantity" hint="Enter 0 if the item is out of stock.">
                <Input id="sku-stock"
                type="number"
                required min={0} max={5000}
                value={skuStock}
                onChange={(e) => setSkuStock(e.target.value)}
                placeholder="Stock"
                className="min-h-11 px-2 rounded-lg border border-border bg-background font-mono text-sm"
              />
              </FormField>
                    <Button data-magnetic="" type="submit" variant="primary" size="sm" className="justify-self-end min-h-11" disabled={busyId === 'add-sku'}>
                      Save SKU
                    </Button>
                  </div>
                </ValidatedForm>
              )}

            <div className="kapt-table overflow-auto max-h-[70dvh]" tabIndex={0} role="region" aria-label="Table results">
              <table role="table" className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                    <th role="columnheader" scope="col" className="py-2 pr-4">Product & Category</th>
                    <th role="columnheader" scope="col" className="py-2 px-4">Price</th>
                    <th role="columnheader" scope="col" className="py-2 px-4">Stock</th>
                    <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary">
                  {products.map((prod) => (
                    <MovingRow as="tr" key={prod.id}>
                      <tr role="row" className="h-[46px]">
                        <td role="cell" data-field="Product & Category" className="py-2 pr-4">
                          <div className="font-medium text-foreground">{prod.name}</div>
                          <div className="text-sm text-subtle">
                            {prod.category} · {prod.dimensions}
                          </div>
                        </td>
                        <td role="cell" data-field="Price" className="py-2 px-4 font-mono tabular-nums">{formatMoney(prod.rentalPrice)}</td>
                        <td role="cell" data-field="Stock" className="py-2 px-4 font-mono tabular-nums">{prod.totalStock === 0 ? 'Out of stock' : formatPlural(prod.totalStock,'unit')}</td>
                        <td role="cell" data-field="Status" className="py-2 pl-4 text-right">
                          <select
                            aria-label={`Inventory status for ${prod.name}`}
                            value={prod.inventoryStatus}
                            disabled={busyId === prod.id}
                            onChange={async (e) => {
                              const select = e.currentTarget;
                              const nextStatus = e.target.value as ExclusivesInventoryStatus;
                              if (nextStatus === prod.inventoryStatus) return;
                              const destructive =
                                nextStatus === 'Retired' || nextStatus === 'Damaged';
                              const result = await confirm({
                                title: destructive
                                  ? `Mark ${prod.name} ${nextStatus}?`
                                  : `Set ${prod.name} to ${nextStatus}?`,
                                description: destructive
                                  ? `${prod.name} will be unavailable for new rental orders as ${nextStatus}. Existing confirmed orders are unaffected and the change is recorded in the audit log.`
                                  : `${prod.name} inventory status will change from ${prod.inventoryStatus} to ${nextStatus}.`,
                                confirmLabel: `Set ${nextStatus}`,
                                tone: nextStatus === 'Retired' ? 'danger' : 'primary',
                                requireReason: destructive,
                                reasonLabel: 'Reason for inventory change (required)',
                                reasonPlaceholder:
                                  'e.g. Unit damaged in transit; written off by operations',
                              });
                              if (!result.confirmed) {
                                select.value = prod.inventoryStatus;
                                return;
                              }
                              setBusyId(prod.id);
                              try {
                                await upsertExclusivesProduct({
                                  ...prod,
                                  inventoryStatus: nextStatus,
                                  actorUid: user.uid,
                                  actorName: user.displayName || 'Super Admin',
                                });
                                await loadAll();
                              } catch (err) {
                                notify.error(getErrorMessage(err));
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                          >
                            {PRODUCT_INVENTORY_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    </MovingRow>
                  ))}
                </tbody>
              </table>
            </div>
            </SurfaceCard>
          )}
        </div>
      ) : activeTab === 'commissions' ? (
        <SurfaceCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {formatPlural(unpaidCommissions.length, 'outstanding payment')} ·{' '}
              {formatMoney(unpaidCommissions.reduce((sum, c) => sum + c.commissionAmount, 0))} awaiting settlement
            </p>
            <SemanticStatus
              tone={unpaidCommissions.length === 0 ? 'success' : 'warning'}
              label={unpaidCommissions.length === 0 ? 'All settled' : `${formatNumber(unpaidCommissions.length)} outstanding`}
            />
          </div>
          {sortedCommissions.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
              title="No commission invoices yet"
              description="Stand builder 10% commission statements appear here once a contract is awarded."
            />
          ) : (
            <div className="kapt-table overflow-auto max-h-[70dvh]" tabIndex={0} role="region" aria-label="Table results">
              <table role="table" className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr role="row" className="border-b border-border text-sm font-medium text-muted-foreground">
                    <th role="columnheader" scope="col" className="py-2 pr-4">Invoice & Exhibition</th>
                    <th role="columnheader" scope="col" className="py-2 px-4">Stand Builder</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">Contract Value</th>
                    <th role="columnheader" scope="col" className="py-2 px-4 text-right">{getTenantProfile().name} 10% Fee</th>
                    <th role="columnheader" scope="col" className="py-2 pl-4 text-right">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary">
                  {sortedCommissions.map((c) => (
                    <MovingRow as="tr" key={c.id}>
                      <tr role="row" className="h-[52px]">
                        <td role="cell" data-field="Invoice & Exhibition" className="py-4 pr-4">
                          <div className="font-mono font-medium text-foreground">{c.invoiceNumber}</div>
                          <div className="text-sm text-subtle">{c.exhibitionName}</div>
                        </td>
                        <td role="cell" data-field="Stand Builder" className="py-4 px-4 text-muted-foreground">{c.partnerName}</td>
                        <td role="cell" data-field="Contract Value" className="py-4 px-4 text-right font-mono tabular-nums text-muted-foreground">
                          {formatMoney(c.contractValue)}
                        </td>
                        <td role="cell" data-field={`${getTenantProfile().name} 10% Fee`} className="py-4 px-4 text-right font-mono font-semibold text-foreground tabular-nums">
                          {formatMoney(c.commissionAmount)}
                        </td>
                        <td role="cell" data-field="Payment Status" className="py-4 pl-4 text-right">
                          <select
                            aria-label={`Commission status for ${c.invoiceNumber}`}
                            disabled={busyId === c.id}
                            value={c.paymentStatus}
                            onChange={async (e) => {
                              const select = e.currentTarget;
                              const nextStatus = e.target.value as CommissionPaymentStatus;
                              if (nextStatus === c.paymentStatus) return;
                              const needsReason =
                                nextStatus === 'Paid' || nextStatus === 'Disputed';
                              const result = await confirm({
                                title: `Mark commission ${c.invoiceNumber} ${nextStatus}?`,
                                description:
                                  nextStatus === 'Paid'
                                    ? `Record the ${formatMoney(c.commissionAmount)} commission from ${c.partnerName} as received. Only do this after the transfer clears.`
                                    : nextStatus === 'Disputed'
                                    ? `Flag ${c.invoiceNumber} as disputed. Commission collection pauses pending resolution and the reason is recorded in the audit log.`
                                    : `${c.invoiceNumber} will change from ${c.paymentStatus} to ${nextStatus}.`,
                                confirmLabel: `Mark ${nextStatus}`,
                                tone: nextStatus === 'Disputed' ? 'danger' : 'primary',
                                requireReason: needsReason,
                                reasonLabel: 'Reason for commission status change (required)',
                                reasonPlaceholder:
                                  nextStatus === 'Paid'
                                    ? 'e.g. Partner transfer received, reference PB-4402'
                                    : 'e.g. Partner disputes contract value; reconciliation open',
                              });
                              if (!result.confirmed) {
                                select.value = c.paymentStatus;
                                return;
                              }
                              setBusyId(c.id);
                              try {
                                await updateCommissionPaymentStatus({
                                  commission: c,
                                  paymentStatus: nextStatus,
                                  actorUid: user.uid,
                                  actorName: user.displayName || 'Super Admin',
                                  reason: result.reason,
                                });
                                await loadAll();
                              } catch (err) {
                                notify.error(getErrorMessage(err));
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="min-h-11 px-4 rounded-md border border-border bg-card text-sm font-medium"
                          >
                            {COMMISSION_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    </MovingRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      ) : activeTab === 'communications' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard className={selectedMail ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <CardHeader
              title="Email history"
              subtitle={`Recorded in ${getTenantProfile().name}. Log entries do not confirm external delivery.`}
            />
            {notifications.length === 0 ? (
              <EmptyState
                icon={<Mail className="w-6 h-6" aria-hidden="true" />}
                title="No transactional emails logged yet"
                description="Send an invitation or issue a licence invoice to record message previews here."
              />
            ) : (
              <div className="space-y-4 text-sm">
                {groupedMail.map(([name, messages]) => (
                  <section key={name} aria-label={name} className="min-w-0">
                    <h3 className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2 font-medium">
                      <span className="[overflow-wrap:anywhere]">{name}</span>
                      <span className="text-muted-foreground tabular-nums">{messages.length}</span>
                    </h3>
                    {messages.map((mail) => (
                  <MovingRow as="UiButton" key={mail.id}>
                    <UiButton variant="plain" size="custom"
                      type="button"
                      aria-pressed={selectedMail?.id === mail.id}
                      onClick={() => { location.hash = mailRoute(mail.id); }}
                      className={`w-full text-left py-4 px-3 rounded-xl border flex items-start justify-between gap-4 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        selectedMail?.id === mail.id ? 'bg-secondary border-border' : 'border-transparent hover:bg-secondary/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-foreground truncate">{mail.subject}</div>
                        <div className="text-sm text-muted-foreground truncate mt-1">
                          From {mail.senderIdentity} → {mail.recipientEmail} · {mail.triggerEvent}
                        </div>
                      </div>
                      <MailState status={mail.status} />
                    </UiButton>
                  </MovingRow>
                    ))}
                  </section>
                ))}
              </div>
            )}
          </SurfaceCard>

          {selectedMail && (
            <SurfaceCard className="lg:col-span-5 min-w-0 [overflow-wrap:anywhere]">
              <h3 ref={preview} tabIndex={-1} className="break-words font-semibold scroll-mt-24">{selectedMail.subject}</h3>
              <CardHeader
                title="Transactional email preview"
                subtitle="Recorded message preview. No delivery confirmation."
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Close email preview"
                    onClick={() => { location.hash = 'admin/communications'; }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                }
              />
              <div className="kapt-panel p-4 space-y-4">
                <MailState status={selectedMail.status} />
                <div className="text-sm text-muted-foreground space-y-2 border-b border-border pb-4">
                  <div>
                    <span className="text-subtle">From:</span>{' '}
                    <span className="font-mono text-foreground">{selectedMail.senderIdentity}</span>
                  </div>
                  <div>
                    <span className="text-subtle">To:</span>{' '}
                    <span className="font-mono text-foreground">{selectedMail.recipientEmail}</span>
                  </div>
                  <div>
                    <span className="text-subtle">Subject:</span>{' '}
                    <span className="font-medium text-foreground">{selectedMail.subject}</span>
                  </div>
                </div>
                <div className="bg-card rounded-lg p-4 border border-border/80 space-y-2">
                  <div className="text-sm font-semibold text-foreground">
                    Hello {selectedMail.recipientName},
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {selectedMail.bodyPreview}
                  </p>
                  <div className="pt-4 border-t border-secondary text-sm text-subtle">
                    Powered by {getTenantProfile().name} · {selectedMail.exhibitionName || `${getTenantProfile().name} Platform`}
                  </div>
                </div>
              </div>
            </SurfaceCard>
          )}
        </div>
      ) : activeTab === 'support' ? (
        <AdminSupportPanel
          tickets={tickets}
          actorUid={user.uid}
          actorName={user.displayName || 'Super Admin'}
          onMutated={loadAll}
        />
      ) : activeTab === 'launch' ? (
        <AdminLaunchReadinessPanel
          exhibitions={exhibitions}
          users={users}
          orgs={orgs}
          workspaces={workspaces}
          batches={batches}
          products={products}
          rentalOrders={rentalOrders}
          partners={partners}
          commissions={commissions}
          notifications={notifications}
          tickets={tickets}
          auditLogs={auditLogs}
          bookingProfilesCount={bookingProfilesCount}
          engagementStatsCount={engagementStatsCount}
          actorUid={user.uid}
          actorName={user.displayName || 'Super Admin'}
          onMutated={loadAll}
        />
      ) : (
        <SurfaceCard className="space-y-4">
          {auditLogs.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-6 h-6" aria-hidden="true" />}
              title="No audit entries yet"
              description="Verification, billing, and exhibition lifecycle changes will appear here."
            />
          ) : (
            <AdminDataTable
              id="admin-audit"
              preset={{ name: 'Latest activity', facets: {}, sortKey:'when', direction:'desc' }}
              caption="Immutable administrative audit logs"
              rows={auditLogs}
              rowKey={(log) => log.id}
              searchPlaceholder="Search action, actor, target or details…"
              defaultSortKey="when"
              savedViewsStorageKey="kapt.admin.audit.views"
              facets={[
                {
                  key: 'target',
                  label: 'Target',
                  options: AUDIT_TARGET_TYPES.map((target) => ({ value: target, label: target })),
                  match: (log, value) => log.targetType === value,
                },
              ]}
              csv={{
                filename: `${tenantSlug()}-admin-audit-log.csv`,
                columns: [
                  { columnKey: 'when', header: 'Recorded at', value: (log) => formatTimestamp(log.createdAt) },
                  { columnKey: 'action', header: 'Action', value: (log) => log.action },
                  { columnKey: 'actor', header: 'Actor', value: (log) => log.actorName },
                  { columnKey: 'target', header: 'Target type', value: (log) => log.targetType },
                  { columnKey: 'target', header: 'Target id', value: (log) => log.targetId },
                  { columnKey: 'action', header: 'Details', value: (log) => log.details },
                ],
              }}
              json={{
                filename: `${tenantSlug()}-admin-audit-log.json`,
                mapRow: (log) => {
                  const timestampMs = toTimestampMillis(log.createdAt);
                  return {
                    id: log.id,
                    recordedAt: formatTimestamp(log.createdAt),
                    recordedAtIso: timestampMs ? new Date(timestampMs).toISOString() : null,
                    action: log.action,
                    actorUid: log.actorUid,
                    actorName: log.actorName,
                    targetType: log.targetType,
                    targetId: log.targetId,
                    details: log.details,
                  };
                },
              }}
              columns={[
                {
                  key: 'when',
                  header: 'Recorded',
                  searchValue: (log) => [formatTimestamp(log.createdAt)].join(" "),
                  sortValue: (log) => toTimestampMillis(log.createdAt) ?? 0,
                  render: (log, highlight) => (
                    <span className="text-sm text-muted-foreground tabular-nums whitespace-nowrap">
                      {highlight(formatTimestamp(log.createdAt))}
                    </span>
                  ),
                },
                {
                  key: 'action',
                  header: 'Action',
                  searchValue: (log) => [log.action, log.details].join(" "),
                  sortValue: (log) => log.action,
                  render: (log, highlight) => (
                    <div>
                      <div className="font-medium text-foreground">{highlight(log.action)}</div>
                      <div className="text-sm text-muted-foreground">{highlight(log.details)}</div>
                    </div>
                  ),
                },
                {
                  key: 'actor',
                  header: 'Actor',
                  sortValue: (log) => log.actorName,
                  render: (log, highlight) => (
                    <span className="text-muted-foreground">{highlight(log.actorName)}</span>
                  ),
                },
                {
                  key: 'target',
                  header: 'Target',
                  sortValue: (log) => `${log.targetType}/${log.targetId}`,
                  render: (log, highlight) => (
                    <span className="font-mono text-sm text-muted-foreground">
                      {highlight(log.targetType)}/{highlight(log.targetId)}
                    </span>
                  ),
                },
              ]}
              emptyMessage="No audit entries match the current filters."
            />
          )}
        </SurfaceCard>
      )}
    </div>
  );
}

export const SuperAdminPage = React.memo(SuperAdminPageInner);
