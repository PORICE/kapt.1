import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed=`records.engagementStats=[workspace]; exhibition.status='Preparing'
records.bookingProfiles=[{...workspace,workspaceId:'w',bookingEnabled:true,qrEnabled:true,availableDates:['2030-05-01'],timeSlots:['10:00','11:00','12:00'],representatives:['Rep'],meetingLocation:'A4',durationMinutes:30,bufferMinutes:0,maxDailyBookings:10}]
records.appointments=[{id:'existing',workspaceId:'w',ownerUid:'sample',exhibitionId:'e',slotDate:'2030-05-01',slotTime:'10:00',visitorName:'Sample Visitor',visitorEmail:'sample@example.invalid',visitorCompany:'Example team',assignedRep:'Rep',meetingLocation:'A4',passCode:'PASS-1234',durationMinutes:30,status:'Scheduled',source:'exhibitor_manual'}]
records['bookingProfiles/w/bookedSlots']=[{id:'2030-05-01_1000',status:'Booked'}]
const getAppointment=ref=>records.appointments.find(appointment=>appointment.id===ref.id)
module.exports.doc=(_,path,id,child)=> path==='appointments' ? {path,id} : path==='bookingProfiles'&&child==='bookedSlots' ? 'bookingProfiles/w/bookedSlots' : path
module.exports.serverTimestamp=()=>new Date()
module.exports.increment=n=>n
module.exports.setDoc=async (path,data)=>{if(path==='notifications')throw Error('Simulated email log failure');if(path==='auditLogs')window.exportAudit=data}
module.exports.updateDoc=async (ref,data)=>{if(ref.path==='appointments')Object.assign(getAppointment(ref),data)}
module.exports.writeBatch=()=>{const operations=[];return {set:(ref,data)=>operations.push([ref,data]),commit:async()=>{
  const appointment=operations.find(([ref])=>ref.path==='appointments')[1]
  records.appointments.push(appointment)
  records['bookingProfiles/w/bookedSlots'].push(operations[0][1])
  for (const [ref,data] of operations) if(ref==="auditLogs") saveAudit(data)
  window.savedMeeting=appointment
}}}

records.auditLogs = window.meetingAudit = []
function saveAudit(data) {
  records.auditLogs.push({...data, id:'event-'+records.auditLogs.length})
}
const profile = window.storedProfile = {...records.bookingProfiles[0]}
const slots = records['bookingProfiles/w/bookedSlots']
window.meetingSlots = slots
module.exports.runTransaction = async (_,run) => {
  const writes = []
  const result = await run({
    get:async ref => ref === 'bookingProfiles' ? {exists:()=>true,data:()=>({...profile})} : ref.path === 'appointments'
      ? {exists:()=>Boolean(getAppointment(ref)),data:()=>getAppointment(ref)}
      : {exists:()=>window.conflict},
    update:(ref,data)=>writes.push(()=>Object.assign(ref==='bookingProfiles'?profile:getAppointment(ref),data)),
    set:(ref,data)=>writes.push(()=>ref==='auditLogs'?saveAudit(data):slots.push(data)),
    delete:()=>writes.push(()=>slots.shift())
  })
  if(window.rejectMeeting) throw Error('Meeting save rejected')
  writes.forEach(write=>write())
  if(records.appointments[0].status==='Cancelled') window.cancelled=writes.length
  return result
}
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
 await more.click()
 const [file]=await Promise.all([p.waitForEvent('download'),p.getByRole('menuitem',{name:'Download calendar invite'}).click()])
 assert.ok(file.suggestedFilename().endsWith('.ics'))
 await p.waitForFunction(()=>window.exportAudit?.targetId==='w')
 assert.equal(await p.evaluate(()=>window.exportAudit.details),'Exhibitor / Connect · ICS · 1 record')
 await p.evaluate(()=>window.rejectMeeting=true)
 await newRow.getByRole('button',{name:'Check in',exact:true}).click()
 await p.getByText('Meeting save rejected',{exact:true}).waitFor()
 assert.deepEqual(await p.evaluate(()=>[window.savedMeeting.status,window.meetingAudit.length]),['Scheduled',2])
 await p.evaluate(()=>window.rejectMeeting=false)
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
 await p.waitForFunction(()=>window.cancelled===3)
 await p.getByText('Appointment cancelled',{exact:true}).waitFor()
 const entries = await p.evaluate(()=>window.meetingAudit)
 assert.deepEqual(entries.map(item=>item.action),['Appointment created','Lead created',...Array(3).fill('Appointment status changed')])
 assert.deepEqual(entries.slice(2).map(item=>item.details.split(' · ').at(-1)),[
  'Scheduled → Checked in','Checked in → Completed','Scheduled → Cancelled'
 ])
 for (const entry of entries) {
  assert.equal(entry.actorUid,'sample')
  assert.equal(entry.targetId,'w')
  assert.ok(entry.createdAt && entry.actorName)
  assert.match(entry.details,/Exhibitor Connect · Appointment ID:/)
 }
 assert.doesNotMatch(JSON.stringify(entries),/Visitor|example.invalid|PASS-1234/)
 await p.setViewportSize({width:1440,height:960})
 await open('exhibitor')
 await nav('Connect')
 await p.getByText('Sample Visitor · Example team',{exact:true}).click()
 const save = button('Save appointment')
 await p.getByPlaceholder(/Capture discussion/).fill('Confidential agenda')
 await p.locator('form').filter({has:save}).locator('select').last().selectOption('11:00')
 await p.evaluate(()=>window.conflict=true)
 await save.click()
 await p.getByText('That time was just reserved. Choose another slot.',{exact:true}).waitFor()
 assert.deepEqual(await p.evaluate(()=>[window.meetingSlots.map(x=>x.id),window.meetingAudit.length]),[['2030-05-01_1000'],0])
 await p.evaluate(()=>window.conflict=false)
 await save.click()
 await p.getByText('Note: Confidential agenda').waitFor()
 assert.deepEqual(await p.evaluate(()=>window.meetingSlots.map(x=>x.id)),['2030-05-01_1100'])
 const log = await p.evaluate(()=>window.meetingAudit)
 assert.equal(log.length,2)
 assert.match(log[0].details,/Scheduled → Rescheduled/)
 assert.match(log[1].details,/Time slot, Notes/)
 assert.doesNotMatch(JSON.stringify(log),/Confidential agenda/)
 await p.getByText('Note: Confidential agenda').waitFor()
 if (!(await save.isVisible())) await p.getByText('Sample Visitor · Example team',{exact:true}).click()
 await save.click()
 await p.waitForTimeout(300)
 assert.equal(await p.evaluate(()=>window.meetingAudit.length),2)
 await open('exhibitor')
 await nav('Connect')
 await p.setViewportSize({width:375,height:840})
 await button('Configure availability & slots').click()
 const dates = p.getByLabel('Available dates')
 const times = p.getByLabel('Time slots')
 const location = p.getByLabel('Meeting location')
 const submit = button('Save availability & QR settings')
 await dates.fill('2030-02-30')
 await times.fill('24:00')
 await submit.click()
 await p.locator('#availability-datesCsv:focus').waitFor()
 assert.equal(await times.getAttribute('aria-invalid'),'true')
 assert.equal(await p.evaluate(()=>window.meetingAudit.length),0)
 await dates.fill('2030-05-01')
 await times.fill('10:00, 11:00, 12:00')
 await location.fill('Private room')
 const bookingSwitch = p.getByRole('switch',{name:'Public booking active'})
 await bookingSwitch.scrollIntoViewIfNeeded()
 const track = await bookingSwitch.locator('.glass-switch-track').boundingBox()
 await p.mouse.move(track.x+36,track.y+15)
 await p.mouse.down()
 await p.mouse.move(track.x+12,track.y+15,{steps:6})
 await p.mouse.up()
 assert.equal(await bookingSwitch.isChecked(),false)
 await bookingSwitch.press('Space')
 assert.equal(await bookingSwitch.isChecked(),true)
 await bookingSwitch.click()
 assert.equal(await bookingSwitch.isChecked(),false)
 await p.getByLabel('Stand QR check-in active').uncheck()
 await p.evaluate(()=>{window.storedProfile.meetingLocation='Concurrent edit'})
 await submit.click()
 await p.getByText(/These settings changed in another session/).first().waitFor()
 assert.equal(await p.evaluate(()=>window.storedProfile.bookingEnabled),true)
 await p.evaluate(()=>{
  window.storedProfile.meetingLocation='A4'
  window.storedProfile.maxDailyBookings=18
  window.rejectMeeting=true
 })
 await submit.click()
 await p.getByText('Meeting save rejected',{exact:true}).waitFor()
 assert.equal(await p.evaluate(()=>window.meetingAudit.length),0)
 await p.evaluate(()=>window.rejectMeeting=false)
 await submit.click()
 await p.getByText('Booking and QR settings updated.',{exact:true}).first().waitFor()
 const settings = await p.evaluate(()=>({profile:window.storedProfile,events:window.meetingAudit}))
 assert.equal(settings.profile.maxDailyBookings,18)
 assert.equal(settings.profile.meetingLocation,'Private room')
 assert.deepEqual(settings.events.map(row=>row.action),['Booking settings updated','Public booking changed','QR check-in changed'])
 assert.doesNotMatch(JSON.stringify(settings.events),/Private room/)
 for(const event of settings.events.slice(1)) assert.match(event.details,/Active → Paused/)
 await button('Configure availability & slots').click()
 await submit.click()
 await button('Configure availability & slots').waitFor()
 assert.equal(await p.evaluate(()=>window.meetingAudit.length),3)
 console.log('PASS Connect availability, conflict, rollback, audit and unchanged save')
 console.log('PASS mobile Connect booking, slot selection, confirmation, cancel guard and atomic release')
}finally{await browser.close()}
