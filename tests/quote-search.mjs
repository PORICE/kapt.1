import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="exhibition.status='Preparing'; records.serviceQuoteRequests=[{id:'service-a',workspaceId:'w',requesterUid:'sample',providerUid:'sample',providerName:'Venue Crew',serviceTitle:'Custom AV quote',exhibitionName:'Design preview',companyName:'Example Ltd',details:'Audio quote for Stand A4',status:'Requested'},{id:'other',workspaceId:'private',requesterUid:'outside',providerUid:'outside',providerName:'Other crew',serviceTitle:'Private staging quote',details:'Hidden',status:'Requested'}]"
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

for (const role of ['exhibitor','partner','super_admin']) {
  await open(role)
  await nav(role === 'exhibitor' ? 'Exclusives' : role === 'partner' ? 'Service quote requests' : 'Marketplace')
  const route = role === 'exhibitor' ? '#exhibitor/exclusives/activity'
    : role === 'partner' ? '#partner/service_quotes' : '#admin/marketplace'
  await p.keyboard.press('/')
  const input = p.getByRole('dialog').getByRole('combobox')
  await input.fill('Private staging quote')
  if (role !== 'super_admin') {
    await p.getByText('No matches in this workspace.').waitFor()
  } else {
    await p.getByRole('option',{name:/Private staging quote/}).waitFor()
  }
  await input.fill('Custom AV quote')
  await p.getByRole('option',{name:/Quotes.*Custom AV quote/}).click()
  await p.waitForURL(url => url.hash === route + '/service-a')
  await p.locator('#selected-quote').waitFor()
  await p.locator('#selected-quote:focus').waitFor()
  assert.equal(await p.locator('#selected-quote').innerText(), 'Custom AV quote')
  await button('All quote requests').click()
  await p.waitForURL(url => url.hash === route)
}
await open('exhibitor')
await nav('Exclusives')
await button('My requests & orders').click()
await button('Withdraw request').click()
await p.getByText(/Withdraw the request for .*Custom AV quote.* Venue Crew/).waitFor()
await p.keyboard.press('Escape')
await open('super_admin')
await nav('Marketplace')
await button('Add listing').waitFor()
await p.keyboard.press('n')
await p.getByRole('heading',{name:'Add service listing'}).waitFor()
console.log('PASS exact quote search, account and workspace scoping, and keyboard focus for three roles')
}finally{await browser.close()}
