import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
process.env.GCLOUD_PROJECT='demo-kapt-local'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const {db}=await import('../care/index.mjs')
const ownerCode=process.env.KAPT_TEST_OWNER_CODE
if(!/^[0-9]{6}$/.test(ownerCode||''))throw Error('Set KAPT_TEST_OWNER_CODE for the local emulator test.')
const browser=await chromium.launch({channel:'chrome'})
const ctx=role=>role==='sales'?'seller':role==='care'?'agent':'admin'
const key=role=>'care-preview-'+ctx(role)+'_'+role
const req=role=>db.doc('staffRequests/'+key(role))
async function visit(role){
 const page=await browser.newPage({viewport:{width:390,height:844}})
 page.setDefaultTimeout(20000)
 page.on('pageerror',e=>console.error(e.message.slice(0,90)))
 await page.goto('http://localhost:3000/?'+(role==='sales'?'salesLocal=seller':'careLocal='+ctx(role))+'#'+role+'/'+(role==='sales'?'home':'overview'))
 await page.locator('.staff-access').waitFor()
 return page
}
const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
async function codeFor(role){
 const item=(await req(role).get()).data()
 assert.equal(item.state,'sent')
 const mail=(await db.doc('careMail/'+item.id).get()).data()
 assert.deepEqual(mail.to,[ctx(role)+'@care.example.invalid'])
 return mail.message.text.match(/[0-9]{8}/)[0]
}
async function verify(page,role){
 const code=role==='admin'?ownerCode:await codeFor(role)
 const input=page.getByLabel(role==='admin'?'Six-digit owner code':'Eight-digit code')
 await input.fill(role==='admin'?(code==='000000'?'111111':'000000'):'00000000')
 await click(page,'Verify and continue')
 await page.getByText(/Incorrect code/).waitFor()
 await input.fill(code)
 await click(page,'Verify and continue')
 await page.locator('.staff-access').waitFor({state:'detached'})
 const item=(await req(role).get()).data()
 if(role==='admin'){
   assert.equal(item,undefined)
   console.log('PASS owner PIN verification without an email request')
   return
 }
 assert.equal(item.state,'used')
 assert.equal((await db.doc('careMail/'+item.id).get()).exists,false)
 console.log('PASS',role,'wrong code, verified, consumed')
}
async function call(p,name,data){
 return p.evaluate(async({name,data})=>{
  const {auth}=await import('/src/firebase/config.ts')
  if(auth.app.options.projectId!=='demo-kapt-local')throw Error('Expected emulator')
  const r=await fetch('http://127.0.0.1:5101/demo-kapt-local/us-central1/'+name,{method:'POST',headers:{authorization:'Bearer '+await auth.currentUser.getIdToken(),'content-type':'application/json'},body:JSON.stringify({data})})
  return r.status
 },{name,data})
}
let p
try{
 for(const role of ['admin','sales','care']){
  await req(role).delete()
  await db.doc('staffSessions/'+key(role)).delete()
 }
 const admin=p=await visit('admin')
 assert.equal(await call(admin,'staffAccess',{role:'admin',op:'request',confirm:true}),403)
 await admin.getByLabel('Six-digit owner code').waitFor()
 await verify(admin,'admin')
 await admin.evaluate(()=>location.hash='admin/requests')
 await admin.locator('.staff-queue').waitFor()
 for(const role of ['sales','care']){
  const user=p=await visit(role)
  const fn=role==='sales'?'directSales':'customerCare'
  assert.equal(await call(user,fn,{op:'list'}),403)
  assert.equal(await call(user,'staffAccess',{role,op:'verify',code:'000000'}),403)
  assert.equal(await call(user,'staffAccess',{role:'admin',op:'status'}),200)
  await click(user,'Request approval')
  await user.getByText('Waiting for approval').waitFor()
  const item=(await req(role).get()).data()
  assert.equal((await db.doc('careMail/'+item.id).get()).exists,false)
  assert.equal(await call(user,'staffAccess',{role:'admin',op:'list'}),403)
  await click(admin,'Refresh')
  const row=admin.locator('.staff-queue article').filter({hasText:item.email})
  if(role==='care'){
    await click(row,'Reject')
    await user.getByText(/declined/).waitFor()
    const rejection=(await db.doc('careMail/'+item.id).get()).data()
    assert.deepEqual(rejection.to,[item.email])
    assert.match(rejection.message.subject,/declined/)
    assert.doesNotMatch(rejection.message.text,/\d{8}/)
    console.log('PASS rejection email addressed to requester without code')
    await req(role).update({created:Date.now()-61000})
    await click(user,'Request approval')
    await user.getByText('Waiting for approval').waitFor()
    await click(admin,'Refresh')
  }
  await click(row,'Approve and email code')
  await user.getByLabel('Eight-digit code').waitFor()
  const shown=admin.locator('.staff-queue strong')
  await shown.waitFor()
  assert.ok((await shown.textContent())===await codeFor(role))
  await click(admin,'Hide code')
  await shown.waitFor({state:'detached'})
  await verify(user,role)
  assert.equal(await call(user,fn,{op:'list'}),200)
  await db.doc('staffSessions/'+key(role)).update({until:Date.now()-1})
  assert.equal(await call(user,fn,{op:'list'}),403)
  console.log('PASS restricted before approval and after expiry',role)
 }
}catch(e){console.log((await p?.locator('body').innerText())?.slice(0,360));throw e}
finally{await browser.close();await db.terminate()}
