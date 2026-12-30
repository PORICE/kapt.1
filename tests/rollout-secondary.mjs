// Local emulator, read-only navigation and draft UI checks.
import {chromium,expect} from '@playwright/test'
const browser=await chromium.launch({channel:'chrome'})
try {
  const page=await browser.newPage({viewport:{width:1600,height:1040},reducedMotion:'reduce'})
  page.setDefaultTimeout(30000)
  const current=page.frameLocator('iframe[title=After]')
  const menu=page.locator('#page')
  const select=async label=>{
    await menu.selectOption({label})
    await expect(current.locator('[data-compare-pages] option:checked')).toHaveText(label)
  }
  const open=async (role,label)=>{
    const query=new URLSearchParams({role,page:label,width:'1024'})
    await page.goto('http://localhost:3000/rollout.html?'+query)
    await expect(menu).toHaveValue(label,{timeout:55000})
    await expect(current.locator('[data-compare-pages] option:checked')).toHaveText(label)
  }
  async function check(selector){
    const el=current.locator(selector).first()
    await expect(el).toBeVisible()
    for(const width of [1440,1024,768]){
      await page.locator('#screenSize').selectOption(String(width))
      await expect.poll(()=>el.evaluate(e=>[innerWidth,document.documentElement.scrollWidth,e.scrollWidth<=e.clientWidth+1])).toEqual([width,width,true])
    }
    console.log('Checked',selector)
  }
  await open('Exhibitor','Budget')
  await page.locator('#previous').click()
  await expect(menu).toHaveValue('Checklist')
  await page.locator('#next').click()
  await expect(menu).toHaveValue('Budget')
  for(const name of ['Before','After']){
    const pane=page.frameLocator('iframe[title='+name+']')
    await pane.getByRole('button',{name:'Add expense',exact:true}).first().click()
  }
  await check('form:has(#expense-title)')
  await page.getByText('Open after',{exact:false}).focus()
  await expect(page.locator('section a').last()).toHaveAttribute('href',/#exhibitor\/budget$/)
  await open('Sales agent','Register')
  await check('.registration-steps')
  await expect(current.locator('.registration-steps li[aria-current] span')).toHaveCSS('background-color','rgb(47, 47, 47)')
  await open('Care manager','Performance')
  await check('[data-care-stats]')
  await select('Team')
  await check('[data-team-member]')
  for(const label of ['Exhibitions','Knowledge base','My tickets']){
    await select(label)
    const field=current.locator('[data-care-search] input')
    await field.fill('no-match-rollout-check')
    await current.getByRole('button',{name:'Clear search'}).click()
    await expect(field).toHaveValue('')
    console.log('Cleared search',label)
  }
  await current.getByRole('button',{name:/Profile for/}).click()
  await current.getByRole('button',{name:/Night mode/}).click()
  const profile=current.locator('.ds2-destinations[aria-label="Staff profile"]')
  await expect(profile).toHaveCSS('background-color','rgb(41, 42, 45)')
  await page.keyboard.press('Escape')
  await expect(profile).toBeHidden()
  await expect(current.getByRole('button',{name:/Profile for/})).toBeFocused()
  await current.getByRole('button',{name:'Software support'}).click()
  await expect(current.locator('.ds2-destinations[aria-label="Software support"]')).toHaveCSS('background-color','rgb(41, 42, 45)')
  await page.keyboard.press('Escape')
  console.log('Night popovers and focus return passed')
  await page.setViewportSize({width:390,height:844})
  await page.goto('http://localhost:3000/?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&stand=A14&mode=qr&compare=1')
  await expect(page.locator('.visit h1')).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  console.log('Visitor phone entry passed')
} finally {
  await browser.close()
}
