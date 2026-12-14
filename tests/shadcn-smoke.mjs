import { chromium } from '@playwright/test'
import {workspaceBundle} from './workspace-fixture.mjs'
import { readdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const bundle=await workspaceBundle()
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
const css='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.css'))
const failures=[]
try {
 for(const [role,count] of Object.entries({organiser:7,exhibitor:10,partner:7,super_admin:11})){
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:process.env.KAPT_MOTION === 'on' ? 'no-preference' : 'reduce'})
  page.setDefaultTimeout(4000)
  page.on('pageerror',err=>failures.push([role,err.message]))
  await page.route('**/*',route=>route.request().isNavigationRequest()
    ? route.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):route.abort())
  await page.goto('http://localhost:3000/'+role)
  await page.addStyleTag({path:css})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const nav=page.locator('aside nav button')
  await nav.first().waitFor()
  assert.equal(await nav.count(),count)
  for(let i=0;i<count;i++){
    const label=await nav.nth(i).getAttribute('aria-label')
    await nav.nth(i).click()
    await page.waitForFunction(()=>!document.querySelector('main')?.innerText.includes('Loading workspace…'))
    await page.waitForTimeout(process.env.KAPT_MOTION === 'on' ? 350 : 150)
    assert.ok(await page.locator('main').count(),role+' '+label)
    if(i===0){
      const main=page.locator('main')
      const retained={
        organiser:'Exhibitor onboarding funnel',partner:'Partner revenue split (90 / 10)',
        super_admin:'Operations requiring attention',exhibitor:'Preparation milestones'
      }
      await main.getByText(retained[role],{exact:true}).first().waitFor()
      assert.equal(await main.locator('[aria-label="Next actions"]').count(),0)
      assert.equal(await main.getByText(/^(Action queue|New stand briefs|Quotes sent|10% KAPT fee)$/).count(),0)
      assert.equal(await page.locator('aside.kapt-dock').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 0, 0)')
      if(role==='organiser'){
        await main.getByRole('button',{name:/Incomplete checklists/}).click()
        await main.locator('#stage-detail').getByText(/Example Ltd/).waitFor()
      }
      if(role==='partner') await main.getByText(/No quotations yet/).waitFor()
    }
    for(const width of [1440,820,390,320]){
      await page.setViewportSize({width,height:900})
      if (process.env.KAPT_MOTION === "on") await page.waitForTimeout(300)
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
      const gaps=await page.locator('main').evaluate(root => {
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
      if(gaps.length>3) failures.push([role,label,width,'gaps',gaps])
      if(overflow>1) failures.push([role,label,width,overflow,await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(el=>el.getBoundingClientRect().right>innerWidth && el.clientWidth).slice(-2).map(el=>el.tagName+' '+el.className.toString().slice(0,65)))])
    }
    await page.setViewportSize({width:1440,height:900})
  }
  console.log(role, count,'destinations')
  const switcher = page.getByRole('combobox',{name:'Switch role view'})
  if(role==='exhibitor'){
    const overview=page.locator('aside nav').getByRole('button',{name:'Overview'})
    const main=page.locator('main')
    await overview.click()
    await main.getByText('Open ROI report').waitFor()
    assert.equal(await page.locator('footer, [aria-label="Next actions"], [aria-label="Switch active exhibition workspace"]').count(),0)
    assert.equal(await main.getByRole('button',{name:'Join exhibition'}).count(),0)
    const metrics = main.locator('.kapt-metrics')
    assert.equal(await metrics.getByText(/^(Checklist|Committed)$/).count(),0)
    await main.getByRole('progressbar',{name:'Exhibition readiness'}).waitFor()
    for(const [name,destination,slide=0] of [
      ['Open checklist','Checklist'],
      ['Open Exclusives','Exclusives'],['Open stand builders','Stand builders'],
      [/Order furniture/,'Exclusives'],[/Find builder/,'Stand builders'],[/Connect & QR/,'Connect'],
      [/Leads CRM/,'Leads'],['Open budget breakdown','Budget'],['Open ROI report','Reports'],
      ['Open checklist','Checklist',1],['Open leads','Leads',2],['Open budget','Budget',3]
    ]){
      if(slide) await main.getByRole('button',{name:new RegExp('View insight '+slide+' of')}).click()
      const buttons=main.getByRole('button',{name,exact:true})
      await (slide?buttons.last():buttons.first()).click()
      await page.locator('aside nav button[aria-current="page"][aria-label="'+destination+'"]').waitFor()
      await overview.click()
      await main.getByText('Open ROI report').waitFor()
    }
  }
  if(role==='super_admin'){
    await switcher.selectOption('exhibitor')
    await page.locator('aside nav').getByRole('button',{name:'Checklist',exact:true}).waitFor()
    assert.equal(await page.getByText(/Demo mode — sample data/).count(),0)
    for (const expanded of [false,true]) {
      if (expanded) await page.getByRole('button',{name:'Expand sidebar'}).click()
      for (const height of [947,768,600]) {
        await page.setViewportSize({width:1458,height})
        await page.waitForFunction(h=>document.querySelector('aside').offsetHeight===h-32,height)
        assert.equal(await nav.count(),10)
        assert.ok(await page.locator('aside nav').evaluate(n=>n.scrollHeight<=n.clientHeight))
      }
    }
    assert.equal(await switcher.inputValue(),'exhibitor')
    await switcher.selectOption('organiser')
    await page.locator('aside nav').getByText('Invitations',{exact:true}).waitFor()
    await page.setViewportSize({width:390,height:840})
    await page.getByRole('button',{name:'Open navigation'}).click()
    await switcher.selectOption('partner')
    await page.getByRole('dialog',{name:'Dashboard navigation'}).waitFor({state:'hidden'})
    await page.getByRole('button',{name:'Open navigation'}).click()
    assert.equal(await switcher.inputValue(),'partner')
  } else assert.equal(await switcher.count(),0)
  if(role==='organiser'){
    await page.keyboard.press('Control+k')
    await page.locator('[cmdk-input]').fill('Design preview')
    await page.locator('[cmdk-input]').press('Enter')
    await page.getByRole('button',{name:'Help & Support'}).click()
    await page.getByRole('dialog',{name:'Help and Support'}).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
    await page.getByRole('button',{name:'Expand sidebar'}).click()
    await page.getByRole('button',{name:'Collapse sidebar'}).click()
    await page.setViewportSize({width:390,height:840})
    await page.getByRole('button',{name:'Open navigation'}).click()
    await page.getByRole('button',{name:'Help & Support'}).click()
    await page.getByRole('dialog',{name:'Help and Support'}).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
    await page.setViewportSize({width:1440,height:900})
    await nav.first().click()
    await page.keyboard.press('Control+k')
    await page.locator('[cmdk-input]').fill('New exhibition')
    await page.locator('[cmdk-input]').press('Enter')
    await page.getByRole('button',{name:'Choose start date'}).click()
    await page.locator('[data-slot=calendar]').waitFor()
    await page.keyboard.press('Escape')
    const account = page.locator('button[aria-haspopup="menu"]').first()
    await account.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('menuitem',{name:'Exhibition calendar'}).waitFor()
    await page.waitForFunction(()=>document.activeElement.innerText==='Exhibition calendar')
    await page.keyboard.press('ArrowDown')
    await page.waitForFunction(()=>document.activeElement.innerText==='My dashboard')
    assert.equal(await page.evaluate(()=>document.activeElement.innerText.trim()),'My dashboard')
    await page.keyboard.press('End')
    await page.waitForFunction(()=>document.activeElement.innerText==='Sign out')
    assert.equal(await page.evaluate(()=>document.activeElement.innerText.trim()),'Sign out')
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>document.activeElement.getAttribute('aria-haspopup')==='menu')
    await account.click()
    await page.getByRole('menuitem',{name:'More',exact:true}).click()
    await page.getByRole('menuitem',{name:'Design system reference'}).click()
    await page.getByText('Component preview',{exact:true}).waitFor()
    await page.getByText('Exhibitor counts by stage').waitFor()
    await page.getByRole('button',{name:/^default$/i}).first().click()
    await page.getByText('Sample action: default',{exact:true}).waitFor()
    await page.getByText('Preview loading',{exact:true}).click()
    await page.getByRole('button',{name:'Sending…'}).waitFor()
    await page.getByRole('tab',{name:'Feedback'}).click()
    await page.getByRole('button',{name:'Open example dialog'}).click()
    await page.getByRole('dialog',{name:'Quote preview'}).waitFor()
    await page.keyboard.press('Escape')
  }
  await page.close()
 }
 assert.deepEqual(failures,[])
} finally {console.log('Issues',JSON.stringify(failures));await browser.close()}
