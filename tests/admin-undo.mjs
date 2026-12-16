import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="records.users = ['Ava','Leo','Zara'].map(uid=>({id:uid,uid,displayName:uid,organisationName:'Studio '+uid,verificationStatus:uid==='Leo'?'rejected':'pending',role:'organiser'}))\nrecords.auditLogs=[]\nwindow.actions=[]\nmodule.exports.doc=(_,path,id)=>({path,id})\nmodule.exports.serverTimestamp=()=>new Date()\nconst lookup=ref=>records[ref.path]?.find(row=>row.id===ref.id)\nconst update=async(ref,data)=>{if(ref.id==='Zara' && data.verificationStatus==='verified') throw Error('Sample rejected write');Object.assign(lookup(ref),data);window.actions.push([ref.id,data.verificationStatus])}\nconst insert=async(ref,data)=>{if(ref.path==='auditLogs')records.auditLogs.unshift({...data,id:ref.id})}\nmodule.exports.updateDoc=update\nmodule.exports.setDoc=insert\nmodule.exports.getDoc=async ref=>({exists:()=>Boolean(lookup(ref)),data:()=>lookup(ref)})\nmodule.exports.runTransaction=async(_,execute)=>{const writes=[];await execute({get:module.exports.getDoc,update:(...args)=>writes.push(()=>update(...args)),set:(...args)=>writes.push(()=>insert(...args))});for(const write of writes)await write()}\n\nwindow.changeAvaStatus=()=>records.users.find(row=>row.id==='Ava').verificationStatus='rejected'\nwindow.readAudit=()=>records.auditLogs"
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

async function verifyAvaAndZara() {
  await open('super_admin')
  await nav('Accounts')
  await p.getByRole('checkbox',{name:'Select record Ava',exact:true}).click()
  await p.getByRole('checkbox',{name:'Select record Zara',exact:true}).click()
  await button('Verify selected').click()
  await p.getByRole('alertdialog').getByRole('button',{name:'Verify accounts',exact:true}).click()
  await button('Undo').waitFor()
  await p.getByText('Some updates failed. Undo applies to the successful updates.',{exact:true}).waitFor()
}
await verifyAvaAndZara()
await button('Undo').click()
await p.getByText('Bulk change undone',{exact:true}).waitFor()
assert.deepEqual(await p.evaluate(()=>window.actions),[['Ava','verified'],['Ava','pending']])
const events=await p.evaluate(()=>window.readAudit())
assert.equal(events.length,2)
assert.equal(events[0].actorUid,'sample')
assert.equal(events[0].targetId,'Ava')
assert.ok(events[0].createdAt)
assert.match(events[0].details,/Accounts · Verification status: verified → pending/)
await verifyAvaAndZara()
await p.evaluate(()=>window.changeAvaStatus())
await button('Undo').click()
await p.getByText('Undo did not restore every account',{exact:true}).waitFor()
assert.deepEqual(await p.evaluate(()=>window.actions),[['Ava','verified']])
assert.equal(await p.evaluate(()=>window.readAudit().length),1)
console.log('PASS partial bulk writes, successful Undo, stale status rejection and audit values')
}finally{await browser.close()}
