import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {createPriceSnapshot} from '../care/license-service.mjs'
import {reconcilePayment, reverseCommission} from '../care/payment-service.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'sales-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const eventRef=db.collection('exhibitions').doc('qa-'+randomUUID())
const adminUid='admin-'+randomUUID()
const adminRef=db.collection('admins').doc(adminUid)
const admin={uid:adminUid,token:{email_verified:true}}
const other={uid:'buyer-'+randomUUID(),token:{email_verified:true}}
const buyer={uid:'buyer-'+randomUUID(),token:{email_verified:true,email:'buyer@example.com'}}
const entRef=db.collection('accountEntitlements').doc(buyer.uid+'__'+eventRef.id)
const snapshots=db.collection('priceSnapshots')
const payments=db.collection('modulePayments')
const ledger=db.collection('moduleLedger')
const created=[]

async function snapshot(selection){
  const requestId='qa-'+randomUUID()
  created.push(requestId)
  return createPriceSnapshot(db,buyer,{exhibitionId:eventRef.id,modules:selection,requestId})
}

try{
  await eventRef.create({status:'Upcoming',name:'QA Sales Expo',startDate:'2030-04-10',endDate:'2030-04-12',timeZone:'UTC'})
  await adminRef.create({role:'admin'})

  // 24.01 · payment confirmation uses a frozen snapshot and an authorised admin.
  const one=await snapshot(['Prepare'])
  assert.equal(one.price.totalCents,4000)
  assert.equal(one.price.commissionCents,400)
  const payReq='qa-'+randomUUID()
  const base={snapshotId:one.snapshotId,requestId:payReq,method:'M-Pesa',reference:'MP-'+randomUUID()}
  await assert.rejects(reconcilePayment(db,other,{...base,reference:'MP-'+randomUUID()}),/Admin access required/)
  await assert.rejects(reconcilePayment(db,{...admin,token:{email_verified:false}},{...base,reference:'MP-'+randomUUID()}),/Authentication required/)
  await assert.rejects(reconcilePayment(db,admin,{...base,reference:'x'}),/Invalid payment reference/)
  await assert.rejects(reconcilePayment(db,admin,{...base,method:'Bitcoin',reference:'MP-'+randomUUID()}),/Invalid payment method/)
  await assert.rejects(reconcilePayment(db,admin,{...base,providerCommissionCents:-1,reference:'MP-'+randomUUID()}),/Invalid commission/)
  await assert.rejects(reconcilePayment(db,admin,{...base,providerCommissionCents:3601,reference:'MP-'+randomUUID()}),/Invalid commission/)
  await assert.rejects(reconcilePayment(db,admin,{...base,snapshotId:'missing-'+randomUUID(),reference:'MP-'+randomUUID()}),/Price snapshot unavailable/)

  const paid=await reconcilePayment(db,admin,base)
  assert.equal(paid.status,'paid')
  assert.equal(paid.commissionState,'confirmed')
  assert.equal(paid.amountCents,4000)
  assert.equal(paid.salespersonCommissionCents,400)
  assert.equal(paid.providerCommissionCents,0)
  assert.equal(paid.platformRevenueCents,3600)
  assert.equal(paid.reference,base.reference)
  assert.equal((await payments.doc(one.snapshotId).get()).get('confirmedBy'),adminUid)
  assert.equal((await snapshots.doc(one.snapshotId).get()).get('status'),'paid')

  // Retry returns the same payment; a second request or reused reference is refused.
  assert.deepEqual(await reconcilePayment(db,admin,base),paid)
  await assert.rejects(reconcilePayment(db,admin,{...base,requestId:'qa-'+randomUUID()}),/Payment already reconciled/)
  await assert.rejects(reconcilePayment(db,admin,{...base,method:'Cash'}),/Payment already reconciled/)
  const two=await snapshot(['Live'])
  await assert.rejects(reconcilePayment(db,admin,{snapshotId:two.snapshotId,requestId:'qa-'+randomUUID(),
    method:'M-Pesa',reference:base.reference}),/Payment reference already used/)

  // Commission table: $40 -> $4, $80 -> $8, $100 -> $10. Provider commission is separate.
  const complete=await snapshot(['Prepare','Live','Results'])
  const completePay=await reconcilePayment(db,admin,{snapshotId:complete.snapshotId,requestId:'qa-'+randomUUID(),
    method:'Visa',reference:'VI-'+randomUUID(),providerCommissionCents:250})
  assert.equal(completePay.amountCents,10000)
  assert.equal(completePay.salespersonCommissionCents,1000)
  assert.equal(completePay.providerCommissionCents,250)
  assert.equal(completePay.platformRevenueCents,8750)
  const pair=await snapshot(['Prepare','Live'])
  const pairPay=await reconcilePayment(db,admin,{snapshotId:pair.snapshotId,requestId:'qa-'+randomUUID(),
    method:'Cash',reference:'RC-'+randomUUID()})
  assert.equal(pairPay.amountCents,8000)
  assert.equal(pairPay.salespersonCommissionCents,800)
  assert.equal(pairPay.platformRevenueCents,7200)
  const entries=(await ledger.where('exhibitionId','==',eventRef.id).get()).docs.map(d=>d.data())
  assert.equal(entries.length,3)
  assert.ok(entries.every(e=>e.kind==='payment'&&e.direction==='credit'))
  const credit=entries.find(e=>e.paymentId===complete.snapshotId)
  assert.equal(credit.salespersonCommissionCents,1000)
  assert.equal(credit.providerCommissionCents,250)

  // Archived exhibition blocks reconciliation of an otherwise valid snapshot.
  const late=await snapshot(['Results'])
  await eventRef.update({status:'Archived'})
  await assert.rejects(reconcilePayment(db,admin,{snapshotId:late.snapshotId,requestId:'qa-'+randomUUID(),
    method:'Bank transfer',reference:'BT-'+randomUUID()}),/Exhibition unavailable/)
  await eventRef.update({status:'Upcoming'})

  // 24.02 · commission reversal after a refund and a dispute.
  await entRef.create({accountUid:buyer.uid,exhibitionId:eventRef.id,modules:['Prepare','Live','Results'],status:'active'})
  await assert.rejects(reverseCommission(db,other,{snapshotId:one.snapshotId,requestId:'qa-'+randomUUID(),reason:'Customer refund'}),/Admin access required/)
  await assert.rejects(reverseCommission(db,admin,{snapshotId:one.snapshotId,requestId:'qa-'+randomUUID(),reason:''}),/Invalid reversal reason/)
  await assert.rejects(reverseCommission(db,admin,{snapshotId:one.snapshotId,requestId:'qa-'+randomUUID(),kind:'chargeback',reason:'Customer refund'}),/Invalid reversal kind/)
  const revReq='qa-'+randomUUID()
  const refunded=await reverseCommission(db,admin,{snapshotId:one.snapshotId,requestId:revReq,kind:'refund',reason:'Duplicate charge'})
  assert.equal(refunded.status,'Refunded')
  assert.equal(refunded.commissionState,'refunded')
  assert.equal(refunded.reversal.kind,'refund')
  assert.equal(refunded.reversal.reason,'Duplicate charge')
  assert.equal((await snapshots.doc(one.snapshotId).get()).get('status'),'refunded')
  // The account still holds two other paid packages, so access stays active.
  assert.equal((await entRef.get()).get('status'),'active')
  // Retry is idempotent; a different request id or a second reversal is refused.
  assert.deepEqual(await reverseCommission(db,admin,{snapshotId:one.snapshotId,requestId:revReq,kind:'refund',reason:'Duplicate charge'}),refunded)
  await assert.rejects(reverseCommission(db,admin,{snapshotId:one.snapshotId,requestId:revReq,kind:'refund',reason:'Different reason'}),/Payment already reversed/)
  await assert.rejects(reverseCommission(db,admin,{snapshotId:one.snapshotId,requestId:revReq,kind:'dispute',reason:'Duplicate charge'}),/Payment already reversed/)
  await assert.rejects(reverseCommission(db,admin,{snapshotId:one.snapshotId,requestId:'qa-'+randomUUID(),kind:'refund',reason:'Again'}),/Payment already reversed/)
  await assert.rejects(reverseCommission(db,admin,{snapshotId:late.snapshotId,requestId:'qa-'+randomUUID(),reason:'Not paid'}),/Payment unavailable/)

  // A disputed $100 payment reverses the salesperson and provider commission.
  const disputed=await reverseCommission(db,admin,{snapshotId:complete.snapshotId,requestId:'qa-'+randomUUID(),kind:'dispute',reason:'Card dispute opened'})
  assert.equal(disputed.status,'Disputed')
  assert.equal(disputed.commissionState,'reversed')
  assert.equal(disputed.reversal.kind,'dispute')
  const debits=(await ledger.where('exhibitionId','==',eventRef.id).get()).docs.map(d=>d.data()).filter(e=>e.kind==='reversal')
  assert.equal(debits.length,2)
  const debit=debits.find(e=>e.paymentId===complete.snapshotId)
  assert.equal(debit.direction,'debit')
  assert.equal(debit.amountCents,-10000)
  assert.equal(debit.salespersonCommissionCents,-1000)
  assert.equal(debit.providerCommissionCents,-250)
  assert.equal(debit.platformRevenueCents,-8750)

  // Reversing the last paid package suspends the active entitlement.
  await reverseCommission(db,admin,{snapshotId:pair.snapshotId,requestId:'qa-'+randomUUID(),kind:'refund',reason:'Customer refund'})
  const suspended=await entRef.get()
  assert.equal(suspended.get('status'),'suspended')
  assert.equal(suspended.get('suspendedReason'),'Payment refunded')
  console.log('PASS 24.01 payment confirmation against frozen snapshot, admin-only access, commission split $4/$8/$10, duplicate and reference guard, ledger entries, archived exhibition')
  console.log('PASS 24.02 refund and dispute commission reversals, idempotent retry, double reversal guard, ledger debit entries and entitlement suspension on the last paid package')
}finally{
  const batch=db.batch()
  for(const doc of (await ledger.where('exhibitionId','==',eventRef.id).get()).docs)batch.delete(doc.ref)
  for(const doc of (await payments.where('accountUid','==',buyer.uid).get()).docs)batch.delete(doc.ref)
  for(const doc of (await snapshots.where('exhibitionId','==',eventRef.id).get()).docs)batch.delete(doc.ref)
  const ent=await entRef.get()
  if(ent.exists)batch.delete(entRef)
  batch.delete(adminRef)
  await batch.delete(eventRef).commit()
  await deleteApp(app)
}
