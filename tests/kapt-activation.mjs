import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {issueLicenses,validateLicense,redeemLicense} from '../care/license-service.mjs'
import {fingerprint,generateKey} from '../care/license-keys.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'activation-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const organiser='qa-'+randomUUID()
const organiserAuth={uid:organiser,token:{email_verified:true}}
const event=db.collection('exhibitions').doc(organiser)
const allocation=db.collection('moduleAllocations').doc(organiser)
const licenses=db.collection('moduleLicenses')

const makeAuth=(overrides={})=>({uid:'buyer-'+randomUUID(),token:{email_verified:true,...overrides.token},...overrides})

try{
  await event.create({organiserUid:organiser,status:'Upcoming',name:'QA Activation Expo'})
  await allocation.create({organiserUid:organiser,exhibitionId:organiser,purchased:5,generated:0,status:'approved',
    modules:['Prepare','Live'],transactionId:organiser})
  const [key]=await issueLicenses(db,organiserAuth,{allocationId:organiser,requestId:randomUUID(),quantity:1})
  const buyer=makeAuth()
  const licenseDoc=fp=>licenses.doc(fingerprint(fp))
  const data=(await licenseDoc(key).get()).data()

  // 12.01 · pasted codes normalize and validate without consuming the license.
  for(const pasted of [key, key.toLowerCase(), '  '+key.replaceAll('-',' ')+'  ', key.replaceAll('-','')]){
    const info=await validateLicense(db,buyer,{key:pasted})
    assert.equal(info.exhibitionId,organiser)
    assert.equal(info.exhibitionName,'QA Activation Expo')
    assert.deepEqual(info.modules,['Prepare','Live'])
    assert.equal(info.canActivate,true)
  }
  assert.equal((await licenseDoc(key).get()).get('status'),'generated')

  // Malformed, reserved and unknown codes must not reveal anything.
  for(const bad of ['', 'KAPT', 'KAPT-7XF92-MK4QP-8HW3D-T6YNP-5RC9V-2BJ7K', 'KAPT-00000-00000-00000-00000-00000-00000',
    'hello world', 'KAPT-ABCDE-FGHJK-LMNPQ-RSTUV-WXYZ2-34567', generateKey()]){
    await assert.rejects(validateLicense(db,buyer,{key:bad}),/Invalid key/)
  }
  await assert.rejects(validateLicense(db,{...buyer,token:{email_verified:false}},{key}),/Authentication required/)

  // Assigned accounts only.
  await licenseDoc(key).update({assignedEmail:'someone@example.com'})
  await assert.rejects(validateLicense(db,buyer,{key}),/another account/)
  assert.equal((await validateLicense(db,{...buyer,token:{email_verified:true,email:'SOMEONE@example.com'}},{key})).canActivate,true)
  await licenseDoc(key).update({assignedEmail:null,assignedUid:'someone-else'})
  await assert.rejects(validateLicense(db,buyer,{key}),/another account/)
  await licenseDoc(key).update({assignedUid:null})

  // Suspended, revoked, refunded, expired and already activated licenses are closed.
  for(const status of ['suspended','revoked','refunded','expired']){
    await licenseDoc(key).update({status})
    await assert.rejects(validateLicense(db,buyer,{key}),/License unavailable/)
  }
  await licenseDoc(key).update({status:'activated'})
  await assert.rejects(validateLicense(db,buyer,{key}),/Already activated/)
  await licenseDoc(key).update({status:'generated'})

  // Suspended allocation and archived exhibition reject activation.
  await allocation.update({status:'suspended'})
  await assert.rejects(validateLicense(db,buyer,{key}),/License unavailable/)
  await allocation.update({status:'approved'})
  await event.update({status:'Archived'})
  await assert.rejects(validateLicense(db,buyer,{key}),/Exhibition unavailable/)
  await event.update({status:'Upcoming'})

  const after=(await licenseDoc(key).get()).data()
  assert.equal(after.status,'generated')
  assert.equal(after.masked,data.masked)
  assert.equal(after.createdAt.toMillis(),data.createdAt.toMillis())
  console.log('PASS 12.01 paste normalization, invalid and closed codes, account match, allocation and exhibition checks')

  // 12.02 · two accounts race for the same code. Only one activation and one entitlement may exist.
  const first=makeAuth(), second=makeAuth()
  const race=await Promise.allSettled([redeemLicense(db,first,{key}),redeemLicense(db,second,{key})])
  const wins=race.filter(r=>r.status==='fulfilled')
  assert.equal(wins.length,1)
  const winner=wins[0].value
  const owner=race[0].status==='fulfilled'?first:second
  const loser=owner===first?second:first
  assert.equal(winner.status,'active')
  assert.deepEqual(winner.modules,['Prepare','Live'])
  const activated=(await licenseDoc(key).get()).data()
  assert.equal(activated.status,'activated')
  assert.equal(activated.accountUid,owner.uid)
  assert.equal(activated.entitlementId,winner.entitlementId)
  assert.ok(!JSON.stringify(activated).includes(key.slice(5)))
  const rights=await db.collection('accountEntitlements').where('exhibitionId','==',organiser).get()
  assert.equal(rights.size,1)
  assert.equal(rights.docs[0].id,owner.uid+'__'+organiser)
  assert.equal(rights.docs[0].get('accountUid'),owner.uid)
  assert.deepEqual(rights.docs[0].get('licenseFingerprints'),[fingerprint(key)])
  assert.ok(!JSON.stringify(rights.docs[0].data()).includes(key.slice(5)))
  await assert.rejects(redeemLicense(db,owner,{key}),/Already activated/)
  await assert.rejects(redeemLicense(db,loser,{key}),/Already activated/)
  await assert.rejects(validateLicense(db,owner,{key}),/Already activated/)

  // One account racing two copies of the same code grants only one entitlement.
  const [sameKey]=await issueLicenses(db,organiserAuth,{allocationId:organiser,requestId:randomUUID(),quantity:1})
  const third=makeAuth()
  const same=await Promise.allSettled([redeemLicense(db,third,{key:sameKey}),redeemLicense(db,third,{key:sameKey})])
  assert.equal(same.filter(r=>r.status==='fulfilled').length,1)
  assert.equal((await db.collection('accountEntitlements').where('exhibitionId','==',organiser).get()).size,2)
  console.log('PASS 12.02 one redemption under concurrent accounts, replay rejected, license and account entitlement linked')

  // 12.03 · a second package for the same account and exhibition extends one entitlement.
  const resultsAllocation=db.collection('moduleAllocations').doc(organiser+'-results')
  await resultsAllocation.create({organiserUid:organiser,exhibitionId:organiser,purchased:2,generated:0,status:'approved',
    modules:['Results'],transactionId:organiser+'-results'})
  const extend=makeAuth()
  const [prepareKey]=await issueLicenses(db,organiserAuth,{allocationId:organiser,requestId:randomUUID(),quantity:1})
  const [resultsKey]=await issueLicenses(db,organiserAuth,{allocationId:resultsAllocation.id,requestId:randomUUID(),quantity:1})
  const [extraKey]=await issueLicenses(db,organiserAuth,{allocationId:organiser,requestId:randomUUID(),quantity:1})
  const firstGrant=await redeemLicense(db,extend,{key:prepareKey})
  assert.deepEqual(firstGrant.modules,['Prepare','Live'])
  assert.deepEqual(firstGrant.added,['Prepare','Live'])
  const extended=await redeemLicense(db,extend,{key:resultsKey})
  assert.equal(extended.entitlementId,firstGrant.entitlementId)
  assert.deepEqual(extended.modules,['Prepare','Live','Results'])
  assert.deepEqual(extended.added,['Results'])
  const held=await db.collection('accountEntitlements').where('accountUid','==',extend.uid).get()
  assert.equal(held.size,1)
  assert.deepEqual(held.docs[0].get('modules'),['Prepare','Live','Results'])
  assert.deepEqual(held.docs[0].get('licenseFingerprints'),[fingerprint(prepareKey),fingerprint(resultsKey)])
  assert.deepEqual(held.docs[0].get('allocationIds').sort(),[organiser,resultsAllocation.id].sort())
  await assert.rejects(redeemLicense(db,extend,{key:extraKey}),/Modules already active/)
  assert.equal((await licenseDoc(extraKey).get()).get('status'),'generated')
  console.log('PASS 12.03 second package extended the same account entitlement and refused a duplicate module')
}finally{
  const batch=db.batch()
  for(const doc of (await db.collection('accountEntitlements').where('exhibitionId','==',organiser).get()).docs)batch.delete(doc.ref)
  for(const collection of [licenses.where('allocationId','==',organiser),licenses.where('allocationId','==',organiser+'-results')]){
    for(const doc of (await collection.get()).docs)batch.delete(doc.ref)
  }
  for(const ref of [allocation,db.collection('moduleAllocations').doc(organiser+'-results')]){
    for(const doc of (await ref.collection('issuances').get()).docs)batch.delete(doc.ref)
  }
  await batch.delete(event).delete(allocation).delete(db.collection('moduleAllocations').doc(organiser+'-results')).commit()
  await deleteApp(app)
}
