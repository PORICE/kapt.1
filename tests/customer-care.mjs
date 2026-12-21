import {chromium} from '@playwright/test'
import {workspaceBundle} from './workspace-fixture.mjs'
import {mkdirSync,readdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^127\.0\.0\.1:\d+$/)
process.env.GCLOUD_PROJECT='demo-care-'+Date.now()
const {db,execute}=await import('../care/index.mjs')
const call=(uid,data)=>execute({uid,token:{email:uid+'@example.invalid',email_verified:true}},data)
await db.doc('admins/admin').set({active:true})
await db.doc('users/sample').set({role:'exhibitor',displayName:'Sample exhibitor'})
await db.doc('workspaces/w').set({ownerUid:'sample',exhibitionId:'e',standNumber:'A4'})
await db.doc('exhibitions/e').set({name:'Design preview',organiserUid:'org',startDate:'2026-01-01',endDate:'2099-01-01'})
const app=await workspaceBundle(`
const orig=module.exports.onSnapshot
module.exports.onSnapshot=(path,fn)=>{if(path!=='careSignals')return orig(path,fn)
 window.updateCare=()=>fn({metadata:{fromCache:false}})
 return ()=>delete window.updateCare
}`,[{name:'care',setup(b){
 b.onResolve({filter:/^firebase\/functions$/},()=>({path:'care',namespace:'local'}))
 b.onLoad({filter:/.*/,namespace:'local'},()=>({contents:'export const getFunctions=()=>({}),httpsCallable=()=>async data=>({data:await window.careApi(data)})'}))
}}])
const browser=await chromium.launch({channel:'chrome'})
const out='build/care-review/'
mkdirSync(out,{recursive:true})
const shots=[]
async function shot(p,name){
 await p.screenshot({path:out+name+'.png',fullPage:true})
 shots.push(name)
}
async function page(uid,path,width=1440){
 const p=await browser.newPage({viewport:{width,height:960},reducedMotion:'reduce'})
 p.setDefaultTimeout(7000)
 p.on('pageerror',err=>console.log(err.message))
 await p.exposeFunction('careApi',async data=>{
   const result=await call(uid,data)
   if(!['list','history'].includes(data.op))for(const other of browser.contexts().flatMap(c=>c.pages()))if(other!==p)await other.evaluate(()=>window.updateCare?.())
   return result
 })
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.request().url().endsWith('.woff2')?r.fulfill({path:'dist'+new URL(r.request().url()).pathname}):r.abort())
 await p.goto('http://localhost:3000/'+path)
 await p.addStyleTag({path:'dist/assets/'+readdirSync('dist/assets').find(n=>n.endsWith('.css'))})
 await p.addScriptTag({content:app.outputFiles[0].text})
 return p
}
const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
try{
 const c=await page('sample','exhibitor#exhibitor/overview')
 await click(c,'Help & Support')
 await c.getByText('Customer Care',{exact:true}).first().click()
 await click(c,'New request')
 assert.doesNotMatch(await c.locator('[name=category]').innerText(),/construction|rental|delivery|equipment|utilities/i)
 await c.locator('[name=subject]').fill('Lead export failed')
 await c.locator('textarea[name=body]').fill('The export button returns an error.')
 await shot(c,'Request')
 await click(c,'Submit request')
 await c.getByText('The export button returns an error.').waitFor()
 const admin=await page('admin','super_admin#admin/overview')
 await click(admin,'Customer Care')
 await admin.getByRole('menuitem',{name:'Overview',exact:true}).click()
 await admin.getByText('Lead export failed').waitFor()
 await shot(admin,'Overview')
 await click(admin,'Team')
 await click(admin,'Add Customer Care Agent')
 await admin.getByLabel('Full name').fill('Sample Agent')
 await admin.getByLabel('Work email').fill('agent@example.invalid')
 await admin.getByLabel('All exhibitions').check()
 await admin.locator('[name=start]').fill('00:00')
 await admin.locator('[name=end]').fill('00:00')
 await click(admin,'Create invitation')
 await admin.getByText(/Invitation recorded/).waitFor()
 await shot(admin,'Team')
 const a=await page('agent','staff#care/activate')
 await click(a,'Activate invitation')
 await a.getByLabel('Availability').selectOption('Available')
 await a.getByText('Lead export failed').waitFor()
 await shot(a,'Agent')
 await a.getByText('Lead export failed').click()
 await a.getByLabel('Ticket action').selectOption('Internal note')
 await a.locator('textarea').fill('Private detail')
 await click(a,'Save private note')
 await a.getByText(/Private notes/).waitFor()
 await a.locator('textarea').fill('We are checking your export permissions.')
 await click(a,'Send reply')
 await c.getByText('We are checking your export permissions.').waitFor()
 assert.equal(await c.getByText(/Private detail/).count(),0)
 await shot(c,'Reply')
 await a.setViewportSize({width:390,height:844})
 await shot(a,'Mobile')
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 writeFileSync(out+'index.html','<meta name="viewport" content="width=device-width"><title>Customer Care review</title><style>body{font:16px system-ui;margin:3vw}img{max-width:100%}</style><h1>Customer Care · local test</h1>'+shots.map(s=>'<h2>'+s+'</h2><img src="'+s+'.png">').join(''))
 console.log('Browser checks passed')
} catch(e){
 for(const p of browser.contexts().flatMap(c=>c.pages()))console.log((await p.locator('body').innerText()).slice(-550))
 throw e
}finally{await browser.close();await db.terminate()}
