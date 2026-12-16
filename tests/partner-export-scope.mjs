import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="const project={id:'p1',briefId:'brief',quotationId:'quote',partnerUid:'sample',partnerName:'Example partner',exhibitorUid:'local-exhibitor',exhibitorCompany:'Local stand',exhibitionName:'Local expo',contractValue:500,commissionAmount:50,builderNetProceeds:450,stage:'Contract confirmed'}\nrecords.projects=[project,{...project,id:'p2',partnerUid:'other',exhibitorCompany:'Foreign stand',contractValue:9999}]\nconst commission={id:'c1',projectId:'p1',partnerUid:'sample',partnerName:'Example partner',exhibitionName:'Local expo',invoiceNumber:'INV-LOCAL',contractValue:500,commissionRatePercent:10,commissionAmount:50,paymentStatus:'Issued'}\nrecords.commissions=[commission,{...commission,id:'c2',partnerUid:'other',invoiceNumber:'INV-FOREIGN'}]\nrecords.auditLogs=JSON.parse(sessionStorage.getItem('partner-scope-audit')||'[]')\nmodule.exports.serverTimestamp=()=>new Date()\nmodule.exports.doc=(_,path,id)=>({path,id})\nconst find=ref=>records[ref.path].find(record=>record.id===ref.id)\nconst save=(ref,data)=>{records[ref.path].unshift({...data,id:ref.id});sessionStorage.setItem('partner-scope-audit',JSON.stringify(records.auditLogs))}\nmodule.exports.updateDoc=async(ref,data)=>Object.assign(find(ref),data)\nmodule.exports.setDoc=async(ref,data)=>save(ref,data)\nmodule.exports.runTransaction=async(_,execute)=>{const writes=[];await execute({get:async ref=>({exists:()=>Boolean(find(ref)),data:()=>find(ref)}),update:(ref,data)=>writes.push(()=>Object.assign(find(ref),data)),set:(ref,data)=>writes.push(()=>save(ref,data))});if(window.rejectProject)throw Error('Sample project transaction rejected');writes.forEach(write=>write())}\nwindow.projectState=()=>({project,audit:records.auditLogs})\nwindow.changeStage=()=>{project.stage='Installation'}\n"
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

await open('partner')
await nav('Projects')
const stage=p.getByLabel('Project stage for Local stand')
await stage.waitFor()
assert.equal(await p.getByLabel('Project stage for Foreign stand').count(),0)
async function currentCsv() {
  await button('Export current view').click()
  const [result]=await Promise.all([p.waitForEvent('download'),p.getByText('Export as CSV',{exact:true}).click()])
  return fs.readFileSync(await result.path(),'utf8')
}
let csv=await currentCsv()
assert.match(csv,/Local stand/)
assert.doesNotMatch(csv,/Foreign stand|9999|local-exhibitor/)
await p.evaluate(()=>window.rejectProject=true)
await stage.selectOption('Fabrication')
await p.getByText('Sample project transaction rejected',{exact:true}).waitFor()
await p.waitForFunction(()=>document.querySelector('[aria-label="Project stage for Local stand"]')?.value==='Contract confirmed')
let state=await p.evaluate(()=>window.projectState())
assert.equal(state.project.stage,'Contract confirmed')
assert.equal(state.audit.filter(row=>row.targetType==='project').length,0)
await p.evaluate(()=>window.rejectProject=false)
await stage.selectOption('Fabrication')
await p.getByText('Project stage updated',{exact:true}).waitFor()
state=await p.evaluate(()=>window.projectState())
const event=state.audit.find(row=>row.targetType==='project')
assert.equal(event.actorUid,'sample')
assert.equal(event.targetId,'p1')
assert.equal(event.details,'Partner Projects · Stage: Contract confirmed → Fabrication')
assert.ok(!event.details.includes('Local stand'))
await p.evaluate(()=>window.changeStage())
await stage.selectOption('Completed')
await p.getByText(/The project stage changed/).waitFor()
await p.waitForFunction(()=>document.querySelector('[aria-label="Project stage for Local stand"]')?.value==='Installation')
assert.equal(await p.evaluate(()=>window.projectState().audit.filter(row=>row.targetType==='project').length),1)
await nav('Commissions')
await p.getByText('INV-LOCAL',{exact:true}).waitFor()
assert.equal(await p.getByText('INV-FOREIGN',{exact:true}).count(),0)
csv=await currentCsv()
assert.match(csv,/INV-LOCAL/)
assert.doesNotMatch(csv,/INV-FOREIGN/)
console.log('PASS partner export scope, atomic stage audit, failed write, and stale stage refresh')
}finally{await browser.close()}
