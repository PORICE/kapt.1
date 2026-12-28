import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';
import { UserProfile, UserRole, VerificationStatus } from './authContext';
import { getTenantProfile } from '../tenant/tenantProfile';

export type ExhibitionStatus =
  | 'Draft'
  | 'Pending verification'
  | 'Upcoming'
  | 'Preparing'
  | 'Live'
  | 'Reporting'
  | 'Closed'
  | 'Archived'
  | 'Cancelled';

import {PUBLIC_EXHIBITION_STATUSES} from './publicExhibitions'
export {PUBLIC_EXHIBITION_STATUSES}

export interface Exhibition {
  id: string;
  name: string;
  organiserUid: string;
  organiserName: string;
  country: string;
  city: string;
  timeZone?: string;
  venue: string;
  industry: string;
  startDate: string;
  endDate: string;
  expectedExhibitors: number;
  officialWebsite?: string;
  description?: string;
  status: ExhibitionStatus;
  partnershipVerified: boolean;
  primaryColor: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Organisation {
  id: string;
  name: string;
  type: 'organiser' | 'exhibitor' | 'partner';
  ownerUid: string;
  country: string;
  website?: string;
  serviceLocations?: string;
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExhibitorWorkspace {
  id: string;
  exhibitionId: string;
  exhibitionName: string;
  ownerUid: string;
  organiserUid: string;
  companyName: string;
  standNumber: string;
  licenceStatus: 'invited' | 'active' | 'expired';
  accessSource: 'organiser_invited' | 'direct_request';
  readinessPercent: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetType:
    | 'exhibition'
    | 'user'
    | 'organisation'
    | 'workspace'
    | 'licenceBatch'
    | 'invitation'
    | 'rentalOrder'
    | 'project'
    | 'commission'
    | 'product'
    | 'supportTicket';
  targetId: string;
  details: string;
  createdAt?: unknown;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

export async function completeUserOnboarding(params: {
  sessionOnly?: boolean;
  uid: string;
  displayName: string;
  email: string;
  role: Exclude<UserRole, 'super_admin'>;
  organisationName: string;
  country: string;
  phone: string;
  website: string;
  serviceLocations?: string;
  /**
   * Versions of the legal documents the user accepted. Firestore rules
   * compare these with the currently published versions, so a client cannot
   * accept an out-of-date or invented version.
   */
  termsVersion: string;
  privacyVersion: string;
  /**
   * Super-admin promotion must NOT be requested by the client. The platform
   * grants admin access server-side (Firestore `admins/{uid}` doc or a
   * server-side role assignment); this client never elevates roles.
   */
}): Promise<void> {
  const uid = sanitizeId(params.uid);
  const orgId = sanitizeId(`org-${uid}`);
  const verificationStatus: VerificationStatus =
    params.role === 'exhibitor' ? 'verified' : 'pending';

  const batch = writeBatch(db);

  if (!params.sessionOnly) batch.delete(doc(db, 'onboardingDrafts', uid));
  batch.set(doc(db, 'users', uid), {
    uid,
    displayName: clampString(params.displayName || `${getTenantProfile().name} User`, 80),
    role: params.role,
    organisationName: clampString(params.organisationName, 120),
    verificationStatus,
    // Server-recorded evidence of the legal acceptance. The timestamps are
    // resolved by the server, and the rules require them to equal the
    // request time, so they cannot be forged or backdated by the client.
    termsVersion: clampString(params.termsVersion, 20),
    termsAcceptedAt: serverTimestamp(),
    privacyVersion: clampString(params.privacyVersion, 20),
    privacyAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid, 'private', 'contact'), {
    uid,
    email: clampString(params.email, 120),
    phone: clampString(params.phone, 40),
    country: clampString(params.country, 80),
    website: clampString(params.website, 200),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'organisations', orgId), {
    id: orgId,
    name: clampString(params.organisationName, 120),
    type: params.role,
    ownerUid: uid,
    country: clampString(params.country, 80),
    website: clampString(params.website, 200),
    serviceLocations: clampString(params.serviceLocations ?? '', 240),
    verified: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

/**
 * Record a fresh acceptance of the published legal documents for an account
 * that already exists (for example, when a new version is published).
 *
 * The account owner may update the acceptance fields and nothing else; the
 * Firestore rules reject the write unless the submitted versions match the
 * published ones and the timestamps are the server's own.
 */
export async function updateLegalAcceptance(params: {
  uid: string;
  termsVersion: string;
  privacyVersion: string;
}): Promise<void> {
  const uid = sanitizeId(params.uid);
  try {
    await updateDoc(doc(db, 'users', uid), {
      termsVersion: clampString(params.termsVersion, 20),
      termsAcceptedAt: serverTimestamp(),
      privacyVersion: clampString(params.privacyVersion, 20),
      privacyAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function listPublicExhibitions(): Promise<Exhibition[]> {
  const path = 'exhibitions';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', PUBLIC_EXHIBITION_STATUSES),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Exhibition)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listOrganiserExhibitions(organiserUid: string): Promise<Exhibition[]> {
  const path = 'exhibitions';
  try {
    const q = query(
      collection(db, path),
      where('organiserUid', '==', organiserUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Exhibition)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllExhibitionsForAdmin(): Promise<Exhibition[]> {
  const path = 'exhibitions';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Exhibition)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createExhibition(params: {
  organiserUid: string;
  organiserName: string;
  name: string;
  country: string;
  city: string;
  timeZone?: string;
  venue: string;
  industry: string;
  startDate: string;
  endDate: string;
  expectedExhibitors: number;
  officialWebsite: string;
  description: string;
  primaryColor: string;
  submitForVerification: boolean;
  asAdmin?: boolean;
}): Promise<string> {
  const slug = params.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48);
  const id = sanitizeId(`exh-${slug || 'event'}-${Date.now().toString(36)}`);
  const status: ExhibitionStatus = params.asAdmin
    ? 'Upcoming'
    : params.submitForVerification
    ? 'Pending verification'
    : 'Draft';

  try {
    await setDoc(doc(db, 'exhibitions', id), {
      id,
      name: clampString(params.name, 140),
      organiserUid: sanitizeId(params.organiserUid),
      organiserName: clampString(params.organiserName, 120),
      country: clampString(params.country, 80),
      city: clampString(params.city, 80),
      ...(params.timeZone ? {timeZone:params.timeZone} : {}),
      venue: clampString(params.venue, 140),
      industry: clampString(params.industry, 80),
      startDate: params.startDate,
      endDate: params.endDate,
      expectedExhibitors: Math.max(1, Math.min(50000, Number(params.expectedExhibitors) || 100)),
      officialWebsite: clampString(params.officialWebsite, 200),
      description: clampString(params.description, 1000),
      status,
      partnershipVerified: Boolean(params.asAdmin),
      primaryColor: /^#[0-9A-Fa-f]{6}$/.test(params.primaryColor)
        ? params.primaryColor
        : '#111315',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `exhibitions/${id}`);
  }
}

export async function updateExhibitionByAdmin(params: {
  exhibitionId: string;
  status: ExhibitionStatus;
  partnershipVerified: boolean;
  actorUid: string;
  actorName: string;
  /** Operator-supplied justification, recorded in the audit trail. */
  reason?: string;
}): Promise<void> {
  const id = sanitizeId(params.exhibitionId);
  try {
    await updateDoc(doc(db, 'exhibitions', id), {
      status: params.status,
      partnershipVerified: params.partnershipVerified,
      updatedAt: serverTimestamp(),
    });

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: `Exhibition set to ${params.status}`,
      targetType: 'exhibition',
      targetId: id,
      details: `partnershipVerified=${String(params.partnershipVerified)}${
        params.reason ? ` · Reason: ${params.reason}` : ''
      }`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exhibitions/${id}`);
  }
}

export async function submitExhibitionForVerification(params: {
  exhibition: Exhibition;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const id = sanitizeId(params.exhibition.id);
  try {
    await updateDoc(doc(db, 'exhibitions', id), {
      status: 'Pending verification',
      updatedAt: serverTimestamp(),
    });

    await appendAuditLog({
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: 'Submitted exhibition for verification',
      targetType: 'exhibition',
      targetId: id,
      details: `${params.exhibition.name} · Draft → Pending verification`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `exhibitions/${id}`);
  }
}

export async function listMyWorkspaces(ownerUid: string): Promise<ExhibitorWorkspace[]> {
  const path = 'workspaces';
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', ownerUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExhibitorWorkspace);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listExhibitionWorkspaces(organiserUid: string): Promise<ExhibitorWorkspace[]> {
  const path = 'workspaces';
  try {
    const q = query(
      collection(db, path),
      where('organiserUid', '==', organiserUid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExhibitorWorkspace);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllWorkspacesForAdmin(): Promise<ExhibitorWorkspace[]> {
  const path = 'workspaces';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExhibitorWorkspace);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function joinExhibitionWorkspace(params: {
  exhibition: Exhibition;
  ownerUid: string;
  companyName: string;
  standNumber: string;
}): Promise<string> {
  const id = sanitizeId(`ws-${params.exhibition.id.slice(0, 32)}-${params.ownerUid.slice(0, 24)}`);
  try {
    await setDoc(doc(db, 'workspaces', id), {
      id,
      exhibitionId: params.exhibition.id,
      exhibitionName: clampString(params.exhibition.name, 140),
      ownerUid: sanitizeId(params.ownerUid),
      organiserUid: params.exhibition.organiserUid,
      companyName: clampString(params.companyName, 120),
      standNumber: clampString(params.standNumber, 32),
      licenceStatus: 'active',
      accessSource: 'direct_request',
      readinessPercent: 15,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${id}`);
  }
}

export async function updateWorkspaceDetails(params: {
  workspaceId: string;
  standNumber: string;
  readinessPercent: number;
}): Promise<void> {
  const id = sanitizeId(params.workspaceId);
  try {
    await updateDoc(doc(db, 'workspaces', id), {
      standNumber: clampString(params.standNumber, 32),
      readinessPercent: Math.max(0, Math.min(100, Math.round(params.readinessPercent))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${id}`);
  }
}

export async function listUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listOrganisationsForOwner(ownerUid: string): Promise<Organisation[]> {
  const path = 'organisations';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', ownerUid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Organisation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listOrganisationsForAdmin(): Promise<Organisation[]> {
  const path = 'organisations';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Organisation);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function verifyUserAccount(params: {
  targetUid: string;
  verificationStatus: VerificationStatus;
  expectedStatus?: VerificationStatus;
  actorUid: string;
  actorName: string;
  reason?: string;
}): Promise<void> {
  const uid = sanitizeId(params.targetUid);
  const account = doc(db, 'users', uid);
  const audit = doc(db, 'auditLogs', createAuditId());
  try {
    await runTransaction(db, async transaction => {
      const current = await transaction.get(account);
      if (!current.exists()) throw new Error('This account no longer exists.');
      const previous = (current.data() as UserProfile).verificationStatus;
      if (params.expectedStatus && previous !== params.expectedStatus) {
        throw new Error('The account status changed. Refresh Accounts before updating it.');
      }
      if (previous === params.verificationStatus) return;

      transaction.update(account, {
        verificationStatus: params.verificationStatus,
        updatedAt: serverTimestamp(),
      });
      transaction.set(audit, auditRecord({
        actorUid: params.actorUid,
        actorName: params.actorName,
        action: 'User verification ' + params.verificationStatus,
        targetType: 'user',
        targetId: uid,
        details: 'Accounts · Verification status: ' + (previous ?? 'unset') + ' → ' + params.verificationStatus +
          (params.reason ? ' · Reason: ' + params.reason : ''),
      }));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'users/' + uid);
  }
}

export async function listAuditLogsForAdmin(target?: Pick<AuditLog, 'targetId' | 'targetType'>): Promise<AuditLog[]> {
  const path = 'auditLogs';
  try {
    const q = target
      ? query(collection(db, path), where('targetId', '==', target.targetId), where('targetType', '==', target.targetType))
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuditLog, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

type AuditInput = {
  actorUid: string;
  actorName: string;
  action: string;
  targetType: AuditLog['targetType'];
  targetId: string;
  details: string;
};

function createAuditId() {
  return sanitizeId('log-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7));
}

function auditRecord(params: AuditInput) {
  return {
    actorUid: sanitizeId(params.actorUid),
    actorName: clampString(params.actorName, 100),
    action: clampString(params.action, 120),
    targetType: params.targetType,
    targetId: clampString(params.targetId, 128),
    details: clampString(params.details, 400),
    createdAt: serverTimestamp(),
  };
}

export function newAuditEntry(params: AuditInput) {
  return { ref: doc(db, 'auditLogs', createAuditId()), data: auditRecord(params) };
}

export async function appendAuditLog(params: AuditInput): Promise<void> {
  const entry = newAuditEntry(params);
  try {
    await setDoc(entry.ref, entry.data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, entry.ref.path);
  }
}

export async function seedSampleExhibitions(adminUid: string, adminName: string): Promise<void> {
  const samples: Omit<Exhibition, 'createdAt' | 'updatedAt'>[] = [
    {
      id: 'exh-international-aviation-expo-2027',
      name: 'International Aviation Expo',
      organiserUid: sanitizeId(adminUid),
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
      organiserUid: sanitizeId(adminUid),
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
      organiserUid: sanitizeId(adminUid),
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
      organiserUid: sanitizeId(adminUid),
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
      organiserUid: sanitizeId(adminUid),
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

  const batch = writeBatch(db);
  for (const item of samples) {
    batch.set(doc(db, 'exhibitions', item.id), {
      ...item,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    await appendAuditLog({
      actorUid: adminUid,
      actorName: adminName,
      action: 'Seeded initial public exhibitions',
      targetType: 'exhibition',
      targetId: 'batch-initial-5',
      details: 'Created 5 sample exhibition records in Firestore.',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'exhibitions');
  }
}
