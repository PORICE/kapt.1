import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
  where,
} from 'firebase/firestore';

// Run with the Firestore emulator for demo-kapt-marketplace on port 8180.
const projectId = 'demo-kapt-marketplace';
const host = '127.0.0.1';
const port = 8180;

async function seed(path, data) {
  const root = `http://${host}:${port}/v1/projects/${projectId}/databases/(default)/documents`;
  const response = await fetch(`${root}/${path}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, { stringValue: value }])),
    }),
  });
  assert.equal(response.status, 200, await response.text());
}

test('service listings, requests, and quotes respect marketplace roles', async (t) => {
  const suffix = randomUUID();
  const uid = (name) => `${name}-${suffix}`;
  const adminUid = uid('admin');
  const exhibitorUid = uid('exhibitor');
  const providerUid = uid('provider');
  const outsiderUid = uid('outsider');
  const exhibitionId = uid('exhibition');
  const workspaceId = uid('workspace');
  const listingId = uid('listing');
  const requestId = uid('request');
  const withdrawId = uid('withdraw');

  function client(userId) {
    const app = initializeApp({ projectId }, userId);
    const db = getFirestore(app);
    connectFirestoreEmulator(db, host, port, {
      mockUserToken: { sub: userId, email: `${userId}@example.test`, email_verified: true },
    });
    t.after(async () => {
      await terminate(db);
      await deleteApp(app);
    });
    return db;
  }

  await Promise.all([
    seed(`admins/${adminUid}`, { uid: adminUid }),
    seed(`users/${providerUid}`, { role: 'partner', verificationStatus: 'verified' }),
    seed(`users/${outsiderUid}`, { role: 'partner', verificationStatus: 'verified' }),
    seed(`exhibitions/${exhibitionId}`, { status: 'Upcoming' }),
    seed(`workspaces/${workspaceId}`, {
      exhibitionId, ownerUid: exhibitorUid, licenceStatus: 'active',
      exhibitionName: 'Local Trade Expo', companyName: 'Exhibitor Company',
    }),
  ]);

  const admin = client(adminUid);
  const exhibitor = client(exhibitorUid);
  const provider = client(providerUid);
  const outsider = client(outsiderUid);
  const denied = { code: 'permission-denied' };
  const listing = {
    title: 'Hotel accommodation',
    providerName: 'Example Hotel',
    providerUid,
    category: 'accommodation',
    location: 'Nairobi, Kenya',
    description: 'Exhibitor rooms near the venue.',
    active: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const listingRef = doc(admin, 'serviceListings', listingId);
  await assert.rejects(setDoc(doc(provider, 'serviceListings', listingId), listing), denied);
  await setDoc(listingRef, listing);
  await assert.rejects(getDocFromServer(doc(exhibitor, listingRef.path)), denied);
  await updateDoc(listingRef, { active: true, updatedAt: serverTimestamp() });
  const directory = await getDocsFromServer(query(collection(exhibitor, 'serviceListings'), where('active', '==', true)));
  assert.ok(directory.docs.some((record) => record.id === listingId));
  await assert.rejects(updateDoc(listingRef, { providerUid: outsiderUid, updatedAt: serverTimestamp() }), denied);

  const request = {
    listingId,
    serviceTitle: listing.title,
    providerName: listing.providerName,
    providerUid,
    requesterUid: exhibitorUid,
    workspaceId,
    exhibitionName: 'Local Trade Expo',
    companyName: 'Exhibitor Company',
    details: 'Three rooms for our exhibition team.',
    status: 'Requested',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const requestRef = doc(exhibitor, 'serviceQuoteRequests', requestId);
  const withdrawRef = doc(exhibitor, 'serviceQuoteRequests', withdrawId);
  await assert.rejects(setDoc(doc(outsider, requestRef.path), { ...request, requesterUid: outsiderUid }), denied);
  await assert.rejects(setDoc(requestRef, { ...request, providerUid: outsiderUid }), denied);
  await setDoc(requestRef, request);
  await setDoc(withdrawRef, request);
  await assert.rejects(getDocFromServer(doc(outsider, requestRef.path)), denied);
  await assert.rejects(getDocsFromServer(collection(provider, 'serviceQuoteRequests')), denied);

  const myRequests = await getDocsFromServer(query(
    collection(exhibitor, 'serviceQuoteRequests'),
    where('requesterUid', '==', exhibitorUid),
    where('workspaceId', '==', workspaceId),
  ));
  assert.equal(myRequests.size, 2);
  const inbox = await getDocsFromServer(query(collection(provider, 'serviceQuoteRequests'), where('providerUid', '==', providerUid)));
  assert.equal(inbox.size, 2);
  const adminInbox = await getDocsFromServer(collection(admin, 'serviceQuoteRequests'));
  assert.ok(adminInbox.docs.some((record) => record.id === requestId));

  const quote = {
    status: 'Quoted',
    quote: { amount: 25600, currency: 'KES', terms: 'Three rooms for two nights.' },
    updatedAt: serverTimestamp(),
  };
  await assert.rejects(updateDoc(requestRef, quote), denied);
  await assert.rejects(updateDoc(doc(outsider, requestRef.path), quote), denied);
  await updateDoc(doc(provider, requestRef.path), quote);
  assert.deepEqual((await getDocFromServer(requestRef)).data().quote, quote.quote);
  await assert.rejects(updateDoc(doc(provider, requestRef.path), quote), denied);

  await updateDoc(withdrawRef, { status: 'Withdrawn', updatedAt: serverTimestamp() });
  await assert.rejects(updateDoc(doc(provider, withdrawRef.path), quote), denied);

  await seed(`exhibitions/${exhibitionId}`, { status: 'Archived' });
  await assert.rejects(setDoc(doc(exhibitor, 'serviceQuoteRequests', uid('archived')), request), denied);
  await seed(`exhibitions/${exhibitionId}`, { status: 'Upcoming' });

  await updateDoc(listingRef, { active: false, updatedAt: serverTimestamp() });
  await assert.rejects(setDoc(doc(exhibitor, 'serviceQuoteRequests', uid('hidden')), request), denied);
  assert.ok((await getDocFromServer(requestRef)).exists());

  await seed(`users/${providerUid}`, { role: 'partner', verificationStatus: 'rejected' });
  await assert.rejects(getDocFromServer(doc(provider, requestRef.path)), denied);
});
