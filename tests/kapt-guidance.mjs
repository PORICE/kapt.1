import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('build',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
let failures=0
try{
 for(const [role,url,title] of [
  ['partner','?careLocal=partner&quickLogin=1#partner/overview','Profile'],
  ['exhibitor','?careLocal=customer&quickLogin=1&workspace=care-preview-workspace#exhibitor/overview','Prepare'],
  ['organiser','?careLocal=organiser&quickLogin=1#organiser/overview','Exhibitions'],
  ['admin','?careLocal=admin&quickLogin=1#admin/overview','Oversight'],
  ['care','?careLocal=agent&quickLogin=1#care/overview','Triage'],
  ['sales','?salesLocal=seller&quickLogin=1#sales/home','Activation'],
  ['visitor','?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&mode=qr','Explore'],
 ]){
  if(process.argv[2]&&!process.argv.slice(2).includes(role))continue
  const p=await browser.newPage()
  p.setDefaultTimeout(14500)
  try{
   await p.goto('http://localhost:3000/'+url,{waitUntil:'domcontentloaded'})
   if(role==='care')await p.locator('[data-care-page]').first().waitFor()
   const trigger=p.getByRole('button',{name:'Software support'})
   const menu=p.getByRole('dialog',{name:'Software support'})
   for(const width of [1440,820,...role==='visitor'?[390]:[]]){
    await p.setViewportSize({width,height:900})
    await trigger.click()
    const guide=menu.getByRole('button',{name:'Getting started'})
    await guide.waitFor()
    assert.equal(await guide.getAttribute('aria-expanded'),'false')
    await guide.press('Enter')
    await menu.getByText(title,{exact:true}).waitFor()
    assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth))
    await p.screenshot({path:'build/guide-'+role+'-'+width+'.png'})
    await guide.press('Space')
    assert.equal(await guide.getAttribute('aria-expanded'),'false')
    await guide.press('Enter')
    await p.keyboard.press('Escape')
    await menu.waitFor({state:'hidden'})
    await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Software support' && document.activeElement?.tagName==='BUTTON',null,{timeout:2500})
   }
   console.log('PASS',role)
  }catch(e){
   failures++
   console.error(role,e.message.slice(0,170),(await p.locator('body').innerText()).slice(0,110))
  }finally{await p.close()}
 }
}finally{await browser.close()}
assert.equal(failures,0)
