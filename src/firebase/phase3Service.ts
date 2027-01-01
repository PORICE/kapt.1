import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import {
  appendAuditLog,
  newAuditEntry,
  Exhibition,
  ExhibitorWorkspace,
} from './kaptService';
import { logCentralEmail } from './phase2Service';
import { emitPlatformEvent } from './notificationService';
import { seedPhase4DemoData } from './phase4Service';
import { seedPhase5DemoData } from './phase5Service';
import { getTenantProfile, senderEmail } from '../tenant/tenantProfile';
import {
  formatDateRange,
  formatMoney,
  formatNumber,
  formatPlural,
} from '../utils/format';

export type ExclusivesCategory =
  | 'Meeting furniture'
  | 'Lounge furniture'
  | 'Reception equipment'
  | 'Electronics'
  | 'Interactive equipment'
  | 'Hospitality equipment';

export type ExclusivesInventoryStatus =
  | 'Available'
  | 'Reserved'
  | 'Confirmed'
  | 'In transit'
  | 'Delivered'
  | 'In use'
  | 'Returned'
  | 'Maintenance'
  | 'Damaged'
  | 'Retired';

export type RentalOrderStatus =
  | 'Confirmed'
  | 'In transit'
  | 'Delivered'
  | 'In use'
  | 'Returned'
  | 'Closed'
  | 'Cancelled';

export type ProjectStage =
  | 'Contract confirmed'
  | 'Design approval'
  | 'Fabrication'
  | 'Installation'
  | 'Completed';

export type CommissionPaymentStatus = 'Issued' | 'Paid' | 'Overdue' | 'Disputed';

export interface ExclusivesProduct {
  id: string;
  name: string;
  category: ExclusivesCategory;
  description: string;
  dimensions: string;
  rentalPrice: number;
  totalStock: number;
  inventoryStatus: ExclusivesInventoryStatus;
  deliveryNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RentalOrder {
  id: string;
  orderNumber: string;
  workspaceId: string;
  exhibitionId: string;
  exhibitionName: string;
  startDate: string;
  endDate: string;
  ownerUid: string;
  companyName: string;
  standNumber: string;
  packageName?: string;
  itemSummary: string;
  productIds: string[];
  subtotal: number;
  depositAmount: number;
  totalAmount: number;
  status: RentalOrderStatus;
  conditionNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const standCommissionPercent = 10;

export interface PartnerProfile {
  id: string;
  ownerUid: string;
  companyName: string;
  serviceLocations: string;
  capabilities: string;
  portfolioHighlight: string;
  completedProjects: number;
  rating: number;
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StandBrief {
  id: string;
  workspaceId: string;
  exhibitionId: string;
  exhibitionName: string;
  ownerUid: string;
  companyName: string;
  standDimensions: string;
  budgetRange: string;
  designPreferences: string;
  status: 'Open' | 'Quoted' | 'Awarded' | 'Cancelled';
  selectedQuotationId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Quotation {
  id: string;
  briefId: string;
  briefOwnerUid: string;
  partnerId: string;
  partnerUid: string;
  partnerName: string;
  amount: number;
  scopeSummary: string;
  deliveryDays: number;
  status: 'Submitted' | 'Revised' | 'Accepted' | 'Declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StandProject {
  id: string;
  briefId: string;
  quotationId: string;
  exhibitionId?: string;
  exhibitionName: string;
  exhibitorUid: string;
  exhibitorCompany: string;
  partnerUid: string;
  partnerName: string;
  contractValue: number;
  commissionAmount: number;
  builderNetProceeds: number;
  stage: ProjectStage;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Commission {
  id: string;
  projectId: string;
  partnerUid: string;
  partnerName: string;
  exhibitionId?: string;
  exhibitionName: string;
  invoiceNumber: string;
  contractValue: number;
  commissionRatePercent: number;
  commissionAmount: number;
  paymentStatus: CommissionPaymentStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RentalPackageSpec {
  id: string;
  name: 'Essential package' | 'Business package' | 'Executive package';
  subtitle: string;
  productIds: string[];
  bundleDiscountPct: number;
}

export const EXCLUSIVES_CATEGORIES: ExclusivesCategory[] = [
  'Meeting furniture',
  'Lounge furniture',
  'Reception equipment',
  'Electronics',
  'Interactive equipment',
  'Hospitality equipment',
];

export const RENTAL_PACKAGES: RentalPackageSpec[] = [
  {
    id: 'pkg-essential',
    name: 'Essential package',
    subtitle: 'Reception counter, 1 meeting table, and 4 ergonomic chairs.',
    productIds: ['prod-illuminated-counter', 'prod-boardroom-table-6', 'prod-ergonomic-chairs-4'],
    bundleDiscountPct: 8,
  },
  {
    id: 'pkg-business',
    name: 'Business package',
    subtitle: 'Essential setup plus 65" 4K display and modular lounge sofa.',
    productIds: [
      'prod-illuminated-counter',
      'prod-boardroom-table-6',
      'prod-ergonomic-chairs-4',
      'prod-4k-display-65',
      'prod-lounge-sofa-set',
    ],
    bundleDiscountPct: 12,
  },
  {
    id: 'pkg-executive',
    name: 'Executive package',
    subtitle: 'Full hospitality suite with touch kiosk and commercial espresso bar.',
    productIds: [
      'prod-illuminated-counter',
      'prod-boardroom-table-6',
      'prod-ergonomic-chairs-4',
      'prod-lounge-sofa-set',
      'prod-4k-display-65',
      'prod-touch-kiosk-43',
      'prod-espresso-station',
    ],
    bundleDiscountPct: 15,
  },
];

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

export function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  if (!startA || !endA || !startB || !endB) return false;
  return startA <= endB && endA >= startB;
}

export function computeAvailableStockForDates(
  product: ExclusivesProduct,
  activeOrders: RentalOrder[],
  startDate: string,
  endDate: string
): number {
  if (product.inventoryStatus === 'Maintenance' || product.inventoryStatus === 'Damaged' || product.inventoryStatus === 'Retired') {
    return 0;
  }
  const activeStatuses: RentalOrderStatus[] = ['Confirmed', 'In transit', 'Delivered', 'In use'];
  let reservedCount = 0;
  for (const order of activeOrders) {
    if (!activeStatuses.includes(order.status)) continue;
    if (!datesOverlap(order.startDate, order.endDate, startDate, endDate)) continue;
    for (const pid of order.productIds) {
      if (pid === product.id) reservedCount += 1;
    }
  }
  return Math.max(0, product.totalStock - reservedCount);
}

// ---------------------------------------------------------------------------
// KAPT Exclusives Queries & Mutations
// ---------------------------------------------------------------------------
export async function listExclusivesProducts(includeRetired = false): Promise<ExclusivesProduct[]> {
  try {
    const q = includeRetired
      ? query(collection(db, 'exclusivesProducts'), limit(50))
      : query(
          collection(db, 'exclusivesProducts'),
          where('inventoryStatus', '!=', 'Retired'),
          limit(50)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExclusivesProduct);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exclusivesProducts');
  }
}

export async function upsertExclusivesProduct(params: {
  id?: string;
  name: string;
  category: ExclusivesCategory;
  description: string;
  dimensions: string;
  rentalPrice: number;
  totalStock: number;
  inventoryStatus: ExclusivesInventoryStatus;
  deliveryNotes: string;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const id = sanitizeId(
    params.id ||
      `prod-${params.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${Date.now().toString(36)}`
  );
  try {
    if (params.id) {
      await updateDoc(doc(db, 'exclusivesProducts', id), {
        name: clamp(params.name, 120),
        category: params.category,
        description: clamp(params.description, 400),
        dimensions: clamp(params.dimensions, 80),
        rentalPrice: Math.max(1, Math.round(params.rentalPrice)),
        totalStock: Math.max(0, Math.round(params.totalStock)),
        inventoryStatus: params.inventoryStatus,
        deliveryNotes: clamp(params.deliveryNotes, 200),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'exclusivesProducts', id), {
        id,
        name: clamp(params.name, 120),
        category: params.category,
        description: clamp(params.description, 400),
        dimensions: clamp(params.dimensions, 80),
        rentalPrice: Math.max(1, Math.round(params.rentalPrice)),
        totalStock: Math.max(0, Math.round(params.totalStock)),
        inventoryStatus: params.inventoryStatus,
        deliveryNotes: clamp(params.deliveryNotes, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `${params.id ? 'Updated' : 'Created'} Exclusives SKU ${params.name}`,
      targetType: 'product',
      targetId: id,
      details: `${params.category} · ${formatMoney(params.rentalPrice)} · Stock ${formatNumber(params.totalStock)} (${params.inventoryStatus})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `exclusivesProducts/${id}`);
  }
}

export async function listActiveRentalOrdersForAvailability(): Promise<RentalOrder[]> {
  try {
    const q = query(
      collection(db, 'rentalOrders'),
      where('status', 'in', ['Confirmed', 'In transit', 'Delivered', 'In use']),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as RentalOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rentalOrders');
  }
}

export async function listMyRentalOrders(ownerUid: string): Promise<RentalOrder[]> {
  try {
    const q = query(
      collection(db, 'rentalOrders'),
      where('ownerUid', '==', ownerUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as RentalOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rentalOrders');
  }
}

export function subscribeMyRentalOrders(params: {
  ownerUid: string;
  onData: (rows: RentalOrder[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.ownerUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'rentalOrders'),
    where('ownerUid', '==', params.ownerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as RentalOrder)
        .filter((order) => order.ownerUid === params.ownerUid)
        .sort(
          (a, b) =>
            (phase3TimestampMs(b.updatedAt) || phase3TimestampMs(b.createdAt)) -
            (phase3TimestampMs(a.updatedAt) || phase3TimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'rentalOrders',
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Rental orders listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

export async function listAllRentalOrdersForAdmin(): Promise<RentalOrder[]> {
  try {
    const q = collection(db, 'rentalOrders');
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as RentalOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rentalOrders');
  }
}

export async function placeRentalOrder(params: {
  workspace: ExhibitorWorkspace;
  exhibition: Exhibition;
  ownerUid: string;
  ownerEmail: string;
  items: { product: ExclusivesProduct; quantity: number }[];
  packageName?: string;
  subtotal: number;
}): Promise<string> {
  const id = sanitizeId(`ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  const orderNumber = `KEX-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
  const productIds: string[] = [];
  for (const item of params.items) {
    for (let i = 0; i < item.quantity && productIds.length < 20; i++) {
      productIds.push(item.product.id);
    }
  }
  const summaryParts = params.items.map((i) => `${i.quantity}× ${i.product.name}`);
  const itemSummary = clamp(summaryParts.join(', '), 400);
  const subtotal = Math.max(0, Math.round(params.subtotal));
  const depositAmount = Math.round(subtotal * 0.2);
  const totalAmount = subtotal + depositAmount;

  try {
    await setDoc(doc(db, 'rentalOrders', id), {
      id,
      orderNumber,
      workspaceId: params.workspace.id,
      exhibitionId: params.exhibition.id,
      exhibitionName: clamp(params.exhibition.name, 140),
      startDate: params.exhibition.startDate,
      endDate: params.exhibition.endDate,
      ownerUid: sanitizeId(params.ownerUid),
      companyName: clamp(params.workspace.companyName, 120),
      standNumber: clamp(params.workspace.standNumber || 'TBD', 32),
      ...(params.packageName ? { packageName: clamp(params.packageName, 60) } : {}),
      itemSummary,
      productIds,
      subtotal,
      depositAmount,
      totalAmount,
      status: 'Confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Automatic budget synchronization into exhibitor workspace (§11.6)
    const expId = sanitizeId(`exp-rent-${id.slice(0, 24)}`);
    await setDoc(doc(db, 'workspaces', params.workspace.id, 'expenses', expId), {
      id: expId,
      title: clamp(`${getTenantProfile().name} Exclusives ${orderNumber}: ${itemSummary}`, 140),
      category: 'Equipment rentals',
      estimatedAmount: totalAmount,
      committedAmount: totalAmount,
      actualAmount: totalAmount,
      source: 'kapt_order',
      referenceId: `rentalOrder:${id}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await logCentralEmail({
      senderIdentity: senderEmail('exclusives'),
      recipientEmail: params.ownerEmail || 'exhibitor@example.com',
      recipientName: params.workspace.companyName,
      subject: `${getTenantProfile().name} Exclusives Order ${orderNumber} confirmed (${params.exhibition.name})`,
      bodyPreview: `Stand ${params.workspace.standNumber || 'TBD'} equipment reserved for ${formatDateRange(params.exhibition.startDate, params.exhibition.endDate)}. Items: ${itemSummary}. Rental ${formatMoney(subtotal)} + refundable deposit ${formatMoney(depositAmount)}.`,
      triggerEvent: 'Rental order confirmation',
      exhibitionName: params.exhibition.name,
      actorUid: params.ownerUid,
    });

    await appendAuditLog({
      actorUid: params.ownerUid,
      actorName: clamp(params.workspace.companyName, 100),
      action: `Rental order ${orderNumber} placed`,
      targetType: 'rentalOrder',
      targetId: id,
      details: `${params.exhibition.name} · Stand ${params.workspace.standNumber || 'TBD'} · ${itemSummary} · Total ${formatMoney(totalAmount)}`,
    });

    void emitPlatformEvent({
      eventType: 'rental_order_placed',
      eventKey: `rental:${id}:placed`,
      category: 'orders',
      priority: 'informational',
      title: `Rental order ${orderNumber} confirmed`,
      description: `${itemSummary} reserved for ${params.exhibition.name} (${formatMoney(totalAmount)} synced to budget).`,
      actorUid: params.ownerUid,
      actorName: params.workspace.companyName,
      recipientUids: [params.ownerUid],
      role: 'exhibitor',
      exhibitionId: params.exhibition.id,
      exhibitionName: params.exhibition.name,
      entityType: 'rentalOrder',
      entityId: id,
      destination: {
        role: 'exhibitor',
        route: 'exhibitor/orders',
        tab: 'orders',
        entityId: id,
        exhibitionId: params.exhibition.id,
      },
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rentalOrders/${id}`);
  }
}

export async function updateRentalOrderStatus(params: {
  order: RentalOrder;
  status: RentalOrderStatus;
  conditionNotes?: string;
  actorUid: string;
  actorName: string;
  isAdminAction: boolean;
  /** Operator-supplied justification, recorded in the audit trail. */
  reason?: string;
}): Promise<void> {
  const id = sanitizeId(params.order.id);
  try {
    if (params.isAdminAction) {
      await updateDoc(doc(db, 'rentalOrders', id), {
        status: params.status,
        ...(params.conditionNotes !== undefined
          ? { conditionNotes: clamp(params.conditionNotes, 240) }
          : {}),
        updatedAt: serverTimestamp(),
      });
      await appendAuditLog({
        actorUid: params.actorUid,
        actorName: params.actorName,
        action: `Rental order ${params.order.orderNumber} set to ${params.status}`,
        targetType: 'rentalOrder',
        targetId: id,
        details: `${params.conditionNotes || `${params.order.companyName} · Stand ${params.order.standNumber}`}${
          params.reason ? ` · Reason: ${params.reason}` : ''
        }`,
      });

      void emitPlatformEvent({
        eventType: 'rental_order_status',
        eventKey: `rental:${id}:status:${params.status}:${Math.floor(Date.now() / 60000)}`,
        category: 'orders',
        priority: 'informational',
        title: `Order ${params.order.orderNumber}: ${params.status}`,
        description: `${params.conditionNotes || `${params.order.exhibitionName} · Stand ${params.order.standNumber}`} status changed by ${params.actorName}.`,
        actorUid: params.actorUid,
        actorName: params.actorName,
        recipientUids: [params.order.ownerUid],
        role: 'exhibitor',
        exhibitionId: params.order.exhibitionId,
        exhibitionName: params.order.exhibitionName,
        entityType: 'rentalOrder',
        entityId: id,
        destination: {
          role: 'exhibitor',
          route: 'exhibitor/orders',
          tab: 'orders',
          entityId: id,
          exhibitionId: params.order.exhibitionId,
        },
      });
    } else {
      await updateDoc(doc(db, 'rentalOrders', id), {
        status: params.status,
        updatedAt: serverTimestamp(),
      });
      await appendAuditLog({
        actorUid: params.actorUid,
        actorName: params.actorName,
        action: `Rental order ${params.order.orderNumber} receipt confirmed (${params.status})`,
        targetType: 'rentalOrder',
        targetId: id,
        details: `${params.order.companyName} · Stand ${params.order.standNumber} · ${params.order.exhibitionName}`,
      });

      void emitPlatformEvent({
        eventType: 'rental_order_status',
        eventKey: `rental:${id}:receipt:${params.status}:${Math.floor(Date.now() / 60000)}`,
        category: 'orders',
        priority: 'informational',
        title: `Order ${params.order.orderNumber} receipt confirmed`,
        description: `${params.actorName} confirmed stand delivery for ${params.order.exhibitionName} (${params.status}).`,
        actorUid: params.actorUid,
        actorName: params.actorName,
        recipientUids: [params.order.ownerUid],
        role: 'exhibitor',
        exhibitionId: params.order.exhibitionId,
        exhibitionName: params.order.exhibitionName,
        entityType: 'rentalOrder',
        entityId: id,
        destination: {
          role: 'exhibitor',
          route: 'exhibitor/orders',
          tab: 'orders',
          entityId: id,
          exhibitionId: params.order.exhibitionId,
        },
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rentalOrders/${id}`);
  }
}

export async function bulkConfirmRentalReceipts(params: {
  orders: RentalOrder[];
  actorUid: string;
  actorName: string;
}): Promise<{ confirmedCount: number; skippedCount: number }> {
  const targets = params.orders.filter(
    (order) => order.ownerUid === params.actorUid && order.status === 'Delivered'
  );
  const skippedCount = params.orders.length - targets.length;
  if (targets.length === 0) {
    return { confirmedCount: 0, skippedCount };
  }

  const batch = writeBatch(db);
  for (const order of targets) {
    const id = sanitizeId(order.id);
    batch.update(doc(db, 'rentalOrders', id), {
      status: 'In use',
      updatedAt: serverTimestamp(),
    });
    const audit = newAuditEntry({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Rental order ${order.orderNumber} receipt confirmed (In use)`,
      targetType: 'rentalOrder',
      targetId: id,
      details: `Bulk receipt · ${order.companyName} · Stand ${order.standNumber} · ${order.exhibitionName}`,
    });
    batch.set(audit.ref, audit.data);
  }

  try {
    await batch.commit();
    for (const order of targets) {
      void emitPlatformEvent({
        eventType: 'rental_order_status',
        eventKey: `rental:${sanitizeId(order.id)}:receipt:In_use:${Math.floor(Date.now() / 60000)}`,
        category: 'orders',
        priority: 'informational',
        title: `Order ${order.orderNumber} receipt confirmed`,
        description: `${params.actorName} confirmed stand delivery for ${order.exhibitionName} (In use).`,
        actorUid: params.actorUid,
        actorName: params.actorName,
        recipientUids: [order.ownerUid],
        role: 'exhibitor',
        exhibitionId: order.exhibitionId,
        exhibitionName: order.exhibitionName,
        entityType: 'rentalOrder',
        entityId: sanitizeId(order.id),
        destination: {
          role: 'exhibitor',
          route: 'exhibitor/orders',
          tab: 'orders',
          entityId: sanitizeId(order.id),
          exhibitionId: order.exhibitionId,
        },
      });
    }
    return { confirmedCount: targets.length, skippedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'rentalOrders');
  }
}

// ---------------------------------------------------------------------------
// Stand Builder Marketplace & Partner Portal
// ---------------------------------------------------------------------------
export async function listVerifiedPartners(includeUnverified = false): Promise<PartnerProfile[]> {
  try {
    const q = includeUnverified
      ? query(collection(db, 'partners'), limit(50))
      : query(collection(db, 'partners'), where('verified', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PartnerProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'partners');
  }
}

export async function listMyPartnerProfiles(ownerUid: string): Promise<PartnerProfile[]> {
  try {
    const q = query(
      collection(db, 'partners'),
      where('ownerUid', '==', ownerUid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PartnerProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'partners');
  }
}

export async function upsertPartnerProfile(params: {
  id?: string;
  ownerUid: string;
  companyName: string;
  serviceLocations: string;
  capabilities: string;
  portfolioHighlight: string;
  verified?: boolean;
  isAdmin?: boolean;
}): Promise<string> {
  const id = sanitizeId(params.id || `partner-${params.ownerUid.slice(0, 24)}`);
  try {
    if (params.id) {
      await updateDoc(doc(db, 'partners', id), {
        companyName: clamp(params.companyName, 120),
        serviceLocations: clamp(params.serviceLocations, 200),
        capabilities: clamp(params.capabilities, 240),
        portfolioHighlight: clamp(params.portfolioHighlight, 240),
        ...(params.isAdmin && params.verified !== undefined ? { verified: params.verified } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'partners', id), {
        id,
        ownerUid: sanitizeId(params.ownerUid),
        companyName: clamp(params.companyName, 120),
        serviceLocations: clamp(params.serviceLocations, 200),
        capabilities: clamp(params.capabilities, 240),
        portfolioHighlight: clamp(params.portfolioHighlight, 240),
        completedProjects: 0,
        rating: 5,
        verified: Boolean(params.isAdmin && params.verified),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    void appendAuditLog({
      actorUid: params.ownerUid,
      actorName: clamp(params.companyName, 100),
      action: params.id ? 'Partner profile updated' : 'Partner profile created',
      targetType: 'user',
      targetId: sanitizeId(params.ownerUid),
      details: `${clamp(params.companyName, 80)} · ${clamp(params.serviceLocations, 120)}`,
    }).catch(() => {});

    void emitPlatformEvent({
      eventType: params.id ? 'partner_profile_updated' : 'partner_profile_created',
      eventKey: `partner:${id}:profile:${Math.floor(Date.now() / 60000)}`,
      category: 'system',
      priority: 'informational',
      title: params.id ? 'Builder profile updated' : 'Builder profile saved',
      description: `${clamp(params.companyName, 80)} directory locations and capabilities updated (${clamp(params.serviceLocations, 120)}).`,
      actorUid: params.ownerUid,
      actorName: clamp(params.companyName, 100),
      recipientUids: [params.ownerUid],
      role: 'partner',
      entityType: 'partner',
      entityId: id,
      destination: {
        role: 'partner',
        route: 'partner/profile',
        tab: 'profile',
        entityId: id,
      },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `partners/${id}`);
  }
}

export async function listStandBriefsForOwner(ownerUid: string): Promise<StandBrief[]> {
  try {
    const q = query(
      collection(db, 'standBriefs'),
      where('ownerUid', '==', ownerUid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StandBrief);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'standBriefs');
  }
}

function phase3TimestampMs(value: unknown): number {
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

export async function listOpenStandBriefsForPartners(): Promise<StandBrief[]> {
  try {
    const q = query(
      collection(db, 'standBriefs'),
      where('status', 'in', ['Open', 'Quoted']),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StandBrief);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'standBriefs');
  }
}

export function subscribeOpenStandBriefsForPartners(params: {
  onData: (rows: StandBrief[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'standBriefs'),
    where('status', 'in', ['Open', 'Quoted']),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as StandBrief)
        .sort(
          (a, b) =>
            (phase3TimestampMs(b.updatedAt) || phase3TimestampMs(b.createdAt)) -
            (phase3TimestampMs(a.updatedAt) || phase3TimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'standBriefs',
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Stand briefs listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

export function subscribeStandBriefsForOwner(params: {
  ownerUid: string;
  onData: (rows: StandBrief[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.ownerUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'standBriefs'),
    where('ownerUid', '==', params.ownerUid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as StandBrief)
        .filter((b) => b.ownerUid === params.ownerUid)
        .sort(
          (a, b) =>
            (phase3TimestampMs(b.updatedAt) || phase3TimestampMs(b.createdAt)) -
            (phase3TimestampMs(a.updatedAt) || phase3TimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'standBriefs',
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Owner stand briefs listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

export async function createStandBrief(params: {
  workspace: ExhibitorWorkspace;
  ownerUid: string;
  standDimensions: string;
  budgetRange: string;
  designPreferences: string;
}): Promise<string> {
  const id = sanitizeId(`brief-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  try {
    await setDoc(doc(db, 'standBriefs', id), {
      id,
      workspaceId: params.workspace.id,
      exhibitionId: params.workspace.exhibitionId,
      exhibitionName: clamp(params.workspace.exhibitionName, 140),
      ownerUid: sanitizeId(params.ownerUid),
      companyName: clamp(params.workspace.companyName, 120),
      standDimensions: clamp(params.standDimensions, 60),
      budgetRange: clamp(params.budgetRange, 60),
      designPreferences: clamp(params.designPreferences, 400),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    void appendAuditLog({
      actorUid: params.ownerUid,
      actorName: clamp(params.workspace.companyName, 100),
      action: 'Stand brief published',
      targetType: 'workspace',
      targetId: params.workspace.id,
      details: `${params.workspace.exhibitionName} · ${clamp(params.standDimensions, 60)} · Budget ${clamp(params.budgetRange, 60)}`,
    }).catch(() => {});

    void (async () => {
      try {
        const partnerSnap = await getDocs(
          query(collection(db, 'partners'), where('verified', '==', true), limit(25))
        );
        const recipientUids = partnerSnap.docs
          .map((d) => (d.data() as PartnerProfile).ownerUid)
          .filter((uid) => uid && uid !== params.ownerUid);
        if (recipientUids.length === 0) return;
        await emitPlatformEvent({
          eventType: 'stand_brief_published',
          eventKey: `brief:${id}:published`,
          category: 'projects',
          priority: 'action_required',
          actionStatus: 'pending',
          title: 'New stand brief open for quotes',
          description: `${params.workspace.companyName} needs a ${params.standDimensions} stand for ${params.workspace.exhibitionName} (${params.budgetRange}).`,
          actorUid: params.ownerUid,
          actorName: params.workspace.companyName,
          recipientUids,
          role: 'partner',
          exhibitionId: params.workspace.exhibitionId,
          exhibitionName: params.workspace.exhibitionName,
          entityType: 'standBrief',
          entityId: id,
          destination: {
            role: 'partner',
            route: 'partner/enquiries',
            tab: 'enquiries',
            entityId: id,
            exhibitionId: params.workspace.exhibitionId,
          },
        });
      } catch {
        // non-blocking notification dispatch
      }
    })();

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `standBriefs/${id}`);
  }
}

export async function cancelStandBrief(params: {
  brief: StandBrief;
  quotations: Quotation[];
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const id = sanitizeId(params.brief.id);
  try {
    await updateDoc(doc(db, 'standBriefs', id), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: clamp(params.actorName, 100),
      action: 'Stand brief cancelled',
      targetType: 'workspace',
      targetId: params.brief.workspaceId,
      details: `${params.brief.exhibitionName} · ${params.brief.standDimensions} · Brief ${id}`,
    });

    const quotedPartnerUids = Array.from(
      new Set(
        params.quotations
          .filter((q) => q.briefId === params.brief.id && q.partnerUid !== params.actorUid)
          .map((q) => q.partnerUid)
      )
    );
    if (quotedPartnerUids.length > 0) {
      void emitPlatformEvent({
        eventType: 'stand_brief_cancelled',
        eventKey: `brief:${id}:cancelled`,
        category: 'projects',
        priority: 'informational',
        title: 'Stand brief withdrawn by exhibitor',
        description: `${params.brief.companyName} cancelled the stand brief for ${params.brief.exhibitionName} (${params.brief.standDimensions}).`,
        actorUid: params.actorUid,
        actorName: params.actorName,
        recipientUids: quotedPartnerUids,
        role: 'partner',
        exhibitionId: params.brief.exhibitionId,
        exhibitionName: params.brief.exhibitionName,
        entityType: 'standBrief',
        entityId: id,
        destination: {
          role: 'partner',
          route: 'partner/enquiries',
          tab: 'enquiries',
          entityId: id,
          exhibitionId: params.brief.exhibitionId,
        },
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `standBriefs/${id}`);
  }
}

export async function listQuotationsForBrief(briefId: string): Promise<Quotation[]> {
  try {
    const q = query(
      collection(db, 'quotations'),
      where('briefId', '==', briefId),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Quotation)
      .sort((a, b) => a.amount - b.amount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotations');
  }
}

export async function listQuotationsForBriefOwner(briefOwnerUid: string): Promise<Quotation[]> {
  try {
    const q = query(
      collection(db, 'quotations'),
      where('briefOwnerUid', '==', briefOwnerUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Quotation)
      .sort((a, b) => a.amount - b.amount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotations');
  }
}

export function subscribeQuotationsForBriefOwner(params: {
  briefOwnerUid: string;
  onData: (rows: Quotation[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.briefOwnerUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'quotations'),
    where('briefOwnerUid', '==', params.briefOwnerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as Quotation)
        .filter((record) => record.briefOwnerUid === params.briefOwnerUid)
        .sort((a, b) => a.amount - b.amount);
      params.onData(rows);
    },
    (error) => {
      console.error('Exhibitor quotations listener error:', error);
      params.onError?.(error);
    }
  );
}

export async function listQuotationsForPartner(partnerUid: string): Promise<Quotation[]> {
  try {
    const q = query(
      collection(db, 'quotations'),
      where('partnerUid', '==', partnerUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Quotation).filter(record => record.partnerUid === partnerUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotations');
  }
}

export function subscribeQuotationsForPartner(params: {
  partnerUid: string;
  onData: (rows: Quotation[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.partnerUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'quotations'),
    where('partnerUid', '==', params.partnerUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as Quotation)
        .filter((record) => record.partnerUid === params.partnerUid)
        .sort(
          (a, b) =>
            (phase3TimestampMs(b.updatedAt) || phase3TimestampMs(b.createdAt)) -
            (phase3TimestampMs(a.updatedAt) || phase3TimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        operationType: OperationType.LIST,
        path: 'quotations',
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
        },
      };
      console.error('Partner quotations listener error:', JSON.stringify(errInfo));
      params.onError?.(error);
    }
  );
}

export async function submitOrReviseQuotation(params: {
  existingQuotationId?: string;
  brief: StandBrief;
  partner: PartnerProfile;
  partnerUid: string;
  amount: number;
  scopeSummary: string;
  deliveryDays: number;
}): Promise<string> {
  const id = sanitizeId(
    params.existingQuotationId ||
      `quote-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
  );
  // Keep whole-dollar amounts divisible by 10 where practical, or exact integer
  const safeAmount = Math.max(100, Math.round(params.amount));
  try {
    if (params.existingQuotationId) {
      await updateDoc(doc(db, 'quotations', id), {
        amount: safeAmount,
        scopeSummary: clamp(params.scopeSummary, 300),
        deliveryDays: Math.max(1, Math.min(365, Math.round(params.deliveryDays))),
        status: 'Revised',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'quotations', id), {
        id,
        briefId: params.brief.id,
        briefOwnerUid: params.brief.ownerUid,
        partnerId: params.partner.id,
        partnerUid: sanitizeId(params.partnerUid),
        partnerName: clamp(params.partner.companyName, 120),
        amount: safeAmount,
        scopeSummary: clamp(params.scopeSummary, 300),
        deliveryDays: Math.max(1, Math.min(365, Math.round(params.deliveryDays))),
        status: 'Submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (params.brief.status === 'Open') {
        await updateDoc(doc(db, 'standBriefs', params.brief.id), {
          status: 'Quoted',
          updatedAt: serverTimestamp(),
        });
      }

      await logCentralEmail({
        senderIdentity: senderEmail('partners'),
        recipientEmail: `exhibitor-team@${getTenantProfile().emailDomain}`,
        recipientName: params.brief.companyName,
        subject: `New stand quotation received from ${params.partner.companyName}`,
        bodyPreview: `${params.partner.companyName} submitted a quotation of ${formatMoney(safeAmount)} (${formatPlural(params.deliveryDays, 'day')} delivery) for ${params.brief.standDimensions} at ${params.brief.exhibitionName}.`,
        triggerEvent: 'Stand quotation submitted',
        exhibitionName: params.brief.exhibitionName,
        actorUid: params.partnerUid,
      });
    }

    void appendAuditLog({
      actorUid: params.partnerUid,
      actorName: clamp(params.partner.companyName, 100),
      action: params.existingQuotationId ? 'Stand quotation revised' : 'Stand quotation submitted',
      targetType: 'workspace',
      targetId: params.brief.workspaceId,
      details: `${params.brief.exhibitionName} · ${formatMoney(safeAmount)} (${formatPlural(params.deliveryDays, 'day')}) · Quote ID: ${id}`,
    }).catch(() => {});

    void emitPlatformEvent({
      eventType: params.existingQuotationId ? 'quotation_revised' : 'quotation_submitted',
      eventKey: params.existingQuotationId
        ? `quotation:${id}:revised:${safeAmount}:${Math.floor(Date.now() / 60000)}`
        : `quotation:${id}:submitted`,
      category: 'projects',
      priority: 'action_required',
      actionStatus: 'pending',
      title: params.existingQuotationId ? 'Stand quotation revised' : 'New stand quotation',
      description: `${params.partner.companyName} sent ${formatMoney(safeAmount)} for ${params.brief.exhibitionName} (${formatPlural(params.deliveryDays, 'day')} delivery).`,
      actorUid: params.partnerUid,
      actorName: params.partner.companyName,
      recipientUids: [params.brief.ownerUid],
      role: 'exhibitor',
      exhibitionId: params.brief.exhibitionId,
      exhibitionName: params.brief.exhibitionName,
      entityType: 'quotation',
      entityId: id,
      destination: {
        role: 'exhibitor',
        route: 'exhibitor/builders',
        tab: 'builders',
        entityId: id,
        exhibitionId: params.brief.exhibitionId,
      },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `quotations/${id}`);
  }
}

export async function acceptQuotationAndCreateProject(params: {
  brief: StandBrief;
  selectedQuotation: Quotation;
  allBriefQuotations: Quotation[];
  actorUid: string;
  actorEmail: string;
}): Promise<string> {
  const projectId = sanitizeId(`proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  const commissionId = sanitizeId(`comm-${projectId.slice(0, 32)}`);
  const expId = sanitizeId(`exp-stand-${projectId.slice(0, 24)}`);
  const invoiceNumber = `COM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;

  // Exact IEEE-754 computation matching Firestore rules:
  // commissionAmount == contractValue * 0.1 && builderNetProceeds == contractValue - commissionAmount
  const contractValue = Math.round(params.selectedQuotation.amount);
  const commissionAmount = contractValue * (standCommissionPercent / 100);
  const builderNetProceeds = contractValue - commissionAmount;

  try {
    const batch = writeBatch(db);

    batch.update(doc(db, 'standBriefs', params.brief.id), {
      status: 'Awarded',
      selectedQuotationId: params.selectedQuotation.id,
      updatedAt: serverTimestamp(),
    });

    for (const q of params.allBriefQuotations) {
      batch.update(doc(db, 'quotations', q.id), {
        status: q.id === params.selectedQuotation.id ? 'Accepted' : 'Declined',
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'projects', projectId), {
      id: projectId,
      briefId: params.brief.id,
      quotationId: params.selectedQuotation.id,
      exhibitionId: clamp(params.brief.exhibitionId, 128),
      exhibitionName: clamp(params.brief.exhibitionName, 140),
      exhibitorUid: params.brief.ownerUid,
      exhibitorCompany: clamp(params.brief.companyName, 120),
      partnerUid: params.selectedQuotation.partnerUid,
      partnerName: clamp(params.selectedQuotation.partnerName, 120),
      contractValue,
      commissionAmount,
      builderNetProceeds,
      stage: 'Contract confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'commissions', commissionId), {
      id: commissionId,
      projectId,
      partnerUid: params.selectedQuotation.partnerUid,
      partnerName: clamp(params.selectedQuotation.partnerName, 120),
      exhibitionId: clamp(params.brief.exhibitionId, 128),
      exhibitionName: clamp(params.brief.exhibitionName, 140),
      invoiceNumber,
      contractValue,
      commissionRatePercent: standCommissionPercent,
      commissionAmount,
      paymentStatus: 'Issued',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Automatic sync into Exhibitor budget ledger (§12.4)
    batch.set(doc(db, 'workspaces', params.brief.workspaceId, 'expenses', expId), {
      id: expId,
      title: clamp(`Stand Build (${params.selectedQuotation.partnerName}): ${params.brief.standDimensions}`, 140),
      category: 'Stand construction',
      estimatedAmount: contractValue,
      committedAmount: contractValue,
      actualAmount: 0,
      source: 'kapt_order',
      referenceId: `project:${projectId}`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const awardAudit = newAuditEntry({
      actorUid: params.actorUid,
      actorName: clamp(params.brief.companyName, 100),
      action: 'Stand contract awarded',
      targetType: 'project',
      targetId: projectId,
      details: `${params.selectedQuotation.partnerName} · ${formatMoney(contractValue)} (${params.brief.exhibitionName})`,
    });
    batch.set(awardAudit.ref, awardAudit.data);

    await batch.commit();

    await logCentralEmail({
      senderIdentity: senderEmail('partners'),
      recipientEmail: params.actorEmail || `partner@${getTenantProfile().emailDomain}`,
      recipientName: params.selectedQuotation.partnerName,
      subject: `Stand project awarded: ${params.brief.companyName} (${params.brief.exhibitionName})`,
      bodyPreview: `Contract value ${formatMoney(contractValue)}. Net builder proceeds ${formatMoney(builderNetProceeds)} after 10% ${getTenantProfile().name} platform commission (${formatMoney(commissionAmount)}, invoice ${invoiceNumber}).`,
      triggerEvent: 'Stand project awarded',
      exhibitionName: params.brief.exhibitionName,
      actorUid: params.actorUid,
    });

    void emitPlatformEvent({
      eventType: 'project_awarded',
      eventKey: `project:${projectId}:awarded`,
      category: 'projects',
      priority: 'informational',
      title: 'Stand project confirmed',
      description: `${params.brief.companyName} accepted your quotation (${formatMoney(contractValue)}) for ${params.brief.exhibitionName}.`,
      actorUid: params.actorUid,
      actorName: params.brief.companyName,
      recipientUids: [params.selectedQuotation.partnerUid],
      role: 'partner',
      exhibitionId: params.brief.exhibitionId,
      exhibitionName: params.brief.exhibitionName,
      entityType: 'project',
      entityId: projectId,
      destination: {
        role: 'partner',
        route: 'partner/projects',
        tab: 'projects',
        entityId: projectId,
        exhibitionId: params.brief.exhibitionId,
      },
    });

    const declinedPartnerUids = Array.from(
      new Set(
        params.allBriefQuotations
          .filter(
            (q) =>
              q.id !== params.selectedQuotation.id &&
              q.partnerUid &&
              q.partnerUid !== params.selectedQuotation.partnerUid
          )
          .map((q) => q.partnerUid)
      )
    );
    if (declinedPartnerUids.length > 0) {
      void emitPlatformEvent({
        eventType: 'quotation_declined',
        eventKey: `brief:${params.brief.id}:awarded_other`,
        category: 'projects',
        priority: 'informational',
        title: 'Stand brief awarded to another builder',
        description: `${params.brief.companyName} confirmed a builder for ${params.brief.exhibitionName}.`,
        actorUid: params.actorUid,
        actorName: params.brief.companyName,
        recipientUids: declinedPartnerUids,
        role: 'partner',
        exhibitionId: params.brief.exhibitionId,
        exhibitionName: params.brief.exhibitionName,
        entityType: 'standBrief',
        entityId: params.brief.id,
        destination: {
          role: 'partner',
          route: 'partner/quotations',
          tab: 'quotations',
          entityId: params.brief.id,
          exhibitionId: params.brief.exhibitionId,
        },
      });
    }

    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function listProjectsForExhibitor(exhibitorUid: string): Promise<StandProject[]> {
  try {
    const q = query(
      collection(db, 'projects'),
      where('exhibitorUid', '==', exhibitorUid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StandProject);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export function subscribeProjectsForExhibitor(params: {
  exhibitorUid: string;
  onData: (rows: StandProject[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.exhibitorUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'projects'),
    where('exhibitorUid', '==', params.exhibitorUid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as StandProject)
        .filter((record) => record.exhibitorUid === params.exhibitorUid)
        .sort(
          (a, b) =>
            (phase3TimestampMs(b.updatedAt) || phase3TimestampMs(b.createdAt)) -
            (phase3TimestampMs(a.updatedAt) || phase3TimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      console.error('Exhibitor projects listener error:', error);
      params.onError?.(error);
    }
  );
}

export async function listProjectsForPartner(partnerUid: string): Promise<StandProject[]> {
  try {
    const q = query(
      collection(db, 'projects'),
      where('partnerUid', '==', partnerUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StandProject).filter(record => record.partnerUid === partnerUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export function subscribeProjectsForPartner(params: {
  partnerUid: string;
  onData: (rows: StandProject[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.partnerUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'projects'),
    where('partnerUid', '==', params.partnerUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as StandProject)
        .filter((record) => record.partnerUid === params.partnerUid)
        .sort(
          (a, b) =>
            (phase3TimestampMs(b.updatedAt) || phase3TimestampMs(b.createdAt)) -
            (phase3TimestampMs(a.updatedAt) || phase3TimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      console.error('Partner projects listener error:', error);
      params.onError?.(error);
    }
  );
}

export async function listAllProjectsForAdmin(): Promise<StandProject[]> {
  try {
    const q = query(collection(db, 'projects'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StandProject);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function updateProjectStage(params: {
  project: StandProject;
  stage: ProjectStage;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const ref = doc(db, 'projects', params.project.id);
  try {
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      const project = snapshot.data() as StandProject | undefined;
      if (!project || project.partnerUid !== params.actorUid) {
        throw new Error('This project is unavailable for this partner.');
      }
      if (project.stage !== params.project.stage) {
        throw new Error('The project stage changed. Review the current stage before trying again.');
      }
      if (project.stage === params.stage) return;
      const audit = newAuditEntry({
        actorUid: params.actorUid,
        actorName: params.actorName,
        action: 'Project stage updated',
        targetType: 'project',
        targetId: params.project.id,
        details: 'Partner Projects · Stage: ' + project.stage + ' → ' + params.stage,
      });
      transaction.update(ref, { stage: params.stage, updatedAt: serverTimestamp() });
      transaction.set(audit.ref, audit.data);
    });

    void emitPlatformEvent({
      eventType: 'project_stage_updated',
      eventKey: `project:${params.project.id}:stage:${params.stage}:${Math.floor(Date.now() / 60000)}`,
      category: 'projects',
      priority: 'informational',
      title: 'Stand project status updated',
      description: `${params.actorName} moved ${params.project.exhibitionName} to ${params.stage}.`,
      actorUid: params.actorUid,
      actorName: params.actorName,
      recipientUids: [params.project.exhibitorUid],
      role: 'exhibitor',
      exhibitionName: params.project.exhibitionName,
      entityType: 'project',
      entityId: params.project.id,
      destination: {
        role: 'exhibitor',
        route: 'exhibitor/builders',
        tab: 'builders',
        entityId: params.project.id,
      },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'projects/' + params.project.id);
  }
}

export async function bulkUpdateProjectStages(params: {
  projects: StandProject[];
  stage: ProjectStage;
  actorUid: string;
  actorName: string;
}): Promise<{ updatedCount: number; skippedCount: number }> {
  const targets = params.projects.filter(
    (project) => project.partnerUid === params.actorUid && project.stage !== params.stage
  );
  const skippedCount = params.projects.length - targets.length;
  if (targets.length === 0) {
    return { updatedCount: 0, skippedCount };
  }

  const batch = writeBatch(db);
  for (const project of targets) {
    batch.update(doc(db, 'projects', project.id), {
      stage: params.stage,
      updatedAt: serverTimestamp(),
    });
    const audit = newAuditEntry({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: 'Project stage updated',
      targetType: 'project',
      targetId: project.id,
      details: `Partner Projects (Bulk) · Stage: ${project.stage} → ${params.stage}`,
    });
    batch.set(audit.ref, audit.data);
  }

  try {
    await batch.commit();
    for (const project of targets) {
      void emitPlatformEvent({
        eventType: 'project_stage_updated',
        eventKey: `project:${project.id}:stage:${params.stage}:${Math.floor(Date.now() / 60000)}`,
        category: 'projects',
        priority: 'informational',
        title: 'Stand project status updated',
        description: `${params.actorName} moved ${project.exhibitionName} to ${params.stage}.`,
        actorUid: params.actorUid,
        actorName: params.actorName,
        recipientUids: [project.exhibitorUid],
        role: 'exhibitor',
        exhibitionName: project.exhibitionName,
        entityType: 'project',
        entityId: project.id,
        destination: {
          role: 'exhibitor',
          route: 'exhibitor/builders',
          tab: 'builders',
          entityId: project.id,
        },
      });
    }
    return { updatedCount: targets.length, skippedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'projects');
  }
}

export async function listCommissionsForPartner(partnerUid: string): Promise<Commission[]> {
  try {
    const q = query(
      collection(db, 'commissions'),
      where('partnerUid', '==', partnerUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Commission).filter(record => record.partnerUid === partnerUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'commissions');
  }
}

export function subscribeCommissionsForPartner(params: {
  partnerUid: string;
  onData: (rows: Commission[]) => void;
  onError?: (error: unknown) => void;
}): () => void {
  if (!auth.currentUser || !params.partnerUid) {
    params.onData([]);
    return () => {};
  }

  const q = query(
    collection(db, 'commissions'),
    where('partnerUid', '==', params.partnerUid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as Commission)
        .filter((record) => record.partnerUid === params.partnerUid)
        .sort(
          (a, b) =>
            (phase3TimestampMs(b.updatedAt) || phase3TimestampMs(b.createdAt)) -
            (phase3TimestampMs(a.updatedAt) || phase3TimestampMs(a.createdAt))
        );
      params.onData(rows);
    },
    (error) => {
      console.error('Partner commissions listener error:', error);
      params.onError?.(error);
    }
  );
}

export async function listAllCommissionsForAdmin(): Promise<Commission[]> {
  try {
    const q = collection(db, 'commissions');
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Commission);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'commissions');
  }
}

export async function updateCommissionPaymentStatus(params: {
  commission: Commission;
  paymentStatus: CommissionPaymentStatus;
  actorUid: string;
  actorName: string;
  /** Operator-supplied justification, recorded in the audit trail. */
  reason?: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'commissions', params.commission.id), {
      paymentStatus: params.paymentStatus,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Commission ${params.commission.invoiceNumber} marked ${params.paymentStatus}`,
      targetType: 'commission',
      targetId: params.commission.id,
      details: `${params.commission.partnerName} · ${formatMoney(params.commission.commissionAmount)}${
        params.reason ? ` · Reason: ${params.reason}` : ''
      }`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `commissions/${params.commission.id}`);
  }
}

// ---------------------------------------------------------------------------
// Complete Full-Platform Demo Dataset Seeder (Phases 1-3, all roles)
// Triggered explicitly by user click for testing every role flow.
// ---------------------------------------------------------------------------
export async function seedFullDemoSuite(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const uid = sanitizeId(params.uid);
  const actorName = clamp(params.displayName || 'Super Admin', 80);
  const email = clamp((params.email || 'bensonporice@gmail.com').toLowerCase(), 120);

  // Batch 1: Core Exhibitions & Verified Organisations
  const batch1 = writeBatch(db);
  const exhibitions: Omit<Exhibition, 'createdAt' | 'updatedAt'>[] = [
    {
      id: 'exh-international-aviation-expo-2027',
      name: 'International Aviation Expo',
      organiserUid: uid,
      organiserName: 'East Africa Aviation Forum',
      country: 'Kenya',
      city: 'Nairobi',
      venue: 'Kenyatta International Convention Centre',
      industry: 'Aviation',
      startDate: '2027-04-14',
      endDate: '2027-04-16',
      expectedExhibitors: 400,
      officialWebsite: 'https://aviationexpo.example.com',
      description:
        'Flagship regional aviation, MRO, airport infrastructure, and cargo exhibition connecting international OEMs and African operators.',
      status: 'Preparing',
      partnershipVerified: true,
      primaryColor: '#1D4ED8',
    },
    {
      id: 'exh-global-tech-exhibition-2027',
      name: 'Global Technology Exhibition',
      organiserUid: uid,
      organiserName: 'MENA Digital Events',
      country: 'UAE',
      city: 'Dubai',
      venue: 'Dubai World Trade Centre',
      industry: 'Technology',
      startDate: '2027-05-19',
      endDate: '2027-05-22',
      expectedExhibitors: 650,
      officialWebsite: 'https://globaltechexpo.example.com',
      description:
        'Enterprise cloud, industrial automation, telecom infrastructure, and B2B SaaS showcase across 8 exhibition halls.',
      status: 'Upcoming',
      partnershipVerified: true,
      primaryColor: '#111315',
    },
    {
      id: 'exh-international-trade-jhb-2027',
      name: 'International Trade Exhibition',
      organiserUid: uid,
      organiserName: 'Southern Trade Guild',
      country: 'South Africa',
      city: 'Johannesburg',
      venue: 'Sandton Convention Centre',
      industry: 'Trade & Logistics',
      startDate: '2027-06-08',
      endDate: '2027-06-10',
      expectedExhibitors: 320,
      officialWebsite: 'https://tradejhb.example.com',
      description:
        'Cross-border supply chain, freight forwarding, warehousing equipment, and industrial procurement summit.',
      status: 'Upcoming',
      partnershipVerified: true,
      primaryColor: '#15803D',
    },
    {
      id: 'exh-africa-health-congress-2027',
      name: 'Africa Medical & Health Expo',
      organiserUid: uid,
      organiserName: 'MedConnect Exhibitions',
      country: 'Kenya',
      city: 'Nairobi',
      venue: 'Sarit Expo Centre',
      industry: 'Healthcare',
      startDate: '2027-03-10',
      endDate: '2027-03-12',
      expectedExhibitors: 210,
      officialWebsite: 'https://africahealthexpo.example.com',
      description:
        'Diagnostic hardware, clinical systems, pharmaceutical cold-chain, and hospital equipment showcase.',
      status: 'Live',
      partnershipVerified: true,
      primaryColor: '#DB2777',
    },
    {
      id: 'exh-west-africa-energy-2027',
      name: 'West Africa Energy & Grid Forum',
      organiserUid: uid,
      organiserName: 'Atlantic Industrial Shows',
      country: 'Nigeria',
      city: 'Lagos',
      venue: 'Eko Convention Centre',
      industry: 'Energy',
      startDate: '2027-07-21',
      endDate: '2027-07-23',
      expectedExhibitors: 280,
      officialWebsite: 'https://waenergy.example.com',
      description:
        'Utility-scale solar, microgrid storage, turbine maintenance, and commercial electrification exhibition.',
      status: 'Upcoming',
      partnershipVerified: false,
      primaryColor: '#C96A09',
    },
  ];

  for (const ex of exhibitions) {
    batch1.set(doc(db, 'exhibitions', ex.id), {
      ...ex,
      ...(ex.id === 'exh-international-aviation-expo-2027'
        ? {
            welcomeMessage:
              `Welcome to KICC Nairobi! Complete stand rigging filings and book your ${getTenantProfile().name} Exclusives furniture before 1 April.`,
            bannerTagline: 'Official Partner Portal · 14–16 Apr 2027',
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Batch 2: Organiser Operations + Exhibitor Plan Workspace (Phase 2)
  const batch2 = writeBatch(db);

  batch2.set(doc(db, 'licenceBatches', 'batch-demo-aviation-2027'), {
    id: 'batch-demo-aviation-2027',
    exhibitionId: 'exh-international-aviation-expo-2027',
    exhibitionName: 'International Aviation Expo',
    organiserUid: uid,
    organiserName: 'East Africa Aviation Forum',
    batchCount: 1,
    licenceQuantity: 50,
    assignedCount: 3,
    grossAmount: 5000,
    kaptShareAmount: 4000,
    organiserShareAmount: 1000,
    invoiceNumber: 'INV-2027-4018',
    paymentStatus: 'Paid',
    paymentDeadline: '2027-04-13',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const demoInvites = [
    {
      id: 'inv-demo-aerotech',
      companyName: 'AeroTech Africa Ltd',
      contactName: 'Wanjiku Kamau',
      contactEmail: 'operations@aerotechafrica.example.com',
      standNumber: 'B12',
      status: 'accepted' as const,
      workspaceId: 'ws-demo-aerotech',
    },
    {
      id: 'inv-demo-skyline',
      companyName: 'Skyline Avionics Group',
      contactName: 'Tariq Al-Mansoor',
      contactEmail: 'exhibits@skylineavionics.example.com',
      standNumber: 'A04',
      status: 'sent' as const,
    },
    {
      id: 'inv-demo-safariair',
      companyName: 'Savanna Ground Systems',
      contactName: 'David Osei',
      contactEmail: 'events@savannaground.example.com',
      standNumber: 'C19',
      status: 'sent' as const,
    },
  ];
  for (const inv of demoInvites) {
    batch2.set(doc(db, 'invitations', inv.id), {
      id: inv.id,
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      organiserUid: uid,
      organiserName: 'East Africa Aviation Forum',
      companyName: inv.companyName,
      contactName: inv.contactName,
      contactEmail: inv.contactEmail,
      standNumber: inv.standNumber,
      status: inv.status,
      sentCount: 1,
      ...(inv.workspaceId ? { workspaceId: inv.workspaceId } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch2.set(doc(db, 'announcements', 'ann-demo-aviation-1'), {
    id: 'ann-demo-aviation-1',
    exhibitionId: 'exh-international-aviation-expo-2027',
    organiserUid: uid,
    title: 'Freight loading dock schedule & KICC build-up windows',
    body: 'Heavy freight move-in opens 12 April at 07:00 EAT via Gate C. Ensure stand electrical layouts are approved before build-up.',
    createdAt: serverTimestamp(),
  });

  // Exhibitor Workspace owned by the current signed-in user so Exhibitor Demo Role works immediately
  batch2.set(doc(db, 'workspaces', 'ws-demo-aerotech'), {
    id: 'ws-demo-aerotech',
    exhibitionId: 'exh-international-aviation-expo-2027',
    exhibitionName: 'International Aviation Expo',
    ownerUid: uid,
    organiserUid: uid,
    companyName: 'AeroTech Africa Ltd',
    standNumber: 'B12',
    licenceStatus: 'active',
    accessSource: 'organiser_invited',
    invitationId: 'inv-demo-aerotech',
    readinessPercent: 50,
    plannedBudget: 28000,
    teamNotes: 'KICC Hall 2 Stand B12 (6m × 4m corner). Coordinate freight clearance with Mombasa port broker by 25 March.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch2.set(doc(db, 'workspaces', 'ws-demo-globaltech'), {
    id: 'ws-demo-globaltech',
    exhibitionId: 'exh-global-tech-exhibition-2027',
    exhibitionName: 'Global Technology Exhibition',
    ownerUid: uid,
    organiserUid: uid,
    companyName: 'AeroTech Africa Ltd',
    standNumber: 'D08',
    licenceStatus: 'active',
    accessSource: 'direct_request',
    readinessPercent: 25,
    plannedBudget: 18500,
    teamNotes: 'Dubai DWTC Zaabeel Hall 4. Need AV & modular stand quote comparison.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const demoTasks = [
    {
      id: 'tsk-demo-1',
      title: 'Confirm 6m × 4m stand fabrication contract',
      category: 'Stand & Production',
      assignee: actorName,
      dueDate: '2027-02-20',
      priority: 'High' as const,
      completed: true,
    },
    {
      id: 'tsk-demo-2',
      title: `Reserve ${getTenantProfile().name} Exclusives boardroom & 4K display`,
      category: 'Equipment Rentals',
      assignee: actorName,
      dueDate: '2027-03-05',
      priority: 'High' as const,
      completed: true,
    },
    {
      id: 'tsk-demo-3',
      title: 'Submit Hall 2 rigging & 3-phase power clearance',
      category: 'Compliance',
      assignee: 'Wanjiku Kamau',
      dueDate: '2027-03-18',
      priority: 'Normal' as const,
      completed: false,
    },
    {
      id: 'tsk-demo-4',
      title: 'Publish visitor booking slots for sales engineers',
      category: 'Connect & Leads',
      assignee: 'Samuel Kiprop',
      dueDate: '2027-04-02',
      priority: 'Normal' as const,
      completed: false,
    },
  ];
  for (const t of demoTasks) {
    batch2.set(doc(db, 'workspaces', 'ws-demo-aerotech', 'tasks', t.id), {
      ...t,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const demoExpenses = [
    {
      id: 'exp-demo-space',
      title: 'KICC Hall 2 Corner Space (24 sqm)',
      category: 'Exhibition space',
      estimatedAmount: 7200,
      committedAmount: 7200,
      actualAmount: 7200,
      source: 'manual',
    },
    {
      id: 'exp-demo-stand',
      title: 'Stand Build (Apex Exhibition Builds): 6m × 4m',
      category: 'Stand construction',
      estimatedAmount: 12500,
      committedAmount: 12500,
      actualAmount: 6250,
      source: 'kapt_order',
      referenceId: 'project:demo-stand',
    },
    {
      id: 'exp-demo-rental',
      title: `${getTenantProfile().name} Exclusives KEX-2027-4410: Executive Display & Meeting Set`,
      category: 'Equipment rentals',
      estimatedAmount: 1752,
      committedAmount: 1752,
      actualAmount: 1752,
      source: 'kapt_order',
      referenceId: 'rentalOrder:demo-rental',
    },
    {
      id: 'exp-demo-travel',
      title: 'Nairobi delegation flights & hotel allocation',
      category: 'Travel and accommodation',
      estimatedAmount: 3100,
      committedAmount: 2400,
      actualAmount: 1100,
      source: 'manual',
    },
  ];
  for (const exp of demoExpenses) {
    batch2.set(doc(db, 'workspaces', 'ws-demo-aerotech', 'expenses', exp.id), {
      ...exp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch2.set(doc(db, 'workspaces', 'ws-demo-aerotech', 'teamMembers', 'mbr-demo-1'), {
    id: 'mbr-demo-1',
    name: 'Wanjiku Kamau',
    email: 'wanjiku@aerotechafrica.example.com',
    roleTitle: 'Stand Operations Lead',
    status: 'active',
    createdAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'workspaces', 'ws-demo-aerotech', 'teamMembers', 'mbr-demo-2'), {
    id: 'mbr-demo-2',
    name: 'Samuel Kiprop',
    email: 'samuel@aerotechafrica.example.com',
    roleTitle: 'Enterprise Sales Director',
    status: 'invited',
    createdAt: serverTimestamp(),
  });

  batch2.set(doc(db, 'workspaces', 'ws-demo-aerotech', 'documents', 'doc-demo-1'), {
    id: 'doc-demo-1',
    title: 'Stand B12 Structural Elevation v3',
    category: 'Stand Design',
    referenceUrl: 'https://files.aerotechafrica.example.com/stand-b12-v3.pdf',
    approvalStatus: 'Approved',
    createdAt: serverTimestamp(),
  });
  batch2.set(doc(db, 'workspaces', 'ws-demo-aerotech', 'documents', 'doc-demo-2'), {
    id: 'doc-demo-2',
    title: 'KICC Hall 2 3-Phase Load Manifest',
    category: 'Logistics',
    referenceUrl: 'https://files.aerotechafrica.example.com/electrical-manifest.pdf',
    approvalStatus: 'Submitted',
    createdAt: serverTimestamp(),
  });

  // Batch 3: Phase 3 Exclusives Products (all 6 PRD categories), Partners & Stand Briefs
  const batch3 = writeBatch(db);

  for (const p of demoRentalProducts) {
    batch3.set(doc(db, 'exclusivesProducts', p.id), {
      ...p,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const partners: Omit<PartnerProfile, 'createdAt' | 'updatedAt'>[] = [
    {
      id: 'partner-apex-builds',
      ownerUid: uid,
      companyName: 'Apex Exhibition Builds',
      serviceLocations: 'Kenya · UAE · South Africa',
      capabilities: 'Custom double-deck stands · Aluminium modular rigs · Integrated LED walls',
      portfolioHighlight: 'Delivered 14 aviation & defence pavilions across Nairobi and Dubai.',
      completedProjects: 28,
      rating: 4.9,
      verified: true,
    },
    {
      id: 'partner-savanna-studio',
      ownerUid: uid,
      companyName: 'Savanna Spatial Studio',
      serviceLocations: 'Kenya · Rwanda · Tanzania · Nigeria',
      capabilities: 'Architectural timber & steel fabrication · Sustainable reusable booths',
      portfolioHighlight: 'Specialists in turnkey 24–80 sqm B2B executive hospitality stands.',
      completedProjects: 19,
      rating: 4.8,
      verified: true,
    },
    {
      id: 'partner-horizon-fab',
      ownerUid: uid,
      companyName: 'Horizon Fabricators',
      serviceLocations: 'UAE · Saudi Arabia · Europe',
      capabilities: 'Precision CNC branding · Curved tension fabric · Smart lighting control',
      portfolioHighlight: 'ISO-certified exhibition engineering at DWTC and ExCeL.',
      completedProjects: 34,
      rating: 4.9,
      verified: true,
    },
  ];
  for (const partner of partners) {
    batch3.set(doc(db, 'partners', partner.id), {
      ...partner,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Brief 1: Already awarded (demonstrates confirmed project & commission)
  batch3.set(doc(db, 'standBriefs', 'brief-demo-aerotech'), {
    id: 'brief-demo-aerotech',
    workspaceId: 'ws-demo-aerotech',
    exhibitionId: 'exh-international-aviation-expo-2027',
    exhibitionName: 'International Aviation Expo',
    ownerUid: uid,
    companyName: 'AeroTech Africa Ltd',
    standDimensions: '6m × 4m (Corner)',
    budgetRange: '$10,000 – $15,000',
    designPreferences: 'Open corner canopy, suspended illuminated logo fascia, semi-private boardroom.',
    status: 'Awarded',
    selectedQuotationId: 'quote-demo-awarded-apex',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Brief 2: Open for multi-builder quotation comparison ($5,000 / $5,800 / $6,200 PRD §12.3)
  batch3.set(doc(db, 'standBriefs', 'brief-demo-globaltech'), {
    id: 'brief-demo-globaltech',
    workspaceId: 'ws-demo-globaltech',
    exhibitionId: 'exh-global-tech-exhibition-2027',
    exhibitionName: 'Global Technology Exhibition',
    ownerUid: uid,
    companyName: 'AeroTech Africa Ltd',
    standDimensions: '4m × 3m (Inline)',
    budgetRange: '$5,000 – $7,000',
    designPreferences: 'Clean obsidian & brushed steel modular wall, two product demo pods, backlit header.',
    status: 'Quoted',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Commit batches 1, 2, 3 first so `exists()` rules pass cleanly in batch 4
  try {
    await batch1.commit();
    await batch2.commit();
    await batch3.commit();

    const batch4 = writeBatch(db);

    // Rental orders (demonstrating overlap availability + Delivered receipt confirmation)
    batch4.set(doc(db, 'rentalOrders', 'ord-demo-2027-01'), {
      id: 'ord-demo-2027-01',
      orderNumber: 'KEX-2027-4410',
      workspaceId: 'ws-demo-aerotech',
      exhibitionId: 'exh-international-aviation-expo-2027',
      exhibitionName: 'International Aviation Expo',
      startDate: '2027-04-14',
      endDate: '2027-04-16',
      ownerUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'B12',
      packageName: 'Business package',
      itemSummary: '1× Illuminated Reception Counter, 1× Glass Meeting Table, 1× Mesh Seating Set, 1× 65" 4K Display',
      productIds: [
        'prod-illuminated-counter',
        'prod-boardroom-table-6',
        'prod-ergonomic-chairs-4',
        'prod-4k-display-65',
      ],
      subtotal: 1460,
      depositAmount: 292,
      totalAmount: 1752,
      status: 'Delivered',
      conditionNotes: 'Delivered intact to Hall 2 Stand B12; cable bag verified.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch4.set(doc(db, 'rentalOrders', 'ord-demo-2027-02'), {
      id: 'ord-demo-2027-02',
      orderNumber: 'KEX-2027-4492',
      workspaceId: 'ws-demo-globaltech',
      exhibitionId: 'exh-global-tech-exhibition-2027',
      exhibitionName: 'Global Technology Exhibition',
      startDate: '2027-05-19',
      endDate: '2027-05-22',
      ownerUid: uid,
      companyName: 'AeroTech Africa Ltd',
      standNumber: 'D08',
      itemSummary: '1× 43" Capacitive Touch Lead Kiosk',
      productIds: ['prod-touch-kiosk-43'],
      subtotal: 640,
      depositAmount: 128,
      totalAmount: 768,
      status: 'Confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Quotations for Brief 1 (Awarded) and Brief 2 (Comparison table: $5,000 / $5,800 / $6,200)
    batch4.set(doc(db, 'quotations', 'quote-demo-awarded-apex'), {
      id: 'quote-demo-awarded-apex',
      briefId: 'brief-demo-aerotech',
      briefOwnerUid: uid,
      partnerId: 'partner-apex-builds',
      partnerUid: uid,
      partnerName: 'Apex Exhibition Builds',
      amount: 12500,
      scopeSummary: 'Full 24 sqm corner structure, suspended halo fascia, raised platform, and acoustic lounge enclosure.',
      deliveryDays: 21,
      status: 'Accepted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch4.set(doc(db, 'quotations', 'quote-demo-comp-1'), {
      id: 'quote-demo-comp-1',
      briefId: 'brief-demo-globaltech',
      briefOwnerUid: uid,
      partnerId: 'partner-apex-builds',
      partnerUid: uid,
      partnerName: 'Apex Exhibition Builds',
      amount: 5000,
      scopeSummary: 'Modular matte-black aluminum frame, custom graphic tension wall, 2 demo pods & dismantling.',
      deliveryDays: 14,
      status: 'Submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch4.set(doc(db, 'quotations', 'quote-demo-comp-2'), {
      id: 'quote-demo-comp-2',
      briefId: 'brief-demo-globaltech',
      briefOwnerUid: uid,
      partnerId: 'partner-savanna-studio',
      partnerUid: uid,
      partnerName: 'Savanna Spatial Studio',
      amount: 5800,
      scopeSummary: 'Architectural timber & steel framing, backlit 3D acrylic brand header, concealed storage room.',
      deliveryDays: 18,
      status: 'Submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch4.set(doc(db, 'quotations', 'quote-demo-comp-3'), {
      id: 'quote-demo-comp-3',
      briefId: 'brief-demo-globaltech',
      briefOwnerUid: uid,
      partnerId: 'partner-horizon-fab',
      partnerUid: uid,
      partnerName: 'Horizon Fabricators',
      amount: 6200,
      scopeSummary: 'Turnkey DWTC certified build with curved acoustic feature wall and programmable LED track lighting.',
      deliveryDays: 16,
      status: 'Submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Confirmed Project & 10% Commission
    batch4.set(doc(db, 'projects', 'proj-demo-aerotech'), {
      id: 'proj-demo-aerotech',
      briefId: 'brief-demo-aerotech',
      quotationId: 'quote-demo-awarded-apex',
      exhibitionName: 'International Aviation Expo',
      exhibitorUid: uid,
      exhibitorCompany: 'AeroTech Africa Ltd',
      partnerUid: uid,
      partnerName: 'Apex Exhibition Builds',
      contractValue: 12500,
      commissionAmount: 1250,
      builderNetProceeds: 11250,
      stage: 'Fabrication',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch4.set(doc(db, 'commissions', 'comm-demo-aerotech'), {
      id: 'comm-demo-aerotech',
      projectId: 'proj-demo-aerotech',
      partnerUid: uid,
      partnerName: 'Apex Exhibition Builds',
      exhibitionName: 'International Aviation Expo',
      invoiceNumber: 'COM-2027-8841',
      contractValue: 12500,
      commissionRatePercent: standCommissionPercent,
      commissionAmount: 1250,
      paymentStatus: 'Issued',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Centralised email notification logs
    batch4.set(doc(db, 'notifications', 'mail-demo-1'), {
      id: 'mail-demo-1',
      senderIdentity: senderEmail('billing'),
      recipientEmail: email,
      recipientName: 'East Africa Aviation Forum',
      subject: 'Payment confirmed for INV-2027-4018',
      bodyPreview: `50 exhibitor licences ($5,000 gross · $4,000 ${getTenantProfile().name} · $1,000 Organiser share) reconciled as Paid.`,
      triggerEvent: 'Licence batch settled',
      exhibitionName: 'International Aviation Expo',
      status: 'Logged',
      actorUid: uid,
      createdAt: serverTimestamp(),
    });
    batch4.set(doc(db, 'notifications', 'mail-demo-2'), {
      id: 'mail-demo-2',
      senderIdentity: senderEmail('exclusives'),
      recipientEmail: email,
      recipientName: 'AeroTech Africa Ltd',
      subject: `${getTenantProfile().name} Exclusives Order KEX-2027-4410 delivered to Stand B12`,
      bodyPreview: 'Business package delivered to Hall 2 Stand B12 ahead of International Aviation Expo opening.',
      triggerEvent: 'Rental delivery update',
      exhibitionName: 'International Aviation Expo',
      status: 'Logged',
      actorUid: uid,
      createdAt: serverTimestamp(),
    });
    batch4.set(doc(db, 'notifications', 'mail-demo-3'), {
      id: 'mail-demo-3',
      senderIdentity: senderEmail('partners'),
      recipientEmail: email,
      recipientName: 'Apex Exhibition Builds',
      subject: 'Stand project awarded: AeroTech Africa Ltd ($12,500)',
      bodyPreview: `Net builder proceeds $11,250 after 10% ${getTenantProfile().name} commission ($1,250 · invoice COM-2027-8841).`,
      triggerEvent: 'Stand project awarded',
      exhibitionName: 'International Aviation Expo',
      status: 'Logged',
      actorUid: uid,
      createdAt: serverTimestamp(),
    });

    await batch4.commit();

    await seedPhase4DemoData({
      uid,
      actorName,
      email,
    });

    await seedPhase5DemoData({
      uid,
      actorName,
      email,
    });

    await appendAuditLog({
      actorUid: uid,
      actorName,
      action: `Seeded full ${getTenantProfile().name} Phase 1-5 demo dataset`,
      targetType: 'exhibition',
      targetId: 'demo-suite-all-roles',
      details: 'Populated 5 exhibitions, workspaces, Exclusives SKUs, verified builders, booking profiles, leads, stats & support tickets.',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedFullDemoSuite');
  }
}

export const demoRentalProducts: Omit<ExclusivesProduct, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'prod-boardroom-table-6',
    name: 'Architectural Glass Meeting Table',
    category: 'Meeting furniture',
    description: 'Tempered low-iron glass conference table with brushed steel frame for 6 delegates.',
    dimensions: '200cm × 100cm × 75cm',
    rentalPrice: 340,
    totalStock: 18,
    inventoryStatus: 'Available',
    deliveryNotes: 'White-glove delivery to stand 24h prior to opening.',
  },
  {
    id: 'prod-ergonomic-chairs-4',
    name: 'Executive Mesh Seating Set (4×)',
    category: 'Meeting furniture',
    description: 'Set of four matte obsidian leather-and-mesh ergonomic meeting chairs.',
    dimensions: '62cm × 60cm × 92cm (each)',
    rentalPrice: 220,
    totalStock: 24,
    inventoryStatus: 'Available',
    deliveryNotes: 'Delivered stacked with protective felt wraps.',
  },
  {
    id: 'prod-lounge-sofa-set',
    name: 'Nordic Modular Lounge Suite',
    category: 'Lounge furniture',
    description: 'Two-seat charcoal linen sofa with dual accent armchairs and travertine side table.',
    dimensions: '240cm × 160cm footprint',
    rentalPrice: 580,
    totalStock: 10,
    inventoryStatus: 'Available',
    deliveryNotes: 'Includes on-site placement and post-show collection.',
  },
  {
    id: 'prod-illuminated-counter',
    name: 'Lockable Illuminated Reception Counter',
    category: 'Reception equipment',
    description: 'Matte black laminate welcome desk with integrated warm-white LED plinth and lockable storage.',
    dimensions: '150cm × 55cm × 105cm',
    rentalPrice: 390,
    totalStock: 16,
    inventoryStatus: 'Available',
    deliveryNotes: 'Requires standard 13A floor socket for LED plinth.',
  },
  {
    id: 'prod-4k-display-65',
    name: '65" 4K Commercial Display & Floor Stand',
    category: 'Electronics',
    description: 'Ultra-bright 500-nit anti-glare 4K LED commercial monitor mounted on sleek weighted truss stand.',
    dimensions: '146cm × 84cm · 195cm mast',
    rentalPrice: 520,
    totalStock: 14,
    inventoryStatus: 'Available',
    deliveryNotes: 'Includes HDMI 2.1, USB-C loop, and media player.',
  },
  {
    id: 'prod-touch-kiosk-43',
    name: '43" Capacitive Touch Lead Kiosk',
    category: 'Interactive equipment',
    description: 'Freestanding angled capacitive touch terminal for live product demos and catalog browsing.',
    dimensions: '102cm × 58cm × 135cm',
    rentalPrice: 640,
    totalStock: 8,
    inventoryStatus: 'Available',
    deliveryNotes: 'Pre-tested with multi-point touch calibration on delivery.',
  },
  {
    id: 'prod-espresso-station',
    name: 'Commercial Dual-Group Espresso Bar',
    category: 'Hospitality equipment',
    description: 'Plumbed or tanked Italian dual-group espresso machine with grinder, knock box, and chilled water.',
    dimensions: '110cm × 65cm × 115cm',
    rentalPrice: 780,
    totalStock: 6,
    inventoryStatus: 'Available',
    deliveryNotes: 'Dedicated 3kW power feed required; bar cart included.',
  },
  {
    id: 'prod-modular-shelving',
    name: 'Backlit Product Display Plinth (Pair)',
    category: 'Hospitality equipment',
    description: 'Twin vertical showcase pedestals with museum-grade acrylic hoods and concealed storage.',
    dimensions: '50cm × 50cm × 160cm',
    rentalPrice: 290,
    totalStock: 12,
    inventoryStatus: 'Available',
    deliveryNotes: 'Delivered assembled and wiped clean.',
  },
];
