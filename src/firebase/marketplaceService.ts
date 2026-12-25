import {
  collection,
  doc,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { Timestamp } from 'firebase/firestore';
import { db } from './config';
import { appendAuditLog, newAuditEntry, type ExhibitorWorkspace } from './kaptService';
import { emitPlatformEvent } from './notificationService';
import { formatMoneyCode } from '../utils/format';

export const SERVICE_CATEGORIES = {
  accommodation: 'Hotels & accommodation',
  transport: 'Transfers & private drivers',
  car_rentals: 'Car rentals',
  travel: 'Travel services',
  logistics: 'Freight, customs & storage',
  staffing: 'Exhibition staffing',
  hospitality: 'Catering & hospitality',
  experiences: 'Safaris, tours & experiences',
  exhibition_services: 'Other exhibition services',
} as const;

export type ServiceCategory = keyof typeof SERVICE_CATEGORIES;

export interface ServiceListingFields {
  title: string;
  providerName: string;
  providerUid: string;
  category: ServiceCategory;
  location: string;
  description: string;
  active: boolean;
}

export interface ServiceListing extends ServiceListingFields {
  id: string;
}

export interface ServiceQuote {
  amount: number;
  currency: string;
  terms: string;
}

export interface ServiceQuoteRequest {
  id: string;
  listingId: string;
  serviceTitle: string;
  providerName: string;
  providerUid: string;
  requesterUid: string;
  workspaceId: string;
  exhibitionName: string;
  companyName: string;
  details: string;
  status: 'Requested' | 'Quoted' | 'Withdrawn';
  quote?: ServiceQuote;
  createdAt?: Timestamp;
}

const listings = collection(db, 'serviceListings');
const requests = collection(db, 'serviceQuoteRequests');

export function serviceListingsQuery(includeInactive: boolean) {
  return includeInactive ? query(listings) : query(listings, where('active', '==', true));
}

export function serviceProvidersQuery() {
  return query(collection(db, 'users'), where('role', '==', 'partner'), where('verificationStatus', '==', 'verified'));
}

export function exhibitorServiceRequestsQuery(requesterUid: string, workspaceId: string) {
  return query(requests, where('requesterUid', '==', requesterUid), where('workspaceId', '==', workspaceId));
}

export function providerServiceRequestsQuery(providerUid: string) {
  return query(requests, where('providerUid', '==', providerUid));
}

export function adminServiceRequestsQuery() {
  return query(requests);
}

const listingFields = {
  title: 'title',
  providerName: 'provider name',
  providerUid: 'provider account',
  category: 'category',
  location: 'location',
  description: 'description',
  active: 'visibility',
} satisfies Record<keyof ServiceListingFields, string>;

export async function saveServiceListing(
  fields: ServiceListingFields,
  actor: { actorUid: string; actorName: string },
  original?: ServiceListing,
) {
  const listing = original ? doc(listings, original.id) : doc(listings);
  const data = {
    ...fields,
    title: fields.title.trim(),
    providerName: fields.providerName.trim(),
    location: fields.location.trim(),
    description: fields.description.trim(),
    updatedAt: serverTimestamp(),
  };
  const keys = Object.keys(listingFields) as (keyof ServiceListingFields)[];
  let notifySummary: { action: string; description: string } | null = null;
  await runTransaction(db, async transaction => {
    const details = ['Marketplace'];
    let action = 'Service listing created';

    if (original) {
      const snapshot = await transaction.get(listing);
      if (!snapshot.exists()) throw new Error('This listing no longer exists.');
      const current = snapshot.data() as ServiceListingFields;
      if (keys.some(key => current[key] !== original[key])) {
        throw new Error('This listing changed. Reopen it before saving.');
      }
      const changed = keys.filter(key => current[key] !== data[key]);
      if (!changed.length) return;
      action = 'Service listing updated';
      if (current.active !== data.active) {
        action = data.active ? 'Service listing published' : 'Service listing hidden';
        details.push('Visibility: ' + (current.active ? 'Published' : 'Hidden') + ' → ' + (data.active ? 'Published' : 'Hidden'));
      }
      if (current.category !== data.category) {
        details.push('Category: ' + SERVICE_CATEGORIES[current.category] + ' → ' + SERVICE_CATEGORIES[data.category]);
      }
      details.push('Fields changed: ' + changed.map(key => listingFields[key]).join(', '));
      transaction.update(listing, data);
    } else {
      details.push('Category: ' + SERVICE_CATEGORIES[data.category], data.active ? 'Published' : 'Hidden');
      transaction.set(listing, { ...data, createdAt: serverTimestamp() });
    }

    const audit = newAuditEntry({ ...actor, action, targetType: 'product', targetId: listing.id, details: details.join(' · ') });
    transaction.set(audit.ref, audit.data);
    notifySummary = {
      action,
      description: `${data.title} (${SERVICE_CATEGORIES[data.category]} · ${data.location}) — ${data.active ? 'Published in directory' : 'Hidden from directory'}.`,
    };
  });

  if (notifySummary && data.providerUid) {
    const summary: { action: string; description: string } = notifySummary;
    void emitPlatformEvent({
      eventType: 'service_listing_updated',
      eventKey: `service_listing:${listing.id}:${Math.floor(Date.now() / 60000)}`,
      category: 'projects',
      priority: 'informational',
      title: summary.action,
      description: summary.description,
      actorUid: actor.actorUid,
      actorName: actor.actorName,
      recipientUids: [data.providerUid],
      role: 'partner',
      entityType: 'serviceListing',
      entityId: listing.id,
      destination: {
        role: 'partner',
        route: 'partner/service_quotes',
        tab: 'service_quotes',
        entityId: listing.id,
      },
    });
  }
}

export async function createServiceQuoteRequest(
  listing: ServiceListing,
  workspace: ExhibitorWorkspace,
  requesterUid: string,
  details: string,
) {
  const ref = doc(requests);
  await setDoc(ref, {
    listingId: listing.id,
    serviceTitle: listing.title,
    providerName: listing.providerName,
    providerUid: listing.providerUid,
    requesterUid,
    workspaceId: workspace.id,
    exhibitionName: workspace.exhibitionName,
    companyName: workspace.companyName,
    details: details.trim(),
    status: 'Requested',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  void appendAuditLog({
    actorUid: requesterUid,
    actorName: workspace.companyName,
    action: 'Service quote requested',
    targetType: 'product',
    targetId: listing.id,
    details: `${listing.title} · ${workspace.exhibitionName} (${listing.providerName})`,
  }).catch(() => {});

  if (listing.providerUid) {
    void emitPlatformEvent({
      eventType: 'service_quote_requested',
      eventKey: `service_quote:${ref.id}:requested`,
      category: 'projects',
      priority: 'action_required',
      actionStatus: 'pending',
      title: 'New service quote request',
      description: `${workspace.companyName} requested a quote for ${listing.title} (${workspace.exhibitionName}).`,
      actorUid: requesterUid,
      actorName: workspace.companyName,
      recipientUids: [listing.providerUid],
      role: 'partner',
      exhibitionId: workspace.exhibitionId,
      exhibitionName: workspace.exhibitionName,
      entityType: 'serviceQuoteRequest',
      entityId: ref.id,
      destination: {
        role: 'partner',
        route: `partner/service_quotes/${ref.id}`,
        tab: 'service_quotes',
        entityId: ref.id,
        exhibitionId: workspace.exhibitionId,
      },
    });
  }
}

export async function submitServiceQuote(
  id: string,
  quote: ServiceQuote,
  context?: {
    request: ServiceQuoteRequest;
    actorUid: string;
    actorName: string;
  }
) {
  const normalizedQuote = {
    ...quote,
    currency: quote.currency.trim().toUpperCase(),
    terms: quote.terms.trim(),
  };
  await updateDoc(doc(requests, id), {
    status: 'Quoted',
    quote: normalizedQuote,
    updatedAt: serverTimestamp(),
  });

  if (context) {
    const { request, actorUid, actorName } = context;
    void appendAuditLog({
      actorUid,
      actorName,
      action: 'Service quote submitted',
      targetType: 'product',
      targetId: request.listingId || id,
      details: `${request.serviceTitle} · ${request.companyName} · ${formatMoneyCode(normalizedQuote.amount, normalizedQuote.currency)}`,
    }).catch(() => {});

    void emitPlatformEvent({
      eventType: 'service_quote_submitted',
      eventKey: `service_quote:${id}:quoted`,
      category: 'projects',
      priority: 'action_required',
      actionStatus: 'pending',
      title: 'Service quote received',
      description: `${actorName} quoted ${formatMoneyCode(normalizedQuote.amount, normalizedQuote.currency)} for ${request.serviceTitle}.`,
      actorUid,
      actorName,
      recipientUids: [request.requesterUid],
      role: 'exhibitor',
      exhibitionName: request.exhibitionName,
      entityType: 'serviceQuoteRequest',
      entityId: id,
      destination: {
        role: 'exhibitor',
        route: `exhibitor/exclusives/activity/${id}`,
        tab: 'exclusives',
        entityId: id,
      },
    });
  }
}

export async function withdrawServiceQuoteRequest(
  id: string,
  context?: {
    request: ServiceQuoteRequest;
    actorUid: string;
    actorName: string;
  }
) {
  await updateDoc(doc(requests, id), { status: 'Withdrawn', updatedAt: serverTimestamp() });

  if (context) {
    const { request, actorUid, actorName } = context;
    void appendAuditLog({
      actorUid,
      actorName,
      action: 'Service quote request withdrawn',
      targetType: 'product',
      targetId: request.listingId || id,
      details: `${request.serviceTitle} · ${request.exhibitionName}`,
    }).catch(() => {});

    if (request.providerUid) {
      void emitPlatformEvent({
        eventType: 'service_quote_withdrawn',
        eventKey: `service_quote:${id}:withdrawn`,
        category: 'projects',
        priority: 'informational',
        title: 'Service quote request withdrawn',
        description: `${request.companyName} withdrew the request for ${request.serviceTitle}.`,
        actorUid,
        actorName,
        recipientUids: [request.providerUid],
        role: 'partner',
        exhibitionName: request.exhibitionName,
        entityType: 'serviceQuoteRequest',
        entityId: id,
        destination: {
          role: 'partner',
          route: `partner/service_quotes/${id}`,
          tab: 'service_quotes',
          entityId: id,
        },
      });
    }
  }
}
