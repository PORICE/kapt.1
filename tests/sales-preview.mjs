import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
const path = 'build/sales-preview/'
mkdirSync(path, { recursive: true })
const name = 'Sample Packaging ' + Date.now()
const stand = 'B' + Date.now()
const click = (p, n) => p.getByRole('button', { name: n, exact: true }).first().click()
const shot = async (p, n) => {
  await p.screenshot({ path: path + n + '.png', fullPage: true })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow ' + n)
}
ctx.on('page', (p) => {
  p.setDefaultTimeout(25000)
  p.setDefaultNavigationTimeout(55000)
  p.on('pageerror', (e) => console.log(e.message.slice(0, 140)))
})
const a = await ctx.newPage(),
  m = await ctx.newPage()
try {
  await a.goto('http://localhost:3000/?salesLocal=seller#sales/home')
  await a.getByText('Register New Client', { exact: true }).waitFor()
  await shot(a, 'home')
  await click(a, 'Register New Client')
  for (const [key, value] of Object.entries({
    company: name,
    contact: 'Taylor Smith',
    phone: '254700000000',
    email: stand + '@example.invalid',
  }))
    await a.locator('[name=' + key + ']').fill(value)
  const card = await a.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 950
    c.height = 255
    const g = c.getContext('2d')
    g.fillStyle = 'white'
    g.fillRect(0, 0, 950, 255)
    g.fillStyle = 'black'
    g.font = '45px Arial'
    g.fillText('demo@example.com', 50, 110)
    g.fillText('+254700000000', 50, 190)
    return c.toDataURL().split(',')[1]
  })
  const file = { name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(card, 'base64') }
  await a.locator('[name=phone]').fill('')
  await a.getByLabel('Scan business card').setInputFiles(file)
  await a.getByText(/Check the email and phone/).waitFor({ timeout: 30000 })
  assert.equal(await a.locator('[name=email]').inputValue(), stand + '@example.invalid')
  assert.match(await a.locator('[name=phone]').inputValue(), /254700/)
  await a.getByLabel('Company logo').setInputFiles(file)
  await a.getByAltText('Company logo').waitFor()
  await ctx.setOffline(true)
  await a.getByText(/Offline · Draft saved/).waitFor()
  await a.getByLabel('Industry').fill('Packaging')
  await ctx.setOffline(false)
  await a.getByText(/Contact and stand details synced/).waitFor()
  await a.getByLabel('Public brochure URL (optional)').fill('https://example.org/catalog.pdf')
  await shot(a, 'company')
  await click(a, 'Continue')
  await a.locator('[name=stand]').fill(stand)
  await click(a, 'Continue')
  await a.getByLabel(/Cash received/).fill('60')
  await shot(a, 'cash')
  await click(a, 'Confirm cash received')
  const privateLink = a.getByText('Open activation link', { exact: true })
  await privateLink.waitFor()
  await a.getByAltText('Company logo').waitFor()
  await shot(a, 'success')
  const publicUrl = await a.getByText('Preview stand', { exact: true }).getAttribute('href')
  assert(!publicUrl.includes('activate'))
  const publicPage = await ctx.newPage()
  await publicPage.goto(publicUrl)
  await publicPage.getByText(name, { exact: false }).first().waitFor()
  assert.equal(await publicPage.locator('img[src^="data:image/jpeg"]').count(), 0)
  await publicPage.getByText(/View exhibitor brochure/).waitFor()
  await shot(publicPage, 'public')
  const buyer = await ctx.newPage()
  const activation = await privateLink.getAttribute('href')
  await buyer.goto(activation)
  await click(buyer, 'Activate account')
  await buyer.getByText('Open checklist', { exact: true }).first().waitFor()
  await shot(buyer, 'workspace')
  await buyer.reload()
  await buyer.getByText('Open checklist', { exact: true }).first().waitFor()
  await buyer.goto(activation)
  await buyer
    .getByText(/link expired/i)
    .first()
    .waitFor()
  await click(a, 'Earnings')
  await a.getByText('Remit cash', { exact: true }).waitFor()
  await shot(a, 'earnings')
  await a.getByLabel('Handover or deposit reference').fill(stand)
  await click(a, 'Remit cash')
  await m.setViewportSize({ width: 1366, height: 900 })
  await m.goto('http://localhost:3000/?salesLocal=admin#sales/cash-reconciliation')
  await m.getByLabel('Finance reference').last().fill(stand)
  await m.getByRole('button', { name: 'Confirm receipt', exact: true }).last().click()
  await a.getByText('Request payout', { exact: true }).waitFor()
  await a.getByLabel(/Destination reference/).fill('Test account')
  await click(a, 'Request payout')
  await m.getByLabel('Sales Management').selectOption('Payout requests')
  await m.getByLabel('Finance reference').last().fill(stand)
  await m.getByRole('button', { name: 'Confirm payout sent', exact: true }).last().click()
  await m.getByText('Changes saved').first().waitFor()
  await a
    .getByText(/Test account/)
    .first()
    .waitFor()
  await m.getByLabel('Sales Management').selectOption('Sales overview')
  await m.getByText(name, { exact: true }).waitFor()
  await shot(m, 'overview')
  console.log(
    'PASS registration, public profile, single-use activation, workspace, cash reconciliation and payout',
  )
} catch (e) {
  for (const p of ctx.pages()) console.log((await p.locator('body').innerText()).slice(-460))
  throw e
} finally {
  await browser.close()
}
