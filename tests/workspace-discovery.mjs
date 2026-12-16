import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="module.exports.serverTimestamp=()=>new Date()\nrecords.notifications=['Sent','Queued','Failed','Bounced','Logged'].map((status,i)=>({id:'mail'+i,status,subject:['Exhibitor invitation','Licence invoice issued','Exhibitor reminder','Booking confirmation','Account update'][i],exhibitionName:['Design preview','Travel forum','Design preview','Travel forum',''][i],recipientEmail:'team@example.invalid',senderIdentity:'exhibitors@kapt.com',triggerEvent:'Email log',bodyPreview:'Sample preview for record '+i}))\nrecords.supportTickets=['Shipping question','Lighting approval'].map((subject,i)=>({id:'ticket'+i,subject,requesterUid:'sample',status:'Open',priority:'Normal',requesterName:'Sample',description:'Sample ticket',messages:[],category:'Technical'}))\n"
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
await nav('Emails')
await p.getByRole('region',{name:'Travel forum'}).getByText('Booking confirmation',{exact:true}).click()
await p.waitForURL(url => url.hash === '#admin/communications/mail3')
await p.getByText('Sample preview for record 3').waitFor()
await p.getByRole('region',{name:'Design preview'}).getByText('Exhibitor reminder',{exact:true}).click()
await p.getByText('Sample preview for record 2').waitFor()
await p.goBack()
await p.getByText('Sample preview for record 3').waitFor()
await p.getByRole('region',{name:'Platform messages'}).getByText('Account update',{exact:true}).waitFor()
await button('Help & Support').click()
await button('Open support queue').click()
await p.waitForURL(url => url.hash === '#admin/support')

await open('exhibitor')
await nav('Overview')
await p.evaluate(()=>location.hash='admin/communications/mail3')
await p.getByRole('heading',{name:'Super Admin access required'}).waitFor()
await p.getByRole('link',{name:'Request access by email'}).waitFor()
assert.equal(await p.getByText('Email history',{exact:true}).count(),0)
await nav('Overview')
await p.keyboard.press('/')
await p.getByRole('dialog').getByRole('combobox').fill('Lighting approval')
await p.getByRole('option',{name:/Tickets.*Lighting approval/}).click()
await p.getByText('ticket1',{exact:true}).waitFor()

await open('organiser')
await nav('Overview')
await p.keyboard.press('/')
await p.getByRole('dialog').getByRole('combobox').fill('Example Ltd')
await p.getByRole('option',{name:/Exhibitors.*Example Ltd.*Stand A4/}).click()
await p.waitForURL(url => url.searchParams.get('organiserEvent')==='e')

for (const role of ['organiser','exhibitor','partner']) {
  await open(role)
  await button('Help & Support').click()
  await p.getByText('KAPT Help Centre & Customer Support',{exact:true}).waitFor()
}
await open('public')
await p.evaluate(()=>location.hash='partner/service_quotes')
await p.getByRole('heading',{name:'Partner access required'}).waitFor()
await p.getByRole('status').getByRole('button',{name:'Sign in',exact:true}).waitFor()
await p.evaluate(()=>location.hash='top')
await button('Help & Support').click()
await p.getByRole('dialog',{name:'Help & Support'}).getByRole('link',{name:'Email support@kapt.com'}).waitFor()
await open('public?view=calendar&month=2030-04')
await p.getByText('No exhibitions this month.',{exact:true}).waitFor()
await button('Next month').press('Enter')
await p.getByRole('grid',{name:'Exhibitions in May 2030'}).getByRole('button',{name:'Design preview',exact:true}).first().waitFor()
console.log('PASS grouped email history, exact record navigation, role gating, requester tickets, exhibitor search and public help')
}finally{await browser.close()}
