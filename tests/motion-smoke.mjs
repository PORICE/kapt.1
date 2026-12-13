import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
const url='http://localhost:3000/docs/microinteractions/index.html'
const errors=[]
try {
const page=await browser.newPage({viewport:{width:1280,height:840}})
page.setDefaultTimeout(4000)
page.on('pageerror',err=>{errors.push(err.message);console.log(err.message)})
page.on('console', msg=>{if(msg.type()==='error') console.log(msg.text().slice(0,180))})
await page.goto(url)
await page.locator('#mi-13').waitFor({state:'attached'})
const sample=id=>page.locator('#mi-'+id+' .after')
const play=id=>page.locator('#mi-'+id+' > button').click()
const pause=ms=>page.waitForTimeout(ms)
const press=sample(1).locator('button')
await press.focus()
await page.keyboard.down('Space')
await pause(260)
const scale=await press.evaluate(el=>getComputedStyle(el).scale)
console.log('Held',scale)
assert(Math.abs(Number(scale)-.96)<.01)
await page.keyboard.up('Space')
await page.waitForFunction(()=>!document.querySelector('#mi-1 .after button').style.scale)
assert.equal(await press.evaluate(el=>el.style.scale),'')
await play(2)
await play(3)
await page.waitForFunction(()=>document.querySelector('#mi-3 .after [aria-hidden]')?.textContent==='KES 12,450')
assert.equal(await sample(3).locator('[aria-hidden]').textContent(),'KES 12,450')
await play(4)
await pause(300)
assert(await sample(4).locator('details').evaluate(el=>el.open))
await sample(5).locator('button').hover({position:{x:10,y:15}})
await pause(340)
const offset=await sample(5).locator('button').evaluate(el=>Math.hypot(...getComputedStyle(el).translate.split(' ').map(parseFloat)))
assert(offset>0 && offset<=10)
await sample(6).locator('.kapt-card').hover()
await page.waitForFunction(()=>getComputedStyle(document.querySelector('#mi-6 .after .kapt-card'),'::after').opacity==='0.035')
assert.equal(await sample(6).locator('.kapt-card').evaluate(el=>getComputedStyle(el,'::after').opacity),'0.035')
for (let i of [7,8,9,10,12,13]) {
 await play(i)
 if(i===10) {await pause(70);console.log('Moved row',await sample(i).locator('.demo-row').first().evaluate(el=>getComputedStyle(el).transform))}
}
await page.getByRole('button',{name:'Undo',exact:true}).click()
await pause(350)
assert.equal(await sample(13).locator('.demo-row').count(),3)
await page.emulateMedia({reducedMotion:'reduce'})
await page.getByText('Reduced motion on',{exact:false}).waitFor()
await press.focus()
await page.keyboard.down('Space')
await pause(100)
assert.equal(await press.evaluate(el=>el.style.scale),'')
await page.keyboard.up('Space')
for(let width of [1440,820,390,320]){
 await page.setViewportSize({width,height:800})
 await pause(50)
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 console.log(width,overflow)
 assert.equal(overflow,0)
}
await page.locator('input').first().check()
assert.match(await page.locator('output').innerText(),/^1 /)
await page.emulateMedia({reducedMotion:'no-preference'})
// Simulate slow frames without depending on platform-specific CPU throttling.
await page.evaluate(()=>{
  const until=performance.now()+2000
  function slowFrame(){
    const end=performance.now()+24
    while(performance.now()<end) { /* emulate other main-thread work */ }
    if(performance.now()<until) requestAnimationFrame(slowFrame)
  }
  requestAnimationFrame(slowFrame)
})
await page.locator('#mi-12 > button').evaluate(async el=>{for(let i=0;i<9;i++){el.click();await new Promise(resolve=>setTimeout(resolve,35))}})
await pause(600)
await page.locator('#mi-10 > button').evaluate(async el=>{
  for(let i=0;i<7;i++){el.click();await new Promise(resolve=>setTimeout(resolve,45))}
})
await pause(550)
assert.equal(await sample(10).locator('.demo-row').first().innerText(),'Stand A')

const mobile=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
mobile.on('pageerror',e=>errors.push(e.message))
await mobile.goto(url)
const action=mobile.locator('#mi-5 .after button')
await action.tap()
assert.equal(await action.evaluate(el=>getComputedStyle(el).translate),'none')
await mobile.locator('#mi-6 .after .kapt-card').tap()
assert.equal(await mobile.locator('[data-lit]').count(),0)
await mobile.locator('#mi-9 > button').tap()
await mobile.getByText('2 · Details').first().waitFor()
console.log('PASS — touch, reduced motion, Undo, rapid reversals under slow frames')
assert.deepEqual(errors,[])
} finally {await browser.close()}
