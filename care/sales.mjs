import { randomUUID, randomBytes, createHash } from 'node:crypto'
import {requireSession} from './staff.mjs'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { Timestamp } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import { readTenant, tenantPrefix } from './branding.mjs'

const check = (ok, msg = 'Not authorised') => {
  if (!ok) throw new HttpsError('failed-precondition', msg)
}
const str = (v, max = 100) => {
  check(typeof v === 'string' && v.trim() && v.length <= max, 'Check required fields')
  return v.trim()
}
const optional = (v, max = 100) => (v ? str(v, max) : '')
const num = (v, max = 100) => {
  check(typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max, 'Invalid amount or percentage')
  return v
}
const addr = (x) => {
  const a = str(x, 200).toLowerCase()
  check(/^[^/\s@]+@[^/\s@]+\.[^/\s@]+$/.test(a), 'Check email')
  return a
}
const id = (x) => {
  check(typeof x === 'string' && /^[\w-]{1,128}$/.test(x), 'Invalid ID')
  return x
}
const pick = (v, choices) => {
  check(choices.includes(v), 'Invalid selection')
  return v
}
const norm = (x) =>
  String(x || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const docs = (s) => s.docs.map((x) => x.data())
const refCode = () => randomUUID().replaceAll('-', '')
const rates = { USD: 1, KES: 129, EUR: 0.92, GBP: 0.78, UGX: 3700, TZS: 2600, RWF: 1400, ZAR: 18, AED: 3.67 }
export const defaults = {
  price: 50,
  commission: 10,
  promo: 0,
  complimentary: false,
  managed: false,
  minPayout: 5,
  hours: 24,
  rates,
  methods: ['Cash', 'Bank transfer', 'Test checkout', 'Pay later'],
}
export const methods = [
  'Cash',
  'Bank transfer',
  'Pay later',
  'Test checkout',
  'M-Pesa',
  'Airtel Money',
  'Visa',
  'Mastercard',
  'American Express',
  'PayPal',
  'PesaLink',
  'Apple Pay',
  'Google Pay',
  'Payment link',
]
export const scale = (c) => (['UGX', 'RWF'].includes(c) ? 1 : 100)
const active = (t) => !['Cancelled', 'Refunded'].includes(t.status)
const expiry = (e) => Date.parse(e.endDate) + 6 * 86400000
function quote(policy, a, d) {
  const currency = pick(d.currency, Object.keys(rates)),
    fx = policy.rates[currency]
  check(fx > 0, 'Currency unavailable')
  const discount =
    d.comp && policy.complimentary ? 100 : Math.max(policy.promo, num(d.discount || 0, a.discount))
  const usd = Math.round(policy.price * (100 - discount))
  const total = Math.round((usd * fx * scale(currency)) / 100)
  check(usd === 0 || total > 0, 'Check the exchange rate')
  const rate = a.rate ?? policy.commission
  return {
    currency,
    fx,
    price: policy.price,
    discount,
    usd,
    total,
    rate,
    commission: Math.round((usd * rate) / 100),
  }
}
function policyFrom(d) {
  const p = {
    price: num(d.price, 100000),
    commission: num(d.commission),
    minPayout: num(d.minPayout, 100000),
    promo: num(d.promo),
    complimentary: !!d.complimentary,
    managed: !!d.managed,
    hours: num(d.hours, 168),
    rates: { USD: 1 },
    methods: methods.filter((m) => d.methods.includes(m)),
  }
  for (const code of Object.keys(rates)) if (code !== 'USD') p.rates[code] = num(d.rates[code], 1000000)
  check(p.hours >= 1 && p.methods.length && p.price > 0, 'Check the fee, methods and validity')
  return p
}
function conflict(rows, d, uid) {
  check(norm(d.company) && norm(d.stand), 'Enter a company and stand')
  for (const item of rows) {
    if (item.status === 'revoked' || !active(item)) continue
    check(
      !(uid && uid === item.ownerUid) &&
        (!d.email || d.email !== (item.email || item.contactEmail || '').toLowerCase()) &&
        norm(d.company) !== norm(item.company || item.companyName),
      'Already registered or covered by the organiser',
    )
    check(norm(d.stand) !== norm(item.stand || item.standNumber), 'Stand already assigned')
  }
}
function publicProfile(t, event, ownerUid) {
  const dates = []
  for (
    let ms = Date.parse(event.startDate);
    ms <= Date.parse(event.endDate) && dates.length < 60;
    ms += 86400000
  )
    dates.push(new Date(ms).toISOString().slice(0, 10))
  return {
    id: t.id,
    workspaceId: t.id,
    exhibitionId: event.id,
    exhibitionName: event.name,
    organiserUid: 'kapt-direct',
    ownerUid,
    companyName: t.company,
    standNumber: t.stand,
    tagline: 'Meet ' + t.company,
    createdAt: Timestamp.now(),
    ...(t.brochure ? { brochure: t.brochure } : {}),
    meetingLocation: [t.hall, t.stand].filter(Boolean).join(' · '),
    durationMinutes: 30,
    bufferMinutes: 15,
    maxDailyBookings: 12,
    availableDates: dates,
    timeSlots: ['09:30', '10:15', '11:00', '11:45', '13:30', '14:15', '15:00', '15:45'],
    representatives: [t.company],
    bookingEnabled: false,
    qrEnabled: false,
    cancellationPolicy: 'Contact the exhibitor to reschedule.',
    updatedAt: Timestamp.now(),
  }
}
export function salesService(db) {
  const col = (name) => db.collection('sales' + name)
  const local = () =>
    process.env.GCLOUD_PROJECT === 'demo-kapt-local' &&
    process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:8188' &&
    !!process.env.FIREBASE_AUTH_EMULATOR_HOST
  return onCall({ maxInstances: 5 }, async (req) => {
    const d = req.data,
      op = d.op,
      now = Date.now()
    const sandbox = local()
    if (op === 'previewLogin') {
      check(sandbox)
      const t = (await col('Clients').doc(id(d.id)).get()).data()
      check(
        t &&
          t.token &&
          t.token === d.token &&
          now < t.validUntil &&
          now < t.expires &&
          t.paid &&
          !t.activated,
        'Link expired or used',
      )
      // This account exists only in the local Authentication emulator.
      const email = refCode() + '@sales.example.invalid',
        password = refCode()
      const u = await getAuth().createUser({ email, password, emailVerified: true, displayName: t.contact })
      await col('Preview').doc(u.uid).set({ email: t.email, sale: t.id, token: t.token })
      return { email, password }
    }
    check(req.auth?.token.email_verified, 'Verify your email to continue')
    const uid = req.auth.uid,
      email = addr(req.auth.token.email)
    if(op!=='activate')await requireSession(db,req.auth,'sales')
    const admin = email === 'bensonporice@gmail.com' || (await db.doc('admins/' + uid).get()).exists
    const agentRef = col('Agents').doc(email)
    const mutation = !['list', 'check', 'media', 'map'].includes(op)
    let owner = ''
    if (['check', 'register', 'collect'].includes(op) && d.email) {
      try {
        owner = (await getAuth().getUserByEmail(addr(d.email))).uid
      } catch (e) {
        if (e.code !== 'auth/user-not-found') throw e
      }
    }
    const tenant = await readTenant(db)
    return db.runTransaction(async (tx) => {
      const get = async (ref) => (await tx.get(ref)).data()
      const read = async (query) => docs(await tx.get(query))
      const a = await get(agentRef)
      const clients = col('Clients'),
        team = col('Agents'),
        money = col('Settlement'),
        policies = col('Policies')
      const signal = () => tx.set(col('Signals').doc('updates'), { at: now, version: refCode() })
      const log = (target, details = {}) => {
        tx.create(col('Audit').doc(), { actor: uid, email, at: now, op, target, ...details })
        signal()
      }
      if (op === 'activate') {
        const ref = clients.doc(id(d.id)),
          t = await get(ref)
        const proof = sandbox ? await get(col('Preview').doc(uid)) : null
        check(
          t &&
            t.paid &&
            !t.activated &&
            t.token &&
            d.token === t.token &&
            now < t.validUntil &&
            now < t.expires,
          'Activation link expired or used',
        )
        check(
          email === t.email ||
            (!t.email && !sandbox && !admin && !a) ||
            (proof?.sale === t.id && proof.token === t.token),
          'Sign in using the registered email',
        )
        if (t.requiresCode) {
          const secret = await get(col('Codes').doc(t.id))
          check(
            secret && secret.digest === createHash('sha256').update(str(d.passcode, 64)).digest('hex'),
            'Check the temporary password',
          )
        }
        const user = db.doc('users/' + uid),
          profile = await get(user)
        check(!profile || profile.role === 'exhibitor', 'An exhibitor account is required')
        const e = await get(db.doc('exhibitions/' + t.eventId))
        check(
          e &&
            !(await read(db.collection('workspaces').where('ownerUid', '==', uid))).some(
              (w) => w.exhibitionId === e.id,
            ),
          'Workspace already exists',
        )
        const stamp = Timestamp.now()
        if (!profile)
          tx.create(user, {
            uid,
            role: 'exhibitor',
            displayName: t.contact,
            organisationName: t.company,
            verificationStatus: 'pending',
            createdAt: stamp,
            updatedAt: stamp,
          })
        tx.create(db.doc('workspaces/' + t.id), {
          id: t.id,
          exhibitionId: e.id,
          exhibitionName: e.name,
          ownerUid: uid,
          organiserUid: 'kapt-direct',
          companyName: t.company,
          standNumber: t.stand,
          licenceStatus: 'active',
          accessSource: 'direct_request',
          readinessPercent: 0,
          createdAt: stamp,
          updatedAt: stamp,
        })
        const pub = publicProfile(t, e, uid)
        tx.set(db.doc('bookingProfiles/' + t.id), pub)
        tx.set(db.doc('engagementStats/' + t.id), {
          id: t.id,
          workspaceId: t.id,
          exhibitionId: e.id,
          organiserUid: 'kapt-direct',
          ownerUid: uid,
          companyName: t.company,
          standNumber: t.stand,
          interactionsCount: 0,
          uniqueVisitorsCount: 0,
          appointmentsCount: 0,
          qrScansCount: 0,
          updatedAt: stamp,
        })
        if (t.requiresCode) tx.delete(col('Codes').doc(t.id))
        tx.update(ref, {
          activated: now,
          ownerUid: uid,
          token: '',
          email: t.email || email,
          requiresCode: false,
        })
        log(t.id)
        return { id: t.id }
      }
      check(admin || a?.active, 'Sales access required')
      if (!admin && a.managerRole) {
        if (op === 'teamTarget') {
          const target = team.doc(addr(d.agent)),
            person = await get(target)
          check(
            person && person.manager === email && !person.managerRole && person.active,
            'Agent outside your team',
          )
          const goal = num(d.target, 10000)
          check(Number.isInteger(goal), 'Enter a whole number')
          tx.update(target, { target: goal })
          log(person.email, { goal })
          return { id: person.email }
        }
        check(op === 'list', 'Only an admin can change sales permissions')
        const teamRows = await read(team.where('manager', '==', email))
        const managed = teamRows.filter((x) => !x.managerRole)
        const stats = []
        for (const person of managed) {
          const records = await read(
            clients
              .where('seller', '==', person.email)
              .select('created', 'paid', 'usd', 'activated', 'status', 'event'),
          )
          stats.push({
            name: person.name,
            email: person.email,
            target: person.target,
            active: person.active,
            team: person.team,
            records,
          })
        }
        return { manager: true, me: a, sandbox, stats }
      }
      const adminOnly = [
        'plan',
        'exhibition',
        'agent',
        'settings',
        'approve',
        'refund',
        'transfer',
        'verify',
        'payout',
        'dispute',
      ]
      if (adminOnly.includes(op)) check(admin)
      if (mutation && !sandbox)
        check(
          req.auth.token.firebase?.sign_in_second_factor && now - req.auth.token.auth_time * 1000 < 600000,
          'Recent two-factor authentication required',
        )
      const eventId = admin ? d.eventId : a.eventId
      const event = eventId ? await get(db.doc('exhibitions/' + id(eventId))) : null
      const policy =
        (await get(policies.doc(eventId || 'default'))) || (await get(policies.doc('default'))) || defaults
      if (op === 'map') {
        check(event)
        return (await get(col('Plans').doc(eventId))) || { image: '', pins: [], version: '' }
      }
      if (op === 'list') {
        const assigned = await read(admin ? clients : clients.where('agent', '==', email))
        const sales = admin
          ? assigned
          : [
              ...assigned,
              ...(await read(clients.where('seller', '==', email)))
                .filter((t) => t.agent !== email)
                .map(
                  ({
                    id,
                    seller,
                    eventId,
                    event,
                    paid,
                    method,
                    status,
                    currency,
                    total,
                    commission,
                    commissionState,
                    created,
                    paidAt,
                    usd,
                    remitted,
                    remittance,
                    payout,
                  }) => ({
                    id,
                    seller,
                    eventId,
                    event,
                    paid,
                    method,
                    status,
                    currency,
                    total,
                    commission,
                    commissionState,
                    created,
                    paidAt: paidAt || 0,
                    usd,
                    remitted: remitted || 0,
                    remittance: remittance || '',
                    payout: payout || '',
                  }),
                ),
            ]
        const settlements = await read(admin ? money : money.where('agent', '==', email))
        const events = admin ? await read(db.collection('exhibitions')) : event ? [event] : []
        const draft = admin || !event ? null : (await get(col('Drafts').doc(uid + '_' + event.id))) || null
        const leaderboard = []
        if (!admin && event) {
          const competitors = await read(team.where('eventId', '==', eventId))
          const scores = await read(clients.where('eventId', '==', eventId).select('paid', 'seller', 'usd'))
          for (const member of competitors.filter((m) => m.active && !m.managerRole)) {
            const count = scores.filter((s) => s.seller === member.email && s.paid && s.usd > 0).length
            leaderboard.push({ name: member.name, count })
          }
          leaderboard.sort((a, b) => b.count - a.count)
        }
        return {
          admin,
          sandbox,
          me: a || null,
          events,
          policy,
          methods,
          sales,
          settlements,
          draft,
          leaderboard,
          planVersion: event ? (await get(col('PlanVersions').doc(eventId)))?.version || '' : '',
          team: admin ? await read(team) : [],
          coverage: event ? await read(col('Coverage').where('eventId', '==', event.id)) : [],
          audit: admin ? await read(col('Audit').orderBy('at', 'desc').limit(100)) : [],
        }
      }
      if (op === 'media') {
        const t = await get(clients.doc(id(d.id)))
        check(t && (admin || t.agent === email))
        return (await get(col('Media').doc(t.id))) || {}
      }
      if (op === 'agent') {
        const key = addr(d.email)
        check(
          key !== email && (await get(db.doc('exhibitions/' + id(d.eventId)))),
          'Choose an exhibition and a separate work email',
        )
        const record = {
          email: key,
          name: str(d.name),
          eventId: d.eventId,
          hall: optional(d.hall),
          team: optional(d.team),
          manager: d.manager ? addr(d.manager) : '',
          managerRole: !!d.managerRole,
          active: !!d.active,
          rate: d.rate == null ? null : num(d.rate),
          discount: num(d.discount),
          cashLimit: num(d.cashLimit, 100000),
          target: num(d.target, 10000),
        }
        tx.set(team.doc(key), record)
        log(key)
        return {}
      }
      if (op === 'settings') {
        const p = policyFrom(d)
        if (!sandbox)
          check(
            !p.methods.some((m) => !['Cash', 'Bank transfer', 'Pay later'].includes(m)),
            'Connect a payment provider first',
          )
        tx.set(policies.doc(eventId || 'default'), p)
        log(eventId || 'default')
        return {}
      }
      const rows = await read(admin ? clients : clients.where('seller', '==', email))
      const own = rows.filter((x) => x.seller === email)
      const key = () => id(d.key)
      const request = col('Requests').doc(uid + '_' + key())
      const prior = await get(request)
      if (prior) return prior
      function finish(target, details = {}) {
        const result = { id: target }
        tx.create(request, result)
        log(target, details)
        return result
      }
      if (op === 'exhibition') {
        const ref = db.collection('exhibitions').doc('direct-' + refCode())
        const startDate = str(d.startDate),
          endDate = str(d.endDate)
        check(
          [startDate, endDate].every(
            (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)),
          ) &&
            startDate <= endDate &&
            expiry({ endDate }) > now,
          'Check exhibition dates',
        )
        const name = str(d.name)
        check(
          !(await read(db.collection('exhibitions').where('startDate', '==', startDate))).some(
            (x) => norm(x.name) === norm(name),
          ),
          'Exhibition already exists',
        )
        tx.create(ref, {
          id: ref.id,
          name,
          venue: str(d.venue),
          city: str(d.city),
          country: str(d.country),
          startDate,
          endDate,
          industry: optional(d.industry),
          organiserName: tenant.name,
          organiserUid: 'kapt-direct',
          independent: true,
          partnershipVerified: false,
          status: 'Live',
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        })
        return finish(ref.id)
      }
      if (op === 'plan') {
        check(
          event && Array.isArray(d.pins) && d.pins.length <= 1000,
          'Select an exhibition and up to 1,000 stands',
        )
        const ref = col('Plans').doc(eventId),
          previous = await get(ref)
        check((previous?.version || '') === d.version, 'Floor plan changed. Reload before saving.')
        const image = str(d.image, 700000)
        check(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image), 'Choose a smaller image')
        const pins = d.pins.map((p) => ({ stand: str(p.stand, 32), x: num(p.x), y: num(p.y) }))
        check(
          pins.every((p) => norm(p.stand)) && new Set(pins.map((p) => norm(p.stand))).size === pins.length,
          'Use a unique stand number',
        )
        const version = refCode()
        tx.set(ref, { image, pins, version })
        tx.set(col('PlanVersions').doc(eventId), { version })
        return finish(eventId, { stands: pins.length })
      }
      if (op === 'remit' || op === 'withdraw') {
        check(!admin)
        const remit = op === 'remit'
        const eligible = own.filter((s) =>
          remit
            ? s.currency === d.currency && s.method === 'Cash' && !s.remittance && !s.remitted
            : s.commissionState === 'Available' && !s.payout && s.commission > 0,
        )
        const amount = eligible.reduce((v, t) => v + (remit ? t.total : t.commission), 0)
        check(
          amount > 0 && (remit || amount >= policy.minPayout * 100),
          'No eligible balance or below minimum',
        )
        const ref = money.doc()
        const method = pick(
          d.method,
          remit
            ? ['Cash handover', 'M-Pesa deposit', 'Bank deposit', 'Bank transfer']
            : ['M-Pesa', 'Bank transfer', 'PayPal', 'Airtel Money', 'Cash'],
        )
        tx.create(ref, {
          id: ref.id,
          agent: email,
          op,
          method,
          currency: remit ? d.currency : 'USD',
          amount,
          details: str(d.details, 180),
          created: now,
          status: 'Pending',
          items: eligible.map((x) => x.id),
        })
        for (const item of eligible)
          tx.update(
            clients.doc(item.id),
            remit ? { remittance: ref.id } : { payout: ref.id, commissionState: 'Processing' },
          )
        return finish(ref.id, { amount })
      }
      if (op === 'approve' || op === 'payout') {
        const ref = money.doc(id(d.id)),
          entry = await get(ref)
        check(
          entry &&
            entry.agent !== email &&
            entry.status === 'Pending' &&
            (op === 'approve') === (entry.op === 'remit'),
        )
        const matched = rows.filter((x) => entry.items.includes(x.id))
        check(
          matched.length === entry.items.length &&
            matched.every((x) =>
              op === 'approve'
                ? x.remittance === entry.id
                : x.payout === entry.id && x.commissionState === 'Processing',
            ),
          'Review reversed or missing records',
        )
        tx.update(ref, { status: 'Confirmed', reviewed: now, reviewer: uid, reference: str(d.reference) })
        for (const t of matched)
          tx.update(
            clients.doc(t.id),
            op === 'approve'
              ? { remitted: now, commissionState: active(t) && t.paid ? 'Available' : 'Reversed' }
              : { commissionState: 'Paid' },
          )
        return finish(entry.id, { amount: entry.amount })
      }
      const standRef = (stand) => col('Coverage').doc(eventId + '_' + encodeURIComponent(norm(stand)))
      if (op === 'draft') {
        check(!admin && event && d.eventId === event.id)
        if (await get(col('Requests').doc(uid + '_' + id(d.submission)))) return {}
        const ref = col('Drafts').doc(uid + '_' + event.id)
        const saved = await get(ref)
        check(!saved || saved.updated <= d.updated, 'Newer draft on another device')
        const fields = [
          'company',
          'phone',
          'email',
          'contact',
          'stand',
          'hall',
          'notes',
          'industry',
          'country',
        ]
        const values = Object.fromEntries(
          fields.map((k) => [k, optional(d.fields[k]?.trim(), k === 'notes' ? 1000 : 150)]),
        )
        if (values.company && values.stand) {
          conflict(
            [
              ...(await read(clients.where('eventId', '==', eventId))),
              ...(await read(db.collection('workspaces').where('exhibitionId', '==', eventId))),
              ...(await read(db.collection('invitations').where('exhibitionId', '==', eventId))),
            ],
            values,
            '',
          )
        }
        tx.set(ref, { values, updated: num(d.updated, now + 86400000), agent: email })
        return { id: ref.id }
      }
      if (op === 'coverage') {
        check(!admin && event && norm(d.stand))
        const ref = standRef(d.stand),
          old = await get(ref)
        check(!old?.sale, 'Already registered')
        tx.set(ref, {
          eventId,
          stand: str(d.stand, 32),
          agent: a.name,
          status: pick(d.status, [
            'Not approached',
            'Approached',
            'Interested',
            'Declined',
            'Follow-up requested',
          ]),
          at: now,
        })
        return finish(ref.id)
      }
      const fresh = ['check', 'register'].includes(op)
      const ref = fresh ? clients.doc('sale-' + refCode()) : clients.doc(id(d.id))
      let t = fresh ? null : await get(ref)
      if (!fresh) check(t && (admin || t.agent === email))
      if (op === 'requestTransfer') {
        check(!admin && !t.transferRequest, 'Transfer already requested')
        tx.update(ref, { transferRequest: str(d.reason, 300) })
        return finish(t.id)
      }
      if (op === 'edit') {
        if (d.stand && d.stand !== t.stand) {
          const stand = str(d.stand, 32)
          check(
            norm(stand) && !t.activated && t.eventId === (admin ? t.eventId : eventId),
            'Only unactivated stands can be edited',
          )
          const target = col('Coverage').doc(t.eventId + '_' + encodeURIComponent(norm(stand)))
          const previous = col('Coverage').doc(t.eventId + '_' + encodeURIComponent(norm(t.stand)))
          const occupied = await get(target)
          const others = [
            ...(await read(db.collection('workspaces').where('exhibitionId', '==', t.eventId))),
            ...(await read(db.collection('invitations').where('exhibitionId', '==', t.eventId))),
          ]
          check(
            (!occupied?.sale || occupied.sale === t.id) &&
              !others.some((x) => x.status !== 'revoked' && norm(x.standNumber || x.stand) === norm(stand)),
            'Stand already assigned',
          )
          const prior = await get(previous)
          check(prior?.sale === t.id)
          if (previous.id !== target.id) tx.delete(previous)
          tx.set(target, { ...prior, stand, at: now })
          tx.update(ref, { stand })
          if (t.paid)
            tx.update(db.doc('bookingProfiles/' + t.id), {
              standNumber: stand,
              meetingLocation: [t.hall, stand].filter(Boolean).join(' · '),
            })
        }
        tx.update(ref, {
          notes: optional(d.notes, 1000),
          follow: optional(d.follow),
          phone: str(d.phone, 40),
          contact: str(d.contact),
        })
        return finish(t.id)
      }
      if (op === 'transfer') {
        const target = await get(team.doc(addr(d.agent)))
        check(
          target?.active && !target.managerRole && target.eventId === t.eventId,
          'Agent must be assigned to this event',
        )
        tx.update(ref, {
          agent: target.email,
          transferRequest: '',
          ...(t.status === 'Unpaid' ? { seller: target.email } : {}),
        })
        tx.update(col('Coverage').doc(t.eventId + '_' + encodeURIComponent(norm(t.stand))), {
          agent: target.email,
        })
        return finish(t.id, { to: target.email })
      }
      if (op === 'refund' || op === 'dispute') {
        check(t.paid && !t.payout, 'Reconcile existing payout first')
        tx.update(ref, {
          paid: false,
          status: op === 'refund' ? 'Refunded' : 'Disputed',
          commissionState: 'Reversed',
          token: '',
          reason: str(d.reason),
        })
        if (t.activated) tx.update(db.doc('workspaces/' + t.id), { licenceStatus: 'expired' })
        tx.update(db.doc('bookingProfiles/' + t.id), { bookingEnabled: false, qrEnabled: false })
        return finish(t.id, { usd: t.usd })
      }
      if (op === 'passcode') {
        check(t.paid && !t.activated && t.validUntil > now && t.expires > now)
        const passcode = randomBytes(12).toString('base64url')
        tx.set(col('Codes').doc(t.id), { digest: createHash('sha256').update(passcode).digest('hex') })
        tx.update(ref, { requiresCode: true, token: refCode() })
        log(t.id)
        return { passcode }
      }
      if (op === 'rotate') {
        tx.delete(col('Codes').doc(t.id))
        check(t.paid && !t.activated && t.expires > now)
        tx.update(ref, { token: refCode(), requiresCode: false, validUntil: now + policy.hours * 3600000 })
        return finish(t.id)
      }
      check(['check', 'register', 'collect', 'verify'].includes(op))
      check(
        (!t || admin || t.seller === email) &&
          event &&
          (!admin || op === 'verify') &&
          (!t || (t.eventId === eventId && t.status === (admin ? 'Awaiting verification' : 'Unpaid'))),
        'Select the assigned exhibition or check payment status',
      )
      check(
        !policy.managed && !event.partnershipVerified && expiry(event) > now,
        'Organiser-managed or expired exhibition',
      )
      if (fresh) {
        t = {
          id: ref.id,
          company: str(d.company, 120),
          contact: str(d.contact),
          phone: str(d.phone, 40),
          email: d.email ? addr(d.email) : '',
          brochure: optional(d.brochure, 500),
          industry: optional(d.industry),
          country: optional(d.country),
          notes: optional(d.notes, 1000),
          eventId,
          event: event.name,
          hall: a.hall || optional(d.hall),
          stand: str(d.stand, 32),
          agent: email,
          seller: email,
          created: now,
          expires: expiry(event),
          closeAt: expiry(event),
          accessClosed: false,
          activated: 0,
          follow: '',
          package: 'Exhibitor participation',
          sandbox,
        }
      }
      if (t.brochure)
        check(
          /^https:\/\/[^\s/@]+\.[^\s/@]+(?:\/[^\s]*)?$/.test(t.brochure),
          'Use a public HTTPS brochure link',
        )
      const eventRows = async (path) => read(db.collection(path).where('exhibitionId', '==', eventId))
      conflict(
        [
          ...(await read(clients.where('eventId', '==', eventId))).filter((x) => x.id !== t.id),
          ...(await eventRows('workspaces')),
          ...(await eventRows('invitations')),
        ],
        t,
        owner,
      )
      if (op === 'check') return { quote: quote(policy, a, d) }
      if (op !== 'verify') {
        const amounts = quote(policy, a, d)
        check(amounts.total === d.total && amounts.fx === d.fx, 'Pricing changed, review the amount again')
        Object.assign(t, amounts, {
          method: amounts.total ? pick(d.method, policy.methods) : 'Complimentary',
        })
        if (t.method === 'Cash') {
          const received = Math.round(num(d.received, 1000000000) * scale(t.currency))
          check(a.cashLimit > 0 && received >= t.total, 'Cash not allowed or amount too low')
          const outstanding = own
            .filter((s) => s.method === 'Cash' && !s.remitted)
            .reduce((v, s) => v + s.usd, 0)
          check(outstanding + t.usd <= a.cashLimit * 100, 'Cash limit reached. Remit outstanding funds.')
          Object.assign(t, { received, change: received - t.total })
        } else if (t.method === 'Bank transfer') t.bankReference = str(d.reference)
        else
          check(
            ['Pay later', 'Complimentary'].includes(t.method) || sandbox,
            'Hosted checkout is unavailable',
          )
      } else t.verification = str(d.reference)
      t.status =
        t.method === 'Pay later'
          ? 'Unpaid'
          : t.method === 'Bank transfer' && !admin
            ? 'Awaiting verification'
            : 'Paid'
      t.paid = t.status === 'Paid'
      t.commissionState = !t.paid
        ? 'Pending'
        : t.method === 'Cash'
          ? 'Awaiting cash reconciliation'
          : 'Available'
      if (t.paid) {
        t.paidAt = now
        t.token = refCode()
        t.validUntil = now + policy.hours * 3600000
        t.receipt = tenantPrefix(tenant) + '-' + refCode().slice(0, 16).toUpperCase()
        tx.create(col('Ledger').doc(t.receipt), {
          sale: t.id,
          agent: t.seller,
          at: now,
          method: t.method,
          usd: t.usd,
          currency: t.currency,
          amount: t.total,
          commission: t.commission,
          sandbox,
        })
        tx.set(db.doc('bookingProfiles/' + t.id), publicProfile(t, event, 'pending-' + t.id))
        if (t.email && process.env.SALES_ORIGIN && !sandbox)
          tx.create(db.collection('careMail').doc(), {
            to: [t.email],
            message: {
              subject: tenant.name + ' receipt ' + t.receipt,
              text:
                t.event +
                ' · ' +
                t.company +
                ' · ' +
                t.currency +
                ' ' +
                t.total / scale(t.currency) +
                ' · ' +
                process.env.SALES_ORIGIN +
                '/#sales/activate/' +
                t.id +
                '/' +
                t.token,
            },
          })
      }
      if (fresh && (d.logo || d.photo)) {
        const picture = (v) => {
          if (!v) return ''
          check(
            typeof v === 'string' &&
              v.length <= 125000 &&
              /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(v),
            'Invalid photo',
          )
          return v
        }
        tx.create(col('Media').doc(t.id), { logo: picture(d.logo), photo: picture(d.photo) })
        t.hasMedia = true
      }
      if (fresh) tx.delete(col('Drafts').doc(uid + '_' + event.id))
      tx.set(ref, t)
      tx.set(standRef(t.stand), {
        eventId,
        stand: t.stand,
        agent: t.agent,
        status: t.paid ? 'Paid' : 'Awaiting payment',
        sale: t.id,
        at: now,
      })
      return finish(t.id, { status: t.status, amount: t.total, currency: t.currency })
    })
  })
}

// Preserve invoices, reporting history and the account across exhibitions.
export async function expireSales(db, now = Date.now()) {
  const due = await db.collection('salesClients').where('closeAt', '<=', now).limit(100).get()
  for (const sale of due.docs) {
    await db.runTransaction(async (tx) => {
      const t = (await tx.get(sale.ref)).data()
      if (!t || t.accessClosed || t.expires > now) return
      tx.update(sale.ref, { accessClosed: true, closeAt: Number.MAX_SAFE_INTEGER, token: '' })
      if (t.activated)
        tx.update(db.doc('workspaces/' + t.id), { licenceStatus: 'expired', updatedAt: Timestamp.now() })
      if (t.paid) tx.update(db.doc('bookingProfiles/' + t.id), { bookingEnabled: false, qrEnabled: false })
      tx.create(db.collection('salesAudit').doc(), {
        op: 'expire',
        target: t.id,
        at: now,
        actor: 'system',
        email: 'system',
      })
    })
  }
}
