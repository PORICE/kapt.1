import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdirSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {relative,sep} from 'node:path'
import {workspaceBundle} from './workspace-fixture.mjs'

const before = process.env.KAPT_BASELINE === '1'
const capture = process.env.KAPT_CAPTURE === '1'
const folder='docs/phase-9'
if(capture) mkdirSync(folder,{recursive:true})
const seed = `
module.exports.where=field=>field
module.exports.query=(path,...conditions)=>conditions.includes('contactEmail')?'emptyInbox':path
module.exports.serverTimestamp=()=>new Date()
module.exports.setDoc=async path=>{if(path==='bookingProfiles') throw Error('Connection interrupted. Check your network and retry.')}
records.exhibitions.push({...exhibition,id:'second',name:'Trade forum', expectedExhibitors:150})
if(location.pathname==='/organiser') {
  records.invitations = Array.from({length:12},(_,i)=>({id:'invite'+i,exhibitionId:'e',organiserUid:'sample',
    companyName:'Company '+(i+1),contactEmail:'team'+i+'@example.invalid',standNumber:'A'+i,status:i<5?'accepted':'sent',sentCount:1}))
  records.licenceBatches = [{id:'one',organiserUid:'sample',exhibitionId:'e',licenceQuantity:50,assignedCount:12,
    batchCount:1,invoiceNumber:'INV-101',grossAmount:5000,organiserShareAmount:1000,kaptShareAmount:4000,paymentStatus:'Issued'}]
}
if(location.pathname==='/public'||location.pathname==='/exhibitor') records.bookingProfiles=[{...workspace,workspaceId:'w',bookingEnabled:true,qrEnabled:true,
availableDates:['2030-05-01'],timeSlots:['10:00'],representatives:['Rep'],meetingLocation:'A4',durationMinutes:30,bufferMinutes:0,maxDailyBookings:10}]
if(location.pathname==='/exhibitor'){
 records.engagementStats=[workspace]
 let fail=true
 module.exports.getDoc=async path=>{
  if(path==='bookingProfiles' && fail){fail=false;throw Error('Connection interrupted. Check your network and retry.')}
  return getDoc(path)
 }
}
if(location.pathname==='/super_admin') records.notifications=[{id:'example',status:'Delivered',subject:'Invitation to Design preview',recipientName:'Example Ltd',recipientEmail:'test@example.invalid',senderIdentity:'exhibitors@kapt.com',bodyPreview:'Sample invitation',triggerEvent:'Invitation'}]
`
const plugins=before?[{name:'baseline',setup(b){
  const seen=new Map()
  const changed=new Set(execFileSync('git',['diff','--name-only','cab1abe','--','src'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).split(/\r?\n/))
  b.onLoad({filter:/[\\/]src[\\/].+\.tsx?$/},({path})=>{
    const name=relative(process.cwd(),path).split(sep).join('/')
    if(!changed.has(name)||!name.startsWith('src/')||name.endsWith('authContext.tsx')||name.endsWith('firebase/config.ts'))return
    if(!seen.has(name))seen.set(name,execFileSync('git',['show','cab1abe:'+name],{encoding:'utf8'}))
    return {contents:seen.get(name),loader:name.endsWith('tsx')?'tsx':'ts'}
  })
}}]:[]
const bundle=await workspaceBundle(seed,plugins)
const browser=await chromium.launch({channel:'chrome'})
const css='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.css'))
const errors=[]
async function open(role){
 const p=await browser.newPage({viewport:{width:1280,height:900},timezoneId:'Europe/London',reducedMotion:'reduce'})
 p.setDefaultTimeout(5000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.abort())
 async function load(){
   await p.goto('http://localhost:3000/'+role)
   await p.addStyleTag({path:css})
   await p.addScriptTag({content:bundle.outputFiles[0].text})
   await p.waitForTimeout(350)
 }
 await load()
 const nav=async name=>{await p.locator('aside nav').getByRole('button',{name,exact:true}).click();await p.waitForTimeout(200)}
 const shot=async (id,offset=0)=>{
   if(!capture)return
   await p.evaluate(y=>window.scrollTo(0,y),offset)
   await p.waitForTimeout(220)
   await p.screenshot({path:folder+'/'+(before?'before':'after')+'-'+id+'.png'})
   await p.evaluate(()=>window.scrollTo(0,0))
 }
 return {p,nav,load,shot}
}
try{
 {
 const {p,nav,shot}=await open('super_admin')
 if(before)assert.match(await p.locator("main").innerText(),/2,300/)
 await shot(1)
 if(!before)assert.match(await p.locator('main').innerText(),/No dated commercial activity/)
 await nav('Emails')
 await shot(7)
 await p.close()
 }
 {
 const {p,nav,shot,load}=await open('organiser')
 await shot(4)
 await shot(12)
 await nav('Invitations')
 await shot(3)
 await shot(13)
 if(!before){
  await p.getByRole('searchbox',{name:'Search invitations'}).fill('Company 12')
  assert.equal(await p.locator('tbody tr').count(),1)
  await p.getByRole('button',{name:'Reset',exact:true}).click()
  await p.getByRole('button',{name:'Next',exact:true}).click()
  assert.equal(await p.locator('tbody tr').count(),2)
 }
 const openInvite = async () => {
   const trigger = p.getByRole('button',{name:'Invite exhibitor',exact:true})
   if (await trigger.isVisible()) await trigger.click()
 }
 await openInvite()
 await p.locator('#inv-comp').fill('Sample company')
 await nav('Overview')
 await p.keyboard.press('Control+k')
 await p.locator('[cmdk-input]').fill('Trade forum')
 await p.locator('[cmdk-input]').press('Enter')
 await p.waitForTimeout(260)
 await shot(2)
 if(!before) {
   assert.match(await p.locator('main').innerText(),/Active Portals\s+0/)
   await nav('Invitations')
   await openInvite()
   assert.equal(await p.locator('#inv-comp').inputValue(),'')
   assert.match(await p.locator('main').innerText(),/0 of 0 licences remaining/)
   await nav('Overview')
 }
 await load()
 await shot(10)
 if(!before) assert.match(await p.locator('main').innerText(),/Active Portals\s+0/)
 if(!before) {
  await p.keyboard.press('Control+k')
  const input=p.locator('[cmdk-input]')
  await input.fill('Design preview')
  await shot(11)
  await input.press('Enter')
  await p.waitForTimeout(250)
 }else await shot(11)
 await nav('Invitations')
 await shot(14)
 if(!before) {
   await openInvite()
   assert.equal(await p.locator('#inv-comp').inputValue(),'Sample company')
   await p.getByRole('button',{name:'Discard draft'}).click()
   assert.equal(await p.locator('#inv-comp').inputValue(),'')
 }
 await p.close()
 }
 {
 const {p,nav,shot}=await open('exhibitor')
 await shot(5)
 if(!before)assert.match(await p.locator('main').innerText(),/No checklist milestones yet/)
 await nav('Connect')
 await shot(8)
 if(!before){
  await p.getByRole('button',{name:'Retry',exact:true}).first().click()
  await p.getByText('Upcoming meetings',{exact:true}).first().waitFor()
 }
 await p.close()
 }
 {
 const {p,nav,shot}=await open('partner')
 await nav('Stand briefs')
 await shot(9)
 await p.close()
 }
 {
 const {p,shot}=await open('public')
 await p.getByText('Design preview',{exact:true}).first().click()
 const slot=p.getByRole('button',{name:/10:00 available/}).first()
 await slot.click()
 await slot.evaluate(e=>e.scrollIntoView({block:'center'}))
 await shot(6,await p.evaluate(()=>scrollY))
 if(!before)assert.match(await p.locator('main').innerText(),/08:00 Europe\/London/)
 }
 assert.deepEqual(errors,[])
 console.log('Phase 9 checks passed',before?'baseline':'current')
}finally{await browser.close()}
