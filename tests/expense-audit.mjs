import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="const expensePath='workspaces/w/expenses'\nrecords[expensePath]=[{id:'x1',title:'Venue deposit',category:'Exhibition space',estimatedAmount:1000,committedAmount:1000,actualAmount:0,source:'manual'}]\nrecords.auditLogs=JSON.parse(sessionStorage.getItem('expense-audit')||'[]')\nmodule.exports.serverTimestamp=()=>new Date()\nconst remove=()=>{records[expensePath]=records[expensePath].filter(expense=>expense.id!=='x1')}\nmodule.exports.deleteDoc=async path=>remove()\nmodule.exports.writeBatch=()=>{const operations=[];return {\n  delete:()=>operations.push(remove),\n  set:(path,data)=>operations.push(()=>{if(path==='auditLogs'){\n    records.auditLogs.unshift({...data,id:'log-'+records.auditLogs.length})\n    sessionStorage.setItem('expense-audit',JSON.stringify(records.auditLogs))\n  }else records[expensePath].push(data)}),\n  commit:async()=>{if(window.rejectExpense)throw Error('Sample expense batch rejected');operations.forEach(apply=>apply())}\n}}\nwindow.expenseState=()=>({expenses:records[expensePath],audit:records.auditLogs})\n"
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
await nav('Budget')
await p.setViewportSize({width:375,height:840})
const menu=button('More actions for Venue deposit')
const dialog=p.getByRole('alertdialog')
const target=await menu.boundingBox()
assert.ok(target&&target.width>=44&&target.height>=44)
async function requestRemoval(){
 await menu.press('Enter')
 await p.getByRole('menuitem',{name:'Remove expense'}).press('Enter')
 await dialog.getByText(/Remove the expense “Venue deposit”/).waitFor()
}
await requestRemoval()
await dialog.getByRole('button',{name:'Keep expense'}).click()
assert.equal(await p.evaluate(()=>window.expenseState().expenses.length),1)
await p.evaluate(()=>window.rejectExpense=true)
await requestRemoval()
await dialog.getByRole('button',{name:'Remove expense',exact:true}).click()
await p.getByText('Sample expense batch rejected',{exact:true}).waitFor()
assert.equal(await p.evaluate(()=>window.expenseState().audit.length),0)
assert.equal(await p.evaluate(()=>window.expenseState().expenses.length),1)
await p.evaluate(()=>window.rejectExpense=false)
await requestRemoval()
await dialog.getByRole('button',{name:'Remove expense',exact:true}).click()
await p.getByText('Expense removed',{exact:true}).waitFor()
const state=await p.evaluate(()=>window.expenseState())
assert.equal(state.expenses.length,0)
assert.equal(state.audit.length,1)
assert.equal(state.audit[0].details,'Budget · Expense ID: x1')
assert.equal(state.audit[0].actorUid,'sample')
assert.equal(state.audit[0].targetId,'w')
await p.locator('#expense-title').fill('New stand expense')
await p.locator('#expense-amount').fill('125')
await button('Add expense').click()
await p.getByText('Expense added',{exact:true}).waitFor()
assert.equal(await p.evaluate(()=>window.expenseState().audit[0].action),'Budget expense created')
assert.equal(await p.evaluate(()=>window.expenseState().expenses[0].committedAmount),125)
await p.setViewportSize({width:1440,height:960})
await open('super_admin')
await nav('Audit')
await p.getByText('Budget expense removed',{exact:true}).waitFor()
assert.equal(await p.getByText(/Venue deposit|New stand expense/).count(),0)
console.log('PASS mobile expense menu, cancel, rejected batch, expense audit and private values excluded')
}finally{await browser.close()}
