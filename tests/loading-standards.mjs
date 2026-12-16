import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="records.users=[{id:'u',uid:'u',displayName:'Sample Reviewer',organisationName:'Sample team',role:'organiser',verificationStatus:'pending'}]\nrecords.invitations=[{id:'i1',exhibitionId:'e',exhibitionName:exhibition.name,organiserUid:'sample',companyName:'North Hall',contactEmail:'invite@example.invalid',standNumber:'A4',status:'sent',sentCount:1}]\nrecords.licenceBatches=[{id:'b1',invoiceNumber:'INV-LICENCE',organiserUid:'sample',organiserName:'Sample organiser',exhibitionId:'e',exhibitionName:exhibition.name,licenceQuantity:50,assignedCount:0,organiserShareAmount:1000,kaptShareAmount:4000,paymentStatus:'Issued',paymentDeadline:'2030-04-30'}]\nrecords.auditLogs=[{id:'audit1',actorUid:'sample',actorName:'Sample admin',action:'Sample audit action',targetType:'exhibition',targetId:'e',details:'Sample record'}]\nmodule.exports.where=field=>field; module.exports.query=(path,...filters)=>path==='invitations'&&filters.includes('contactEmail')?'pendingForMe':path;\nconst initial=module.exports.getDocs\nmodule.exports.getDocs=path=>{\n const params=new URLSearchParams(location.search)\n const hold=params.get('hold')\n if(path==='commissions' && hold===path)records.commissions=[{id:'c1',partnerUid:'sample',exhibitionName:exhibition.name,invoiceNumber:'INV-SAMPLE',contractValue:500,commissionAmount:50,paymentStatus:'Issued'}]\n if(params.get('fail')===path && !window.retryRecords)return Promise.reject(Error('Sample lookup failed'))\n if(hold===path)return new Promise(resolve=>{const previous=window.releaseRecords;window.releaseRecords=()=>{previous?.();resolve(snapshot(path))}})\n return initial(path)\n}"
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

async function expectLoading(label, table) {
  const state=p.getByRole('status',{name:label,exact:true})
  await state.waitFor({timeout:1000})
  assert.equal(await state.locator('input,button,select,a[href],[tabindex]').count(),0)
  if(table) assert.equal(await state.getAttribute('data-loading-layout'),'table')
  await p.waitForFunction(()=>typeof window.releaseRecords==='function')
  await p.evaluate(()=>window.releaseRecords())
  await state.waitFor({state:'hidden'})
}
await open('super_admin?hold=users')
await nav('Accounts')
await p.setViewportSize({width:375,height:840})
await expectLoading('Loading accounts…',true)
await p.getByText('Sample Reviewer',{exact:true}).waitFor()
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
await p.setViewportSize({width:1440,height:960})
assert.equal(await p.getByRole('columnheader').count(),6)
for(const [tab, hold, label, columns, record] of [
  ['Exhibitions','exhibitions','Loading exhibitions & partnerships…',6,'Design preview'],
  ['Licences','licenceBatches','Loading organiser licence billing…',8,'INV-LICENCE'],
  ['Audit','auditLogs','Loading immutable audit trail…',4,'Sample audit action'],
  ['Commissions','commissions','Loading partner 10% commissions…',5,'INV-SAMPLE'],
]){
  await open('super_admin?hold='+hold)
  await nav(tab)
  const placeholder=p.getByRole('status',{name:label})
  await placeholder.waitFor({timeout:1000})
  assert.equal(await placeholder.locator('.hidden > *').count(),columns)
  await expectLoading(label,true)
  await p.getByRole('table').getByText(record,{exact:true}).waitFor()
  assert.equal(await p.getByRole('columnheader').count(),columns)
}

await open('organiser?hold=invitations')
await nav('Invitations')
await expectLoading('Loading invitations…',true)
await p.getByText('North Hall',{exact:true}).waitFor()
await open('partner?hold=projects')
await nav('Projects')
await expectLoading('Loading stand projects…',false)
await p.getByRole('heading',{name:'No stand projects yet'}).waitFor()
assert.equal(await p.getByRole('button',{name:'Review quotations',exact:true}).count(),1)
await button('Review quotations').press('Enter')
await p.waitForURL(url=>url.hash==='#partner/quotations')
await nav('Commissions')
await p.getByRole('heading',{name:'No commission statements yet'}).waitFor()
assert.equal(await p.getByRole('button',{name:'View stand projects',exact:true}).count(),1)
await button('View stand projects').press('Enter')
await p.waitForURL(url=>url.hash==='#partner/projects')

await open('partner?hold=commissions')
await nav('Commissions')
const commissions=p.getByRole('status',{name:'Loading commissions…'})
await commissions.waitFor()
assert.equal(await commissions.locator('.hidden > *').count(),4)
await expectLoading('Loading commissions…',true)
await p.getByText('INV-SAMPLE',{exact:true}).waitFor()
assert.equal(await p.getByRole('columnheader').count(),4)

await open('exhibitor?hold=partners')
await nav('Stand builders')
assert.equal(await p.getByText('No verified stand builders listed yet',{exact:true}).count(),0)
await expectLoading('Loading verified stand builders…',false)
await p.getByText('Example partner',{exact:true}).waitFor()

await open('exhibitor?fail=partners')
await nav('Stand builders')
await p.getByText(/Builder availability could not be checked/).waitFor()
assert.equal(await p.getByText('No verified stand builders listed yet',{exact:true}).count(),0)
await p.evaluate(()=>window.retryRecords=true)
await button('Try again').press('Enter')
await p.getByText('Example partner',{exact:true}).waitFor()

console.log('PASS loading placeholders, successful retry, loaded rows and partner empty-state actions')
}finally{await browser.close()}
