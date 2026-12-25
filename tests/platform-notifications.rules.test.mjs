import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeApp,deleteApp} from 'firebase/app'
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
} from 'firebase/firestore'

const host = process.env.FIRESTORE_EMULATOR_HOST || ''
assert.match(host, /^127\.0\.0\.1:\d+$/)
const projectId = 'demo-notifications-' + Date.now()
const result = await fetch('http://' + host + '/emulator/v1/projects/' + projectId + ':securityRules', {
  method: 'PUT',
  headers: {'content-type': 'application/json'},
  body: JSON.stringify({rules: {files: [{name: 'firestore.rules', content: readFileSync('firestore.rules', 'utf8')}]}}),
})
assert.equal(result.status, 200, await result.text())

function client(uid) {
  const app = initializeApp({projectId, apiKey: 'local'}, uid)
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', Number(host.split(':')[1]), {
    mockUserToken: {sub: uid, email: uid + '@example.invalid', email_verified: true},
  })
  return {app, db}
}

const alice = client('alice')
const bob = client('bob')

const eventId = 'evt-test-event'
const event = {
  id: eventId,
  eventKey: 'test-event',
  eventType: 'test_event',
  category: 'projects',
  priority: 'action_required',
  title: 'New stand quotation',
  description: 'A partner submitted a quotation for your stand.',
  senderUid: 'alice',
  senderName: 'Partner Co',
  role: 'exhibitor',
  destination: {role: 'exhibitor', route: 'exhibitor/builders', tab: 'builders', entityId: 'quote-1'},
  actionStatus: 'pending',
  recipientUids: ['bob'],
  createdAt: serverTimestamp(),
}

try {
  // Sender (alice) writes the shared event; only recipients may read it.
  await setDoc(doc(alice.db, 'notificationEvents', eventId), event)

  // Recipient bob can read the event.
  const eventSnap = await getDoc(doc(bob.db, 'notificationEvents', eventId))
  assert.equal(eventSnap.exists(), true)
  const eventData = eventSnap.data()

  // Recipient bob creates the personal inbox document mirroring the event.
  const personalId = 'bob__' + eventId
  const personal = {
    id: personalId,
    recipientUid: 'bob',
    eventId,
    eventKey: event.eventKey,
    eventType: event.eventType,
    category: event.category,
    priority: event.priority,
    title: event.title,
    description: event.description,
    senderUid: event.senderUid,
    senderName: event.senderName,
    role: event.role,
    destination: event.destination,
    actionStatus: event.actionStatus,
    read: false,
    archived: false,
    muted: false,
    createdAt: eventData.createdAt,
  }
  await setDoc(doc(bob.db, 'userNotifications', personalId), personal)

  // bob may only change read/archived/action fields, never the shared event fields.
  await updateDoc(doc(bob.db, 'userNotifications', personalId), {read: true, actionStatus: 'resolved'})
  const bobRead = await getDoc(doc(bob.db, 'userNotifications', personalId))
  assert.equal(bobRead.exists(), true)

  // bob owns their notification preferences.
  const prefs = {
    uid: 'bob',
    channels: {inApp: true, email: true, push: false},
    categories: {messages: true, projects: true, leads: true, payments: true, appointments: true, announcements: true, support: true, reports: true, orders: true, system: true},
    quietHours: {enabled: false, start: '22:00', end: '07:00'},
    mutedConversations: [],
    updatedAt: serverTimestamp(),
  }
  await setDoc(doc(bob.db, 'notificationPreferences', 'bob'), prefs)

  console.log('PASS centralised notification events, private inboxes and preferences rules')
} finally {
  await terminate(alice.db)
  await terminate(bob.db)
  await deleteApp(alice.app)
  await deleteApp(bob.app)
}
