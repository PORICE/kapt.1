import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './config';
import { normalizeTenant, type TenantProfile } from '../tenant/tenantProfile';

export interface TenantProfileDraft {
  name: string;
  wordmark: string;
  tagline: string;
  description: string;
  logoUrl: string;
  markUrl: string;
  faviconUrl: string;
  supportEmail: string;
  emailDomain: string;
  colors: { primary: string; accent: string };
}

export interface TenantProfileSummary {
  id: string;
  name: string;
  wordmark: string;
  emailDomain: string;
}

const tenantDocument = (tenantId: string, draft: TenantProfileDraft, actorUid: string) => ({
  id: tenantId,
  name: draft.name.trim(),
  wordmark: draft.wordmark.trim(),
  tagline: draft.tagline.trim(),
  description: draft.description.trim(),
  logoUrl: draft.logoUrl.trim(),
  markUrl: draft.markUrl.trim(),
  faviconUrl: draft.faviconUrl.trim(),
  supportEmail: draft.supportEmail.trim().toLowerCase(),
  emailDomain: draft.emailDomain.trim().toLowerCase(),
  colors: {
    primary: draft.colors.primary.trim(),
    accent: draft.colors.accent.trim(),
  },
  updatedAt: serverTimestamp(),
  updatedBy: actorUid,
});

/** Read the raw tenant document so empty fields keep their runtime fallback. */
export async function getTenantProfileDocument(
  tenantId: string
): Promise<Record<string, unknown> | null> {
  try {
    const snapshot = await getDoc(doc(db, 'tenants', tenantId));
    return snapshot.exists() ? (snapshot.data() as Record<string, unknown>) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `tenants/${tenantId}`);
  }
}

/** List all tenant profiles for the Super Admin settings screen. */
export async function listTenantProfiles(): Promise<TenantProfileSummary[]> {
  try {
    const snapshot = await getDocs(collection(db, 'tenants'));
    return snapshot.docs.map((item) => {
      const profile = normalizeTenant(item.id, item.data() as Record<string, unknown>);
      return {
        id: item.id,
        name: profile.name,
        wordmark: profile.wordmark,
        emailDomain: profile.emailDomain,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tenants');
  }
}

/** Save an existing tenant profile and return its normalized runtime profile. */
export async function saveTenantProfile(
  tenantId: string,
  draft: TenantProfileDraft,
  actorUid: string
): Promise<TenantProfile> {
  const profile = normalizeTenant(tenantId, { ...draft });
  try {
    await setDoc(doc(db, 'tenants', tenantId), tenantDocument(tenantId, draft, actorUid), {
      merge: true,
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tenants/${tenantId}`);
  }
}

/** Create a new tenant profile without overwriting an existing document. */
export async function createTenantProfile(
  tenantId: string,
  draft: TenantProfileDraft,
  actorUid: string
): Promise<TenantProfile> {
  const profile = normalizeTenant(tenantId, { ...draft });
  const duplicateMessage = 'A tenant profile with this ID already exists.';
  const reference = doc(db, 'tenants', tenantId);
  try {
    const snapshot = await getDoc(reference);
    if (snapshot.exists()) throw new Error(duplicateMessage);
    await setDoc(reference, tenantDocument(tenantId, draft, actorUid));
    return profile;
  } catch (error) {
    if (error instanceof Error && error.message === duplicateMessage) throw error;
    handleFirestoreError(error, OperationType.CREATE, `tenants/${tenantId}`);
  }
}
