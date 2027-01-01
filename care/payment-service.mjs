import {FieldValue} from 'firebase-admin/firestore'

// Internal payment reconciliation and commission reversal service.
// Works only on a frozen price snapshot. Confirms each snapshot once, requires
// an authorised admin, keeps salesperson and provider commission separate and
// records every money movement in its own ledger. No payment provider is called.

const methods = ['Cash','M-Pesa','Airtel Money','Visa','Mastercard','American Express','PayPal','Bank transfer','Payment link']
const check = (ok, message) => { if (!ok) throw Error(message) }
const id = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v)
const money = v => Number.isSafeInteger(v) && v >= 0

function summary(p) {
  return {paymentId: p.paymentId, snapshotId: p.snapshotId, exhibitionId: p.exhibitionId, accountUid: p.accountUid,
    modules: p.modules, method: p.method, reference: p.reference, currency: p.currency, amountCents: p.amountCents,
    salespersonCommissionCents: p.salespersonCommissionCents, providerCommissionCents: p.providerCommissionCents,
    platformRevenueCents: p.platformRevenueCents, status: p.status, commissionState: p.commissionState,
    requestId: p.requestId}
}

async function isAdmin(tx, db, auth) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(auth.token?.admin === true || (await tx.get(db.collection('admins').doc(auth.uid))).exists, 'Admin access required')
}

// Confirm one genuine payment against its frozen snapshot. A retry with the
// same request id, method and reference returns the stored payment; any other
// attempt on the same snapshot or a reused reference is refused.
export async function reconcilePayment(db, auth, {snapshotId, requestId, method, reference, providerCommissionCents = 0} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(snapshotId) && id(requestId), 'Invalid reference')
  check(methods.includes(method), 'Invalid payment method')
  const ref = typeof reference === 'string' ? reference.trim() : ''
  check(ref.length >= 2 && ref.length <= 120, 'Invalid payment reference')
  check(money(providerCommissionCents), 'Invalid commission')
  return db.runTransaction(async tx => {
    await isAdmin(tx, db, auth)
    const snapshotRef = db.collection('priceSnapshots').doc(snapshotId)
    const snapshot = (await tx.get(snapshotRef)).data()
    check(snapshot, 'Price snapshot unavailable')
    const current = (await tx.get(db.collection('modulePayments').doc(snapshotId))).data()
    if (current) {
      const same = current.requestId === requestId && current.method === method && current.reference === ref &&
        current.salespersonCommissionCents === snapshot.price?.commissionCents && current.providerCommissionCents === providerCommissionCents
      check(same, 'Payment already reconciled')
      return summary(current)
    }
    check(snapshot.status === 'quoted', 'Price snapshot unavailable')
    const exhibition = (await tx.get(db.collection('exhibitions').doc(String(snapshot.exhibitionId)))).data()
    check(exhibition && exhibition.status !== 'Archived', 'Exhibition unavailable')
    const amounts = snapshot.price || {}
    check(snapshot.currency === 'USD' && Number.isSafeInteger(amounts.totalCents) && amounts.totalCents > 0 &&
      money(amounts.commissionCents), 'Price snapshot unavailable')
    check(amounts.commissionCents + providerCommissionCents <= amounts.totalCents, 'Invalid commission')
    const used = await tx.get(db.collection('modulePayments').where('reference', '==', ref))
    check(!used.docs.some(d => d.id !== snapshotId && d.data().method === method), 'Payment reference already used')
    const now = FieldValue.serverTimestamp()
    const payment = {paymentId: snapshotId, snapshotId, requestId, exhibitionId: snapshot.exhibitionId,
      accountUid: snapshot.accountUid, modules: snapshot.modules, method, reference: ref, currency: snapshot.currency,
      amountCents: amounts.totalCents, salespersonCommissionCents: amounts.commissionCents, providerCommissionCents,
      platformRevenueCents: amounts.totalCents - amounts.commissionCents - providerCommissionCents,
      status: 'paid', commissionState: 'confirmed', confirmedBy: auth.uid, confirmedAt: now, createdAt: now}
    tx.create(db.collection('modulePayments').doc(snapshotId), payment)
    tx.create(db.collection('moduleLedger').doc(), {paymentId: snapshotId, kind: 'payment', direction: 'credit',
      exhibitionId: snapshot.exhibitionId, currency: snapshot.currency, amountCents: payment.amountCents,
      salespersonCommissionCents: payment.salespersonCommissionCents, providerCommissionCents,
      platformRevenueCents: payment.platformRevenueCents, actor: auth.uid, createdAt: now})
    tx.update(snapshotRef, {status: 'paid', paymentId: snapshotId, paidAt: now, updatedAt: now})
    return summary(payment)
  })
}

// Reverse a confirmed commission after a refund or dispute. Paid commissions
// must be reconciled first. The reversal is recorded once, the ledger gets the
// matching debit entry, and an active entitlement is suspended when no other
// paid package remains for the account and exhibition.
export async function reverseCommission(db, auth, {snapshotId, requestId, kind = 'refund', reason} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(snapshotId) && id(requestId), 'Invalid reference')
  check(['refund', 'dispute'].includes(kind), 'Invalid reversal kind')
  const note = typeof reason === 'string' ? reason.trim() : ''
  check(note.length >= 2 && note.length <= 240, 'Invalid reversal reason')
  return db.runTransaction(async tx => {
    await isAdmin(tx, db, auth)
    const paymentRef = db.collection('modulePayments').doc(snapshotId)
    const payment = (await tx.get(paymentRef)).data()
    check(payment, 'Payment unavailable')
    if (payment.status !== 'paid') {
      const same = payment.reversal?.requestId === requestId && payment.reversal.kind === kind &&
        payment.reversal.reason === note
      check(same, 'Payment already reversed')
      return {...summary(payment), reversal: {requestId: payment.reversal.requestId, kind: payment.reversal.kind, reason: payment.reversal.reason}}
    }
    check(payment.commissionState === 'confirmed', 'Commission not reversible')
    // Read everything before the first write in the transaction.
    const others = await tx.get(db.collection('modulePayments').where('accountUid', '==', payment.accountUid))
    const otherPaid = others.docs.some(d => d.id !== snapshotId && d.data().status === 'paid' &&
      d.data().exhibitionId === payment.exhibitionId)
    const entRef = db.collection('accountEntitlements').doc(payment.accountUid + '__' + payment.exhibitionId)
    const entitlement = otherPaid ? null : (await tx.get(entRef)).data()
    const now = FieldValue.serverTimestamp()
    const commissionState = kind === 'refund' ? 'refunded' : 'reversed'
    const status = kind === 'refund' ? 'Refunded' : 'Disputed'
    const reversal = {requestId, kind, reason: note, by: auth.uid, at: now}
    tx.update(paymentRef, {status, commissionState, reversal, updatedAt: now})
    tx.create(db.collection('moduleLedger').doc(), {paymentId: snapshotId, kind: 'reversal', reversalKind: kind,
      direction: 'debit', exhibitionId: payment.exhibitionId, currency: payment.currency,
      amountCents: -payment.amountCents, salespersonCommissionCents: -payment.salespersonCommissionCents,
      providerCommissionCents: -payment.providerCommissionCents, platformRevenueCents: -payment.platformRevenueCents,
      actor: auth.uid, reason: note, createdAt: now})
    tx.update(db.collection('priceSnapshots').doc(snapshotId), {status: kind === 'refund' ? 'refunded' : 'disputed', updatedAt: now})
    if (entitlement && entitlement.status === 'active') {
      tx.update(entRef, {status: 'suspended', suspendedReason: kind === 'refund' ? 'Payment refunded' : 'Payment disputed', updatedAt: now})
    }
    return {...summary(payment), status, commissionState, reversal: {requestId, kind, reason: note}}
  })
}
