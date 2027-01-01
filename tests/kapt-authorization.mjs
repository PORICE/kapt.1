import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeApp as initClient, deleteApp as deleteClient} from 'firebase/app'
import {connectFirestoreEmulator, getFirestore, setDoc, updateDoc, deleteDoc, getDocFromServer, doc, terminate} from 'firebase/firestore'
import {issueLicenses, validateLicense, redeemLicense, assignLicense, assignLicenseBulk, inviteLicenseHolder, createPriceSnapshot} from '../care/license-service.mjs'
import {exhibitionSchedule, resolveAccountAccess} from '../care/schedule-service.mjs'
import {reconcilePayment, reverseCommission} from '../care/payment-service.mjs'

// 37.01/37.02 · Client rules deny every new module-model collection, and each
// internal server service rejects unauthenticated, unverified or unauthorised calls.
const host='127.0.0.1:8188'
process.env.FIRESTORE_EMULATOR_HOST=host
const projectId='demo-authz-'+Date.now()
const rules=await fetch('http://'+host+'/emulator/v1/projects/'+projectId+':securityRules',{
 method:'PUT',headers:{'content-type':'application/json'},
 body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:readFileSync('firestore.rules','utf8')}]}})})
assert.equal(rules.status,200,await rules.text())
const client=initClient({projectId,apiKey:'local'})
const rdb=getFirestore(client)
const time=Math.floor(Date.now()/1000)
connectFirestoreEmulator(rdb,'127.0.0.1',8188,{mockUserToken:{sub:'qa-user',email:'qa@example.invalid',email_verified:true,auth_time:time}})
const paths=['moduleAllocations/alloc-1','moduleAllocations/alloc-1/issuances/req-1','moduleLicenses/lic-1',
 'moduleAssignments/exh__email','licenseInvitations/lic-1','licenseMail/mail-1','accountEntitlements/uid__exh',
 'priceSnapshots/snap-1','modulePayments/snap-1','moduleLedger/entry-1','exhibitionScheduleOverrides/exh-1',
 'staffSessions/uid_admin','staffRequests/uid_admin','staffAccessAudit/log-1','careMail/mail-1','careStaff/uid','careInvites/email@example.invalid','admins/other','exhibitionIncidents/inc-1']
async function fixture(path){
 const response=await fetch('http://'+host+'/v1/projects/'+projectId+'/databases/(default)/documents/'+path,{
  method:'PATCH',headers:{authorization:'Bearer owner','content-type':'application/json'},
  body:JSON.stringify({fields:{value:{stringValue:'private'}}})})
 assert(response.ok,await response.text())
}
const deny=promise=>assert.rejects(promise,e=>e.code==='permission-denied')
try{
 for(const path of paths){
  await fixture(path)
  await deny(getDocFromServer(doc(rdb,path)))
  await deny(setDoc(doc(rdb,path),{value:'hacked'}))
  await deny(updateDoc(doc(rdb,path),{value:'hacked'}))
  await deny(deleteDoc(doc(rdb,path)))
 }
 console.log('PASS client rules deny read, create, update and delete on '+paths.length+' private and module-model paths')

 const local=createRequire(new URL('../care/package.json',import.meta.url))
 const {initializeApp,deleteApp}=local('firebase-admin/app')
 const {getFirestore:getAdminFirestore}=local('firebase-admin/firestore')
 const app=initializeApp({projectId:'demo-kapt-local'},'authz-test')
 const db=getAdminFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
 const unverified={uid:'qa-'+randomUUID(),token:{email_verified:false}}
 const user={uid:'qa-'+randomUUID(),token:{email_verified:true,email:'qa@example.invalid'}}
 const req='qa-'+randomUUID()
 try{
  await assert.rejects(issueLicenses(db,unverified,{allocationId:'x',requestId:req,quantity:1}),/Authentication required/)
  await assert.rejects(validateLicense(db,unverified,{key:'KAPT-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX'}),/Authentication required/)
  await assert.rejects(redeemLicense(db,unverified,{key:'KAPT-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX'}),/Authentication required/)
  await assert.rejects(assignLicense(db,user,{allocationId:'missing',licenseId:'missing',exhibitorName:'QA Expo',contactEmail:'qa@example.invalid'}),/Allocation unavailable/)
  await assert.rejects(assignLicenseBulk(db,user,{allocationId:'missing',rows:[{exhibitorName:'QA Expo',contactEmail:'qa@example.invalid'}]}),/Allocation unavailable/)
  await assert.rejects(inviteLicenseHolder(db,user,{allocationId:'missing',licenseId:'missing'}),/Allocation unavailable/)
  await assert.rejects(createPriceSnapshot(db,user,{exhibitionId:'missing-'+randomUUID(),modules:['Live'],requestId:req}),/Exhibition unavailable/)
  await assert.rejects(createPriceSnapshot(db,unverified,{exhibitionId:'missing',modules:['Live'],requestId:req}),/Authentication required/)
  await assert.rejects(exhibitionSchedule(db,'missing-'+randomUUID()),/Exhibition unavailable/)
  await assert.rejects(exhibitionSchedule(db,user.uid),/Invalid reference|Exhibition unavailable/)
  await assert.rejects(resolveAccountAccess(db,unverified,{exhibitionId:'missing'}),/Authentication required/)
  await assert.rejects(resolveAccountAccess(db,user,{exhibitionId:'missing-'+randomUUID()}),/Exhibition unavailable/)
  await assert.rejects(reconcilePayment(db,unverified,{snapshotId:'missing',requestId:req,method:'Cash',reference:'RC-1'}),/Authentication required/)
  await assert.rejects(reconcilePayment(db,user,{snapshotId:'missing',requestId:req,method:'Cash',reference:'RC-1'}),/Admin access required/)
  await assert.rejects(reverseCommission(db,unverified,{snapshotId:'missing',requestId:req,reason:'Refund'}),/Authentication required/)
  await assert.rejects(reverseCommission(db,user,{snapshotId:'missing',requestId:req,reason:'Refund'}),/Admin access required/)
  console.log('PASS server services reject unverified users, missing references, non-owners and non-admins')
 }finally{await deleteApp(app)}
}finally{await terminate(rdb);await deleteClient(client)}
