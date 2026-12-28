import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './config';
import {
  LEGAL_DOCUMENTS,
  withTenantBranding,
  LegalDocument,
  LegalDocumentId,
  LegalSection,
  LEGAL_VERSION_PATTERN,
} from '../content/legalDocuments';
import { getTenantProfile } from '../tenant/tenantProfile';

/**
 * Legal document service.
 *
 * The published copy lives in Firestore (`legalDocuments/terms` and
 * `legalDocuments/privacy`) so the version a user accepted can be compared
 * server-side against the version currently in force. Firestore rules require
 * a new account to accept exactly the published version, and they record the
 * acceptance timestamp from the server clock, not from the client.
 *
 * Writing the published documents is an admin action: the bundled copy in
 * `src/content/legalDocuments.ts` is the source that an admin publishes.
 */

export interface PublishedLegalDocument {
  id: LegalDocumentId;
  title: string;
  version: string;
  effectiveDate: string;
  summary: string;
  sections?: LegalSection[];
  publishedAt?: unknown;
}

export const LEGAL_COLLECTION = 'legalDocuments';

function isLegalDocumentId(value: string): value is LegalDocumentId {
  return value === 'terms' || value === 'privacy';
}

/** Read the published metadata for one legal document. */
export async function getPublishedLegalDocument(
  id: LegalDocumentId
): Promise<PublishedLegalDocument | null> {
  try {
    const snap = await getDoc(doc(db, LEGAL_COLLECTION, id));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<PublishedLegalDocument>;
    if (typeof data.version !== 'string' || !LEGAL_VERSION_PATTERN.test(data.version)) {
      return null;
    }
    return {
      id,
      title: typeof data.title === 'string' ? data.title : LEGAL_DOCUMENTS[id].title,
      version: data.version,
      effectiveDate:
        typeof data.effectiveDate === 'string'
          ? data.effectiveDate
          : LEGAL_DOCUMENTS[id].effectiveDate,
      summary: typeof data.summary === 'string' ? data.summary : LEGAL_DOCUMENTS[id].summary,
      sections: Array.isArray(data.sections) ? (data.sections as LegalSection[]) : undefined,
      publishedAt: data.publishedAt,
    };
  } catch {
    // A missing or unreadable published document must not break the app:
    // the bundled copy is used instead.
    return null;
  }
}

/**
 * The exact document a user should read: the published copy when it is
 * available, with the bundled copy as the offline fallback.
 */
export async function getLegalDocumentForDisplay(
  id: LegalDocumentId
): Promise<LegalDocument> {
  const tenantName = getTenantProfile().name;
  const bundled = LEGAL_DOCUMENTS[id];
  const published = await getPublishedLegalDocument(id);
  const document = !published
    ? bundled
    : {
        ...bundled,
        title: published.title,
        version: published.version,
        effectiveDate: published.effectiveDate,
        summary: published.summary,
        sections: published.sections?.length ? published.sections : bundled.sections,
      };
  return withTenantBranding(document, tenantName);
}

/** Read the published version of both legal documents. */
export async function getPublishedLegalDocuments(): Promise<
  Record<LegalDocumentId, PublishedLegalDocument>
> {
  const [terms, privacy] = await Promise.all([
    getPublishedLegalDocument('terms'),
    getPublishedLegalDocument('privacy'),
  ]);
  return {
    terms: terms ?? { ...LEGAL_DOCUMENTS.terms },
    privacy: privacy ?? { ...LEGAL_DOCUMENTS.privacy },
  };
}

export type LegalPublishResult = {
  published: LegalDocumentId[];
  failed: { id: LegalDocumentId; message: string }[];
};

/**
 * Publish the bundled legal copy to Firestore.
 *
 * Called by super admins. It is idempotent: if the published version already
 * matches the bundled version, nothing is written. Failures are reported to
 * the caller but never thrown, so a page load is not interrupted by a rules
 * or permission problem.
 */
export async function ensureLegalDocumentsPublished(): Promise<{
  published: LegalDocumentId[];
  failed: LegalDocumentId[];
  details: LegalPublishResult;
}> {
  const published: LegalDocumentId[] = [];
  const failed: { id: LegalDocumentId; message: string }[] = [];

  for (const id of Object.keys(LEGAL_DOCUMENTS) as LegalDocumentId[]) {
    try {
      const current = await getPublishedLegalDocument(id);
      const bundled = LEGAL_DOCUMENTS[id];
      if (current && current.version === bundled.version) {
        published.push(id);
        continue;
      }
      await setDoc(
        doc(db, LEGAL_COLLECTION, id),
        {
          id,
          title: bundled.title,
          version: bundled.version,
          effectiveDate: bundled.effectiveDate,
          summary: bundled.summary,
          sections: bundled.sections,
          publishedAt: serverTimestamp(),
        },
        { merge: true }
      );
      published.push(id);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown publish error';
      failed.push({ id, message });
    }
  }

  return { published, failed: failed.map((f) => f.id), details: { published, failed } };
}

/** Manual admin action: publish bundled legal docs and surface failures. */
export async function publishLegalDocumentsNow(): Promise<LegalPublishResult> {
  const result = await ensureLegalDocumentsPublished();
  return result.details;
}

/**
 * The version the client should submit for an acceptance.
 *
 * Prefers the published version so the client and the server agree; falls
 * back to the bundled version when the published document cannot be read.
 */
export async function getPublishedLegalVersions(): Promise<Record<LegalDocumentId, string>> {
  const published = await getPublishedLegalDocuments();
  return {
    terms: published.terms.version,
    privacy: published.privacy.version,
  };
}

export type { LegalDocument };
