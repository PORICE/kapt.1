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
const uid='care-preview-partner'
const projects=Array.from({length:41},(_,i)=>db.collection('projects').doc(id+'-'+i))
const invoices=projects.map(ref=>db.collection('commissions').doc(ref.id))
const prepEvent=db.collection('exhibitions').doc(id+'-prep')
const prepBrief=db.collection('standBriefs').doc(id+'-brief')
const before=process.argv.includes('--before')
const browser=await chromium.launch({channel:'chrome'})
mkdirSync('build',{recursive:true})
try{
  const batch=db.batch()
  projects.forEach((ref,i)=>{
    const shared={partnerUid:uid,partnerName:'Preview Partner',exhibitionId:'care-preview-event',exhibitionName:'KAPT Preview Expo',contractValue:1000,commissionAmount:100}
    batch.create(ref,{...shared,id:ref.id,briefId:ref.id,quotationId:ref.id,exhibitorUid:source.ownerUid,exhibitorCompany:'Studio '+i,builderNetProceeds:900,stage:i===40?'Installation':'Completed'})
    batch.create(invoices[i],{...shared,projectId:ref.id,id:ref.id,invoiceNumber:'QA-'+i,commissionRatePercent:10,paymentStatus:i<38?'Paid':i===38?'Issued':i===39?'Overdue':'Disputed'})
  })
  await batch.commit()
  const p=await browser.newPage({viewport:{width:1440,height:1080}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(15000)
  const url='http://localhost:3000/?careLocal=partner&quickLogin=1#partner/overview'
  await p.goto(url)
  const snapshot=p.locator('main .snapshot')
  await snapshot.waitFor({timeout:30000})
  await p.waitForTimeout(650)
  console.log(await snapshot.innerText())
  for(const width of [1440,820]){
    await p.setViewportSize({width,height:1080})
    await p.waitForTimeout(450)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await p.screenshot({path:'build/kapt-partner-'+(before?'before':'after')+'-'+width+'.png'})
  }
  if(!before){
    const text=await snapshot.innerText()
    assert.match(text,/Projects\s*41/)
    assert.match(text,/1\s*Active builds/)
    assert.match(text,/3\s*Unpaid invoices/)
    assert.match(text,/38\s*Paid invoices/)
    const header=p.locator('[data-dashboard-header]').first()
    await header.getByRole('button',{name:'Active projects'}).click()
    await p.getByText('Studio 40',{exact:false}).first().waitFor()
    await p.goto(url)
    await projects[40].update({stage:'Completed'})
    await header.getByRole('button',{name:'Review settlements'}).click()
    await p.getByText(/QA-38/).first().waitFor()
    assert.ok(!(await p.locator('main').innerText()).includes('QA-37'))
    await p.goto(url)
    await snapshot.getByRole('button',{name:/Paid invoices/i,exact:false}).last().click()
    await p.getByText(/QA-0\b/).first().waitFor()
    assert.ok(!(await p.locator('main').innerText()).includes('QA-38'))
    await prepEvent.set({id:prepEvent.id,name:'QA Prepare Expo',organiserUid:'care-preview-organiser',organiserName:'Preview Organiser',city:'Nairobi',country:'Kenya',venue:'KICC',industry:'Trade',expectedExhibitors:20,startDate:'2030-05-01',endDate:'2030-05-03',status:'Upcoming',createdAt:new Date()})
    await prepBrief.set({id:prepBrief.id,workspaceId:id,exhibitionId:prepEvent.id,exhibitionName:'QA Prepare Expo',ownerUid:source.ownerUid,companyName:'Studio QA',standDimensions:'6m x 6m',budgetRange:'$2,000 - $5,000',designPreferences:'Open concept',status:'Open',createdAt:new Date()})
    await p.goto(url)
    await snapshot.waitFor()
    await header.getByRole('button',{name:'Review briefs',exact:true}).waitFor()
    assert.ok((await header.innerText()).includes('Prepare phase'))
    await header.getByRole('button',{name:'Review briefs',exact:true}).click()
    await p.getByText('Studio QA').first().waitFor()
    console.log('PASS projects, settlements, paid and open filters, phase priority')
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  const cleanup=db.batch()
  for(const ref of [...projects,...invoices,prepBrief,prepEvent])cleanup.delete(ref)
  await cleanup.commit()
  await deleteApp(app)
}
