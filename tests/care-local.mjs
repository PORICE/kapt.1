import {staffFixture} from './staff-fixture.mjs'
import {chromium} from '@playwright/test'
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const requireCare=createRequire(new URL('../care/package.json',import.meta.url))
process.env.GCLOUD_PROJECT='demo-kapt-local'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9198'
const {db}=await import('../care/index.mjs')
const auth=requireCare('firebase-admin/auth').getAuth()
const run=Date.now().toString()
const password=randomUUID()
const email=role=>role+run+'@example.invalid'
const subject='Lead export failed '+run
for(const role of ['sample','admin','agent']){
 const uid=role+run
 await auth.createUser({uid,email:email(role),password,emailVerified:true,displayName:role})
 if(role==='admin')await db.doc('admins/'+uid).set({active:true})
 if(role!=='agent')await db.doc('users/'+uid).set({uid,role:role==='admin'?'super_admin':'exhibitor',displayName:role,verificationStatus:'verified',organisationName:'Sample exhibitor'})
}
await db.doc('workspaces/w'+run).set({id:'w'+run,ownerUid:'sample'+run,exhibitionId:'e'+run,exhibitionName:'Design preview',organiserUid:'org',companyName:'Example Ltd',standNumber:'A4',licenceStatus:'active',readinessPercent:40})
await db.doc('exhibitions/e'+run).set({id:'e'+run,name:'Design preview',organiserUid:'org',startDate:'2026-01-01',endDate:'2099-01-01',status:'Live',city:'Nairobi',venue:'Sample venue',country:'Kenya',industry:'Design',expectedExhibitors:50})
const browser=await chromium.launch({channel:'chrome'})
const out='build/care-local/'
mkdirSync(out,{recursive:true})
const shots=[]
const shot=async(p,name)=>{await p.screenshot({path:out+name+'.png',fullPage:true});shots.push(name)}
const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
async function page(role,path){
 const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
 p.setDefaultTimeout(16000)
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,110))})
 p.on('pageerror',err=>console.log(err.message.slice(0,160)))
 await p.goto('http://localhost:3000/onboarding?salesLocal=buyer')
 await click(p,'Already have an account? Sign in')
 await p.getByLabel('Email',{exact:true}).fill(email(role))
 await p.locator('input[type=password]').fill(password)
 await click(p,'Sign in')
 await p.waitForFunction(async()=>!!(await import('/src/firebase/config.ts')).auth.currentUser)
 await p.goto('http://localhost:3000/?salesLocal=buyer&'+path.replace(/^\?/,''))
 if(role==='admin')await staffFixture(p,'care')
 return p
}
try{
 const c=await page('sample','?workspace=w'+run+'#exhibitor/overview')
 await c.getByText('Open checklist',{exact:true}).first().waitFor()
 await click(c,'Help & Support')
 await c.getByText('Customer Care',{exact:true}).first().click()
 await click(c,'New request')
 await c.locator('[name=subject]').fill(subject)
 await c.locator('textarea[name=body]').fill('The export button returns an error.')
 await shot(c,'Request')
 await click(c,'Submit request')
 await c.getByText('The export button returns an error.').waitFor()
 const admin=await page('admin','#care/overview')
 await admin.getByText(subject).waitFor()
 await shot(admin,'Overview')
 await click(admin,'Team')
 await click(admin,'Add Customer Care Agent')
 await admin.getByLabel('Full name').fill('Sample Agent')
 await admin.getByLabel('Work email').fill(email('agent'))
 await admin.getByLabel('Exhibition IDs, comma separated').fill('e'+run)
 await admin.locator('[name=start]').fill('00:00')
 await admin.locator('[name=end]').fill('00:00')
 await click(admin,'Create invitation')
 await admin.getByText(/Invitation recorded|Invitation queued/).waitFor()
 await shot(admin,'Team')
 const a=await page('agent','#care/activate')
 await click(a,'Activate invitation')
 await a.getByText('Request approval').waitFor()
 await staffFixture(a,'care')
 await a.getByLabel('Availability').selectOption('Available')
 await a.getByText(subject).waitFor()
 await shot(a,'Agent')
 await a.getByText(subject).click()
 await a.getByLabel('Ticket action').selectOption('Internal note')
 await a.locator('textarea').fill('Private detail')
 await click(a,'Save private note')
 await a.getByText(/Private notes/).waitFor()
 await a.locator('textarea').fill('We are checking your export permissions.')
 await click(a,'Send reply')
 await c.getByText('We are checking your export permissions.').waitFor()
 assert.equal(await c.getByText(/Private detail/).count(),0)
 await shot(c,'Reply')
 await c.locator('textarea[name=body]').fill('Still broken')
 await click(c,'Send reply')
 await a.getByText('Still broken').waitFor()
 const mailTicket=(await db.collection('careTickets').where('owner','==','sample'+run).get()).docs[0].data()
 const incoming={to:'support+'+mailTicket.replyToken+'@example.invalid',token:mailTicket.replyToken,from:email('sample'),authenticated:true,automatic:false,bulk:false,text:'Follow-up from mailbox',deliveryId:'incoming'+run}
 await db.collection('careInbound').add(incoming)
 await a.getByText(incoming.text,{exact:true}).waitFor({timeout:30000})
 await shot(a,'Email')
 await a.setViewportSize({width:390,height:844})
 await shot(a,'Mobile')
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 for(const reply of ['Try now','Export restored']){
   await a.getByLabel('Ticket action').selectOption('Resolve')
   await a.locator('textarea').fill(reply)
   await click(a,'Resolve')
   await c.getByText(reply,{exact:true}).waitFor()
   if(reply==='Try now'){
     await c.getByLabel('Reason for reopening').fill('Please check again')
     await click(c,'Reopen request')
     await a.getByText('Please check again').waitFor()
   }
 }
 await c.getByLabel('Feedback').fill('Working again')
 await click(c,'Submit rating')
 await c.getByRole('button',{name:'Submit rating'}).waitFor({state:'hidden'})
 const t=(await db.collection('careTickets').where('owner','==','sample'+run).get()).docs[0].data()
 assert.equal(t.rating,5)
 assert.equal(t.reopens,1)
 await shot(c,'Rating')
 const mails=(await db.collection('careMail').get()).docs.map(x=>x.data())
 assert(mails.some(m=>m.to.includes(email('agent'))&&m.message.text.includes('#care/activate')))
 assert(mails.some(m=>m.to.includes(email('sample'))&&m.message.text.includes('Export restored')))
 assert(!mails.some(m=>m.message.text.includes('Private detail')))
 writeFileSync(out+'index.html','<title>Customer Care</title><style>body{font:16px system-ui;margin:3vw}img{max-width:100%}</style><h1>Customer Care · Firebase emulator test</h1>'+shots.map(s=>'<h2>'+s+'</h2><img src="'+s+'.png">').join(''))
 console.log('PASS local authentication, callable, routing, signals, conversation, privacy, reopening, CSAT, inbound trigger and mail queue')
} catch(e){
 for(const p of browser.contexts().flatMap(c=>c.pages()))console.log((await p.locator('body').innerText()).slice(-470))
 throw e
}finally{await browser.close();await db.terminate()}
