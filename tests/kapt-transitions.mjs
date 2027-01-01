import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'

const seed=`
records.exhibitions=[{id:'e',name:'Design preview',organiserUid:'sample',organiserName:'Exhibition team',city:'Nairobi',country:'Kenya',venue:'Sample venue',industry:'Design',startDate:'2030-05-01',endDate:'2030-05-03',status:'Upcoming',primaryColor:'#111315',expectedExhibitors:50}]
records.workspaces=[{id:'w',exhibitionId:'e',exhibitionName:'Design preview',ownerUid:'sample',organiserUid:'sample',companyName:'Example Ltd',standNumber:'A4',licenceStatus:'active',readinessPercent:40}]
records.partners=[{id:'p',rating:4.5,ownerUid:'sample',companyName:'Example partner',serviceLocations:'Nairobi',verified:true,capabilities:'Design',portfolioHighlight:'Exhibitions'}]
module.exports.where=field=>field; module.exports.query=(path,...filters)=>path;
`
const code=(await workspaceBundle(seed)).outputFiles[0].text
const css=fs.readFileSync('dist/assets/'+fs.readdirSync('dist/assets').find(x=>x.endsWith('.css')),'utf8')
const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
p.setDefaultTimeout(10000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.request().url().endsWith('woff2')?r.fulfill({path:'dist'+new URL(r.request().url()).pathname}):r.abort())
async function openRole(role){
 await p.goto('http://localhost:3000/'+role+'#'+role+'/overview')
 await p.addStyleTag({content:css})
 await p.addScriptTag({content:code})
 await p.locator('main .snapshot').first().waitFor()
}
async function measure(role,buttonText,targetHeading,targetTab){
 const result=await p.evaluate(({buttonText,targetHeading,targetTab})=>new Promise(resolve=>{
   const button=[...document.querySelectorAll('main button')].find(el=>(el.textContent||'').replace(/\s+/g,' ').trim().includes(buttonText))
   if(!button){resolve({error:'missing button '+buttonText});return}
   const start=performance.now()
   button.click()
   const check=()=>{
     const heading=document.querySelector('main h1')?.textContent||''
     const loading=[...document.querySelectorAll('main [role=status]')].some(el=>/^Loading/i.test(el.getAttribute('aria-label')||''))
     if(heading.includes(targetHeading)&&location.hash==='#'+targetTab&&!loading){
       resolve({ms:Math.round((performance.now()-start)*10)/10})
       return
     }
     if(performance.now()-start>5000){resolve({error:'timeout',heading,hash:location.hash});return}
     requestAnimationFrame(check)
   }
   requestAnimationFrame(check)
 }),{buttonText,targetHeading,targetTab})
 assert.ok(!result.error,role+' '+buttonText+' '+JSON.stringify(result))
 console.log('CACHE',role,buttonText,result.ms,'ms')
 return result.ms
}
async function backToOverview(role){
 await p.locator('nav[aria-label="Workspace shortcuts"] button').filter({hasText:/^Overview/}).first().click()
 await p.waitForURL(url=>url.hash==='#'+role+'/overview')
 await p.locator('main .snapshot').first().waitFor()
}
const timings=[]
await openRole('exhibitor')
for(const [button,target,tab] of [
 ['Stand briefs','Stand builders','exhibitor/builders'],
 ['Rental orders','Orders & deliveries','exhibitor/orders'],
 ['Committed','Budget','exhibitor/budget'],
 ['Tasks','Checklist','exhibitor/tasks'],
]){
 timings.push({role:'exhibitor',transition:tab,ms:await measure('exhibitor',button,target,tab)})
 await backToOverview('exhibitor')
}
await openRole('organiser?organiserEvent=e')
for(const [button,target,tab] of [
 ['Invitations','Invitations & CSV','organiser/invitations'],
 ['Assigned','Licences & billing','organiser/licences'],
 ['Exhibitors','Managed exhibitions','organiser/exhibitions'],
]){
 timings.push({role:'organiser',transition:tab,ms:await measure('organiser',button,target,tab)})
 await backToOverview('organiser')
}
await openRole('partner')
for(const [button,target,tab] of [
 ['Briefs','Stand briefs','partner/enquiries'],
 ['Projects','Projects','partner/projects'],
 ['Quotes','Stand quotations','partner/quotations'],
 ['Paid invoices','Commissions','partner/commissions'],
]){
 timings.push({role:'partner',transition:tab,ms:await measure('partner',button,target,tab)})
 await backToOverview('partner')
}
assert.deepEqual(errors,[])
console.log('SUMMARY',JSON.stringify(timings))
console.log('PASS cached transitions measured across exhibitor, organiser and partner overviews')
}finally{await browser.close()}
