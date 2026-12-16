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
 module.exports.updateDoc=async (path,data)=>{
   if(path!=='workspaces/w/leads/l'||Object.keys(data).sort().join(',')!=='notes,updatedAt')throw Error('Unexpected write')
   await confirmWrite()
 }
 module.exports.writeBatch=()=>({update:()=>{},set:()=>{},commit:confirmWrite})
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
await p.setViewportSize({width:375,height:840})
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
assert.equal(await p.locator('form [role=alert] button').count(),2)
await p.locator('form [role=alert] button').last().click()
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
await nav('Announcements')
await p.keyboard.press('n')
await p.locator('#ann-title').waitFor()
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
await p.locator('#manual-lead-1').fill('Visitor Sample')
await p.locator('#manual-lead-2').fill('test@example.invalid')
await p.locator('#manual-lead-3').fill('Sample team')
await p.locator('#manual-lead-7').fill('-1')
await button('Save lead').click()
await p.locator('#manual-lead-7:focus').waitFor()
await p.locator('#manual-lead-7').fill('500')
await button('Add lead').click()
await p.getByLabel('Lead notes').fill('Sample note')
await p.context().setOffline(true)
await button('Save qualification').click()
const queue=p.getByText(/Changes queued for sync/)
await queue.waitFor()
await p.context().setOffline(false)
await queue.waitFor({state:'hidden'})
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
console.log('PASS presets, mobile cards, drafts, blur, error summary, focus, search, shortcuts, connection, ticket context, retry')
}finally{await browser.close()}
