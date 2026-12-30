// Local emulator only. Stop before submitting requests or placing orders.
import { chromium, expect } from '@playwright/test'

const browser = await chromium.launch({channel:'chrome'})
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(20000)
  const lab = page.locator('.shop-lab')
  const button = name => lab.getByRole('button',{name,exact:true})
  const offer = id => lab.locator('[data-offer="'+id+'"]')
  const back = () => button('Back to Exclusives').click()
  await page.goto('http://localhost:3000/?careLocal=customer&quickLogin=1#exhibitor/exclusives')
  await offer('package/pkg-essential').waitFor()
  await button('My requests & orders').click()
  await expect(page.getByRole('heading',{name:'Requests & orders'})).toBeVisible()
  for (const link of await page.locator('.activity-link').all()) {
    const destination=await link.getAttribute('href')
    await link.click()
    await expect.poll(()=>new URL(page.url()).hash).toBe(destination)
    await expect(lab.locator('.shop-card').first()).toBeVisible()
    await page.goBack()
    await expect(page.locator('.shop-activity')).toBeVisible()
  }
  await page.locator('.shop-activity header button').first().click()
  for (const id of ['', 'package/pkg-essential','rent/prod-illuminated-counter','service/sample-logistics','service/sample-experiences']) {
    if (id) await offer(id).click()
    for (const width of [1440,1024,768]) {
      await page.setViewportSize({width,height:width===768?1024:900})
      const image = lab.locator(id?'.shop-photo img':'.shop-cover img').first()
      await expect(image).toBeVisible()
      await image.evaluate(img=>img.decode())
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
      await page.waitForTimeout(300)
      await page.screenshot({path:'build/rollout-check/store-after-'+(id.endsWith('experiences')?'experience':id.split('/')[0]||'home')+'-'+width+'.png',animations:'disabled'})
    }
    if (id) {
      if(!id.startsWith('rent')){
        await button('Next photo').click()
        await expect(button('Photo 2')).toHaveAttribute('aria-pressed','true')
      }
      if(id.startsWith('package')){
        const extra = lab.locator('.part input').first()
        await expect(lab.locator('.shop-info strong').first()).toContainText('$874')
        await extra.check()
        await expect(lab.locator('.shop-info strong').first()).toContainText('$1,530')
        await expect(extra).toBeChecked()
        await button('Increase quantity').click()
        await expect(button('Decrease quantity')).toBeEnabled()
      }
      if(id.startsWith('service')){
        await lab.locator('.part input').first().check()
        await button('Review request').click()
        await expect(lab.getByText('Step 2 of 2',{exact:true})).toBeVisible()
      }
      await back()
    }
    console.log('Checked',id||'catalogue')
  }
  await lab.getByText('View all',{exact:true}).first().click()
  await offer('package/pkg-essential').click()
  await back()
  await expect(lab.locator('.shop-grid.expanded.bundles')).toBeVisible()
  await back()
  await button('Save Essential package').click()
  await button('Saved').click()
  await expect(lab.locator('.shop-card')).toHaveCount(1)
  await button('Save Essential package').click()
  await button('All').click()
  await lab.getByRole('searchbox').fill('illuminated')
  await offer('rent/prod-illuminated-counter').click()
  await button('Increase quantity').click()
  await button('Add to bag').click()
  await expect(button('Bag (2)')).toBeVisible()
  console.log('Checked saved, search and bag')
  await page.goto('http://localhost:3000/design-system-2#exclusives')
  await lab.locator('.shop-card a').first().click()
  await button('Add to bag').click()
  await expect(button('Added to bag')).toBeVisible()
  console.log('Checked reference gallery')
} finally {
  await browser.close()
}
