import {staffFixture} from './staff-fixture.mjs'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1366, height: 860 } })
p.setDefaultTimeout(18000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const picker = p.getByRole('button', { name: 'Switch role view' })
async function pick(name) {
  await picker.click()
  await p.getByRole('menuitemradio', { name, exact: true }).click()
}
async function check(page) {
  await p.locator('.kapt-shell[data-page="' + page + '"] .kapt-rail').waitFor()
  await p.locator('.workspace-pills button').first().waitFor()
  await p.screenshot({ path: 'build/staff-' + page + '.png' })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}
try {
  await p.goto('http://localhost:3000/?careLocal=admin#top', { waitUntil: 'domcontentloaded' })
  await staffFixture(p,'admin')
  await pick('Sales Dashboard')
  await staffFixture(p,'sales')
  await p.getByText('Register New Client', { exact: true }).first().waitFor()
  await check('sales')
  await p.getByRole('button', { name: 'Go to Clients', exact: true }).click()
  await p.getByLabel('Search clients').waitFor()
  await pick('Customer Care')
  await staffFixture(p,'care')
  await p.getByText('Sam Agent', { exact: true }).waitFor()
  await check('care')
  await p.getByRole('button', { name: 'Expand sidebar' }).click()
  await p.getByRole('button', { name: 'My tickets', exact: true }).first().click()
  await p.setViewportSize({ width: 390, height: 844 })
  await p.getByRole('combobox', { name: 'Switch role view' }).selectOption('sales')
  await staffFixture(p,'sales')
  await p.getByText('Register New Client', { exact: true }).first().waitFor()
  await p.screenshot({ path: 'build/staff-phone.png' })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.getByRole('combobox', { name: 'Switch role view' }).selectOption('care')
  await staffFixture(p,'care')
  await p.getByText('Sam Agent', { exact: true }).waitFor()
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('PASS Super Admin → Sales → Customer Care and mobile role switching')
} catch (e) {
  console.log(p.url(), (await p.locator('body').innerText()).slice(0, 350), errors.slice(0, 2))
  throw e
} finally {
  await browser.close()
}
