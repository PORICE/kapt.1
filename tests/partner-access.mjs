import assert from 'node:assert/strict'
import {uid,email,password,db} from './organiser-local.mjs'
const {partnerSetup}=await import('../care/index.mjs')
const auth={uid,token:{email,email_verified:true}}
const call=data=>partnerSetup.run({auth,data})
try {
  await assert.rejects(partnerSetup.run({data:{op:'load'}}),/Verify your email/)
  const form={displayName:'Local Operator',position:'Director',phone:'+254700000000',organisationName:'Local Transfers',country:'Kenya',city:'Nairobi',about:'Transport services',categories:['transport'],coverage:'Kenya',details:'Transfers',verified:true}
  const save={op:'save',revision:0,form}
  await call(save)
  await assert.rejects(call(save),/Another session/)
  const version=async id=>(await db.doc('legalDocuments/'+id).get()).data().version
  const finish={op:'finish',revision:1,consent:true,terms:await version('terms'),privacy:await version('privacy')}
  await assert.rejects(call({...finish,consent:false}),/terms/)
  assert.equal((await call(finish)).status,'Not submitted')
  assert.equal((await db.doc('users/'+uid).get()).data().verificationStatus,'pending')
  assert.equal((await db.collection('partners').where('ownerUid','==',uid).get()).size,0)
  assert.equal((await db.doc('partnerReviews/'+uid).get()).exists,false)
  const login=await fetch('http://127.0.0.1:9198/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})})
  const {idToken}=await login.json()
  assert(idToken)
  const brief='standBriefs/local-'+uid
  await db.doc(brief).create({ownerUid:'different-user',status:'Open'})
  const endpoint='http://127.0.0.1:8188/v1/projects/demo-kapt-local/databases/'+db.databaseId+'/documents/'
  const read=async path=>(await fetch(endpoint+path,{headers:{Authorization:'Bearer '+idToken}})).status
  assert.equal(await read(brief),403)
  assert.equal(await read('organisations/org-other/private/partner'),403)
  await db.doc('users/'+uid).update({verificationStatus:'verified'})
  assert.equal(await read(brief),200)
  await db.doc(brief).delete()
  console.log('PASS non-builder, private draft revisions, consent, no self-approval and restricted brief access')
}finally{await db.terminate()}
