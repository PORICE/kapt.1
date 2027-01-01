import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {randomUUID} from 'node:crypto'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9198'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const {getAuth}=local('firebase-admin/auth')
const app=initializeApp({projectId:'demo-kapt-local'},'identity-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const authAdmin=getAuth(app)
const base=(await db.collection('workspaces').doc('care-preview-workspace').get()).data()
const id='qa-'+randomUUID()
const uid='qa-identity-'+randomUUID()
const email=uid+'@example.invalid'
const password='Identity-'+randomUUID()
const root='http://127.0.0.1:8188/v1/projects/demo-kapt-local/databases/'+local('../firebase-applet-config.json').firestoreDatabaseId+'/documents/'
const emulator='http://127.0.0.1:9198'
const project='demo-kapt-local'
const codes=async()=>(await (await fetch(emulator+'/emulator/v1/projects/'+project+'/oobCodes')).json()).oobCodes.filter(c=>c.email===email)
const ws=db.collection('workspaces').doc(id)
const profile=db.collection('users').doc(uid)
const browser=await chromium.launch({channel:'chrome'})
try{
  await authAdmin.createUser({uid,email,password,emailVerified:false,displayName:'QA Identity'})
  await profile.create({uid,role:'exhibitor',displayName:'QA Identity',organisationName:'Studio Identity',verificationStatus:'pending'})
  await ws.create({...base,id,ownerUid:uid,companyName:'Studio Identity',exhibitionId:'care-preview-event',exhibitionName:'KAPT Preview Expo'})
  const p=await browser.newPage({viewport:{width:1280,height:900}})
  p.setDefaultTimeout(15000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://localhost:3000/onboarding?salesLocal=buyer&setup=exhibitor')
  await p.getByLabel('Email',{exact:true}).fill(email)
  await p.locator('input[type=password]').fill(password)
  await p.getByRole('button',{name:'Sign in',exact:true}).click()
  await p.getByRole('heading',{name:'Verify your email.'}).waitFor()
  await p.goto('http://localhost:3000/?salesLocal=buyer#exhibitor/overview')
  await p.getByRole('heading',{name:'Verify your email.'}).waitFor()
  assert.equal(await p.locator('[data-page=workspace]').count(),0)
  console.log('PASS unverified account with a workspace cannot enter the exhibitor dashboard')
  await p.getByRole('button',{name:'I’ve verified my email'}).click()
  await p.getByRole('alert').filter({hasText:'Email not verified yet.'}).waitFor()
  assert.equal(await p.locator('[data-page=workspace]').count(),0)
  const before=(await codes()).length
  await p.getByRole('button',{name:'Resend verification email'}).click()
  await p.getByText('Verification link sent.',{exact:true}).waitFor()
  let code
  for(let n=0;n<20&&!code;n++){
    const list=await codes()
    if(list.length>before)code=list[list.length-1]
    else await p.waitForTimeout(200)
  }
  assert(code?.requestType==='VERIFY_EMAIL','verification email was not sent')
  console.log('PASS unverified attempt is rejected and a fresh verification link is sent')
  const confirm=await fetch(emulator+'/identitytoolkit.googleapis.com/v1/accounts:update?key=demo',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:code.oobCode})
  })
  assert(confirm.ok,'verification confirmation failed')
  await p.getByRole('button',{name:'I’ve verified my email'}).click()
  await p.locator('[data-page=workspace]').waitFor()
  await p.locator('main[data-workspace-role="exhibitor"]').waitFor()
  assert.equal(await p.getByRole('heading',{name:'Verify your email.'}).count(),0)
  const access=await p.evaluate(async()=>{
    const {auth}=await import('/src/firebase/config.ts')
    const token=await auth.currentUser.getIdToken()
    return {uid:auth.currentUser.uid,verified:auth.currentUser.emailVerified,token}
  })
  assert.equal(access.uid,uid)
  assert.equal(access.verified,true)
  assert.equal((await fetch(root+'users/'+uid,{headers:{Authorization:'Bearer '+access.token}})).status,200)
  console.log('PASS verified identity opens the exhibitor dashboard and can read its profile')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await Promise.allSettled([ws.delete(),profile.delete(),authAdmin.deleteUser(uid)])
  await deleteApp(app)
}
