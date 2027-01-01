import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'workspace-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const base='care-preview-workspace'
const source=(await db.collection('workspaces').doc(base).get()).data()
assert.equal(source.ownerUid,'care-preview-customer')
const id='qa-'+randomUUID()
const ws=db.collection('workspaces').doc(id)
const event=db.collection('exhibitions').doc(id)
const sample=(await db.collection('exhibitions').doc(source.exhibitionId).get()).data()
import {readFileSync} from 'node:fs'
const before=process.argv.includes('--before')
const leads=Array.from({length:101},(_,i)=>ws.collection('leads').doc('contact-'+i))
const meetings=Array.from({length:61},(_,i)=>db.collection('appointments').doc(id+'-'+i))
const expenses=Array.from({length:51},(_,i)=>ws.collection('expenses').doc('expense-'+i))
const day=new Date().toISOString().slice(0,10)
const browser=await chromium.launch({channel:'chrome'})
mkdirSync('build',{recursive:true})
try {
 const setup=db.batch()
 setup.create(event,{...sample,id,status:'Reporting',endDate:day,timeZone:'UTC'})
 setup.create(ws,{...source,id,exhibitionId:id,standNumber:'D22',companyName:'Studio QA'})
 leads.forEach((ref,i)=>setup.create(ref,{id:ref.id,workspaceId:id,exhibitionId:id,fullName:'Guest '+i,company:'QA',
   rating:i<2?'Hot':i<5?'Warm':'Cold',priorityTag:i===0?'VIP':'None',followUpDate:i<3?day:'',
   assignedTo:'Demo agent',captureDay:day,email:'guest'+i+'@example.invalid',consentGranted:true,estimatedValue:15,notes:i===0?'=1+2':''}))
 meetings.forEach((ref,i)=>setup.create(ref,{id:ref.id,workspaceId:id,ownerUid:source.ownerUid,exhibitionId:id,
   slotDate:day,slotTime:'14:00',visitorName:'Guest '+i,status:'Completed',assignedRep:'Demo agent'}))
 expenses.forEach(ref=>setup.create(ref,{id:ref.id,workspaceId:id,title:'QA expense',category:'Other',actualAmount:10,committedAmount:10,estimatedAmount:10}))
 await setup.commit()
 const p=await browser.newPage({viewport:{width:1440,height:1100}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://localhost:3000/?careLocal=customer&workspace='+id+'#exhibitor/reports')
 await p.getByRole('group',{name:'Report view'}).getByRole('button',{name:'Downloads'}).click()
 const files=p.locator('.report-files')
 await files.waitFor()
 console.log(await files.innerText())
 for(const width of [1440,820]){
   await p.setViewportSize({width,height:1100})
   await p.waitForTimeout(450)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await p.screenshot({path:'build/kapt-downloads-'+(before?'before':'after')+'-'+width+'.png',fullPage:true})
 }
 if(!before){
   for(const [name,count] of Object.entries({'Leads register':101,'Qualified leads':5,'High-priority leads':1,'Follow-ups':3,'Appointment history':61,'Expense ledger':51,'Team performance':1})){
     const [download]=await Promise.all([p.waitForEvent('download'),files.getByRole('button',{name:new RegExp(name+' \\(CSV\\)')}).click()])
     const rows=readFileSync(await download.path(),'utf8').trim().split(/\r?\n/)
     assert.equal(rows.length,count+1,name)
     if(name==='High-priority leads')assert.ok(rows[1].includes("'=1+2"))
     if(name==='Team performance')assert.equal(rows[1],'"Demo agent","101","61"')
   }
   // 33.02 · Full archive uses the organised folder layout and manifest.
   const [zip]=await Promise.all([p.waitForEvent('download'),files.getByRole('button',{name:/Full consolidated ZIP bundle/}).click()])
   const zipText=readFileSync(await zip.path()).toString('latin1')
   for(const name of ['KAPT_Exhibition_Archive/01_Leads/leads.csv','KAPT_Exhibition_Archive/01_Leads/qualified-leads.csv',
     'KAPT_Exhibition_Archive/01_Leads/high-priority-leads.csv','KAPT_Exhibition_Archive/01_Leads/follow-ups.csv',
     'KAPT_Exhibition_Archive/02_Meetings/appointments.csv','KAPT_Exhibition_Archive/03_Reports/exhibition-performance-report.html',
     'KAPT_Exhibition_Archive/03_Reports/team-performance.csv','KAPT_Exhibition_Archive/04_Finances/expenses.csv',
     'KAPT_Exhibition_Archive/manifest.json']) assert.ok(zipText.includes(name),name)
   assert.ok(zipText.includes('archive-2026-1'))

   // 33.03 · Fresh-version notice after download, after a later change and after restoring.
   await p.getByText('Archive up to date').waitFor()
   const extra=ws.collection('leads').doc('extra-'+randomUUID())
   await extra.set({id:extra.id,workspaceId:id,exhibitionId:id,fullName:'Late Guest',company:'QA',rating:'Warm',priorityTag:'None',followUpDate:'',assignedTo:'Demo agent',captureDay:day,email:'late@example.invalid',consentGranted:true,estimatedValue:10,notes:''})
   await p.getByText('Updated version available').waitFor()
   await extra.delete()
   await p.getByText('Archive up to date').waitFor()
   console.log('Organised archive ZIP and fresh-version notice verified')

   const clear=db.batch()
   for(const ref of [...leads,...meetings,...expenses])clear.delete(ref)
   await clear.commit()
   await p.reload()
   await p.getByRole('group',{name:'Report view'}).getByRole('button',{name:'Downloads'}).click()
   await files.waitFor()
   assert.equal(await files.getByText(/\(CSV\)/).count(),0)
   console.log('Seven CSV downloads and empty inventory verified')
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 const cleanup=db.batch()
 for(const ref of [...leads,...meetings,...expenses,ws,event])cleanup.delete(ref)
 for(const group of ['bookingProfiles','engagementStats'])cleanup.delete(db.collection(group).doc(id))
 for(const entry of (await db.collection('auditLogs').where('targetId','==',id).get()).docs)cleanup.delete(entry.ref)
 await cleanup.commit()
 await deleteApp(app)
}
