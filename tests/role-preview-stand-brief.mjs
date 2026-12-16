import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="\nrecords.auditLogs=JSON.parse(sessionStorage.getItem('role-preview-audit')||'[]')\nmodule.exports.serverTimestamp=()=>new Date()\nmodule.exports.setDoc=async(path,entry)=>{\n if(path!=='auditLogs')throw Error('Unexpected write')\n if(window.rejectAudit)throw Error('Sample audit rejection')\n records.auditLogs.unshift({...entry,id:'log-'+records.auditLogs.length})\n sessionStorage.setItem('role-preview-audit',JSON.stringify(records.auditLogs))\n}\n"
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

await open('super_admin')
const role=p.locator('aside select[aria-label="Switch role view"]')
await role.selectOption('exhibitor')
await role.selectOption('partner')
await p.locator('aside nav button[aria-label="Projects"]').waitFor()
await role.selectOption('default')
await p.locator('aside nav button[aria-label="Audit"]').waitFor()
await role.selectOption('exhibitor')
await p.locator('aside nav button[aria-label="Checklist"]').waitFor()
await role.selectOption('default')
await nav('Audit')
await p.getByText('Role preview ended',{exact:true}).first().waitFor()
const events=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('role-preview-audit')))
assert.deepEqual(events.map(row=>row.action),['Role preview ended','Role preview started','Role preview ended','Role preview switched','Role preview switched'])
assert.ok(events.every(row=>row.actorUid==='sample'&&row.targetId==='sample'&&row.createdAt))
assert.match(events[3].details,/Exhibitor → Partner/)
await open('exhibitor')
await nav('Stand builders')
const dimensions=p.locator('#rfq-dim')
await dimensions.waitFor()
await p.keyboard.press('n')
await p.locator('#rfq-dim:focus').waitFor()
assert.equal(await dimensions.getAttribute('aria-describedby'),'rfq-dim-feedback')
const dimBounds=await dimensions.boundingBox()
const budgetBounds=await p.locator('#rfq-budget').boundingBox()
assert.ok(dimBounds && budgetBounds && budgetBounds.y>dimBounds.y+dimBounds.height)
await button('Close form').press('Enter')
await p.locator('main button[data-create]:focus').waitFor()
assert.equal(await p.getByRole('button',{name:'Create stand brief',exact:true}).count(),1)
await p.keyboard.press('n')
await p.locator('#rfq-dim:focus').waitFor()
await dimensions.fill('8m x 4m')
await button('Close form').click()
await p.keyboard.press('n')
assert.equal(await dimensions.inputValue(),'8m x 4m')
assert.equal(await p.locator('aside select[aria-label="Switch role view"]').count(),0)
console.log('PASS admin role preview history, same identity, stand brief keyboard shortcuts and retained draft')
}finally{await browser.close()}
