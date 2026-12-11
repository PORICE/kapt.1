import {
  collection,
  doc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { Timestamp } from 'firebase/firestore';
import { db } from './config';
import type { ExhibitorWorkspace } from './kaptService';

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

export async function saveServiceListing(fields: ServiceListingFields, id?: string) {
  const data = {
    ...fields,
    title: fields.title.trim(),
    providerName: fields.providerName.trim(),
    location: fields.location.trim(),
    description: fields.description.trim(),
    updatedAt: serverTimestamp(),
  };
  if (id) {
    await updateDoc(doc(listings, id), data);
  } else {
    await setDoc(doc(listings), { ...data, createdAt: serverTimestamp() });
  }
}

export async function createServiceQuoteRequest(
  listing: ServiceListing,
  workspace: ExhibitorWorkspace,
  requesterUid: string,
  details: string,
) {
  await setDoc(doc(requests), {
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
}

export function submitServiceQuote(id: string, quote: ServiceQuote) {
  return updateDoc(doc(requests, id), {
    status: 'Quoted',
    quote: { ...quote, currency: quote.currency.trim().toUpperCase(), terms: quote.terms.trim() },
    updatedAt: serverTimestamp(),
  });
}

export function withdrawServiceQuoteRequest(id: string) {
  return updateDoc(doc(requests, id), { status: 'Withdrawn', updatedAt: serverTimestamp() });
}
