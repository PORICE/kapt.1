import {chromium} from '@playwright/test'
import {workspaceBundle} from './workspace-fixture.mjs'
import {readdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const bundle = await workspaceBundle(`
  if (location.pathname === '/super_admin') {
    records.rentalOrders = [{id:'order', subtotal:12540, createdAt:new Date().toISOString()}]
    records.auditLogs = Array.from({length:11},(_,i)=>({
      id:String(i), targetType:'user', targetId:i===10?'Leo':'Ava', actorName:'Sam', action:'Test entry '+i,
      createdAt:new Date(2026,1,i+1).toISOString()
    }))
    records.users = ['Ava','Zara','Leo',...Array.from({length:${process.env.KAPT_LARGE ? 128 : 48}},(_,i)=>'Member '+(i+1))].map(uid => ({
      uid, organisationName:"Studio "+uid, id:uid, displayName:uid, verificationStatus:uid==='Ava'?'pending':uid==='Leo'?'rejected':'verified', role:'organiser'
    }))
  }
`)
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
try {
  const page = await browser.newPage({viewport:{width:1458,height:947},reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  await page.route('**/*', route => route.request().isNavigationRequest()
    ? route.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}) : route.request().url().endsWith('woff2') ? route.fulfill({path:'dist'+new URL(route.request().url()).pathname}) : route.abort())
  async function open(role) {
    await page.goto('http://localhost:3000/'+role)
    await page.addStyleTag({path:'dist/assets/'+readdirSync('dist/assets').find(x=>x.endsWith('.css'))})
    await page.addScriptTag({content:bundle.outputFiles[0].text})
  }
  const nav = label => page.locator('aside nav button[aria-label="'+label+'"]').click()
  await open('organiser')
  const header = page.locator('[data-dashboard-header]')
  await header.getByText('Design preview').waitFor()
  for (const [tab,action,close] of [['Licences','Order licence batch','Close order'],['Announcements','New announcement','Close']]) {
    await nav(tab)
    await header.getByRole('button',{name:action}).click()
    assert.equal(await header.getByRole('button',{name:close}).getAttribute('aria-expanded'),'true')
    await header.getByRole('button',{name:close}).click()
  }
  await open('super_admin')
  await nav('Accounts')
  const filters = page.locator('main [role=group]').filter({hasText:'Pending'}).first()
  const rows = page.locator('tbody tr')
  const search = page.locator('main input[type=search]').first()
  await filters.waitFor()
  const button=name=>page.getByRole('button',{name,exact:true}).first()
  const box=page.locator('.kapt-table')
  if(process.env.KAPT_LARGE){
    await page.getByLabel(/rows per page/).selectOption('100')
    const option=page.getByLabel('Render all rows on this page')
    await option.waitFor()
    const mounted=box.locator('tbody tr[data-row-key]')
    await page.waitForFunction(()=>document.querySelectorAll('tr[data-row-key]').length>=20)
    assert.ok(await mounted.count()<100)
    await box.evaluate(e=>e.scrollTop=e.scrollHeight)
    await box.locator('tr[aria-rowindex="101"]').waitFor()
    const [all]=await Promise.all([page.waitForEvent('download'),button('Export CSV').click()])
    const content=(await import('node:fs')).readFileSync(await all.path(),'utf8')
    assert.equal(content.split('\n').filter(line=>line.includes('Studio Member')).length,128)
    await box.focus()
    await page.keyboard.press('Tab')
    await page.waitForFunction(()=>document.querySelectorAll('tr[data-row-key]').length===100)
    assert.ok(await option.isChecked())
    console.log('PASS virtual rows, scrolling, full export and keyboard mode')
  } else {
  const head=box.locator('thead')
  await box.evaluate(e=>e.scrollTop=240)
  assert.ok(await box.evaluate(e=>e.scrollTop>0))
  assert.ok(Math.abs((await head.boundingBox()).y-(await box.boundingBox()).y)<3)
  await box.evaluate(e=>e.scrollTop=0)
  const name=head.locator('th').filter({hasText:'User & Organisation'})
  for(const dir of ['descending','ascending']){
    await name.locator('button').click()
    assert.equal(await name.getAttribute('aria-sort'),dir)
  }
  await button('More actions for Ava').click()
  await page.getByRole('menuitem',{name:/Reject/}).click()
  await page.getByText('Reject Ava?',{exact:true}).waitFor()
  assert.equal(await page.getByRole('dialog').count(),0)
  await button('Cancel').click()
  await page.getByText('Reject Ava?',{exact:true}).waitFor({state:'hidden'})
  await button('Verify').click()
  await page.getByText('Verify Ava?',{exact:true}).waitFor()
  await button('Cancel').click()
  await page.getByText('Verify Ava?',{exact:true}).waitFor({state:'hidden'})
  const preset=page.getByLabel(/default views/)
  const sizes=page.getByLabel(/rows per page/)
  assert.equal(await sizes.inputValue(),'25')
  for(const size of [50,100,25]){
    await sizes.selectOption(String(size))
    await page.waitForFunction(n=>document.querySelectorAll('tbody tr').length===n,Math.min(size,51))
  }
  await preset.selectOption('preset')
  await page.getByText('Ava',{exact:true}).first().waitFor()
  await page.getByText(/filtered from 51/).waitFor()
  await preset.selectOption('default')
  await search.fill('Member 2')
  await page.getByText(/11 records .filtered from 51/).waitFor()
  await rows.locator('mark').first().waitFor()
  assert.equal(await rows.locator('mark').first().innerText(),'Member 2')
  await button('Compact').click()
  assert.equal(await box.getAttribute('data-density'),'compact')
  await button('Columns').click()
  await page.getByRole('menuitemcheckbox',{name:'Role'}).click()
  await page.keyboard.press('Escape')
  assert.equal(await head.getByText('Role',{exact:true}).count(),0)
  await search.fill('organiser')
  await page.getByText(/0 records .filtered from 51/).waitFor()
  await search.fill('Member')
  await name.locator('button').click()
  await button('Save view').click()
  await page.getByLabel('Saved view name').fill('Team list')
  await page.getByLabel('Saved view name').press('Enter')
  await preset.selectOption('default')
  await button('Team list').click()
  assert.equal(await search.inputValue(),'Member')
  assert.equal(await box.getAttribute('data-density'),'compact')
  assert.equal(await name.getAttribute('aria-sort'),'descending')
  assert.equal(await head.getByText('Role',{exact:true}).count(),0)
  const [download]=await Promise.all([page.waitForEvent('download'),button('Export CSV').click()])
  const csv=(await import('node:fs')).readFileSync(await download.path(),'utf8')
  assert.equal(csv.split('\n').filter(line=>line.includes('Studio Member')).length,48)
  assert.ok(csv.indexOf('Studio Member 48')<csv.indexOf('Studio Member 1'))
  assert.doesNotMatch(csv,/,organiser,|,Role,|Studio Ava|Studio Zara|Studio Leo/i)
  console.log('PASS table headers, sorting, columns, density, presets, saved view, search, highlighting, counts, pagination and filtered CSV')
  }
}finally{await browser.close()}
