import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {workspaceBundle} from './workspace-fixture.mjs'
import {readdirSync} from 'node:fs'
const bundle=await workspaceBundle(), b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1458,height:947},reducedMotion:'reduce'})
await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.abort())
await p.goto('http://localhost:3000/exhibitor')
await p.addStyleTag({path:'dist/assets/'+readdirSync('dist/assets').find(x=>x.endsWith('.css'))})
await p.addScriptTag({content:bundle.outputFiles[0].text})
p.setDefaultTimeout(4000)
await p.getByText('Open ROI report').waitFor()
await p.waitForTimeout(350)
await p.getByRole('button',{name:'Exclusives',exact:true}).click()
const cards = p.locator('[data-offer]')
await cards.nth(23).waitFor()
assert.equal(await cards.count(),24)
const links = p.locator('[data-section]')
assert.equal(await links.count(),5)
const firstRail = p.getByRole('group',{name:'Exhibition services carousel'})
assert.ok(await p.locator('.shop-rail').evaluateAll(rows=>rows.every(row=>getComputedStyle(row).scrollbarWidth==='none')))
await firstRail.press('ArrowRight')
await p.waitForFunction(()=>document.querySelector('[aria-label="Exhibition services carousel"]').scrollLeft>0)
await firstRail.press('ArrowLeft')
await p.waitForFunction(()=>document.querySelector('[aria-label="Exhibition services carousel"]').scrollLeft===0)
assert.equal(await firstRail.evaluate(el=>Array.from(el.children).filter(n=>n.getBoundingClientRect().right<=el.getBoundingClientRect().right).length),4)
for (const title of ['Exhibition services','Hotels & transport','Experiences','Rental packages']) {
  const rail = p.getByRole('group',{name:title+' carousel'})
  await p.getByRole('button',{name:'Next '+title}).click()
  await p.waitForFunction(label=>document.querySelector('[aria-label="'+label+' carousel"]').scrollLeft>0,title)
  await p.getByRole('button',{name:'Previous '+title}).click()
}
for (const colorScheme of ['dark','light']) {
  await p.emulateMedia({colorScheme})
  assert.equal(await p.getByRole('searchbox',{name:'Search Exclusives'}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
}

const click = name=>p.getByRole('button',{name,exact:true}).click()
const check = async label=>{
  for (const width of [1458,820,390,320]) {
    await p.setViewportSize({width,height:900})
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' at '+width)
  }
}
for(const [title,count] of [['Exhibition services',6],['Hotels & transport',5],['Experiences',5],['Equipment rentals',8],['Rental packages',3]]){
  await p.getByRole('link',{name:'View all '+title}).click()
  await p.getByRole('heading',{name:title,exact:true}).waitFor()
  await links.first().waitFor({state:'detached'})
  assert.equal(await (title==='Rental packages'?p.getByText('Customize',{exact:true}):cards).count(),count)
  if(title==='Exhibition services'){
    await cards.first().click()
    await click('Back to Exhibition services')
  }
  await click('Back to Exclusives')
}
assert.equal(await links.first().getAttribute('data-section'),'packages')
await check('Storefront')
await p.getByRole('button',{name:/Essential package/}).click()
await p.getByText(/Package savings of/).waitFor()
await check('Package editor')
await click('Increase Nordic Modular Lounge Suite')
assert.equal(await p.getByText(/Package savings of/).count(),0)
await click('Decrease Nordic Modular Lounge Suite')
await p.getByText(/Package savings of/).waitFor()
await click('Decrease Architectural Glass Meeting Table')
await p.getByRole('button',{name:/Add to cart/}).click()
await p.getByText('Cart (2)').waitFor()
await click('Edit package')
await click('Reset')
await p.getByRole('button',{name:/Replace cart/}).click()
await p.getByText('Cart (3)').waitFor()
await p.getByText(/Essential package applied/).waitFor()
await click('Confirm rental order & sync budget')
await click('Confirm order')
await p.getByText(/Demo preview complete/).waitFor()
for(let n=2;n>=0;n--){
  await p.getByRole('button',{name:'Remove item'}).first().click()
  await p.getByText('Cart ('+n+')').waitFor()
}
await click('Back to Exclusives')
for(const [name,action] of [['Hotels','Enquire'],['Transport','Hire'],['Experiences','Enquire'],['Exhibition hostesses','Hire']]){
  await click(name)
  assert.equal(await cards.count(),name==='Experiences'?5:2)
  await cards.first().click()
  await click(action)
  await p.locator('[name=details]').fill('Test requirements for two people')
  await check(name)
  if(name==='Exhibition hostesses'){
    await click('Send quote request')
    await p.getByText('Demo requests · local preview').waitFor()
    await check('History')
    await click('Remove preview')
  }
  await click('Back to Exclusives')
}
await click('Rentals')
await p.getByRole('searchbox',{name:'Search Exclusives'}).fill('Mesh')
await p.locator('[data-offer]').click()
await check('Rental detail')
await click('Rent')
await click('Increase quantity')
await p.getByText('Cart (2)').waitFor()
await check('Cart')
await click('Confirm rental order & sync budget')
await p.getByText('Confirm rental checkout').waitFor()
await p.keyboard.press('Escape')
await click('Remove item')
await p.getByText('Cart (0)').waitFor()
await click('Back to Exclusives')
await click('Rental packages')
await check('Packages')
await p.evaluate(()=>location.hash='exhibitor/services')
await p.getByRole('searchbox',{name:'Search Exclusives'}).waitFor()
console.log('PASS storefront, profiles, demo preview, cart, checkout confirmation, packages and old route')
}finally{await b.close()}
