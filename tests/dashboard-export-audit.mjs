import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="\nrecords.auditLogs=JSON.parse(sessionStorage.getItem('dashboard-export-audit')||'[]')\nmodule.exports.serverTimestamp=()=>new Date()\nmodule.exports.setDoc=async(path,entry)=>{\n if(path!=='auditLogs')throw Error('Unexpected write')\n if(window.rejectAudit)throw Error('Sample audit rejection')\n records.auditLogs.unshift({...entry,id:'log-'+records.auditLogs.length})\n sessionStorage.setItem('dashboard-export-audit',JSON.stringify(records.auditLogs))\n}\n"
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

const records=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('dashboard-export-audit')||'[]'))
let expected=0
async function download(click, extension) {
  const [file]=await Promise.all([p.waitForEvent('download'),click()])
  assert.ok(file.suggestedFilename().endsWith(extension))
  assert.equal(await file.failure(),null)
  expected++
  await p.waitForFunction(count=>JSON.parse(sessionStorage.getItem('dashboard-export-audit')||'[]').length===count,expected)
  return (await records())[0]
}
for(const [role,tab,source] of [
 ['organiser','Analytics','Organiser / Analytics'],
 ['partner','Projects','Partner / Projects'],
 ['super_admin','Overview','Super Admin / Overview'],
 ['exhibitor','Leads','Exhibitor / Leads'],
]){
 await open(role)
 await nav(tab)
 await button('Export current view').click()
 const row=await download(()=>p.getByText('Export as CSV',{exact:true}).click(),'.csv')
 assert.equal(row.actorUid,'sample')
 assert.equal(row.targetId,'sample')
 assert.ok(row.details.startsWith(source+' · CSV'))
 assert.ok(!row.details.includes('Example Ltd'))
}
await open('organiser')
await nav('Analytics')
const report=await download(()=>button('Performance report').click(),'.html')
assert.equal(report.targetType,'exhibition')
assert.equal(report.targetId,'e')
assert.equal((await download(()=>button('Export CSV').click(),'.csv')).targetId,'e')
await open('super_admin')
await nav('Licences')
await download(()=>button('Ledger CSV').click(),'.csv')
await nav('Overview')
await p.keyboard.press('/')
const search = p.getByRole('dialog').getByRole('combobox')
await search.fill('Export current view as CSV')
const searched = await download(()=>p.getByRole('option',{name:/Export current view as CSV/}).click(),'.csv')
assert.ok(searched.details.startsWith('Super Admin / Overview · CSV'))
await open('exhibitor')
await nav('Reports')
await p.evaluate(()=>window.print=()=>{window.printOpened=true})
await button('Print / PDF').click()
await p.waitForFunction(count=>window.printOpened&&JSON.parse(sessionStorage.getItem('dashboard-export-audit')).length===count,++expected)
assert.equal((await records())[0].action,'Report print requested')
assert.equal((await records())[0].targetType,'workspace')
await open('super_admin')
await nav('Audit')
await p.getByText('Report print requested',{exact:true}).waitFor()
assert.equal(await p.getByText('Export initiated',{exact:true}).count(),8)
console.log('PASS all dashboard roles, direct exports, print request, and single audit entry per export')
}finally{await browser.close()}
