import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="records.invitations=[\n{id:'i1',exhibitionId:'e',exhibitionName:exhibition.name,organiserUid:'sample',companyName:'North Hall',contactName:'Sample contact',contactEmail:'invite@example.invalid',standNumber:'A4',status:'sent',sentCount:1},\n{id:'i2',exhibitionId:'e',exhibitionName:exhibition.name,organiserUid:'sample',companyName:'West Hall',contactName:'Sample contact',contactEmail:'removed@example.invalid',standNumber:'B4',status:'revoked',sentCount:1}\n]\nrecords.auditLogs=JSON.parse(sessionStorage.getItem('inv-audit')||'[]')\nrecords.notifications=JSON.parse(sessionStorage.getItem('inv-mails')||'[]')\nmodule.exports.serverTimestamp=()=>new Date()\nmodule.exports.doc=(_,path,id)=>({path,id})\nconst find=ref=>records[ref.path].find(record=>record.id===ref.id)\nconst save=(ref,data)=>{records[ref.path].unshift({...data,id:ref.id});if(ref.path==='auditLogs')sessionStorage.setItem('inv-audit',JSON.stringify(records.auditLogs));if(ref.path==='notifications')sessionStorage.setItem('inv-mails',JSON.stringify(records.notifications))}\nmodule.exports.increment=n=>n\nmodule.exports.updateDoc=async(ref,data)=>Object.assign(find(ref),data)\nmodule.exports.setDoc=async(ref,data)=>save(ref,data)\nmodule.exports.runTransaction=async(_,execute)=>{const mutations=[];await execute({\n get:async ref=>({exists:()=>Boolean(find(ref)),data:()=>find(ref)}),\n update:(ref,data)=>mutations.push(()=>Object.assign(find(ref),data)),\n set:(ref,data)=>mutations.push(()=>save(ref,data))\n});if(window.rejectReminder)throw Error('Sample reminder transaction rejected');mutations.forEach(apply=>apply())}\nwindow.invitationState=()=>({invitations:records.invitations,audit:records.auditLogs,notifications:records.notifications})\nwindow.activateInvite=()=>{records.invitations[0].status='accepted'}\n"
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

await open('organiser')
await nav('Invitations')
await p.setViewportSize({width:375,height:840})
const pending=p.getByRole('row').filter({hasText:'North Hall'})
const revoked=p.getByRole('row').filter({hasText:'West Hall'})
const reminder=button('Log reminder for North Hall')
await pending.getByText('Awaiting acceptance',{exact:true}).waitFor()
await revoked.getByText('Revoked',{exact:true}).waitFor()
assert.equal(await revoked.getByRole('button').count(),0)
const bounds=await reminder.boundingBox()
assert.ok(bounds && bounds.height>=44)
await p.evaluate(()=>window.rejectReminder=true)
await reminder.press('Enter')
await p.getByText('Sample reminder transaction rejected',{exact:true}).waitFor()
let state=await p.evaluate(()=>window.invitationState())
assert.equal(state.invitations[0].sentCount,1)
assert.equal(state.audit.length,0)
assert.equal(state.notifications.length,0)
await p.evaluate(()=>window.rejectReminder=false)
await reminder.press('Enter')
await p.getByText('Reminder recorded in KAPT',{exact:true}).waitFor()
await pending.getByText('2 messages recorded',{exact:true}).waitFor()
state=await p.evaluate(()=>window.invitationState())
assert.equal(state.notifications[0].status,'Logged')
assert.equal(state.audit[0].targetId,'i1')
assert.equal(state.audit[0].details,'Invitations · Recorded messages: 1 → 2')
assert.ok(!JSON.stringify(state.audit).includes('invite@example.invalid'))
await p.evaluate(()=>window.activateInvite())
await reminder.press('Enter')
await p.getByText(/This invitation can no longer be reminded/).waitFor()
await pending.getByText('Activated',{exact:true}).waitFor()
state=await p.evaluate(()=>window.invitationState())
assert.equal(state.invitations[0].sentCount,2)
assert.equal(state.audit.length,1)
assert.equal(state.notifications.length,1)
assert.equal(await pending.getByRole('button').count(),0)
console.log('PASS invitation status, 44px inline reminder, atomic record, retry and stale status')
}finally{await browser.close()}
