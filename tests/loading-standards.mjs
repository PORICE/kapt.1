import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed="records.users=[{id:'u',uid:'u',displayName:'Sample Reviewer',organisationName:'Sample team',role:'organiser',verificationStatus:'pending'}]\nrecords.invitations=[{id:'i1',exhibitionId:'e',exhibitionName:exhibition.name,organiserUid:'sample',companyName:'North Hall',contactEmail:'invite@example.invalid',standNumber:'A4',status:'sent',sentCount:1}]\nmodule.exports.where=field=>field; module.exports.query=(path,...filters)=>path==='invitations'&&filters.includes('contactEmail')?'pendingForMe':path;\nconst initial=module.exports.getDocs\nmodule.exports.getDocs=path=>{\n const hold=new URLSearchParams(location.search).get('hold')\n if(hold===path)return new Promise(resolve=>{window.releaseRecords=()=>resolve(snapshot(path))})\n return initial(path)\n}"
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
console.log('PASS immediate loading feedback, mobile table placeholders, loaded rows and partner empty-state action')
}finally{await browser.close()}
