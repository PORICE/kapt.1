import {staffFixture} from './staff-fixture.mjs'
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
const context=await browser.newContext({reducedMotion:'reduce'})
const subject='Export preview '+Date.now()
const external=new Set()
context.on('request',r=>{const u=new URL(r.url());if(/^https?:$/.test(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname))external.add(u.hostname)})
const page=async role=>{
  const p=await context.newPage()
  p.setDefaultTimeout(16000)
  p.on('pageerror',e=>console.log(e.message))
  await p.goto('http://localhost:3000/?careLocal='+role+'#care/overview')
  if(role!=='customer')await staffFixture(p,'care')
  if(role==='agent')await p.getByLabel('Availability').selectOption('Available')
  await p.getByRole('navigation',{name:'Local Customer Care preview'}).waitFor()
  return p
}
const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
try{
  const [agent,customer,manager,admin]=await Promise.all(['agent','customer','manager','admin'].map(page))
  await agent.getByText('Sam Agent',{exact:true}).waitFor()
  await manager.getByText('Alex Manager',{exact:true}).waitFor()
  await admin.getByRole('button',{name:'Automation',exact:true}).waitFor()
  await click(customer,'New request')
  await customer.locator('[name=subject]').fill(subject)
  await customer.locator('[name=body]').fill('My leads will not export.')
  await click(customer,'Submit request')
  await agent.getByText(subject,{exact:true}).click()
  await agent.locator('textarea').fill('Please retry your CSV export.')
  await click(agent,'Send reply')
  await customer.getByText('Please retry your CSV export.',{exact:true}).waitFor()
  await admin.getByText(subject,{exact:true}).waitFor()
  await manager.getByText(subject,{exact:true}).waitFor()
  await agent.getByLabel('Ticket action').selectOption('Resolve')
  await agent.locator('textarea').fill('Export restored')
  await click(agent,'Resolve')
  await click(customer,'Submit rating')
  await customer.getByRole('button',{name:'Submit rating'}).waitFor({state:'hidden'})
  assert.deepEqual([...external],[])
  console.log('PASS four concurrent local roles, automatic assignment, live reply, resolution and rating with no external requests.')
} catch(e){
  for(const p of context.pages())console.log(p.url(),(await p.locator('body').innerText()).slice(-340))
  throw e
}finally{await browser.close()}
