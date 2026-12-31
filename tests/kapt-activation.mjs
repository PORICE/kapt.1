import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {issueLicenses,validateLicense} from '../care/license-service.mjs'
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
}finally{
  const batch=db.batch()
  for(const doc of (await licenses.where('allocationId','==',organiser).get()).docs)batch.delete(doc.ref)
  const issuances=await allocation.collection('issuances').get()
  for(const doc of issuances.docs)batch.delete(doc.ref)
  await batch.delete(event).delete(allocation).commit()
  await deleteApp(app)
}
