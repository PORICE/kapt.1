import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {issueLicenses,assignLicense,inventory} from '../care/license-service.mjs'
import {fingerprint} from '../care/license-keys.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'distribution-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const organiser='qa-'+randomUUID()
const auth={uid:organiser,token:{email_verified:true}}
const event=db.collection('exhibitions').doc(organiser)
const allocation=db.collection('moduleAllocations').doc(organiser)
const licenses=db.collection('moduleLicenses')
const assignments=db.collection('moduleAssignments')
const assign=(licenseId,fields={})=>assignLicense(db,auth,{allocationId:organiser,licenseId,exhibitorName:'Acme Expo Ltd',contactEmail:'stand@acme.example',...fields})

try{
  await event.create({organiserUid:organiser,status:'Upcoming',name:'QA Distribution Expo'})
  await allocation.create({organiserUid:organiser,exhibitionId:organiser,purchased:3,generated:0,status:'approved',
    modules:['Live'],transactionId:organiser})
  const keys=await issueLicenses(db,auth,{allocationId:organiser,requestId:randomUUID(),quantity:3})
  const ids=keys.map(fingerprint)

  // 20.01 · individual assignment stores only the assigned details and emits no raw key.
  const first=await assign(ids[0],{exhibitorName:'  Acme Expo Ltd  ',contactEmail:' Stand@Acme.Example ',standNumber:' B24 '})
  assert.deepEqual(first,{licenseFingerprint:ids[0],masked:first.masked,exhibitionId:organiser,modules:['Live'],
    exhibitorName:'Acme Expo Ltd',contactEmail:'stand@acme.example',standNumber:'B24',status:'assigned'})
  const stored=(await licenses.doc(ids[0]).get()).data()
  assert.equal(stored.status,'assigned')
  assert.equal(stored.assignedName,'Acme Expo Ltd')
  assert.equal(stored.assignedEmail,'stand@acme.example')
  assert.equal(stored.standNumber,'B24')
  assert.ok(stored.assignedAt)
  assert.ok(!JSON.stringify(stored).includes(keys[0].slice(5)))
  const holder=(await assignments.doc(organiser+'__stand@acme.example').get()).data()
  assert.equal(holder.licenseFingerprint,ids[0])
  assert.equal(holder.status,'assigned')

  // Duplicate exhibitor (same email in another case or spacing) is refused.
  await assert.rejects(assign(ids[1],{contactEmail:'  STAND@acme.EXAMPLE '}),/already assigned/)
  assert.equal((await licenses.doc(ids[1]).get()).get('status'),'generated')

  // Assigned licenses cannot be assigned again, and stand number is optional.
  const second=await assign(ids[1],{exhibitorName:'Beta Booth',contactEmail:'beta@booth.example',standNumber:undefined})
  assert.equal(second.standNumber,'')
  assert.equal(second.status,'assigned')
  await assert.rejects(assign(ids[0],{exhibitorName:'Other',contactEmail:'other@booth.example'}),/not available/)

  // Input, ownership and allocation guards.
  for(const fields of [{exhibitorName:'A'},{contactEmail:'not-an-email'},{contactEmail:'a/b@expo.test'},{standNumber:'x'.repeat(33)}]){
    await assert.rejects(assign(ids[2],fields),/Invalid/)
  }
  await assert.rejects(assignLicense(db,{...auth,uid:'someone-else'},{allocationId:organiser,licenseId:ids[2],exhibitorName:'Gamma',contactEmail:'g@expo.test'}),/Allocation unavailable/)
  await assert.rejects(assignLicense(db,{...auth,token:{email_verified:false}},{allocationId:organiser,licenseId:ids[2],exhibitorName:'Gamma',contactEmail:'g@expo.test'}),/Authentication required/)

  const third=await assign(ids[2],{exhibitorName:'Gamma Stand',contactEmail:'gamma@expo.test'})
  assert.equal(third.status,'assigned')
  assert.equal((await assignments.where('allocationId','==',organiser).get()).size,3)
  const summary=await inventory(db,auth,organiser)
  assert.deepEqual(summary,{purchased:3,generated:3,available:0,unassigned:0,assigned:3,activated:0,awaiting:3,unavailable:0})
  console.log('PASS 20.01 individual assignment, optional stand, duplicate exhibitor refused, ownership guards and inventory counts')
}finally{
  const batch=db.batch()
  for(const doc of (await assignments.where('allocationId','==',organiser).get()).docs)batch.delete(doc.ref)
  for(const doc of (await licenses.where('allocationId','==',organiser).get()).docs)batch.delete(doc.ref)
  const issuances=await allocation.collection('issuances').get()
  for(const doc of issuances.docs)batch.delete(doc.ref)
  await batch.delete(event).delete(allocation).commit()
  await deleteApp(app)
}
