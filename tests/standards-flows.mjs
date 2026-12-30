import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed=`

module.exports.where=field=>field
module.exports.query=(path,...conditions)=>conditions.includes('contactEmail')?'emptyInbox':path
module.exports.serverTimestamp=()=>new Date()
module.exports.setDoc=async path=>{if(path==='bookingProfiles') throw Error('Connection interrupted. Check your network and retry.')}
records.exhibitions.push({...exhibition,id:'second',name:'Trade forum', expectedExhibitors:150})
if(location.pathname==='/organiser') {
  records.invitations = Array.from({length:32},(_,i)=>({id:'invite'+i,exhibitionId:'e',organiserUid:'sample',
    companyName:'Company '+(i+1),contactEmail:'team'+i+'@example.invalid',standNumber:'A'+i,status:i<5?'accepted':'sent',sentCount:1}))
  records.licenceBatches = [{id:'one',organiserUid:'sample',exhibitionId:'e',licenceQuantity:50,assignedCount:12,
    batchCount:1,invoiceNumber:'INV-101',grossAmount:5000,organiserShareAmount:1000,kaptShareAmount:4000,paymentStatus:'Issued'}]
}
if(location.pathname==='/public'||location.pathname==='/exhibitor') records.bookingProfiles=[{...workspace,workspaceId:'w',bookingEnabled:true,qrEnabled:true,
availableDates:['2030-05-01'],timeSlots:['10:00'],representatives:['Rep'],meetingLocation:'A4',durationMinutes:30,bufferMinutes:0,maxDailyBookings:10}]
if(location.pathname==='/exhibitor'){
 records.engagementStats=[workspace]
 records['workspaces/w/tasks']=[{id:'a',title:'Check lighting',category:'Stand',dueDate:'2030-01-01',completed:false}]
 records['workspaces/w/leads']=[{id:'l',fullName:'Test visitor',company:'Demo',email:'sample@example.invalid',captureDay:'2030-01-01',source:'Manual entry',rating:'Warm',notes:''}]
 const confirmWrite=()=>new Promise(resolve=>window.addEventListener('online',()=>resolve(),{once:true}))
 module.exports.writeBatch=()=>{
   let notes,audit
   return {
     update:(path,data)=>{
       if(path==='workspaces/w/leads/l'){
         if(Object.keys(data).sort().join(',')!=='notes,updatedAt')throw Error('Unexpected lead write')
         notes=data
       }
     },
     set:(path,data)=>{if(path==='auditLogs')audit=data},
     commit:async()=>{
       await confirmWrite()
       if(notes){
         if(audit?.action!=='Lead notes saved')throw Error('Missing notes audit')
         Object.assign(records['workspaces/w/leads'][0],notes)
         window.notesAudit=audit
       }
     }
   }
 }
 const lead=records['workspaces/w/leads'][0]
 window.updateRatingFromAnotherSession=()=>Object.assign(lead,{rating:'Cold',assignedTo:'Other owner'})
 module.exports.runTransaction=async (_,run)=>{
   const writes=[]
   await run({
     get:async()=>({exists:()=>true,data:()=>({...lead})}),
     update:(_,changes)=>writes.push(()=>Object.assign(lead,changes)),
     set:(_,audit)=>writes.push(()=>{window.ratingAudit=audit})
   })
   writes.forEach(write=>write())
 }
 let fail=true
 module.exports.getDoc=async path=>{
  if(path==='bookingProfiles' && fail){fail=false;throw Error('Connection interrupted. Check your network and retry.')}
  return getDoc(path)
 }
}
if(location.pathname==='/super_admin'){
 records.users=[{id:'user',uid:'user',displayName:'Sam',organisationName:'Sample team',role:'organiser',verificationStatus:'pending'}]
 records.supportTickets=['first','second'].map(id=>({id,subject:'Test '+id,status:'Open',priority:'Normal',requesterName:'Sample',description:'Sample ticket',messages:[],category:'Technical'}))
}
if(location.pathname==='/super_admin') records.notifications=['Sent','Failed','Queued','Bounced'].map(status=>({id:status,status,subject:'Sample '+status,recipientEmail:'test@example.invalid'})).concat([{id:'example',status:'Delivered',subject:'Invitation to Design preview',recipientName:'Example Ltd',recipientEmail:'test@example.invalid',senderIdentity:'exhibitors@kapt.com',bodyPreview:'Sample invitation',triggerEvent:'Invitation'}])

`
const code=(await workspaceBundle(seed)).outputFiles[0].text
const css=fs.readFileSync('dist/assets/'+fs.readdirSync('dist/assets').find(x=>x.endsWith('.css')),'utf8')
const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
p.setDefaultTimeout(4000)
p.on('pageerror',e=>console.log(e.message))
await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.request().url().endsWith('woff2')?r.fulfill({path:'dist'+new URL(r.request().url()).pathname}):r.abort())
await p.goto('http://localhost:3000/organiser')
await p.addStyleTag({content:css})
await p.addScriptTag({content:code})
const nav=label=>p.locator('aside nav button[aria-label="'+label+'"]').click()
const button=name=>p.getByRole('button',{name,exact:true}).first()
await nav('Invitations')
const search=p.getByRole('searchbox',{name:'Search invitations'})
await search.waitFor()
await button('Awaiting acceptance').click()
await p.getByText('27 of 32 invitations').waitFor()
await button('Awaiting acceptance').click()
const invitationFilter=p.getByRole('combobox',{name:'invitations status'})
assert.equal(await invitationFilter.locator('option[value="sent"]').textContent(),'Awaiting acceptance')
const invitationSort=p.getByRole('combobox',{name:'Sort invitations'})
await invitationSort.selectOption('desc')
await search.fill('Unknown contact')
await p.getByRole('status').filter({hasText:'No matching invitations.'}).waitFor()
assert.equal(await button('Reset').count(),0)
await button('Clear filters').press('Enter')
await search.and(p.locator(':focus-visible')).waitFor()
assert.equal(await invitationSort.inputValue(),'desc')
await p.getByText('32 of 32 invitations',{exact:true}).waitFor()
await button('Reset').press('Enter')
await p.setViewportSize({width:375,height:840})
const toolbar = p.locator('.kapt-filters').filter({has:search})
const toggle = toolbar.getByRole('button',{name:/^Filters/})
assert.equal(await toggle.getAttribute('aria-expanded'),'false')
assert.equal(await invitationSort.isVisible(),false)
await toggle.press('Enter')
await invitationSort.selectOption('desc')
await invitationSort.press('Escape')
assert.equal(await toggle.getAttribute('aria-expanded'),'false')
assert.ok(await toggle.evaluate(el=>el===document.activeElement))
assert.equal(await toolbar.locator('.kapt-filter-summary').innerText(),'Z–A')
await toolbar.getByRole('button',{name:'Reset'}).click()
await toggle.click()
assert.equal(await invitationSort.inputValue(),'')
await toggle.click()
assert.equal(await p.locator('tbody tr').first().evaluate(e=>getComputedStyle(e).display),'block')
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await p.setViewportSize({width:1440,height:960})
if(await button('Invite exhibitor').isVisible()) await button('Invite exhibitor').click()
const input=p.locator('#inv-comp')
await input.fill('Sample company')
const saved=await p.locator('form time').first().getAttribute('datetime')
assert.ok(Date.parse(saved))
const email=p.locator('#inv-email')
await email.fill('abc')
assert.equal(await email.getAttribute('aria-invalid'),null)
await email.press('Tab')
assert.equal(await email.getAttribute('aria-invalid'),'true')
await button('Record invitation').click()
await p.locator('#inv-cname:focus').waitFor()
assert.equal(await p.locator('form [role=alert] button').count(),5)
await p.locator('form [role=alert] button').filter({hasText:'Business email'}).click()
assert.equal(await p.evaluate(()=>document.activeElement.id),'inv-email')
await email.fill('team@example.com')
assert.equal(await email.getAttribute('aria-invalid'),null)
await email.press('/')
assert.equal(await p.getByRole('dialog').count(),0)
await nav('Overview')
await p.keyboard.press('/')
const dialog=p.getByRole('dialog')
await dialog.waitFor()
await dialog.getByText('Invitations',{exact:true}).last().waitFor()
await dialog.getByText('Invitations · Company 1',{exact:true}).waitFor()
await dialog.getByText('Open exhibition · Design preview',{exact:true}).waitFor()
await p.keyboard.press('Escape')
await dialog.waitFor({state:'hidden'})
await p.keyboard.press('g')
await p.keyboard.press('i')
await search.waitFor()
if(await button('Invite exhibitor').isVisible()) await button('Invite exhibitor').click()
assert.equal(await input.inputValue(),'Sample company')
await p.getByText('CSV import',{exact:true}).click()
const csv=p.getByLabel('Paste invitation CSV')
await csv.fill('Sample team,Test Person,email@example.invalid,B1\nX,Test Person,bad email,')
await p.getByText(/Skipped line 2/).waitFor()
assert.equal(await csv.getAttribute('aria-describedby'),'inv-csv-help inv-csv-skipped')
assert.equal(await button('Record invitations (1)').isEnabled(),true)
await csv.fill('Sample team,Test Person,email@example.invalid,B1')
assert.equal(await p.getByText(/Skipped line 2/).count(),0)
await nav('Announcements')
await p.keyboard.press('n')
await p.locator('#ann-title:focus-visible').waitFor()
await p.keyboard.press('n')
assert.equal(await p.locator('#ann-title').inputValue(),'n')
await p.locator('#ann-title').blur()
await p.keyboard.press('n')
await p.locator('#ann-title:focus-visible').waitFor()
await p.locator('#ann-title').blur()
await p.keyboard.press('?')
await dialog.getByText('Keyboard shortcuts',{exact:true}).waitFor()
await p.keyboard.press('Escape')
await dialog.waitFor({state:'hidden'})
await p.context().setOffline(true)
await p.getByText(/Offline. Reconnect/).waitFor()
await p.context().setOffline(false)
await p.getByText(/Offline. Reconnect/).waitFor({state:'hidden'})
await button('Help & Support').click()
await dialog.getByText('Contact support',{exact:true}).click()
await dialog.getByText(/organiser · announcements · Design preview · Chrome/).waitFor()
const requestSubject=dialog.getByLabel('Subject')
const requestDetails=dialog.getByLabel('Details')
await requestSubject.fill('Sample support request')
await dialog.getByRole('button',{name:'Submit request',exact:true}).press('Enter')
await p.locator('#sup-desc:focus-visible').waitFor()
assert.equal(await requestSubject.getAttribute('aria-invalid'),null)
assert.equal(await requestDetails.getAttribute('aria-describedby'),'sup-desc-error')
await requestDetails.fill('Include a sample description.')
assert.equal(await requestDetails.getAttribute('aria-invalid'),null)
assert.equal(await requestDetails.getAttribute('aria-describedby'),'sup-desc-hint')
await p.keyboard.press('Escape')
await dialog.waitFor({state:'hidden'})
await p.goto('http://localhost:3000/exhibitor')
await p.addStyleTag({content:css})
await p.addScriptTag({content:code})
await nav('Connect')
await p.getByText(/Reference [A-Z0-9]{8}/).waitFor()
await button('Retry').click()
await p.getByText('Upcoming meetings',{exact:true}).first().waitFor()
await p.keyboard.press('/')
await dialog.getByText('Checklist · Check lighting',{exact:true}).waitFor()
assert.equal(await dialog.getByText(/Accounts · Sam/).count(),0)
await p.keyboard.press('Escape')
await dialog.waitFor({state:'hidden'})
await nav('Leads')
await p.setViewportSize({width:375,height:840})
await p.keyboard.press('n')
await p.locator('#manual-lead-1:focus-visible').waitFor()
await p.locator('#manual-lead-1').fill('Visitor Sample')
await p.locator('#manual-lead-2').fill('test@example.invalid')
await p.locator('#manual-lead-3').fill('Sample team')
await p.locator('#manual-lead-7').fill('-1')
await button('Save lead').click()
await p.locator('#manual-lead-7:focus').waitFor()
await p.locator('#manual-lead-7').fill('500')
await button('Add lead').click()
await p.getByLabel('Lead notes').fill('Sample note')
const leadSearch=p.getByRole('textbox',{name:'Search leads'})
await leadSearch.fill('No matching test contact')
await p.getByRole('heading',{name:'No matching leads',exact:true}).waitFor()
assert.equal(await p.getByLabel('Lead notes').count(),0)
await button('Clear filters').press('Enter')
await leadSearch.and(p.locator(':focus-visible')).waitFor()
assert.equal(await leadSearch.inputValue(),'')
assert.equal(await p.getByLabel('Lead notes').inputValue(),'Sample note')
await p.context().setOffline(true)
await button('Save qualification').click()
const queue=p.getByText(/Changes queued for sync/)
await queue.waitFor()
await p.context().setOffline(false)
await queue.waitFor({state:'hidden'})
assert.equal(await p.evaluate(()=>window.notesAudit.action),'Lead notes saved')
assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(window.notesAudit)),/Sample note/)
await p.getByLabel('Edit lead rating').selectOption('Hot')
await p.evaluate(()=>window.updateRatingFromAnotherSession())
await button('Save qualification').press('Enter')
await p.waitForFunction(()=>window.ratingAudit?.action==='Lead rating changed')
await p.waitForFunction(()=>document.getElementById('editAssignee')?.value==='Other owner')
assert.match(await p.evaluate(()=>window.ratingAudit.details),/Cold → Hot/)
assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(window.ratingAudit)),/Other owner|Sample note/)
await p.setViewportSize({width:1440,height:960})
await nav('Checklist')
await p.setViewportSize({width:375,height:840})
await p.context().setOffline(true)
await p.getByRole('button',{name:/Check lighting/}).filter({hasText:'Check lighting'}).first().click()
await queue.waitFor()
await p.context().setOffline(false)
await queue.waitFor({state:'hidden'})
await p.setViewportSize({width:1440,height:960})
await p.goto('http://localhost:3000/super_admin')
await p.addStyleTag({content:css})
await p.addScriptTag({content:code})
await nav('Emails')
for (const state of ['Sent','Failed','Queued','Bounced','Logged']){
  await p.locator('main').getByText(state,{exact:true}).first().waitFor()
}
assert.equal(await p.locator('main').getByText('Delivered',{exact:true}).count(),0)
await p.keyboard.press('/')
await dialog.getByText('Accounts · Sam · Sample team',{exact:true}).waitFor()
await dialog.getByText('Tickets · Test second · Open',{exact:true}).click()
await p.getByText('Support ticket queue',{exact:true}).waitFor()
await p.waitForURL(url=>url.searchParams.get('ticket')==='second')
await p.goto('http://localhost:3000/organiser')
await p.addStyleTag({content:css})
await p.addScriptTag({content:code})
await nav('Exhibitions')
await p.keyboard.press('n')
await p.locator('#ev-name:focus-visible').waitFor()
const estimatedCount=p.getByLabel('Expected exhibitors')
assert.equal(await estimatedCount.getAttribute('aria-describedby'),'ev-expected-hint')
for(const count of ['1.5','50001']){
  await estimatedCount.fill(count)
  await button('Submit exhibition').press('Enter')
  const summary=p.getByRole('alert').filter({hasText:'Check the following fields'})
  const countIssue=summary.getByRole('button',{name:/Expected exhibitors.*1 to 50,000/})
  await countIssue.waitFor()
  await p.locator('#ev-name:focus-visible').waitFor()
  await countIssue.press('Enter')
  await p.locator('#ev-expected:focus-visible').waitFor()
  assert.equal(await estimatedCount.getAttribute('aria-describedby'),'ev-expected-error')
}
console.log('PASS presets, mobile cards, drafts, field errors and focus, shortcuts, search, connection, ticket context, retry')
}finally{await browser.close()}
