import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { readdirSync } from 'node:fs'
import assert from 'node:assert/strict'

// Compile the app in memory with local data only. Never load auth or a Firebase project.
const auth = `
const role = location.pathname.slice(1)
const state = {
  user:{uid:'sample',emailVerified:true,displayName:'Test operator',email:'test@example.invalid'},
  profile:{role,organisationName:'KAPT sample',displayName:'Test operator',verificationStatus:'verified'},
  isSuperAdmin:role === 'super_admin', demoRole:role, effectiveRole:role, authReady:true
}
export const useAuth=()=>state
export const AuthProvider=({children})=>children
`
const store = `
const exhibition = {id:'e',name:'Design preview',organiserUid:'sample',organiserName:'Exhibition team',city:'Nairobi',country:'Kenya',venue:'Sample venue',industry:'Design',startDate:'2030-05-01',endDate:'2030-05-03',status:'Published',primaryColor:'#111315',expectedExhibitors:50}
const workspace = {id:'w',exhibitionId:'e',exhibitionName:exhibition.name,ownerUid:'sample',organiserUid:'sample',companyName:'Example Ltd',standNumber:'A4',licenceStatus:'active',readinessPercent:40}
const partner = {id:'p',rating:4.5,ownerUid:'sample',companyName:'Example partner',serviceLocations:'Nairobi',verified:true,capabilities:'Design',portfolioHighlight:'Exhibitions'}
const records = {exhibitions:[exhibition],workspaces:[workspace],partners:[partner]}
const snapshot = path => {
  const docs = (records[path] || []).map(row=>({id:row.id,data:()=>row,exists:()=>true}))
  return {docs, size:docs.length,empty:!docs.length,forEach:fn=>docs.forEach(fn)}
}
const getDoc=async path=>snapshot(path).docs[0] || {exists:()=>false}
module.exports = new Proxy({
  query:path=>path,collection:(_,path)=>path,doc:(_,path)=>path,
  getDoc,getDocFromServer:getDoc,getDocs:async path=>snapshot(path),
  where:()=>{},orderBy:()=>{},limit:()=>{},onSnapshot:(path,fn)=>{fn(snapshot(path));return ()=>{}}
},{get(target,name){return name in target ? target[name] : (...args)=>{throw Error('Unexpected store call '+String(name))}}})
`
const bundle = await build({
  stdin:{contents:"import App from './src/App';import {createRoot} from 'react-dom/client';createRoot(document.getElementById('root')).render(<App/>)",loader:'tsx',resolveDir:process.cwd()},
  jsx:'automatic',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'},
  plugins:[{name:'local-only',setup(b){
    b.onResolve({filter:/^firebase\/firestore$/},()=>({path:'store',namespace:'sample'}))
    b.onLoad({filter:/.*/,namespace:'sample'},()=>({contents:store}))
    b.onLoad({filter:/firebase[\\/]config\.ts$/},()=>({contents:"export const db={}, auth={}, OperationType={}, handleFirestoreError=err=>{throw err}"}))
    b.onLoad({filter:/authContext\.tsx$/},()=>({contents:auth}))
  }}]
})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
const css='dist/assets/'+readdirSync('dist/assets').find(f=>f.endsWith('.css'))
const failures=[]
try {
 for(const [role,count] of Object.entries({organiser:7,exhibitor:11,partner:7,super_admin:11})){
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
    for(const width of [1440,820,390,320]){
      await page.setViewportSize({width,height:900})
      if (process.env.KAPT_MOTION === "on") await page.waitForTimeout(300)
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
      if(overflow>1) failures.push([role,label,width,overflow,await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(el=>el.getBoundingClientRect().right>innerWidth && el.clientWidth).slice(-2).map(el=>el.tagName+' '+el.className.toString().slice(0,65)))])
    }
    await page.setViewportSize({width:1440,height:900})
  }
  console.log(role, count,'destinations')
  if(role==='organiser'){
    await page.getByRole('button',{name:/Active exhibition/}).click()
    await page.getByRole('option',{name:'Design preview'}).click()
    await page.getByRole('button',{name:'Help & Support'}).click()
    await page.getByRole('dialog',{name:'Help and Support'}).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
    await page.getByRole('button',{name:'Collapse sidebar'}).click()
    await page.getByRole('button',{name:'Expand sidebar'}).click()
    await page.setViewportSize({width:390,height:840})
    await page.getByRole('button',{name:'Open navigation'}).click()
    await page.getByRole('button',{name:'Help & Support'}).click()
    await page.getByRole('dialog',{name:'Help and Support'}).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
    await page.setViewportSize({width:1440,height:900})
    await nav.first().click()
    await page.getByRole('button',{name:'New exhibition',exact:true}).first().click()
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
