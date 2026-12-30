// Run with npm run dev and the demo-kapt-local emulators.
import {chromium, expect} from '@playwright/test'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const out='build/rollout-check'
fs.mkdirSync(out,{recursive:true})
try{
 const tab=await browser.newPage({viewport:{width:1600,height:1040}})
 await tab.goto('http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Leads')
 const before=tab.frameLocator('iframe[title=Before]')
 const after=tab.frameLocator('iframe[title=After]')
 for(const width of [1440,1024,768]){
  await tab.getByLabel('Screen',{exact:true}).selectOption(String(width))
  for(const frame of [before,after]){
   await frame.locator('main[data-module=leads]').waitFor({timeout:30000})
   await frame.getByText('Lead pipeline',{exact:true}).first().waitFor()
   await frame.getByText(/QR & booking link$/).first().waitFor({state:'attached',timeout:15000})
   await expect(frame.locator('[data-load-failure]')).toHaveCount(0)
  }
  const picker=after.getByRole('group',{name:'Lead workspace'})
  const meetings=picker.getByRole('button',{name:/QR & meetings/})
  const pipeline=picker.getByRole('button',{name:/Leads/})
  await expect(pipeline).toHaveAttribute('aria-pressed','true')
  await tab.screenshot({path:out+'/pipeline-'+width+'.png',animations:'disabled'})
  const search=after.getByPlaceholder('Search contacts, companies, or tags...')
  await search.fill('Preview contact')
  await meetings.press('Enter')
  const connect=after.locator('[data-connect-view]')
  await expect(connect).toBeVisible()
  await expect(connect.getByText(/QR & booking link$/).first()).toBeVisible()
  await expect(connect.getByText('Copy link',{exact:true}).first()).toBeVisible()
  const columns=await connect.locator('.kapt-metrics').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)
  expect(columns).toBe(width===1440?4:2)
  expect(await after.locator('main').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  await tab.screenshot({path:out+'/meetings-'+width+'.png',animations:'disabled'})
  await pipeline.press('Space')
  await expect(connect).toBeHidden()
  await expect(search).toHaveValue('Preview contact')
  await search.clear()
  await expect(after.getByText('Lead pipeline',{exact:true}).first()).toBeVisible()
  console.log(width,'pipeline, QR link, keyboard switching, metrics and overflow passed')
 }
 await tab.reload()
 await after.locator('[data-connect-view]').getByText(/QR & booking link$/).first().waitFor({state:'attached',timeout:30000})
 await expect(after.locator('[data-load-failure]')).toHaveCount(0)
 console.log('Reload passed')
}finally{await browser.close()}
