import { notify, useConfirm } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useMemo, useState } from 'react';
import { Check, ShieldCheck, XCircle, Mail, ArrowRight, Download } from 'lucide-react';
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
  SupportTicket,
} from '../firebase/phase5Service';
import {
  AdminLaunchReadinessPanel,
  AdminSupportPanel,
} from '../components/AdminLaunchSupportPanels';
import {
  Button,
  CardHeader,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  AtmosphericInsightCard,
  HatchedBreakdownCard,
  SteppedAreaChart,
} from '../design-system/components/DataViz';

import { AdminServiceMarketplace } from '../components/ServiceMarketplacePanel';

export type AdminTab =
  | 'overview'
  | 'exhibitions'
  | 'accounts'
  | 'marketplace'
  | 'billing'
  | 'exclusives'
  | 'commissions'
  | 'communications'
  | 'support'
  | 'launch'
  | 'audit';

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

export function SuperAdminPage({
  activeTab,
  onTabChange,
  refreshNonce = 0,
}: {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  refreshNonce?: number;
}) {
  const { user, isSuperAdmin } = useAuth();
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
  const [selectedMail, setSelectedMail] = useState<NotificationLog | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [workspaces, setWorkspaces] = useState<ExhibitorWorkspace[]>([]);
  const [partners, setPartners] = useState<PartnerProfile[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [bookingProfilesCount, setBookingProfilesCount] = useState(0);
  const [engagementStatsCount, setEngagementStatsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // New Exclusives SKU form state
  const [skuName, setSkuName] = useState('');
  const [skuCat, setSkuCat] = useState<ExclusivesCategory>('Electronics');
  const [skuDim, setSkuDim] = useState('120cm × 60cm');
  const [skuPrice, setSkuPrice] = useState('350');
  const [skuStock, setSkuStock] = useState('10');
  const [skuDesc] = useState('Commercial-grade exhibition equipment ready for stand delivery.');
  const [conditionNotesMap, setConditionNotesMap] = useState<Record<string, string>>({});

  const loadAll = async () => {
    setLoading(true);
    try {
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
      notify.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) {
      loadAll();
    }
  }, [isSuperAdmin, refreshNonce]);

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

  const verifiedPartnerships = useMemo(
    () => exhibitions.filter((e) => e.partnershipVerified).length,
    [exhibitions]
  );
  const totalLicenceKapt = useMemo(
    () => batches.reduce((sum, b) => sum + b.kaptShareAmount, 0),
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

  const steppedTrendPoints = useMemo(() => {
    const base = Math.max(2000, Math.round(totalCommercialRevenue / 6));
    return [
      { label: 'M1', value: Math.round(base * 0.45) },
      { label: 'M2', value: Math.round(base * 0.7) },
      { label: 'M3', value: Math.round(base * 0.88) },
      { label: 'M4', value: Math.round(base * 1.15) },
      { label: 'M5', value: Math.round(base * 1.05) },
      { label: 'Now', value: Math.max(base, totalCommercialRevenue) },
    ];
  }, [totalCommercialRevenue]);

  if (!isSuperAdmin || !user) {
    return (
      <SurfaceCard className="max-w-xl mx-auto py-12 text-center space-y-3">
        <ShieldCheck className="w-8 h-8 text-[#6B7280] mx-auto" />
        <h1 className="font-display text-[22px] font-semibold text-[#111315]">
          Super Admin access restricted
        </h1>
        <p className="text-[14px] text-[#525866]">
          Internal KAPT administrative operations are restricted to authorised staff accounts.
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

  const handleVerifyUser = async (
    targetUid: string,
    status: 'verified' | 'rejected',
    reason?: string
  ) => {
    setBusyId(targetUid);
    try {
      await verifyUserAccount({
        targetUid,
        verificationStatus: status,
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
        rentalPrice: Number(skuPrice) || 250,
        totalStock: Number(skuStock) || 5,
        inventoryStatus: 'Available',
        deliveryNotes: 'White-glove delivery to stand 24h prior to show open.',
        actorUid: user.uid,
        actorName: user.displayName || 'Super Admin',
      });
      setSkuName('');
      await loadAll();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const tabTitles: Record<AdminTab, string> = {
    overview: 'Platform administration',
    exhibitions: 'Exhibitions & partnerships',
    accounts: 'Account verification',
    billing: 'Organiser licence billing',
    marketplace: 'Service marketplace',
    exclusives: 'KAPT Exclusives logistics & SKUs',
    commissions: 'Partner 10% commissions',
    communications: 'Transactional email log',
    support: 'Centralised customer support',
    launch: 'Reconciliation & launch readiness',
    audit: 'Immutable audit trail',
  };

  const insightSlides = [
    {
      kicker: 'Commercial yield',
      metric: `$${totalCommercialRevenue.toLocaleString()}`,
      headline: `${batches.length} licence batches, ${rentalOrders.length} rentals, ${commissions.length} commissions`,
      detail: 'Combined KAPT 80% licence share, Exclusives rental revenue, and 10% builder fees.',
    },
    {
      kicker: 'Verification queue',
      metric: `${pendingAccounts.length + pendingExhibitions.length}`,
      headline: `${pendingAccounts.length} pending accounts · ${pendingExhibitions.length} pending shows`,
      detail: `${verifiedPartnerships} official verified exhibition partnerships active on the calendar.`,
    },
    {
      kicker: 'Outbound dispatch',
      metric: `${notifications.length}`,
      headline: 'Transactional emails delivered via KAPT identities',
      detail: `${auditLogs.length} immutable governance events recorded in the audit log.`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[12px] font-medium text-[#525866]">
          KAPT Central Operations · Commercial Billing, Verification & Logistics
        </p>
        <h1 className="font-display text-[26px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[#111315] mt-0.5">
          {tabTitles[activeTab]}
        </h1>
      </div>

      {activeTab === 'marketplace' ? (
        <AdminServiceMarketplace />
      ) : loading ? (
        <SurfaceCard className="py-12 text-center text-[14px] text-[#525866]">
          Loading platform records...
        </SurfaceCard>
      ) : activeTab === 'overview' ? (
        <div className="space-y-6">
          {/* Bento Row 1: KPI Strip + SteppedAreaChart (7-col) & Three-Pillar Revenue (5-col) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SurfaceCard padding="p-5">
                  <div className="text-[12px] text-[#525866]">Total exhibitions</div>
                  <div className="font-display text-[30px] font-semibold tabular-nums text-[#111315] mt-1.5">
                    {exhibitions.length}
                  </div>
                  <div className="text-[12px] text-[#6B7280] mt-1.5 tabular-nums">
                    {verifiedPartnerships} official partners · {orgs.length} orgs
                  </div>
                </SurfaceCard>

                <SurfaceCard padding="p-5">
                  <div className="text-[12px] text-[#525866]">Exclusives & Builds</div>
                  <div className="font-display text-[30px] font-semibold tabular-nums text-[#111315] mt-1.5">
                    {rentalOrders.length + projects.length}
                  </div>
                  <div className="text-[12px] text-[#6B7280] mt-1.5 tabular-nums">
                    {rentalOrders.length} rentals · {projects.length} stand builds
                  </div>
                </SurfaceCard>

                <SurfaceCard padding="p-5">
                  <div className="text-[12px] text-[#525866]">Action queue</div>
                  <div className="font-display text-[30px] font-semibold tabular-nums text-[#111315] mt-1.5">
                    {pendingAccounts.length + pendingExhibitions.length + unpaidBatches.length}
                  </div>
                  <div className="text-[12px] text-[#6B7280] mt-1.5 tabular-nums">
                    {pendingAccounts.length} accounts · {unpaidBatches.length} open invoices
                  </div>
                </SurfaceCard>
              </div>

              <div className="flex-1">
                <SteppedAreaChart
                  title="Commercial platform volume"
                  highlightValue={`$${totalCommercialRevenue.toLocaleString()}`}
                  points={steppedTrendPoints}
                />
              </div>
            </div>

            <div className="lg:col-span-5">
              <HatchedBreakdownCard
                title="KAPT three-pillar revenue"
                heroAmount={`$${totalCommercialRevenue.toLocaleString()}`}
                deltaLabel={`${notifications.length} emails sent`}
                rows={[
                  {
                    label: 'Organiser Licences (80%)',
                    amountLabel: `$${totalLicenceKapt.toLocaleString()}`,
                    percent: totalCommercialRevenue
                      ? (totalLicenceKapt / totalCommercialRevenue) * 100
                      : 0,
                    hatchClass: 'kapt-hatch-emerald',
                  },
                  {
                    label: 'KAPT Exclusives Rentals',
                    amountLabel: `$${totalRentalsGross.toLocaleString()}`,
                    percent: totalCommercialRevenue
                      ? (totalRentalsGross / totalCommercialRevenue) * 100
                      : 0,
                    hatchClass: 'kapt-hatch-cobalt',
                  },
                  {
                    label: 'Stand Builder Commissions (10%)',
                    amountLabel: `$${totalCommissionKapt.toLocaleString()}`,
                    percent: totalCommercialRevenue
                      ? (totalCommissionKapt / totalCommercialRevenue) * 100
                      : 0,
                    hatchClass: 'kapt-hatch-amber',
                  },
                ]}
              />
            </div>
          </div>

          {/* Bento Row 2: Action Required Queue (7-col) + Atmospheric Insight Card (5-col) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <SurfaceCard className="lg:col-span-7 space-y-4">
              <CardHeader
                title="Operations requiring attention"
                subtitle="Jump directly to pending verifications, licence reconciliations, and rental dispatch."
              />

              <div className="divide-y divide-[#F2F4F7] text-[13px]">
                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#111315]">
                      Pending account verifications ({pendingAccounts.length})
                    </div>
                    <div className="text-[12px] text-[#525866]">
                      Organisers and service partners awaiting commercial activation
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('accounts')}>
                    Review
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#111315]">
                      Exhibitions & partnership verification ({pendingExhibitions.length} pending)
                    </div>
                    <div className="text-[12px] text-[#525866]">
                      {exhibitions.length} total events · {verifiedPartnerships} official KAPT partners
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('exhibitions')}>
                    Manage
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#111315]">
                      Open licence batch invoices ({unpaidBatches.length})
                    </div>
                    <div className="text-[12px] text-[#525866]">
                      Reconcile 50-licence batches before exhibition opening deadlines
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onTabChange('billing')}>
                    Licences
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#111315]">
                      Exclusives dispatch & partner commissions ({unpaidCommissions.length} unpaid)
                    </div>
                    <div className="text-[12px] text-[#525866]">
                      {rentalOrders.length} active rental orders · {commissions.length} commission records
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

                <div className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium text-[#111315]">
                      Support queue ({tickets.filter((t) => t.status !== 'Resolved').length} open) & Launch audit
                    </div>
                    <div className="text-[12px] text-[#525866]">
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
              </div>
            </SurfaceCard>

            <div className="lg:col-span-5">
              <AtmosphericInsightCard slides={insightSlides} />
            </div>
          </div>
        </div>
      ) : activeTab === 'exhibitions' ? (
        <SurfaceCard>
          <CardHeader
            title="Manage exhibitions & partnership verification"
            subtitle="Control event lifecycle statuses and official KAPT partnership status."
          />
          {exhibitions.length === 0 ? (
            <div className="py-8 text-center text-[14px] text-[#525866]">
              No exhibitions found. Create an exhibition, or enable Demo mode in the account menu to populate sample data.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                    <th className="py-2.5 pr-4">Exhibition</th>
                    <th className="py-2.5 px-3">Organiser</th>
                    <th className="py-2.5 px-3">Dates</th>
                    <th className="py-2.5 px-3">Lifecycle Status</th>
                    <th className="py-2.5 pl-3 text-right">Partnership</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7] text-[13px]">
                  {exhibitions.map((ex) => (
                    <tr key={ex.id} className="h-[52px]">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[#111315]">{ex.name}</div>
                        <div className="text-[12px] text-[#6B7280]">
                          {ex.city}, {ex.country}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#525866]">{ex.organiserName}</td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#525866] tabular-nums whitespace-nowrap">
                        {ex.startDate}
                      </td>
                      <td className="py-3 px-3">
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
                          className="h-8 px-2.5 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px] font-medium text-[#111315]"
                        >
                          {ALL_EVENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <Button
                          variant={ex.partnershipVerified ? 'secondary' : 'primary'}
                          size="sm"
                          disabled={busyId === ex.id}
                          onClick={async () => {
                            const nextVerified = !ex.partnershipVerified;
                            const result = await confirm({
                              title: nextVerified
                                ? `Verify ${ex.name} as a KAPT partner?`
                                : `Remove verified-partner status from ${ex.name}?`,
                              description: nextVerified
                                ? 'The verified-partner badge becomes visible on the public exhibition calendar and the organiser can activate commercial features.'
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
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      ) : activeTab === 'accounts' ? (
        <SurfaceCard>
          <CardHeader
            title="Organiser, exhibitor & partner verification"
            subtitle="Organisers and service partners must be verified before commercial activation."
          />
          {users.length === 0 ? (
            <div className="py-8 text-center text-[14px] text-[#525866]">
              No onboarded user accounts yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                    <th className="py-2.5 pr-4">User & Organisation</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7] text-[13px]">
                  {users.map((u) => (
                    <tr key={u.uid} className="h-[52px]">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[#111315]">{u.displayName}</div>
                        <div className="text-[12px] text-[#6B7280]">{u.organisationName}</div>
                      </td>
                      <td className="py-3 px-3 text-[#525866] capitalize">{u.role}</td>
                      <td className="py-3 px-3">
                        <SemanticStatus
                          tone={
                            u.verificationStatus === 'verified'
                              ? 'success'
                              : u.verificationStatus === 'rejected'
                              ? 'danger'
                              : 'warning'
                          }
                          label={u.verificationStatus}
                        />
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-2">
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
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            Verify
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busyId === u.uid || u.verificationStatus === 'rejected'}
                            onClick={async () => {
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
                            <XCircle className="w-3.5 h-3.5 text-[#DC2626]" />
                            Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      ) : activeTab === 'billing' ? (
        <SurfaceCard>
          <CardHeader
            title="Organiser licence batch invoices"
            subtitle="Reconcile 50-licence batch payments (deadline 1 day before exhibition opening)."
            action={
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
            }
          />
          {batches.length === 0 ? (
            <div className="py-8 text-center text-[14px] text-[#525866]">
              No organiser licence batches issued yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                    <th className="py-2.5 pr-4">Invoice & Exhibition</th>
                    <th className="py-2.5 px-3">Organiser</th>
                    <th className="py-2.5 px-3">Licences</th>
                    <th className="py-2.5 px-3">Deadline</th>
                    <th className="py-2.5 px-3 text-right">KAPT 80%</th>
                    <th className="py-2.5 pl-3 text-right">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7] text-[13px]">
                  {batches.map((b) => (
                    <tr key={b.id} className="h-[52px]">
                      <td className="py-3 pr-4">
                        <div className="font-mono font-medium text-[#111315]">{b.invoiceNumber}</div>
                        <div className="text-[12px] text-[#6B7280]">{b.exhibitionName}</div>
                      </td>
                      <td className="py-3 px-3 text-[#525866]">{b.organiserName}</td>
                      <td className="py-3 px-3 tabular-nums text-[#525866]">
                        {b.assignedCount} / {b.licenceQuantity}
                      </td>
                      <td className="py-3 px-3 font-mono text-[12px] text-[#525866] tabular-nums">
                        {b.paymentDeadline}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-[#111315] tabular-nums">
                        ${b.kaptShareAmount.toLocaleString()}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-2 justify-end">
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
                                    ? `Record the $${b.kaptShareAmount.toLocaleString()} KAPT share for ${b.exhibitionName} as received. Only do this after the bank transfer clears; a receipt is logged for the organiser.`
                                    : nextStatus === 'Cancelled'
                                    ? `Cancelling stops collection of ${b.invoiceNumber}. Financial records and the audit history are preserved.`
                                    : `${b.invoiceNumber} will change from ${b.paymentStatus} to ${nextStatus}.`,
                                confirmLabel: `Mark ${nextStatus}`,
                                tone: nextStatus === 'Cancelled' ? 'danger' : 'primary',
                                requireReason: financial,
                                reasonLabel: 'Reason for payment status change (required)',
                                reasonPlaceholder:
                                  nextStatus === 'Paid'
                                    ? 'e.g. Bank transfer received, reference KAPT-88213'
                                    : 'e.g. Invoice superseded by a revised licence batch',
                              });
                              if (!result.confirmed) {
                                select.value = b.paymentStatus;
                                return;
                              }
                              await handleInvoiceStatus(b, nextStatus, result.reason);
                            }}
                            className="h-8 px-2.5 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px] font-medium text-[#111315]"
                          >
                            {INVOICE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      ) : activeTab === 'exclusives' ? (
        <div className="space-y-6">
          <SurfaceCard>
            <CardHeader
              title="KAPT Exclusives rental logistics & condition inspection"
              subtitle="Advance equipment dispatch from Confirmed through Delivered, Returned, and Closed."
            />
            {rentalOrders.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#525866]">
                No Exclusives rental orders yet.
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7] text-[13px]">
                {rentalOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-[#111315]">
                        {ord.orderNumber} · {ord.companyName} (Stand {ord.standNumber})
                      </div>
                      <div className="text-[12px] text-[#525866]">
                        {ord.exhibitionName} ({ord.startDate} → {ord.endDate}) · {ord.itemSummary}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          value={conditionNotesMap[ord.id] ?? ord.conditionNotes ?? ''}
                          onChange={(e) =>
                            setConditionNotesMap((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder="Inspection / delivery notes..."
                          className="h-8 w-64 px-2.5 rounded-[8px] border border-[#E5E7EB] bg-[#F6F7F9] text-[12px]"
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

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-semibold text-[#111315] tabular-nums">
                        ${ord.subtotal.toLocaleString()}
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
                        className="h-8 px-2.5 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px] font-medium"
                      >
                        {RENTAL_ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="space-y-5">
            <CardHeader
              title="Exclusives equipment inventory & SKU creation"
              subtitle="Control stock quantities, pricing, and maintenance/retirement status across the catalogue."
            />

            <form onSubmit={handleAddSku} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                required
                value={skuName}
                onChange={(e) => setSkuName(e.target.value)}
                placeholder="New SKU name..."
                className="sm:col-span-3 h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[12px]"
              />
              <select
                value={skuCat}
                onChange={(e) => setSkuCat(e.target.value as ExclusivesCategory)}
                className="sm:col-span-3 h-9 px-2.5 rounded-[10px] border border-[#E5E7EB] bg-white text-[12px]"
              >
                {EXCLUSIVES_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                value={skuDim}
                onChange={(e) => setSkuDim(e.target.value)}
                placeholder="Dimensions"
                className="sm:col-span-2 h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[12px]"
              />
              <input
                type="number"
                min={1}
                value={skuPrice}
                onChange={(e) => setSkuPrice(e.target.value)}
                placeholder="$ Price"
                className="sm:col-span-1 h-9 px-2.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[12px]"
              />
              <input
                type="number"
                min={1}
                value={skuStock}
                onChange={(e) => setSkuStock(e.target.value)}
                placeholder="Stock"
                className="sm:col-span-1 h-9 px-2.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] font-mono text-[12px]"
              />
              <Button type="submit" variant="primary" size="sm" className="sm:col-span-2" disabled={busyId === 'add-sku'}>
                Add SKU
              </Button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                    <th className="py-2 pr-3">Product & Category</th>
                    <th className="py-2 px-3">Price</th>
                    <th className="py-2 px-3">Stock</th>
                    <th className="py-2 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7]">
                  {products.map((prod) => (
                    <tr key={prod.id} className="h-[46px]">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#111315]">{prod.name}</div>
                        <div className="text-[12px] text-[#6B7280]">
                          {prod.category} · {prod.dimensions}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">${prod.rentalPrice}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">{prod.totalStock} units</td>
                      <td className="py-2.5 pl-3 text-right">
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
                          className="h-8 px-2.5 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px] font-medium"
                        >
                          {PRODUCT_INVENTORY_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </div>
      ) : activeTab === 'commissions' ? (
        <SurfaceCard>
          <CardHeader
            title="Partner 10% commission reconciliation"
            subtitle="Reconcile platform commissions generated automatically from confirmed stand construction contracts."
          />
          {commissions.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#525866]">
              No stand builder commission invoices generated yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[12px] font-medium text-[#525866]">
                    <th className="py-2.5 pr-4">Invoice & Exhibition</th>
                    <th className="py-2.5 px-3">Stand Builder</th>
                    <th className="py-2.5 px-3 text-right">Contract Value</th>
                    <th className="py-2.5 px-3 text-right">KAPT 10% Fee</th>
                    <th className="py-2.5 pl-3 text-right">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7]">
                  {commissions.map((c) => (
                    <tr key={c.id} className="h-[52px]">
                      <td className="py-3 pr-4">
                        <div className="font-mono font-medium text-[#111315]">{c.invoiceNumber}</div>
                        <div className="text-[12px] text-[#6B7280]">{c.exhibitionName}</div>
                      </td>
                      <td className="py-3 px-3 text-[#525866]">{c.partnerName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#525866]">
                        ${c.contractValue.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-[#111315] tabular-nums">
                        ${c.commissionAmount.toLocaleString()}
                      </td>
                      <td className="py-3 pl-3 text-right">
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
                                  ? `Record the $${c.commissionAmount.toLocaleString()} commission from ${c.partnerName} as received. Only do this after the transfer clears.`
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
                          className="h-8 px-2.5 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px] font-medium"
                        >
                          {COMMISSION_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      ) : activeTab === 'communications' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SurfaceCard className="lg:col-span-7">
            <CardHeader
              title="Centralised outbound email log"
              subtitle="All transactional communications sent via KAPT sending identities (§17)."
            />
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-[14px] text-[#525866]">
                No transactional emails logged yet. Send an invitation or issue a licence invoice to generate logs.
              </div>
            ) : (
              <div className="divide-y divide-[#F2F4F7] text-[13px]">
                {notifications.map((mail) => (
                  <button
                    key={mail.id}
                    type="button"
                    onClick={() => setSelectedMail(mail)}
                    className="w-full text-left py-3 px-2 -mx-2 rounded-[10px] hover:bg-[#F6F7F9] flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#111315] truncate">{mail.subject}</div>
                      <div className="text-[12px] text-[#525866] truncate mt-0.5">
                        From {mail.senderIdentity} → {mail.recipientEmail} · {mail.triggerEvent}
                      </div>
                    </div>
                    <SemanticStatus tone="success" label={mail.status} />
                  </button>
                ))}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="lg:col-span-5">
            <CardHeader
              title="Transactional email preview"
              subtitle="Verified KAPT domain delivery format (§17.4)."
            />
            {selectedMail ? (
              <div className="rounded-[16px] border border-[#E5E7EB] bg-[#F6F7F9] p-5 space-y-4">
                <div className="text-[12px] text-[#525866] space-y-1 border-b border-[#E5E7EB] pb-3">
                  <div>
                    <span className="text-[#6B7280]">From:</span>{' '}
                    <span className="font-mono text-[#111315]">{selectedMail.senderIdentity}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7280]">To:</span>{' '}
                    <span className="font-mono text-[#111315]">{selectedMail.recipientEmail}</span>
                  </div>
                  <div>
                    <span className="text-[#6B7280]">Subject:</span>{' '}
                    <span className="font-medium text-[#111315]">{selectedMail.subject}</span>
                  </div>
                </div>
                <div className="bg-white rounded-[12px] p-4 border border-[#E5E7EB]/80 space-y-3">
                  <div className="text-[14px] font-semibold text-[#111315]">
                    Hello {selectedMail.recipientName},
                  </div>
                  <p className="text-[13px] text-[#525866] leading-relaxed">
                    {selectedMail.bodyPreview}
                  </p>
                  <div className="pt-3 border-t border-[#F2F4F7] text-[12px] text-[#6B7280]">
                    Powered by KAPT · {selectedMail.exhibitionName || 'KAPT Platform'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-[13px] text-[#6B7280] space-y-2">
                <Mail className="w-6 h-6 mx-auto" />
                <div>Select an email from the log to inspect its rendered template.</div>
              </div>
            )}
          </SurfaceCard>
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
        <SurfaceCard>
          <CardHeader
            title="Immutable administrative audit logs"
            subtitle="Every verification, invoice reconciliation, and lifecycle action is recorded with actor identity."
          />
          {auditLogs.length === 0 ? (
            <div className="py-8 text-center text-[14px] text-[#525866]">
              No audit log entries recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7] text-[13px]">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-medium text-[#111315]">{log.action}</div>
                    <div className="text-[12px] text-[#525866]">
                      {log.actorName} · {log.targetType}/{log.targetId} · {log.details}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      )}
    </div>
  );
}




