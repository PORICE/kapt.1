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
    records.users = ['Ava','Zara','Leo'].map(uid => ({
      uid, id:uid, displayName:uid, verificationStatus:uid==='Ava'?'pending':uid==='Leo'?'rejected':'verified', role:'organiser'
    }))
  }
`)
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
try {
  const page = await browser.newPage({viewport:{width:1458,height:947},reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  await page.route('**/*', route => route.request().isNavigationRequest()
    ? route.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}) : route.abort())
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
  assert.equal(await filters.locator('button').count(),4)
  assert.ok((await search.boundingBox()).x < (await page.locator('main select').first().boundingBox()).x)
  await search.fill('Zara')
  await filters.getByRole('button',{name:/Pending/}).click()
  await page.getByText('Ava',{exact:true}).first().waitFor()
  assert.equal(await search.inputValue(),'')
  assert.equal(await rows.count(),1)
  const bulk = page.getByRole('region',{name:/bulk actions/})
  assert.equal(await bulk.count(),0)
  await rows.locator('input[type=checkbox]').check()
  await bulk.waitFor()
  assert.equal(await page.getByRole('dialog').count(),0)
  await filters.getByRole('button',{name:/Verified/}).click()
  await bulk.waitFor({state:'hidden'})
  await filters.getByRole('button',{name:/All/}).click()
  assert.equal(await rows.count(),3)
  const first = rows.filter({hasText:'Ava'})
  await first.locator('td').nth(1).click()
  const drawer=page.getByRole('dialog')
  await drawer.getByRole('heading',{name:'History'}).waitFor()
  await drawer.getByText(/Test entry 9/).waitFor()
  assert.equal(await drawer.getByText(/Test entry/).count(),10)
  await drawer.getByRole('button',{name:'Verify',exact:true}).click()
  await page.getByText('Verify Ava?',{exact:true}).waitFor()
  await page.keyboard.press('Escape')
  await drawer.getByRole('button',{name:'Close',exact:true}).click()
  await drawer.waitFor({state:'hidden'})
  await first.getByText('View details').press('Enter')
  await drawer.waitFor()
  await page.keyboard.press('Escape')
  await drawer.waitFor({state:'hidden'})
  assert.equal(await rows.count(),3)
  await page.setViewportSize({width:320,height:790})
  assert.equal(await first.evaluate(row => getComputedStyle(row).display),'block')
  assert.ok(await first.locator('[data-field]').count() > 0)
  assert.ok(await first.evaluate(row => row.scrollWidth <= row.clientWidth + 1))
  await first.getByText('View details').click()
  await drawer.waitFor()
  assert.ok(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  console.log('PASS headers, summary filters, selection, drawer, scoped history and confirmation')
} finally {
  await browser.close()
}
