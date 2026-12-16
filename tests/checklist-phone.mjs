import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'

const bundle=await workspaceBundle(`
module.exports.serverTimestamp=()=>new Date()
const path='workspaces/w/tasks'
const list=records[path]=[]
window.writes=[]
const save=async (ops)=>{
 if(!navigator.onLine)await new Promise(resolve=>window.addEventListener('online',resolve,{once:true}))
 if(window.rejectSave)throw Error('Connection interrupted. Try again.')
 window.writes.push(ops)
 for(const [key,data] of ops){
 if(key===path && data.title) list.push({...data})
 else if(key.startsWith(path+'/')){
 const i=list.findIndex(t=>t.id===key.split('/').pop())
 if(i<0)throw Error('Task missing')
 if(data===null) list.splice(i,1)
 else list[i]={...list[i],...data}
 }
 else if(key==='auditLogs') continue
 else if(key==='workspaces')Object.assign(workspace,data)
 else throw Error('Unexpected path '+key)
 }
}
module.exports.writeBatch=()=>{const ops=[];return {delete:key=>ops.push([key,null]),set:(...args)=>ops.push(args),update:(...args)=>ops.push(args),commit:()=>save(ops)}}
module.exports.updateDoc=module.exports.setDoc=(...args)=>save([args])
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
 await nav('Checklist')
 await p.setViewportSize({width:375,height:840})
 const name=p.locator('#task-name')
 const category=p.locator('#task-category')
 const notes=p.getByLabel('Internal team notes')
 const task=p.getByRole('button',{name:/^Check lighting/}).first()
 const queued=p.getByText(/Changes queued for sync/)
 const offline=()=>p.context().setOffline(true)
 async function reconnect(){
   await queued.waitFor()
   await p.context().setOffline(false)
   await queued.waitFor({state:'hidden'})
 }
 await name.fill('Check lighting')
 await category.fill('X')
 await button('Add').click()
 await p.locator('#task-category:focus').waitFor()
 await category.fill('Lighting')
 await offline()
 await button('Add').click()
 await reconnect()
 await task.waitFor()
 assert.equal(await p.evaluate(()=>window.writes[0].length),3)
 assert.equal(await p.evaluate(()=>window.writes[0].find(([path])=>path==='auditLogs')[1].action),'Checklist task created')
 await task.press('Enter')
 const undo=button('Undo')
 await undo.waitFor()
 await p.waitForTimeout(500)
 const box=await undo.boundingBox()
 assert.ok(box.height>=44 && box.y+box.height<(await p.locator('.workspace-shortcuts').boundingBox()).y)
 await undo.click()
 await p.getByText('Task change undone',{exact:true}).waitFor()
 await task.waitFor()
 assert.equal(await p.evaluate(()=>window.writes.at(-1).find(([path])=>path==='workspaces')[1].readinessPercent),0)
 assert.match(await p.evaluate(()=>window.writes.at(-1).find(([path])=>path==='auditLogs')[1].details),/Complete → Open/)
 await notes.fill('Check with the stand team')
 await offline()
 await button('Save notes').click({timeout:12000})
 await reconnect()
 await p.getByText('Team notes saved',{exact:true}).waitFor()
 assert.deepEqual(await p.evaluate(()=>Object.keys(window.writes.at(-1)[0][1]).sort()),['teamNotes','updatedAt'])
 await notes.fill('Retry sample')
 await p.evaluate(()=>window.rejectSave=true)
 await button('Save notes').click()
 await p.getByText(/Your notes are still here/).waitFor()
 assert.equal(await notes.inputValue(),'Retry sample')
 await p.evaluate(()=>window.rejectSave=false)
 await button('Save notes').click()
 await p.waitForFunction(()=>window.writes.at(-1)[0][1].teamNotes==='Retry sample')
 const actions=button('More actions for Check lighting')
 await actions.click({timeout:12000})
 const remove=p.getByRole('menuitem',{name:'Delete task',exact:true})
 const menuItem=await remove.boundingBox()
 assert.ok(menuItem.height>=44)
 await remove.click()
 const dialog=p.getByRole('dialog').or(p.getByRole('alertdialog'))
 await dialog.getByText(/Check lighting/).waitFor()
 await offline()
 await dialog.getByRole('button',{name:'Delete task'}).click()
 await reconnect()
 await button('Load starter checklist').click({timeout:12000})
 await p.waitForFunction(()=>window.writes.at(-1).length===9)
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 console.log('PASS phone validation, offline add, keyboard toggle, undo, notes isolation, retry, offline deletion and starter batch')
} finally {await browser.close()}
