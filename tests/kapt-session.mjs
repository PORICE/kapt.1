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
const app=initializeApp({projectId:'demo-kapt-local'},'session-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const authAdmin=getAuth(app)
const base=(await db.collection('workspaces').doc('care-preview-workspace').get()).data()
const id='qa-'+randomUUID()
const uid='qa-session-'+randomUUID()
const email=uid+'@example.invalid'
const password='Session-'+randomUUID()
const newPassword='Recovered-'+randomUUID()
const emulator='http://127.0.0.1:9198'
const project='demo-kapt-local'
const codes=async()=>(await (await fetch(emulator+'/emulator/v1/projects/'+project+'/oobCodes')).json()).oobCodes.filter(c=>c.email===email)
const ws=db.collection('workspaces').doc(id)
const profile=db.collection('users').doc(uid)
const browser=await chromium.launch({channel:'chrome'})
try{
  await authAdmin.createUser({uid,email,password,emailVerified:true,displayName:'QA Session'})
  await profile.create({uid,role:'exhibitor',displayName:'QA Session',organisationName:'Studio Session',verificationStatus:'verified'})
  await ws.create({...base,id,ownerUid:uid,companyName:'Studio Session',exhibitionId:'care-preview-event',exhibitionName:'KAPT Preview Expo'})
  const p=await browser.newPage({viewport:{width:1280,height:900}})
  p.setDefaultTimeout(15000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto('http://localhost:3000/onboarding?salesLocal=buyer&setup=exhibitor')
  await p.getByLabel('Email',{exact:true}).fill(email)
  await p.locator('input[type=password]').fill(password)
  await p.getByRole('button',{name:'Sign in',exact:true}).click()
  await p.getByRole('button',{name:'Set up my workspace'}).waitFor()
  await p.goto('http://localhost:3000/?salesLocal=buyer#exhibitor/overview')
  await p.locator('main[data-workspace-role="exhibitor"]').waitFor()
  await p.reload()
  await p.locator('main[data-workspace-role="exhibitor"]').waitFor()
  const restored=await p.evaluate(async()=>{
    const {auth}=await import('/src/firebase/config.ts')
    return {uid:auth.currentUser?.uid,verified:auth.currentUser?.emailVerified}
  })
  assert.equal(restored.uid,uid)
  assert.equal(restored.verified,true)
  console.log('PASS signed-in session returns to the exhibitor dashboard after reload')
  await p.evaluate(()=>{sessionStorage.clear();localStorage.clear()})
  await p.goto('http://localhost:3000/onboarding?salesLocal=buyer&setup=exhibitor')
  await p.getByRole('button',{name:'Forgot password?'}).click()
  await p.getByLabel('Email',{exact:true}).fill(email)
  await p.getByRole('button',{name:'Send reset link'}).click()
  await p.getByText('If this address has an account, check your inbox for a reset link.').waitFor()
  let code
  for(let n=0;n<20&&!code;n++){
    code=(await codes()).find(c=>c.requestType==='PASSWORD_RESET')
    if(!code)await p.waitForTimeout(200)
  }
  assert(code,'password reset link was not sent')
  const reset=await fetch(emulator+'/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:code.oobCode,newPassword})
  })
  assert(reset.ok,'password reset confirmation failed')
  await p.getByRole('button',{name:'Sign in',exact:true}).click()
  await p.getByLabel('Email',{exact:true}).fill(email)
  await p.locator('input[type=password]').fill(password)
  await p.getByRole('button',{name:'Sign in',exact:true}).click()
  await p.getByRole('alert').filter({hasText:'Couldn’t continue.'}).waitFor()
  await p.locator('input[type=password]').fill(newPassword)
  await p.getByRole('button',{name:'Sign in',exact:true}).click()
  await p.getByRole('button',{name:'Set up my workspace'}).waitFor()
  await p.goto('http://localhost:3000/?salesLocal=buyer#exhibitor/overview')
  await p.locator('main[data-workspace-role="exhibitor"]').waitFor()
  assert.equal(await p.getByRole('heading',{name:'Verify your email.'}).count(),0)
  console.log('PASS password reset rejects the old password and restores access with the new password')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await Promise.allSettled([ws.delete(),profile.delete(),authAdmin.deleteUser(uid)])
  await deleteApp(app)
}
