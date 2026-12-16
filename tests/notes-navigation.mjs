import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="records.engagementStats=[workspace]; exhibition.status='Preparing'\nrecords.bookingProfiles=[{...workspace,workspaceId:'w',bookingEnabled:true,qrEnabled:true,availableDates:['2030-05-01'],timeSlots:['10:00','11:00'],representatives:['Rep'],meetingLocation:'A4',durationMinutes:30,bufferMinutes:0,maxDailyBookings:10}]\nrecords.appointments=[{id:'existing',workspaceId:'w',ownerUid:'sample',exhibitionId:'e',slotDate:'2030-05-01',slotTime:'10:00',visitorName:'Sample Visitor',visitorEmail:'sample@example.invalid',visitorCompany:'Example team',assignedRep:'Rep',meetingLocation:'A4',passCode:'PASS-1234',durationMinutes:30,status:'Scheduled',source:'exhibitor_manual'}]\nrecords['bookingProfiles/w/bookedSlots']=[{id:'2030-05-01_1000',status:'Booked'}]; records.workspaces.push({...workspace,id:'w2',companyName:'Second workspace',standNumber:'B2'}); module.exports.serverTimestamp=()=>new Date(); module.exports.updateDoc=async(path,data)=>{Object.assign(workspace,data)}"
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
await nav('Checklist')
const note = p.getByLabel('Internal team notes')
const dialog = p.getByRole('alertdialog',{name:'Leave with unsaved team notes?'})
await note.fill('Draft note')
assert.equal(await p.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false)
await nav('Budget')
await dialog.getByRole('button',{name:'Keep editing'}).click()
assert.equal(await note.inputValue(),'Draft note')
assert.equal(new URL(p.url()).hash,'#exhibitor/tasks')
await p.evaluate(()=>location.hash='exhibitor/budget')
await dialog.getByRole('button',{name:'Keep editing'}).click()
assert.equal(new URL(p.url()).hash,'#exhibitor/tasks')
assert.equal(await note.inputValue(),'Draft note')
await p.keyboard.press('/')
await p.getByRole('dialog').getByRole('combobox').fill('B2')
await p.getByRole('option',{name:/Switch workspace.*B2/}).click()
await dialog.getByRole('button',{name:'Keep editing'}).click()
assert.equal(new URL(p.url()).searchParams.get('workspace'),'w')
await nav('Budget')
await dialog.getByRole('button',{name:'Discard edits'}).click()
await p.waitForURL(url=>url.hash==='#exhibitor/budget')
await nav('Checklist')
assert.equal(await note.inputValue(),'')
await note.fill('Saved note')
await button('Save notes').click()
await p.getByText('Team notes saved',{exact:true}).waitFor()
await nav('Budget')
await p.waitForURL(url=>url.hash==='#exhibitor/budget')
await nav('Checklist')
assert.equal(await note.inputValue(),'Saved note')
console.log('PASS unsaved notes on sidebar navigation, hash changes, workspace switching and browser exit')
}finally{await browser.close()}
