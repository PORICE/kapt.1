import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
process.env.GCLOUD_PROJECT='demo-kapt-local'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const {db}=await import('../care/index.mjs')
const seed=(await db.doc('exhibitions/sales-preview-expo').get()).data()
const sample=(await db.doc('bookingProfiles/visitor-preview').get()).data()
const id='qa-'+randomUUID()
const event=db.doc('exhibitions/'+id)
const rows=Array.from({length:51},(_,i)=>db.doc('bookingProfiles/'+id+'-'+String(i).padStart(2,'0')))
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({reducedMotion:'reduce'})
p.setDefaultTimeout(12000)
mkdirSync('build',{recursive:true})
try {
  const batch=db.batch()
  batch.create(event,{...seed,id,name:'Local stand directory'})
  rows.forEach((r,i)=>batch.create(r,{...sample,id:r.id,workspaceId:r.id,exhibitionId:id,
    companyName:'Studio '+i,standNumber:'A'+i,qrEnabled:true,bookingEnabled:i===50}))
  await batch.commit()
  const url='http://localhost:3000/?salesLocal=visitor&exhibition='+id
  await p.goto(url)
  const search=p.getByLabel('Search participating stands')
  const save=p.getByRole('button',{name:'Save Studio 50 stand A50'})
  await search.fill('A50')
  await save.click()
  await p.waitForSelector('button[aria-label="Save Studio 50 stand A50"][aria-pressed=true]')
  await p.reload()
  await search.waitFor()
  await p.getByText('Saved (1)',{exact:true}).first().click()
  await save.waitFor()
  assert.equal(await save.getAttribute('aria-pressed'),'true')
  assert.equal(await p.getByRole('button',{name:/Save Studio/}).count(),1)
  for(const width of [390,820,1440]){
    await p.setViewportSize({width,height:900})
    await search.scrollIntoViewIfNeeded()
    await p.waitForTimeout(350)
    await p.screenshot({path:'build/directory-'+width+'.png'})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow '+width)
  }
  await save.click()
  await p.getByText('No stands match your directory filter').waitFor()
  await p.getByText('Show all stands (51)').click()
  await p.getByText('Meetings',{exact:true}).first().click()
  await save.waitFor()
  assert.equal(await p.getByRole('button',{name:/Save Studio/}).count(),1)
  assert.equal((await db.collection('workspaces/'+rows[50].id+'/leads').get()).size,0)
  console.log('PASS directory 51 stands, saved state, empty, meetings filter and no lead created')
}catch(e){console.log((await p.locator('body').innerText()).slice(0,580));throw e}
finally{
  await browser.close()
  const cleanup=db.batch()
  for(const r of [event,...rows])cleanup.delete(r)
  await cleanup.commit()
  await db.terminate()
}
