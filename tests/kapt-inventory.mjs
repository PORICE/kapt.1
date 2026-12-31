import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {issueLicenses,inventory} from '../care/license-service.mjs'
import {fingerprint} from '../care/license-keys.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'inventory-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const uid='qa-'+randomUUID()
const auth={uid,token:{email_verified:true}}
const event=db.collection('exhibitions').doc(uid)
const allocation=db.collection('moduleAllocations').doc(uid)
const licenses=db.collection('moduleLicenses')
const request=(quantity,requestId=randomUUID(),user=auth)=>issueLicenses(db,user,{allocationId:uid,requestId,quantity})
try{
  await event.create({organiserUid:uid,status:'Upcoming'})
  await allocation.create({organiserUid:uid,exhibitionId:uid,purchased:301,generated:0,status:'approved',
    modules:['Prepare','Live','Results'],transactionId:uid})
  await assert.rejects(request(1,'invalid',{...auth,uid:'wrong'}),/unavailable/)
  await assert.rejects(request(0),/quantity/)
  const keys=await request(300,'bulk')
  assert.equal(new Set(keys).size,300)
  const records=await licenses.where('allocationId','==',uid).get()
  assert.equal(records.size,300)
  const expected=new Set(keys.map(fingerprint))
  for(const doc of records.docs){
    assert.ok(expected.has(doc.id))
    assert.ok(!JSON.stringify(doc.data()).includes('KAPT-'+keys[0].slice(5)))
    assert.equal(doc.get('modules').length,3)
  }
  await assert.rejects(request(1,'bulk'),/already issued/)
  await assert.rejects(request(2),/Insufficient/)
  const race=await Promise.allSettled([request(1),request(1)])
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1)
  assert.equal((await allocation.get()).get('generated'),301)
  assert.equal((await allocation.collection('issuances').get()).size,2)
  console.log('PASS allocation, 300 unique records, overissue, replay and concurrency')
  await assert.rejects(inventory(db,{...auth,uid:'wrong'},uid),/unavailable/)
  const stage=db.batch()
  for(const [i,status] of ['assigned','activated','invited','suspended'].entries())stage.update(records.docs[i].ref,{status})
  await stage.commit()
  assert.deepEqual(await inventory(db,auth,uid),{purchased:301,generated:301,available:0,unassigned:297,assigned:3,activated:1,awaiting:2,unavailable:1})
  await allocation.update({generated:300})
  await assert.rejects(inventory(db,auth,uid),/mismatch/)
  await assert.rejects(request(1),/mismatch/)
  await allocation.update({generated:301,status:'suspended'})
  await assert.rejects(request(1),/No authorised allocation/)
  console.log('PASS inventory counts and drift detection')
}finally{
  const batch=db.batch()
  for(const set of [await licenses.where('allocationId','==',uid).get(),await allocation.collection('issuances').get()]){
    for(const d of set.docs)batch.delete(d.ref)
  }
  await batch.delete(event).delete(allocation).commit()
  await deleteApp(app)
}
