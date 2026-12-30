// Start npm run dev and run node scripts/preview-leads.mjs first.
import {chromium,expect} from '@playwright/test'
import fs from 'node:fs'
const database=JSON.parse(fs.readFileSync('firebase-applet-config.json','utf8')).firestoreDatabaseId
const url='http://127.0.0.1:8188/v1/projects/demo-kapt-local/databases/'+database+'/documents/workspaces/care-preview-workspace/leads/ds2-lead-1'
async function record(){
 const response=await fetch(url,{headers:{Authorization:'Bearer owner'}})
 const {fields}=await response.json()
 expect(fields.email.stringValue).toBe('lead1@example.invalid')
 expect(fields.fullName.stringValue).toBe('Ayesha Khan')
 return [fields.rating.stringValue,fields.assignedTo.stringValue]
}
const browser=await chromium.launch({channel:'chrome'})
const out='build/rollout-check'
fs.mkdirSync(out,{recursive:true})
try{
 const p=await browser.newPage()
 p.setDefaultTimeout(9000)
 await p.goto('http://localhost:3000/?careLocal=customer&quickLogin=1#exhibitor/leads')
 const card=p.locator('.lead-ticket').filter({hasText:'Ayesha Khan'})
 const lane=stage=>p.locator('.lead-lane[data-stage="'+stage+'"]')
 async function move(stage){
  const grip=card.locator('.lead-foot span')
  await grip.scrollIntoViewIfNeeded()
  const a=await grip.boundingBox(),b=await lane(stage).boundingBox()
  await p.mouse.move(a.x+12,a.y+12)
  await p.mouse.down()
  await p.mouse.move(b.x+b.width/2,Math.max(b.y+28,80),{steps:16})
  await p.mouse.up()
  await expect(lane(stage)).toContainText('Ayesha Khan')
  await expect.poll(async()=>(await record())[0]).toBe(stage)
 }
 async function assign(name){
  await card.locator('.open-lead').click()
  const dialog=p.getByRole('dialog',{name:'Manage lead'})
  await dialog.getByRole('button',{name:/Assigned to/}).click()
  const input=dialog.getByPlaceholder('Search team')
  await input.fill(name)
  await input.press('Enter')
  await expect(dialog.getByRole('button',{name:'Assigned to '+name})).toBeVisible()
  await dialog.getByRole('button',{name:'Save changes'}).click()
  await expect(dialog).toBeHidden()
  await expect.poll(async()=>(await record())[1]).toBe(name)
 }
 const [original,owner]=await record()
 const next=original==='Hot'?'Warm':'Hot',other=owner==='Maya Patel'?'Alex Kim':'Maya Patel'
 for(const width of [1440,1024,768]){
  await p.setViewportSize({width,height:width===768?1024:900})
  await expect(card).toBeVisible()
  await p.evaluate(()=>document.fonts.ready)
  await p.screenshot({path:out+'/board-'+width+'.png',animations:'disabled'})
  await move(next)
  await assign(other)
  await p.reload()
  await expect(lane(next)).toContainText('Ayesha Khan')
  await expect(card.locator('.lead-foot small')).toHaveAttribute('title',other)
  await move(original)
  await assign(owner)
  await expect.poll(record).toEqual([original,owner])
  await p.getByRole('button',{name:'VIP',exact:true}).click()
  await expect(card).toHaveCount(0)
  await p.getByRole('button',{name:'All leads'}).click()
  await p.getByRole('searchbox',{name:'Find a lead'}).fill('Ayesha')
  await expect(p.locator('.lead-ticket')).toHaveCount(1)
  await p.getByRole('searchbox',{name:'Find a lead'}).clear()
  await p.getByRole('button',{name:'Lead tools'}).click()
  await p.getByRole('button',{name:/QR & meetings/}).click()
  await expect(p.getByText(/QR & booking link$/).first()).toBeVisible()
  await p.getByRole('button',{name:'Back to board'}).click()
  await expect(card).toBeVisible()
  expect(await p.locator('main').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  console.log(width,'drag, assignment, reload, restoration, VIP, search and QR passed')
 }
}finally{await browser.close()}
