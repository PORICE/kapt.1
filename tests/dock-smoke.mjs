import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { workspaceBundle } from './workspace-fixture.mjs'

const app = await workspaceBundle()
const css = 'dist/assets/' + readdirSync('dist/assets').find(name => name.endsWith('.css'))
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
try {
  for (const role of ['organiser','exhibitor','partner','super_admin']) {
    const page = await browser.newPage({ viewport: {width:1440,height:1000} })
    page.setDefaultTimeout(6000)
    await page.route('**/*', r => r.request().isNavigationRequest()
      ? r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'})
      : r.request().url().endsWith('.woff2')
        ? r.fulfill({path:'dist'+new URL(r.request().url()).pathname,contentType:'font/woff2'})
        : r.abort())
    await page.goto('http://localhost:3000/'+role)
    await page.addStyleTag({path:css})
    await page.addScriptTag({content:app.outputFiles[0].text})
    const buttons = page.locator('aside nav button')
    await buttons.first().waitFor()
    const layout = () => buttons.evaluateAll(items => items.map(item => {
      const {x,y,width,height} = item.getBoundingClientRect()
      return [x,y,width,height,item.querySelector('svg').getBoundingClientRect().width]
    }))
    const before = await layout()
    for (const button of [buttons.first(),buttons.nth(3),buttons.last()]) {
      await button.hover()
      await page.getByRole('tooltip').waitFor()
      assert.deepEqual(await layout(), before)
    }
    await page.mouse.move(500,100)
    for(const height of [768,600]){
      await page.setViewportSize({width:1200,height})
      await page.waitForFunction(()=> {
        const nav=document.querySelector('aside nav').getBoundingClientRect()
        return nav.top>=document.querySelector('aside .rail-head').getBoundingClientRect().bottom &&
          nav.bottom<=document.querySelector('aside .rail-foot').getBoundingClientRect().top
      })
    }
    await page.setViewportSize({width:320,height:720})
    const shortcuts=page.locator('.workspace-shortcuts')
    await shortcuts.waitFor()
    assert.equal(await shortcuts.locator('button').count(),5)
    await shortcuts.getByRole('button',{name:'Open navigation'}).click()
    await page.locator('dialog nav button').last().click()
    await page.locator('dialog').first().waitFor({state:'hidden'})
    assert.equal(await shortcuts.locator('button').count(),5)
    const main=await page.locator('main').boundingBox()
    assert.ok(main.y+main.height<=(await shortcuts.boundingBox()).y)
    await shortcuts.locator('button').first().click()
    await page.close()
    console.log('PASS',role)
  }
} finally { await browser.close() }
