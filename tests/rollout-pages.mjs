// Requires npm run dev with the local emulator suite and Chrome installed.
import {chromium} from '@playwright/test'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const roles=['Partner','Sales agent','Sales lead','Care agent','Care manager','Super Admin','Organiser','Exhibitor','Customer support','Sales administration','Care administration']
const out='build/rollout-check'
fs.mkdirSync(out,{recursive:true})
const results=[]
try {
 const tab=await browser.newPage({viewport:{width:1600,height:1040}})
 tab.setDefaultTimeout(12000)
 const menu=tab.getByLabel('Page',{exact:true})
 const role=tab.getByLabel('Role',{exact:true})
 const size=tab.getByLabel('Screen',{exact:true})
 const frames=['Before','After'].map(title=>tab.frameLocator('iframe[title="'+title+'"]'))
 tab.on('pageerror',e=>console.log('browser error',e.message.slice(0,110)))
 await tab.goto('http://localhost:3000/rollout.html?width=1440&role=Partner&page=Profile',{waitUntil:'domcontentloaded'})
 for(const name of roles.filter(r=>!process.argv[2]||process.argv.slice(2).some(filter=>r.includes(filter)))){
  try{
   if(await role.locator('option:checked').textContent()!==name)await role.selectOption({label:name})
   await tab.waitForFunction(()=>!document.querySelector('#page').disabled || document.querySelector('#page option')?.text==='Staff sign-in required',null,{timeout:45000})
   if(await menu.isDisabled()){
    if(!name.endsWith('administration'))throw Error('Unexpected staff gate')
    console.log('Access required',name)
    continue
   }
   await frames[0].locator('.kapt-shell[data-design=classic]').waitFor()
   await frames[1].locator('.kapt-shell[data-design=current]').waitFor()
   const labels=await menu.locator('option').allTextContents()
   if(name==='Partner' && !process.argv[2] && await menu.inputValue()!=='Profile')throw Error('Profile deep link failed')
   let count=0
   for(const label of labels.slice(1)){
    if(['Overview','Home'].includes(label))continue
    await menu.selectOption({label})
    for(const frame of frames){
     await frame.locator('[data-compare-pages] option:checked').filter({hasText:label}).waitFor({state:'attached'})
     await frame.locator('main#kapt-main').waitFor()
     await frame.locator('main#kapt-main').filter({hasNotText:/Loading [^…\n]{1,45}…/i}).waitFor({timeout:30000})
    }
    for(const width of [1440,1024,768]){
     await size.selectOption(String(width))
     const info=await frames[1].locator('main#kapt-main').evaluate(async (main,width)=>{
      await document.fonts.ready
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const heading=main.querySelector('[data-customer-desk] h2, h1')?.innerText
      const overflow=main.scrollWidth-main.clientWidth
      const header=document.querySelector('.kapt-topbar')
      return {heading,overflow,header:header.scrollWidth-header.clientWidth,correct:innerWidth===width,rail:!!document.querySelector('aside.kapt-dock'),error:main.innerText.match(/Could not load[^\n]*|not available[^\n]*|Loading[^\n]*/i)?.[0]?.slice(0,60)}
     },width)
     results.push({name,label,width,...info})
     if(info.overflow>1||info.header>1||!info.correct||info.rail||!info.heading)console.log('CHECK',name,label,width,JSON.stringify(info))
     if(!count||['Invitations','Register','Accounts','Budget','Exclusives','Live inbox','Team'].includes(label))
       await tab.screenshot({path:out+'/'+name+'-'+label+'-'+width+'.png',animations:'disabled'})
    }
    count++
   }
   if(!count)throw Error('No comparison pages')
   console.log(name,count,'pages')
  }catch(e){console.log('Blocked',name,e.message.slice(0,220));process.exitCode=1}
  fs.writeFileSync(out+'/checks'+process.argv.slice(2).join('-')+'.json',JSON.stringify(results,null,2))
 }
 if(!results.length||results.some(r=>r.error?.startsWith("Loading workspace")||r.overflow>1||r.header>1||!r.correct||r.rail||!r.heading))process.exitCode=1
}finally{await browser.close()}
