import {chromium} from '@playwright/test'
import {workspaceBundle} from './workspace-fixture.mjs'
import {readdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const bundle = await workspaceBundle(`
  if (location.pathname === '/super_admin') {
    records.rentalOrders = [{id:'order', subtotal:12540, createdAt:new Date().toISOString()}]
    records.users = ['Ava','Zara'].map(uid => ({
      uid, id:uid, displayName:uid, verificationStatus:'verified', role:'organiser'
    }))
  }
`)
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
try {
  const page = await browser.newPage({viewport:{width:1458,height:947},reducedMotion:'no-preference'})
  page.setDefaultTimeout(5000)
  await page.route('**/*', route => route.request().isNavigationRequest()
    ? route.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}) : route.abort())
  async function open(role) {
    await page.goto('http://localhost:3000/'+role)
    await page.addStyleTag({path:'dist/assets/'+readdirSync('dist/assets').find(x=>x.startsWith('index-')&&x.endsWith('.css'))})
    await page.addScriptTag({content:bundle.outputFiles[0].text})
  }
  const gaps = () => page.locator('main').evaluate(root => {
    const sizes = new Set()
    for (const element of root.querySelectorAll('*')) {
      if (!element.getClientRects().length) continue
      const style = getComputedStyle(element)
      if (/grid|flex/.test(style.display)) {
        for (const value of [style.rowGap, style.columnGap]) if (parseFloat(value)) sizes.add(value)
      }
    }
    return [...sizes]
  })
  await open('organiser')
  await page.locator('main h1').waitFor()
  assert.ok((await gaps()).length <= 3)
  await page.keyboard.press('Control+k')
  const command = page.locator('[data-instant]')
  await command.waitFor()
  assert.equal(await command.evaluate(e=>getComputedStyle(e).transitionDuration),'0s')
  assert.equal(await page.locator('[data-slot=dialog-overlay]').evaluate(e=>getComputedStyle(e).backdropFilter),'blur(4px)')
  await page.keyboard.press('Escape')
  await open('public')
  const hero = page.locator('h1.kapt-reveal')
  await hero.waitFor()
  await page.getByRole('button',{name:/Filter by country/i}).click()
  assert.equal(await page.locator('[data-slot=popover-content]').evaluate(e=>getComputedStyle(e).transitionDuration),'0s')
  await page.keyboard.press('Escape')
  assert.ok((await gaps()).length <= 3)
  assert.equal(await hero.evaluate(e=>getComputedStyle(e).animationDuration),'0.24s')
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await hero.evaluate(e=>getComputedStyle(e).animationName),'none')
  await page.emulateMedia({reducedMotion:'no-preference'})
  const card = page.locator('main [style*="view-transition-name"]').first()
  const name = await card.evaluate(e=>getComputedStyle(e).viewTransitionName)
  assert.ok(name.startsWith('event-'))
  await page.getByRole('button',{name:'Exhibition details'}).click()
  await page.getByRole('heading',{name:'Design preview'}).waitFor()
  // Read the live detail card after the list card has left the view transition.
  await page.waitForFunction(expected => {
    const detail = document.querySelector('main [style*="view-transition-name"]')
    return detail && detail.querySelector('h1') && getComputedStyle(detail).viewTransitionName === expected
  }, name)
  console.log('PASS rendered gaps, focus overlay, instant menus, reduced motion and shared card')

  await open('super_admin')
  await page.locator('main select').first().selectOption('12')
  const trend = page.locator('.kapt-trend')
  const operations = page.getByRole('heading',{name:'Operations requiring attention'})
  const chartCard = page.locator('.kapt-card').filter({has:trend}).last()
  for (const width of [1533,1024,768,320]) {
    await page.setViewportSize({width,height:947})
    const labels = await trend.locator('div:last-child span:visible').evaluateAll(nodes =>
      nodes.map(el => el.getBoundingClientRect().toJSON()))
    assert.ok(labels.length >= 2)
    assert.ok(labels.every((label,i) => !i || label.left >= labels[i-1].right), 'Overlapping month labels at '+width)
    for (const action of ['Show','Hide']) {
      const button = page.getByRole('button',{name:new RegExp(action+' data table for Volume by month created')})
      await button.waitFor()
      const box = await chartCard.boundingBox()
      assert.ok((await operations.boundingBox()).y > box.y + box.height)
      await button.click()
    }
  }
  await page.setViewportSize({width:1458,height:947})
  await page.locator('aside nav button[aria-label=Accounts]').click()
  const sorted = page.locator('th[aria-sort]').first()
  const direction = await sorted.getAttribute('aria-sort')
  await sorted.locator('button').click()
  assert.notEqual(await sorted.getAttribute('aria-sort'),direction)
  await page.locator('td input[type=checkbox]').first().check()
  await page.locator('tr[data-state=selected]').first().waitFor()
  console.log('PASS trend labels, table expansion, account sorting and selection')
} finally {
  await browser.close()
}
