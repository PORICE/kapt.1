import {chromium} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
const report=[]
const before=process.argv.includes('--before')
mkdirSync('build',{recursive:true})
try {
 const p=await browser.newPage({viewport:{width:1440,height:960}})
 p.setDefaultTimeout(30000)
 await p.goto('http://localhost:3000/?careLocal=customer&workspace=care-preview-workspace#exhibitor/overview')
 await p.locator('main .snapshot').first().waitFor()
 for(const width of [1440,820]){
  await p.setViewportSize({width,height:960})
  for(const reducedMotion of ['no-preference','reduce']){
   await p.emulateMedia({reducedMotion})
   await p.waitForTimeout(550)
   const more=p.locator('.workspace-pills .pill-more').first()
   await more.focus()
   const idle=await p.evaluate(()=>document.getAnimations().map(a=>[a.animationName,a.effect.getTiming().duration,a.effect.target?.tagName]).slice(0,10))
   await p.evaluate(()=>{
    window.framesSample=[]
    let last=performance.now()
    function step(t){if(t>last)window.framesSample.push(t-last);last=t;if(window.framesSample.length<40)requestAnimationFrame(step)}
    requestAnimationFrame(step)
   })
   const start=Date.now()
   await p.keyboard.press('Enter')
   await p.locator('.ds2-destinations').waitFor()
   const elapsed=Date.now()-start
   await p.waitForFunction(()=>window.framesSample.length>=40)
   const info=await p.evaluate(()=>{
    const blurred=[...document.querySelectorAll('*')].filter(el=>getComputedStyle(el).backdropFilter.includes('blur(')&&el.getClientRects().length)
    return {layers:blurred.map(el=>el.tagName+'.'+String(el.className).slice(0,42)).slice(0,8),count:blurred.length,
      fps:Math.round(40000/window.framesSample.reduce((a,b)=>a+b,0)),slowFrames:window.framesSample.filter(n=>n>34).length}
   })
   if(!before)assert.equal(info.count,0,'Unexpected backdrop blur in DS2 Overview or More')
   report.push({width,reducedMotion,elapsed,idle,...info})
   console.log(report.at(-1))
   await p.keyboard.press('Escape')
   await p.locator('.ds2-destinations').waitFor({state:'hidden'})
   assert.ok(await more.evaluate(el=>el===document.activeElement))
  }
 }
 writeFileSync('build/kapt-profile-'+(before?'before':'after')+'.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
