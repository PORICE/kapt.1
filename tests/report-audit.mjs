import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="\nrecords.auditLogs=JSON.parse(sessionStorage.getItem('report-audit')||'[]')\nmodule.exports.serverTimestamp=()=>new Date()\nmodule.exports.setDoc=async(path,entry)=>{\n if(path!=='auditLogs')throw Error('Unexpected write')\n if(window.rejectAudit)throw Error('Sample audit rejection')\n records.auditLogs.unshift({...entry,id:'log-'+records.auditLogs.length})\n sessionStorage.setItem('report-audit',JSON.stringify(records.auditLogs))\n}\n\nrecords['workspaces/w/leads']=[{id:'lead1',fullName:'Sample Visitor',email:'sample@example.invalid',company:'Sample Company',captureDay:'2030-05-01',source:'Manual entry',rating:'Warm',notes:'Private fixture note',consentGranted:true}]"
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
await nav('Reports')
async function download(click, extension, count) {
  const [file]=await Promise.all([p.waitForEvent('download'),click()])
  assert.ok(file.suggestedFilename().endsWith(extension))
  assert.equal(await file.failure(),null)
  await p.waitForFunction(n=>JSON.parse(sessionStorage.getItem('report-audit')||'[]').length===n,count)
  return file
}
const leads=await download(()=>p.getByText('Leads register (CSV)',{exact:true}).click(),'.csv',1)
assert.match(fs.readFileSync(await leads.path(),'utf8'),/sample@example.invalid/)
const entry=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('report-audit'))[0])
assert.equal(entry.actorUid,'sample')
assert.equal(entry.targetId,'w')
assert.ok(!JSON.stringify(entry).includes('sample@example.invalid'))
assert.ok(!JSON.stringify(entry).includes('Private fixture note'))
assert.equal(entry.details,'Reports · Leads register · CSV · 1 record')
await download(()=>button('Download PDF').click(),'.pdf',2)
await button('Export current view').click()
await download(()=>p.getByText('Export as CSV',{exact:true}).click(),'.csv',3)
await download(()=>p.getByText('Full consolidated ZIP bundle',{exact:true}).click(),'.zip',4)
await p.evaluate(()=>window.rejectAudit=true)
await download(()=>button('Export CSV').click(),'.csv',4)
await p.getByText('Download started, but the audit entry could not be saved.',{exact:true}).waitFor()
await open('super_admin')
await nav('Audit')
await p.getByText('Reports · Leads register · CSV · 1 record',{exact:true}).waitFor()
console.log('PASS report downloads, shared export entry, audit metadata, and failed audit feedback')
}finally{await browser.close()}
