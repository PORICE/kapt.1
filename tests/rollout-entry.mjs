import {chromium} from '@playwright/test'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const dir='build/rollout-check'
fs.mkdirSync(dir,{recursive:true})
const cases={
 'Public calendar':'[data-calendar] h1',
 'Visitor stand':'.visit h1',
 'Onboarding':'.ob h1',
 'Exhibitor setup':'.ob h1',
 'Organiser setup':'.ob h1',
 'Partner setup':'.ob h1',
 'Sales administration':'.staff-access input[type=password], [data-sales-page]',
 'Care administration':'.staff-access input[type=password], [data-care-page]'
}
try {
 for(const [role,selector] of Object.entries(cases)){
  const tab=await browser.newPage({viewport:{width:1600,height:1040}})
  try {
   await tab.goto('http://localhost:3000/rollout.html?width=1440&role='+encodeURIComponent(role),{waitUntil:'domcontentloaded'})
   const panes=['Before','After'].map(t=>tab.frameLocator('iframe[title="'+t+'"]'))
   for(const pane of panes)await pane.locator(selector).first().waitFor({timeout:22000})
   for(const w of [1440,1024,768]){
    await tab.getByLabel('Screen',{exact:true}).selectOption(String(w))
    const info=await panes[1].locator(selector).first().evaluate(async el=>{
     await document.fonts.ready
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
     return [innerWidth,document.documentElement.scrollWidth-innerWidth,el.closest('.staff-access')?'Staff gate':document.querySelector('h1')?.innerText]
    })
    console.log(role,...info)
    if(info[0]!==w||info[1]>1)process.exitCode=1
    if(!role.includes('administration'))await tab.screenshot({path:dir+'/'+role+'-'+w+'.png',animations:'disabled'})
   }
  }catch(e){console.log('Check',role,e.message.slice(0,98),await tab.frameLocator('iframe[title="After"]').locator('h1').allTextContents());process.exitCode=1}
  finally{await tab.close()}
 }
}finally{await browser.close()}
