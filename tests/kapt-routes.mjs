import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const base='http://localhost:3000/'
const store=base+'?careLocal=customer&workspace=care-preview-workspace#exhibitor/exclusives'
const browser=await chromium.launch({channel:'chrome'})
mkdirSync('build',{recursive:true})
try{
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const shop=p.locator('.workspace-shop')
 const input=p.getByRole('searchbox',{name:'Search Exclusives'})
 await p.goto(store)
 await input.waitFor()
 const before=process.argv.includes('--before')
 const equipment=shop.getByRole('button',{name:'Equipment rentals',exact:true})
 const listing=shop.locator('a[href*="/rent/"]').first()
 await listing.waitFor()
 const links=await shop.locator('a[href]').evaluateAll(nodes=>nodes.map(a=>a.hash))
 for(const kind of ['package','rent','service']){
   const hash=links.find(h=>h.startsWith('#exhibitor/exclusives/'+kind+'/'))
   assert.ok(hash,kind)
   await p.goto(store.split('#')[0]+hash)
   await shop.locator('.shop-back').first().waitFor()
   await p.goto(store)
   await input.waitFor()
 }
 for(const child of ['activity','packages','cart','category/rentals','category/travel','category/services','category/experiences']){
   await p.goto(store+'/'+child)
   await input.waitFor({state:'hidden'})
   assert.ok(!/no longer available/i.test(await p.locator('main').innerText()),child)
   await p.goto(store)
   await input.waitFor()
 }
 console.log('PASS 10 nested catalogue paths')
 for(const width of [1440,820]){
   await p.setViewportSize({width,height:1040})
   await equipment.click()
   await input.fill('table')
   await listing.waitFor()
   await p.reload()
   await input.waitFor()
   await p.waitForTimeout(600)
   const value=await input.inputValue()
   console.log('Reload',width,JSON.stringify(value),await equipment.getAttribute('aria-pressed'))
   await p.screenshot({path:'build/kapt-links-'+(before?'before':'after')+'-'+width+'.png'})
   if(!before){
     assert.equal(value,'table')
     assert.equal(await equipment.getAttribute('aria-pressed'),'true')
     await listing.click()
     await shop.locator('.shop-back').first().waitFor()
     await p.goBack()
     await input.waitFor()
     assert.equal(await input.inputValue(),'table')
     assert.equal(await equipment.getAttribute('aria-pressed'),'true')
     assert.equal(new URL(p.url()).searchParams.get('workspace'),'care-preview-workspace')
   }
 }
 await p.evaluate(()=>history.replaceState({...history.state,kaptCatalogue:{...history.state.kaptCatalogue,scope:'another workspace'}},''))
 await p.reload()
 await input.waitFor()
 assert.equal(await input.inputValue(),'')
 assert.equal(await equipment.getAttribute('aria-pressed'),'false')
 await p.goto(store+'/category/rentals')
 await listing.click()
 await shop.locator('.shop-back').waitFor()
 await p.reload()
 await shop.locator('.shop-back').click()
 await p.waitForURL(url=>url.hash.endsWith('/category/rentals'))
 console.log('PASS scoped restore and category return')
 const visitor=base+'?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&stand=A14&mode=qr'
 await p.goto(visitor)
 await p.getByText(/Stand A14/i).first().waitFor()
 await p.goto(visitor.replace('ws=visitor-preview','ws=missing-test-stand'))
 await p.getByRole('heading',{name:/couldn.t open this stand/i}).waitFor()
 await p.goto(base+'design-system-2#leads')
 await p.getByRole('heading',{name:'Leads',exact:true}).first().waitFor()
 console.log('PASS public stand, unavailable stand and design preview')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
