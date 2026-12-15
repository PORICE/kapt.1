import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'

const bundle=await workspaceBundle(`
  module.exports.serverTimestamp=()=>new Date()
  module.exports.updateDoc=async (path,record)=>{window.lastUpdate=record}
  module.exports.setDoc=async (path,record)=>{if(path==='exclusivesProducts')window.savedItem=record}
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
 async function grouped(id,value,display){
   const field=p.locator('#'+id)
   await field.fill(value)
   const wrap=field.locator('..')
   assert.equal(await wrap.locator('.kapt-amount-display').isVisible(),false)
   await field.press('Tab')
   await wrap.locator('.kapt-amount-display').waitFor()
   assert.equal(await wrap.locator('.kapt-amount-display').innerText(),display)
   assert.equal(await field.inputValue(),value)
   assert.match(await wrap.innerText(),/USD/)
   assert.ok((await field.boundingBox()).height>=44)
 }
 await open('exhibitor')
 await nav('Budget')
 await button('Edit budget limit').click()
 await p.setViewportSize({width:375,height:840})
 const cap=p.locator('#budget-limit')
 await cap.fill('-10')
 await button('Save limit').click()
 await p.locator('#budget-limit:focus').waitFor()
 assert.equal(await p.evaluate(()=>window.lastUpdate),undefined)
 await button('Close').click()
 await button('Edit budget limit').click()
 assert.equal(await cap.inputValue(),'25000')
 await grouped('budget-limit','12345.67','12,345.67')
 const save=button('Save limit')
 assert.ok(await save.evaluate(el=>{
   const css=getComputedStyle(el)
   return el.matches(':focus-visible') && (parseFloat(css.outlineWidth)>=2 || css.boxShadow!=='none')
 }))
 assert.ok((await save.boundingBox()).height>=44)
 await p.waitForFunction(()=>{
   const target=document.activeElement.getBoundingClientRect()
   const main=document.querySelector('main').getBoundingClientRect()
   return target.bottom<=main.bottom && target.top>=main.top
 })
 await save.click()
 await p.waitForFunction(()=>window.lastUpdate?.plannedBudget===12345.67)
 assert.deepEqual(await p.evaluate(()=>Object.keys(window.lastUpdate).sort()),['plannedBudget','updatedAt'])
 await p.locator('#expense-title').fill('Stand')
 await p.locator('#expense-amount').fill('-1')
 await button('Add expense').click()
 await p.locator('#expense-amount:focus').waitFor()
 await grouped('expense-amount','12345','12,345')
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await p.setViewportSize({width:1440,height:960})
 await nav('Reports')
 await grouped('rep-gross-profit','135000.125','135,000.125')
 await p.locator('#rep-gross-profit').fill('-1')
 await p.locator('#rep-gross-profit').press('Tab')
 await p.locator('#profit-error').waitFor()
 await open('super_admin')
 await nav('Exclusives')
 await p.getByText(/^Equipment inventory \(/).first().click()
 await button('Add SKU').click()
 await p.locator('#sku-name').fill('Test table')
 await grouped('sku-price','2500','2,500')
 await p.locator('#sku-stock').fill('-1')
 await button('Save SKU').click()
 await p.locator('#sku-stock:focus').waitFor()
 await p.locator('#sku-stock').fill('0')
 await button('Save SKU').click()
 await p.waitForFunction(()=>window.savedItem?.totalStock===0)
 assert.equal(await p.evaluate(()=>window.savedItem.rentalPrice),2500)
 console.log('PASS budget cancellation, negative validation, mobile layout, grouped values, ROI and zero stock')
} finally {await browser.close()}
