import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
} from 'firebase/firestore';

// Run with the Firestore emulator for demo-kapt-marketplace on port 8180.
const projectId = 'demo-kapt-marketplace';
const host = '127.0.0.1';
const port = 8180;

const PUBLISHED_VERSION = '2026-12-13';
const NEXT_VERSION = '2027-01-01';

function toFieldValue(value) {
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return { integerValue: value };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  throw new Error(`Unsupported seed value: ${String(value)}`);
}

/** Write a document bypassing rules (emulator owner token). */
async function seed(path, data) {
  const root = `http://${host}:${port}/v1/projects/${projectId}/databases/(default)/documents`;
  const response = await fetch(`${root}/${path}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, toFieldValue(value)])
      ),
    }),
  });
  assert.equal(response.status, 200, await response.text());
}

function legalDocument(id, version) {
  return {
    id,
    title: id === 'terms' ? 'Terms of Service' : 'Privacy Policy',
    version,
    effectiveDate: version,
    summary: 'Published summary.',
    sections: [{ heading: '1. Scope', paragraphs: ['Test copy.'] }],
    publishedAt: serverTimestamp(),
  };
}

function userProfile(uid, termsVersion = PUBLISHED_VERSION, privacyVersion = PUBLISHED_VERSION) {
  return {
    uid,
    displayName: 'Test User',
    role: 'exhibitor',
    organisationName: 'Acme Ltd',
    verificationStatus: 'verified',
    termsVersion,
    termsAcceptedAt: serverTimestamp(),
    privacyVersion,
    privacyAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

test('legal acceptance is verified against the published version on the server', async (t) => {
  const suffix = randomUUID();
  const uid = (name) => `${name}-${suffix}`;
  const adminUid = uid('admin');
  const userUid = uid('user');
  const otherUid = uid('other');

  function client(userId, email) {
    const app = initializeApp({ projectId }, userId);
    const db = getFirestore(app);
    connectFirestoreEmulator(db, host, port, {
      mockUserToken: { sub: userId, email: email ?? `${userId}@example.test`, email_verified: true },
    });
    t.after(async () => {
      await terminate(db);
      await deleteApp(app);
    });
    return db;
  }

  const admin = client(adminUid, 'bensonporice@gmail.com');
  const user = client(userUid);
  const other = client(otherUid);
  const denied = { code: 'permission-denied' };

  async function step(name, fn) {
    try {
      await fn();
      console.log(`  ok   ${name}`);
    } catch (err) {
      console.log(`  FAIL ${name} -> ${String(err?.message).split('\n').slice(0, 4).join(' | ')}`);
      throw err;
    }
  }

  // An admin publishes the current legal documents.
  await step('admin publishes legal documents', async () => {
    await setDoc(doc(admin, 'legalDocuments', 'terms'), legalDocument('terms', PUBLISHED_VERSION));
    await setDoc(doc(admin, 'legalDocuments', 'privacy'), legalDocument('privacy', PUBLISHED_VERSION));
  });

  // A normal account cannot publish a legal document.
  await step('user cannot publish a legal document', async () => {
    await assert.rejects(
      setDoc(doc(user, 'legalDocuments', 'terms'), legalDocument('terms', '2020-01-01')),
      denied
    );
  });

  // Creating an account without recording the acceptance is rejected.
  await step('account without acceptance is rejected', async () => {
    await assert.rejects(
      setDoc(doc(user, 'users', uid('no-acceptance')), {
        uid: uid('no-acceptance'),
        displayName: 'Test User',
        role: 'exhibitor',
        organisationName: 'Acme Ltd',
        verificationStatus: 'verified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      denied
    );
  });

  // Accepting a version that is not the published one is rejected.
  await step('account with unpublished version is rejected', async () => {
    await assert.rejects(
      setDoc(doc(user, 'users', uid('stale')), userProfile(uid('stale'), '2020-01-01')),
      denied
    );
  });

  // Accepting the published version is accepted.
  await step('account with published version is accepted', async () => {
    await setDoc(doc(user, 'users', userUid), userProfile(userUid));
    const stored = await getDocFromServer(doc(user, 'users', userUid));
    assert.equal(stored.data().termsVersion, PUBLISHED_VERSION);
  });

  // The acceptance fields cannot be changed to an unpublished version.
  await step('acceptance cannot be changed to an unpublished version', async () => {
    await assert.rejects(
      updateDoc(doc(user, 'users', userUid), {
        termsVersion: '2020-01-01',
        termsAcceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      denied
    );
  });

  // Ordinary profile edits still work.
  await step('ordinary profile edit still works', async () => {
    await updateDoc(doc(user, 'users', userUid), {
      displayName: 'Renamed User',
      updatedAt: serverTimestamp(),
    });
    assert.equal((await getDocFromServer(doc(user, 'users', userUid))).data().displayName, 'Renamed User');
  });

  // Another account cannot change this account's acceptance.
  await step('another account cannot change the acceptance', async () => {
    await assert.rejects(
      updateDoc(doc(other, 'users', userUid), {
        termsVersion: PUBLISHED_VERSION,
        termsAcceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      denied
    );
  });

  // Re-accepting the published version is accepted.
  await step('re-accepting the published version is accepted', async () => {
    await updateDoc(doc(user, 'users', userUid), {
      termsVersion: PUBLISHED_VERSION,
      termsAcceptedAt: serverTimestamp(),
      privacyVersion: PUBLISHED_VERSION,
      privacyAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // When a new version is published, the superseded version is refused.
  await step('admin publishes a new version', async () => {
    await setDoc(doc(admin, 'legalDocuments', 'terms'), legalDocument('terms', NEXT_VERSION), { merge: true });
  });

  await step('re-accepting a superseded version is refused', async () => {
    await assert.rejects(
      updateDoc(doc(user, 'users', userUid), {
        termsVersion: PUBLISHED_VERSION,
        termsAcceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      denied
    );
  });

  // A partial re-acceptance is refused: both documents are accepted together,
  // so both acceptance timestamps must be recorded again.
  await step('partial re-acceptance is refused', async () => {
    await assert.rejects(
      updateDoc(doc(user, 'users', userUid), {
        termsVersion: NEXT_VERSION,
        termsAcceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      denied
    );
  });

  await step('re-accepting the new version is accepted', async () => {
    await updateDoc(doc(user, 'users', userUid), {
      termsVersion: NEXT_VERSION,
      termsAcceptedAt: serverTimestamp(),
      privacyVersion: PUBLISHED_VERSION,
      privacyAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    assert.equal((await getDocFromServer(doc(user, 'users', userUid))).data().termsVersion, NEXT_VERSION);
  });

  // A published document cannot be edited by a normal account.
  await step('normal accounts cannot republish legal documents', async () => {
    await assert.rejects(
      setDoc(doc(user, 'legalDocuments', 'privacy'), legalDocument('privacy', '2020-01-01'), { merge: true }),
      denied
    );
  });
});
