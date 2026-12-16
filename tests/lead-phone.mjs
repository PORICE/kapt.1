import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'

const bundle=await workspaceBundle(`
module.exports.serverTimestamp=()=>new Date()
const leads=records['workspaces/w/leads']=[{id:'existing',email:'hello@example.invalid',fullName:'Test visitor',company:'Sample team',source:'Manual entry',rating:'Warm',captureDay:'2030-01-01',notes:''}]
module.exports.writeBatch=()=>{
 const writes=[]
 return {
  set:(key,data)=>writes.push([key,data]),
  commit:async()=>{
   if(window.rejectLead)throw Error('Sample lead write rejected')
   if(writes.length!==2 || writes[0][0]!=='workspaces' || writes[1][0]!=='auditLogs')throw Error('Unexpected write')
   window.created=writes[0][1]
   window.leadAudit=writes[1][1]
   leads.push(window.created)
  }
 }
}
`)
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.abort())
 async function open(role){
   await p.goto('http://localhost:3000/'+role)
   await p.addStyleTag({path:'dist/assets/'+fs.readdirSync('dist/assets').find(x=>x.endsWith('.css'))})
   await p.addScriptTag({content:bundle.outputFiles[0].text})
 }
 const nav=label=>p.locator('aside nav button[aria-label="'+label+'"]').click()
 const button=name=>p.getByRole('button',{name,exact:true}).first()
 await open('exhibitor')
 await nav('Leads')
 await p.setViewportSize({width:375,height:840})
 await button('Add lead').click()
 const email=p.locator('#manual-lead-2')
 await p.locator('#manual-lead-1').fill('Visitor Sample')
 await email.fill('HELLO@example.invalid')
 assert.equal(await p.locator('#manual-lead-2-feedback').count(),0)
 await email.press('Tab')
 await p.locator('#manual-lead-2-feedback').waitFor()
 await p.locator('#manual-lead-3').fill('Sample team')
 await button('Save lead').click()
 await p.locator('#manual-lead-2:focus').waitFor()
 assert.equal(await p.evaluate(()=>window.created),undefined)
 await email.fill('visitor@example.invalid')
 await p.locator('#manual-lead-2-feedback').waitFor({state:'hidden'})
 await p.locator('#manual-lead-8').fill('Follow up on Friday.')
 await p.evaluate(()=>window.rejectLead=true)
 await button('Save lead').click()
 await p.getByText('Sample lead write rejected',{exact:true}).waitFor()
 assert.equal(await p.evaluate(()=>window.created),undefined)
 assert.equal(await p.evaluate(()=>window.leadAudit),undefined)
 assert.equal(await p.locator('#manual-lead-8').inputValue(),'Follow up on Friday.')
 await p.evaluate(()=>window.rejectLead=false)
 await button('Save lead').click()
 await p.getByText('Lead saved',{exact:true}).waitFor()
 await p.waitForFunction(()=>document.querySelector('[aria-label="Lead notes"]')?.value==='Follow up on Friday.')
 assert.equal(await p.evaluate(()=>window.created.email),'visitor@example.invalid')
 const entry=await p.evaluate(()=>window.leadAudit)
 assert.ok(entry.createdAt)
 assert.equal(entry.actorUid,'sample')
 assert.equal(entry.targetId,'w')
 assert.match(entry.details,/Exhibitor Leads · Manual entry · Lead ID: lead-/)
 assert.doesNotMatch(JSON.stringify(entry),/visitor@example.invalid|Follow up on Friday|Visitor Sample/)
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 console.log('PASS mobile duplicate prevention, correction, save and selected lead')
} finally {await browser.close()}
