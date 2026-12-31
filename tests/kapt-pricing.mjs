import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {createPriceSnapshot} from '../care/license-service.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'pricing-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const event=db.collection('exhibitions').doc('qa-'+randomUUID())
const buyer={uid:'buyer-'+randomUUID(),token:{email_verified:true}}
const other={uid:'buyer-'+randomUUID(),token:{email_verified:true}}
const snapshots=db.collection('priceSnapshots')
const used=[]

try{
  await event.create({status:'Upcoming',name:'QA Pricing Expo'})
  // 09.03 · official retail table: one $40, two $80, three $100 with 10% commission.
  const cases=[[['Prepare'],4000,400],[['Live'],4000,400],[['Results'],4000,400],[['Prepare','Live'],8000,800],
    [['Prepare','Results'],8000,800],[['Live','Results'],8000,800],[['Prepare','Live','Results'],10000,1000]]
  for(const [selection,total,commission] of cases){
    const requestId='qa-'+randomUUID()
    used.push(requestId)
    const snap=await createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:selection,requestId})
    assert.equal(snap.price.totalCents,total)
    assert.equal(snap.price.commissionCents,commission)
    assert.equal(snap.price.savingCents,selection.length===3?2000:0)
    assert.equal(snap.currency,'USD')
    assert.equal(snap.status,'quoted')
    assert.equal(snap.price.singleCents,4000)
    assert.equal(snap.price.completeCents,10000)
    assert.equal(snap.price.version,'retail-2026-1')
    assert.deepEqual(snap.modules,['Prepare','Live','Results'].filter(m=>selection.includes(m)))
  }
  await assert.rejects(createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:['Live','Live'],requestId:'qa-'+randomUUID()}),/Invalid or duplicate/)
  await assert.rejects(createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:[],requestId:'qa-'+randomUUID()}),/Invalid or duplicate/)
  await assert.rejects(createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:['Prepare'],requestId:'qa-'+randomUUID(),prices:{singleCents:0,completeCents:10000,commissionPercent:10,version:'x'}}),/Invalid prices/)
  await assert.rejects(createPriceSnapshot(db,{...buyer,token:{email_verified:false}},{exhibitionId:event.id,modules:['Live'],requestId:'qa-'+randomUUID()}),/Authentication required/)

  // Stored snapshot stays fixed on retry, even if the price table changes later.
  const requestId='qa-'+randomUUID()
  used.push(requestId)
  const first=await createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:['Prepare','Results'],requestId,
    prices:{singleCents:4500,completeCents:11000,commissionPercent:10,version:'promo-1'}})
  assert.equal(first.price.totalCents,9000)
  assert.equal(first.price.commissionCents,900)
  const retry=await createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:['Results','Prepare'],requestId,
    prices:{singleCents:5000,completeCents:12000,commissionPercent:20,version:'promo-2'}})
  assert.deepEqual(retry,first)
  const stored=(await snapshots.doc(requestId).get()).data()
  assert.equal(stored.price.totalCents,9000)
  assert.equal(stored.price.singleCents,4500)
  assert.equal(stored.price.version,'promo-1')
  assert.equal(stored.accountUid,buyer.uid)
  await assert.rejects(createPriceSnapshot(db,other,{exhibitionId:event.id,modules:['Prepare','Results'],requestId}),/Request already used/)
  await assert.rejects(createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:['Prepare'],requestId}),/Request already used/)

  // A new request uses the new table. Archived exhibitions are closed to new quotes.
  const promo='qa-'+randomUUID()
  used.push(promo)
  const fresh=await createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:['Prepare','Live','Results'],requestId:promo,
    prices:{singleCents:4500,completeCents:11000,commissionPercent:10,version:'promo-2'}})
  assert.equal(fresh.price.totalCents,11000)
  await event.update({status:'Archived'})
  await assert.rejects(createPriceSnapshot(db,buyer,{exhibitionId:event.id,modules:['Live'],requestId:'qa-'+randomUUID()}),/Exhibition unavailable/)
  console.log('PASS 09.03 official package prices, frozen snapshots, idempotent retry, request owner guard and archived exhibition')
}finally{
  const batch=db.batch()
  for(const doc of (await snapshots.where('exhibitionId','==',event.id).get()).docs)batch.delete(doc.ref)
  await batch.delete(event).commit()
  await deleteApp(app)
}
