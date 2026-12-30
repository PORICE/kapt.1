import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'

const seed = `
records.invitations=[{id:'i1',exhibitionId:'e',exhibitionName:exhibition.name,organiserUid:'sample',organiserName:'Exhibition team',companyName:'North Hall',contactName:'Sample contact',contactEmail:'north@example.invalid',standNumber:'B4',status:'sent',sentCount:1}]
module.exports.where=field=>field
module.exports.query=(path,...conditions)=>path
module.exports.serverTimestamp=()=>new Date()
window.__inviteWrites=[]
module.exports.runTransaction=async (_,run)=>{
  const writes=[]
  await run({get:async()=>({exists:()=>false,data:()=>undefined}),set:(path,data)=>writes.push([path,data]),update:()=>{}})
  window.__inviteWrites.push(...writes)
}
`
// The in-memory bundle is an IIFE, so provide the Vite-style import.meta fields the app reads.
const importMetaPlugin={
  name:'test-import-meta',
  setup(build){
    build.onLoad({filter:/src[\\/].*\.(ts|tsx)$/},args=>{
      const source=fs.readFileSync(args.path,'utf8')
      if(!source.includes('import.meta')) return undefined
      return {
        contents:source.replaceAll('import.meta.env','({DEV:true,VITE_SUPER_ADMIN_EMAIL:"",VITE_TENANT_ID:"default"})').replaceAll('import.meta.url','"http://localhost:3000/"'),
        loader:args.path.endsWith('.tsx')?'tsx':'ts',
      }
    })
  },
}
const code=(await workspaceBundle(seed,[importMetaPlugin])).outputFiles[0].text
const cssFile=fs.readFileSync('dist/index.html','utf8').match(/\/assets\/([^"]+\.css)/)[1]
const css=fs.readFileSync('dist/assets/'+cssFile,'utf8')
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>console.log('pageerror',e.message))
  await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.request().url().endsWith('woff2')?r.fulfill({path:'dist'+new URL(r.request().url()).pathname}):r.abort())
  await p.goto('http://localhost:3000/organiser')
  await p.addStyleTag({content:css})
  await p.addScriptTag({content:code})
  const nav=label=>p.locator('[aria-label="Go to '+label+'"]').first().click()
  const button=name=>p.getByRole('button',{name,exact:true}).first()
  const openInvite=async()=>{
    const trigger=p.getByRole('button',{name:'Invite exhibitor',exact:true}).first()
    if(await trigger.isVisible()) await trigger.click()
  }
  await nav('Invitations')
  await openInvite()

  // Persistent labels and lookup/selector structure.
  for(const [id,label] of [['inv-comp','Exhibiting company'],['inv-cname','Contact name'],['inv-email','Business email'],['inv-stand','Stand number'],['inv-hall','Hall'],['inv-date','Event date'],['inv-fee','Stand fee (USD)']]){
    assert.match(await p.locator('label[for="'+id+'"]').innerText(),new RegExp(label.replace(/[()]/g,'\\$&')))
  }
  assert.equal(await p.locator('#inv-comp').getAttribute('list'),'inv-company-options')
  const lookup=await p.locator('#inv-company-options option').evaluateAll(options=>options.map(option=>option.value))
  assert.ok(lookup.includes('Example Ltd'))
  assert.ok(lookup.includes('North Hall'))
  assert.equal(await p.locator('#inv-hall').evaluate(el=>el.tagName),'SELECT')
  assert.deepEqual((await p.locator('#inv-hall option').allTextContents()).slice(0,3),['Select a hall','Hall A','Hall B'])
  assert.equal(await p.locator('#inv-date').getAttribute('type'),'date')
  assert.equal(await p.getByRole('radio',{name:'Exhibitor',exact:true}).isChecked(),true)
  assert.equal(await p.locator('#inv-fee').getAttribute('inputmode'),'decimal')

  // Inline validation: empty submit focuses the first error and lists every missing field.
  await button('Record invitation').click()
  await p.locator('#inv-comp:focus').waitFor()
  const summaryAlert=p.locator('form [role=alert]').filter({hasText:'Check the following fields'})
  assert.equal(await summaryAlert.getByRole('button').count(),6)
  await summaryAlert.getByRole('button',{name:/^Event date/}).click()
  await p.locator('#inv-date:focus').waitFor()
  await summaryAlert.getByRole('button',{name:/^Stand fee/}).click()
  await p.locator('#inv-fee:focus').waitFor()

  // Fill the field set and correct errors in place.
  await p.locator('#inv-comp').fill('North Hall')
  await p.locator('#inv-cname').fill('Amina K.')
  const email=p.locator('#inv-email')
  await email.fill('abc')
  await email.press('Tab')
  assert.equal(await email.getAttribute('aria-invalid'),'true')
  await p.locator('#inv-email-feedback').filter({hasText:'Use a complete email address'}).waitFor()
  await summaryAlert.getByRole('button',{name:/Business email/}).click()
  await p.locator('#inv-email:focus').waitFor()
  await email.fill('amina@example.com')
  assert.equal(await email.getAttribute('aria-invalid'),null)
  await p.locator('#inv-stand').fill('C14')
  await p.locator('#inv-hall').selectOption('Hall B')
  await p.locator('#inv-date').fill('2030-05-02')
  const fee=p.locator('#inv-fee')
  await fee.fill('12.345')
  await p.locator('#inv-fee-feedback').filter({hasText:'up to two decimals'}).waitFor()
  assert.equal(await fee.getAttribute('aria-invalid'),'true')
  await fee.fill('1250')
  assert.equal(await fee.getAttribute('aria-invalid'),null)
  const summary=p.locator('.invite-summary')
  await summary.getByText('$1,250.00',{exact:true}).waitFor()
  await fee.fill('1250.5')
  await summary.getByText('$1,250.50',{exact:true}).waitFor()
  await fee.fill('1250')
  await summary.getByText(/Hall B · 2 May 2030 · Stand C14/).waitFor()
  assert.equal(await summaryAlert.count(),0)

  // Invitation type radios, reminder and notes with a live character count.
  await p.getByText('Co-exhibitor',{exact:true}).click()
  assert.equal(await p.getByRole('radio',{name:'Co-exhibitor',exact:true}).isChecked(),true)
  await summary.getByText('Co-exhibitor',{exact:true}).waitFor()
  const reminder=p.getByLabel('Include a reminder')
  await p.locator('label[for="inv-reminder"]').click()
  assert.equal(await reminder.isChecked(),true)
  await summary.getByText('Reminder on',{exact:true}).waitFor()
  await p.locator('#inv-extra summary').click()
  await p.locator('#inv-notes').waitFor({state:'visible'})
  assert.equal(await p.locator('#inv-notes').getAttribute('maxlength'),'240')
  assert.equal(await p.locator('label[for="inv-notes"]').innerText(),'Message (optional) — 0/240')
  await p.locator('#inv-notes').fill('Bring a stand plan')
  assert.match(await p.locator('label[for="inv-notes"]').innerText(),/18\/240/)
  await summary.getByText('Bring a stand plan',{exact:true}).waitFor()

  // PDF picker rejects unsupported and oversized files, previews a valid name and can be removed.
  const file=p.locator('#inv-attachment')
  await file.setInputFiles({name:'floorplan.txt',mimeType:'text/plain',buffer:Buffer.from('not a pdf')})
  await p.locator('#inv-attachment-problem').filter({hasText:'Choose a PDF up to 5 MB.'}).waitFor()
  assert.equal(await file.getAttribute('aria-invalid'),'true')
  assert.equal(await summary.getByText('floorplan.txt').count(),0)
  // An invalid file blocks submission, reopens the optional section when closed and focuses the picker.
  await p.locator('#inv-extra summary').click()
  assert.equal(await p.locator('#inv-extra').evaluate(el=>el.open),false)
  await button('Record invitation').click()
  await p.locator('#inv-attachment:focus').waitFor()
  assert.equal(await p.locator('#inv-extra').evaluate(el=>el.open),true)
  assert.equal(await p.locator('form [role=alert]').filter({hasText:'Check the following fields'}).getByRole('button').count(),1)
  assert.equal(await p.evaluate(()=>window.__inviteWrites.filter(([path])=>path==='invitations').length),0)
  await file.setInputFiles({name:'huge.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(5_000_001)})
  await p.locator('#inv-attachment-problem').filter({hasText:'Choose a PDF up to 5 MB.'}).waitFor()
  assert.equal(await summary.getByText('huge.pdf').count(),0)
  await file.setInputFiles({name:'floorplan.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n')})
  await p.locator('#inv-attachment-problem').waitFor({state:'detached'})
  assert.equal(await file.getAttribute('aria-invalid'),null)
  await p.locator('.invite-file').filter({hasText:'floorplan.pdf'}).first().waitFor()
  await summary.getByText('floorplan.pdf',{exact:true}).waitFor()
  await button('Remove attachment').click()
  await summary.getByText('floorplan.pdf',{exact:true}).waitFor({state:'detached'})
  assert.equal(await p.locator('#inv-attachment').evaluate(el=>el.value),'')
  await file.setInputFiles({name:'floorplan.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n')})
  await summary.getByText('floorplan.pdf',{exact:true}).waitFor()

  // Submit records the complete field set.
  await button('Record invitation').click()
  await p.getByText(/Invitation recorded in/).waitFor()
  const saved=await p.evaluate(()=>window.__inviteWrites.filter(([path])=>path==='invitations').map(([,data])=>data))
  assert.equal(saved.length,1)
  assert.equal(saved[0].companyName,'North Hall')
  assert.equal(saved[0].contactName,'Amina K.')
  assert.equal(saved[0].contactEmail,'amina@example.com')
  assert.equal(saved[0].standNumber,'C14')
  assert.equal(saved[0].hall,'Hall B')
  assert.equal(saved[0].eventDate,'2030-05-02')
  assert.equal(saved[0].standFeeUsd,1250)
  assert.equal(saved[0].invitationType,'Co-exhibitor')
  assert.equal(saved[0].reminder,true)
  assert.equal(saved[0].notes,'Bring a stand plan')
  assert.equal(saved[0].attachmentName,'floorplan.pdf')

  // Draft recovery and discard cover the new fields.
  await openInvite()
  assert.equal(await p.locator('#inv-comp').inputValue(),'')
  assert.equal(await p.locator('#inv-fee').inputValue(),'')
  await p.locator('#inv-comp').fill('Draft Co')
  await p.locator('#inv-cname').fill('Draft contact')
  await p.locator('#inv-email').fill('draft@example.com')
  await p.locator('#inv-hall').selectOption('Hall C')
  await p.locator('#inv-date').fill('2030-05-03')
  await p.locator('#inv-fee').fill('99.5')
  await p.getByText('Co-exhibitor',{exact:true}).click()
  await p.locator('label[for="inv-reminder"]').click()
  await p.locator('#inv-extra summary').click()
  await p.locator('#inv-notes').fill('Draft note')
  await nav('Overview')
  await nav('Invitations')
  await openInvite()
  assert.equal(await p.locator('#inv-comp').inputValue(),'Draft Co')
  assert.equal(await p.locator('#inv-hall').inputValue(),'Hall C')
  assert.equal(await p.locator('#inv-date').inputValue(),'2030-05-03')
  assert.equal(await p.locator('#inv-fee').inputValue(),'99.5')
  assert.equal(await p.getByRole('radio',{name:'Co-exhibitor',exact:true}).isChecked(),true)
  assert.equal(await p.getByLabel('Include a reminder').isChecked(),true)
  assert.equal(await p.locator('#inv-notes').inputValue(),'Draft note')
  await button('Discard draft').click()
  assert.equal(await p.locator('#inv-comp').inputValue(),'')
  assert.equal(await p.locator('#inv-hall').inputValue(),'')
  assert.equal(await p.locator('#inv-fee').inputValue(),'')
  assert.equal(await p.locator('#inv-notes').inputValue(),'')
  assert.equal(await p.getByRole('radio',{name:'Exhibitor',exact:true}).isChecked(),true)
  assert.equal(await p.getByLabel('Include a reminder').isChecked(),false)

  // No horizontal overflow at tablet or phone widths.
  for(const [width,height] of [[768,1024],[390,844]]){
    await p.setViewportSize({width,height})
    await p.locator('#inv-extra summary').click()
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  console.log('PASS invitation labels, lookup, hall, date, USD total, radios, reminder, notes count, PDF picker, validation focus, saved fields and draft recovery')
}finally{await browser.close()}
