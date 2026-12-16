import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="records.engagementStats=[workspace]; exhibition.status='Preparing'\nrecords.bookingProfiles=[{...workspace,workspaceId:'w',bookingEnabled:true,qrEnabled:true,availableDates:['2030-05-01'],timeSlots:['10:00','11:00'],representatives:['Rep'],meetingLocation:'A4',durationMinutes:30,bufferMinutes:0,maxDailyBookings:10}]\nrecords.appointments=[{id:'existing',workspaceId:'w',ownerUid:'sample',exhibitionId:'e',slotDate:'2030-05-01',slotTime:'10:00',visitorName:'Sample Visitor',visitorEmail:'sample@example.invalid',visitorCompany:'Example team',assignedRep:'Rep',meetingLocation:'A4',passCode:'PASS-1234',durationMinutes:30,status:'Scheduled',source:'exhibitor_manual'}]\nrecords['bookingProfiles/w/bookedSlots']=[{id:'2030-05-01_1000',status:'Booked'}]\nconst getAppointment=ref=>records.appointments.find(appointment=>appointment.id===ref.id)\nmodule.exports.doc=(_,path,id,child)=> path==='appointments' ? {path,id} : path==='bookingProfiles'&&child==='bookedSlots' ? 'bookingProfiles/w/bookedSlots' : path\nmodule.exports.serverTimestamp=()=>new Date()\nmodule.exports.increment=n=>n\nmodule.exports.setDoc=async path=>{if(path==='notifications')throw Error('Simulated email log failure')}\nmodule.exports.updateDoc=async (ref,data)=>{if(ref.path==='appointments')Object.assign(getAppointment(ref),data)}\nmodule.exports.writeBatch=()=>{const operations=[];return {set:(ref,data)=>operations.push([ref,data]),commit:async()=>{\n  const appointment=operations.find(([ref])=>ref.path==='appointments')[1]\n  records.appointments.push(appointment)\n  records['bookingProfiles/w/bookedSlots'].push(operations[0][1])\n  window.savedMeeting=appointment\n}}}\nmodule.exports.runTransaction=async (_,run)=>{const writes=[];await run({\n  get:async ref=>({exists:()=>Boolean(getAppointment(ref)),data:()=>getAppointment(ref)}),\n  update:(ref,data)=>writes.push(()=>Object.assign(getAppointment(ref),data)),\n  delete:ref=>writes.push(()=>{records[ref].shift()})\n});writes.forEach(write=>write());window.cancelled=writes.length}\n"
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
async function open(role){
 await p.goto('http://localhost:3000/'+role)
 await p.addStyleTag({content:css})
 await p.addScriptTag({content:code})
}

 await open('exhibitor')
 await nav('Connect')
 await p.setViewportSize({width:375,height:840})
 await button('Add meeting').waitFor()
 await p.keyboard.press('n')
 const time=p.getByLabel('Meeting time')
 await time.waitFor()
 assert.equal(await time.inputValue(),'11:00')
 assert.equal(await time.locator('option[value="10:00"]').isDisabled(),true)
 await button('Confirm & lock time slot').click()
 await p.locator('#connect-visitor-name:focus').waitFor()
 await p.getByLabel('Visitor full name').fill('New Visitor')
 await p.getByLabel('Work email').fill('visitor@example.invalid')
 await p.getByLabel('Company name').fill('Local sample')
 await button('Confirm & lock time slot').click()
 await p.getByText('Meeting booked',{exact:true}).waitFor()
 await p.waitForFunction(()=>window.savedMeeting?.slotTime==='11:00')
 const newVisitor = p.getByText('New Visitor · Local sample',{exact:true})
 await newVisitor.waitFor()
 const newRow = newVisitor.locator('../..')
 const more = newRow.getByRole('button',{name:'More actions for New Visitor'})
 const target = await more.boundingBox()
 assert.ok(target && target.height>=44 && target.width>=44)
 await newRow.getByRole('button',{name:'Check in',exact:true}).press('Enter')
 await newRow.getByText('Checked in',{exact:true}).waitFor()
 await newRow.getByRole('button',{name:'Complete',exact:true}).press('Enter')
 await newRow.getByText('Completed',{exact:true}).waitFor()

 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await p.getByRole('button',{name:'More actions for Sample Visitor'}).press('Enter')
 await p.getByRole('menuitem',{name:'Cancel appointment'}).press('Enter')
 await p.getByText(/Cancel the appointment with Sample Visitor.*10:00/).waitFor()
 await button('Keep appointment').click()
 assert.equal(await p.evaluate(()=>window.cancelled),undefined)
 await button('More actions for Sample Visitor').click()
 await p.getByRole('menuitem',{name:'Cancel appointment'}).click()
 await p.getByRole('alertdialog').getByRole('button',{name:'Cancel appointment',exact:true}).click()
 await p.waitForFunction(()=>window.cancelled===2)
 await p.getByText('Appointment cancelled',{exact:true}).waitFor()
 console.log('PASS mobile Connect booking, slot selection, confirmation, cancel guard and atomic release')
}finally{await browser.close()}
