import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="records['workspaces/w/tasks']=[{id:'t1',title:'Private lighting notes',category:'Stand',completed:false,assignee:'Sample lead',priority:'Normal',dueDate:'2030-05-01'}]\nrecords.auditLogs=JSON.parse(sessionStorage.getItem('sample-audit')||'[]')\nmodule.exports.serverTimestamp=()=>new Date()\nmodule.exports.writeBatch=()=>{const changes=[];return {\n set:(path,data)=>changes.push(()=>{if(path==='auditLogs'){records.auditLogs.unshift({...data,id:'log-'+records.auditLogs.length});sessionStorage.setItem('sample-audit',JSON.stringify(records.auditLogs))}else records[path].push(data)}),\n update:(path,data)=>changes.push(()=>{if(path==='workspaces')Object.assign(workspace,data);else Object.assign(records['workspaces/w/tasks'].find(t=>path.endsWith('/'+t.id)),data)}),\n delete:path=>changes.push(()=>{records['workspaces/w/tasks']=records['workspaces/w/tasks'].filter(t=>!path.endsWith('/'+t.id))}),\n commit:async()=>{if(window.rejectAuditBatch)throw Error('Sample batch rejected');changes.forEach(apply=>apply())}\n}}\nwindow.auditState=()=>({tasks:records['workspaces/w/tasks'],audit:records.auditLogs,readiness:workspace.readinessPercent})"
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
const actions = button('More actions for Private lighting notes')
const dialog = p.getByRole('alertdialog')
const remove = async () => {
  await actions.press('Enter')
  await p.getByRole('menuitem',{name:'Delete task',exact:true}).press('Enter')
  await dialog.getByText(/Private lighting notes/).waitFor()
}
const confirm = p.getByRole('alertdialog').getByRole('button',{name:'Delete task',exact:true})
await remove()
await dialog.getByRole('button',{name:'Keep task',exact:true}).press('Enter')
await dialog.waitFor({state:'hidden'})
await actions.and(p.locator(':focus-visible')).waitFor()
assert.equal(await p.evaluate(()=>window.auditState().tasks.length),1)
await p.evaluate(()=>window.rejectAuditBatch=true)
await remove()
await confirm.click()
await p.getByText('Sample batch rejected',{exact:true}).waitFor()
assert.equal(await p.evaluate(()=>window.auditState().audit.length),0)
assert.equal(await p.evaluate(()=>window.auditState().readiness),40)
await p.evaluate(()=>window.rejectAuditBatch=false)
await remove()
await confirm.click()
await p.getByText('Task deleted',{exact:true}).waitFor()
const state = await p.evaluate(()=>window.auditState())
assert.equal(state.tasks.length,0)
assert.equal(state.readiness,0)
assert.equal(state.audit.length,1)
const entry=state.audit[0]
assert.equal(entry.action,'Checklist task deleted')
assert.equal(entry.actorUid,'sample')
assert.equal(entry.targetId,'w')
assert.equal(entry.details,'Checklist · Task ID: t1')
assert.ok(entry.createdAt)
await open('super_admin')
await nav('Audit')
await p.getByText('Checklist task deleted',{exact:true}).waitFor()
assert.equal(await p.getByText(/Private lighting notes/).count(),0)
console.log('PASS named confirmation, failed batch, deletion audit and private fields excluded')
}finally{await browser.close()}
