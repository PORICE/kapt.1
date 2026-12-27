import {staffFixture} from './staff-fixture.mjs'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
const pages = []
async function open(role, path) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  pages.push(page)
  page.setDefaultTimeout(19000)
  page.on('pageerror', (e) => console.log(e.message))
  await page.goto('http://localhost:3000/?salesLocal=' + role + '#sales/' + path, {
    waitUntil: 'domcontentloaded',
    timeout: 50000,
  })
  await staffFixture(page,'sales')
  return page
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).first().click()
try {
  const admin = await open('admin', 'exhibitions-and-maps')
  await admin.getByLabel('Coverage by exhibition').selectOption('sales-preview-expo')
  const upload = admin.getByLabel('Floor plan image')
  await upload.waitFor()
  const stand = 'F' + Date.now().toString().slice(-5)
  const plan = admin.getByAltText('Exhibition floor plan')
  if (
    !(await plan.waitFor({ timeout: 3000 }).then(
      () => true,
      () => false,
    ))
  ) {
    const data = await admin.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 900
      c.height = 500
      const g = c.getContext('2d')
      g.fillStyle = '#F1F4FA'
      g.fillRect(0, 0, 900, 500)
      g.font = 'bold 28px Arial'
      g.fillStyle = '#354768'
      g.fillText('HALL A   /   DEMO PLAN', 40, 54)
      for (let i = 0; i < 8; i++) {
        const x = 40 + (i % 4) * 212,
          y = 85 + Math.floor(i / 4) * 195
        g.fillStyle = 'white'
        g.fillRect(x, y, 180, 160)
        g.fillStyle = '#43577A'
        g.fillText('A0' + (i + 1), x + 14, y + 42)
      }
      return c.toDataURL().split(',')[1]
    })
    await upload.setInputFiles({
      name: 'demo-plan.png',
      mimeType: 'image/png',
      buffer: Buffer.from(data, 'base64'),
    })
  }
  await plan.waitFor()
  await admin.getByLabel('Stand number', { exact: true }).fill(stand)
  const existing = await admin
    .getByRole('button', { name: / · (Paid|Not approached|Awaiting payment)$/ })
    .count()
  const pos = existing % 8
  await plan.click({ position: { x: 47 + (pos % 4) * 76, y: 65 + Math.floor(pos / 4) * 68 } })
  await click(admin, 'Save floor plan')
  await admin.getByText('Changes saved', { exact: true }).waitFor()
  const seller = await open('seller', 'home')
  await seller.getByText('My Earnings', { exact: true }).waitFor()
  const bottom = await seller.getByRole('navigation', { name: 'Sales agent' }).boundingBox()
  const shortcut = await seller.getByText('My Earnings', { exact: true }).boundingBox()
  assert(shortcut.y + shortcut.height <= bottom.y, 'Mobile shortcuts obstructed')
  await click(seller, stand + ' · Not approached')
  await seller.locator('[name=company]').fill('Packaging ' + stand)
  await seller.locator('[name=contact]').fill('Example Contact')
  await seller.locator('[name=phone]').fill('+254700000000')
  await click(seller, 'Continue')
  assert.equal(await seller.locator('[name=stand]').inputValue(), stand)
  await seller.getByLabel('Payment status').selectOption('Pending')
  await click(seller, 'Continue')
  await click(seller, 'Save unpaid')
  await click(seller, 'Collect payment')
  await seller.getByLabel(/Cash received/).fill('50')
  await click(seller, 'Confirm cash received')
  await seller.getByText('Share via WhatsApp', { exact: true }).waitFor()
  await seller.getByLabel('Reason or preferred agent').fill('Team follow-up')
  await click(seller, 'Request transfer')
  await seller.getByText(/Transfer requested · Team/).waitFor()
  const manager = await open('lead', 'team')
  await manager.getByRole('button', { name: /Sam Rivera/ }).click()
  assert(!/Example Contact|254700000000/.test(await manager.locator('body').innerText()))
  for (const p of pages)
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + p.url())
  console.log(
    'PASS map upload and selection, optional email, deferred collection, transfer request and manager overview',
  )
} catch (e) {
  for (const p of pages) console.log((await p.locator('body').innerText()).slice(-310))
  throw e
} finally {
  await browser.close()
}
