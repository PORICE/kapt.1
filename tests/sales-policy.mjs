import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
Object.assign(process.env, {
  GCLOUD_PROJECT: 'demo-sales-unit',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8188',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9198',
})
const { db, directSales } = await import('../care/index.mjs')
const { expireSales } = await import('../care/sales.mjs')
const eventId = randomUUID()
const event = db.doc('exhibitions/' + eventId)
const admin = 'finance' + eventId,
  seller = 'agent' + eventId
const email = (x) => x + '@example.invalid'
const call = (uid, op, d = {}, mfa = true) =>
  directSales.run({
    auth: {
      uid,
      token: {
        email: email(uid),
        email_verified: true,
        auth_time: Math.floor(Date.now() / 1000),
        firebase: mfa ? { sign_in_second_factor: 'phone' } : {},
      },
    },
    data: { op, eventId, key: randomUUID(), ...d },
  })
const get = async (path) => (await db.doc(path).get()).data()
await event.set({ id: eventId, name: 'Unit test', startDate: '2035-01-01', endDate: '2035-01-02' })
await db.doc('admins/' + admin).set({ active: true })
const agent = { email: email(seller), active: true, discount: 20, cashLimit: 50, target: 10, name: 'Agent' }
await assert.rejects(call(seller, 'list'), /access required/)
await assert.rejects(call(admin, 'agent', agent, false), /two-factor/)
await call(admin, 'agent', agent)
const sale = {
  key: randomUUID(),
  company: 'Test',
  stand: 'A1',
  email: email(eventId),
  phone: '123456789',
  contact: 'Buyer',
  method: 'Cash',
  currency: 'USD',
  total: 5000,
  received: 50,
  fx: 1,
}
const submit = () => call(seller, 'register', sale)
const [a, b] = await Promise.all([submit(), submit()])
assert.deepEqual(a, b)
const path = 'salesClients/' + a.id
const t = await get(path)
assert.equal(t.commission, 500)
assert.equal(t.total - t.commission, 4500)
const other = { ...sale, key: randomUUID(), email: email('another' + eventId), company: 'Other', stand: 'B2' }
await assert.rejects(call(seller, 'register', { ...sale, key: randomUUID() }), /Already registered/)
await assert.rejects(call(seller, 'register', other), /Cash limit/)
await assert.rejects(call(seller, 'register', { ...other, total: 1 }), /Pricing changed/)
await assert.rejects(call(seller, 'withdraw'), /No eligible/)
const remit = await call(seller, 'remit', { method: 'Cash handover', currency: 'USD', details: 'ref' })
await assert.rejects(call(seller, 'approve', remit))
await call(admin, 'approve', { ...remit, reference: 'received' })
await assert.rejects(call(admin, 'approve', { ...remit, reference: 'received' }))
const payout = await call(seller, 'withdraw', { method: 'Cash', details: 'test' })
await assert.rejects(call(seller, 'withdraw', { method: 'Cash', details: 'test' }), /No eligible/)
await call(admin, 'payout', { ...payout, reference: 'test' })
assert.equal((await get(path)).commissionState, 'Paid')
await assert.rejects(call(admin, 'refund', { ...a, reason: 'test' }), /payout/)
const manager = 'manager' + eventId
await call(admin, 'agent', { ...agent, email: email(manager), managerRole: true })
await call(admin, 'agent', { ...agent, manager: email(manager) })
const scope = await call(manager, 'list')
assert.equal(scope.stats.length, 1)
assert.equal(scope.sales, undefined)
assert.equal(scope.stats[0].records[0].phone, undefined)
await assert.rejects(call(manager, 'media', a))
await assert.rejects(call(manager, 'teamTarget', { agent: email(admin), target: 20 }))
await call(manager, 'teamTarget', { agent: email(seller), target: 20 })
assert.equal((await get('salesAgents/' + email(seller))).target, 20)
const { passcode } = await call(seller, 'passcode', a)
const token = (await get(path)).token
await assert.rejects(call(eventId, 'activate', { ...a, token: t.token, passcode }), /used/)
await assert.rejects(call(eventId, 'activate', { ...a, token, passcode: 'wrong' }), /temporary password/)
await call(eventId, 'activate', { ...a, token, passcode })
assert.equal(await get('salesCodes/' + a.id), undefined)
await assert.rejects(call(eventId, 'activate', { ...a, token: t.token }), /used/)
await expireSales(db, t.expires)
assert.equal((await get('workspaces/' + a.id)).licenceStatus, 'expired')
assert.equal((await get('bookingProfiles/' + a.id)).qrEnabled, false)
await event.update({ partnershipVerified: true })
await assert.rejects(call(seller, 'register', other), /Organiser-managed/)
const info = {
  name: 'Field ' + eventId,
  startDate: '2036-01-01',
  endDate: '2036-01-05',
  venue: 'Hall',
  city: 'Nairobi',
  country: 'Kenya',
}
await assert.rejects(call(seller, 'exhibition', info))
const created = await call(admin, 'exhibition', info)
assert.equal((await get('exhibitions/' + created.id)).independent, true)
await assert.rejects(call(admin, 'exhibition', info), /already exists/)
await db.terminate()
console.log(
  'PASS access, MFA gate, retry safety, price, duplicate billing, cash limits, settlement, commission, redemption, expiry and organiser coverage',
)
