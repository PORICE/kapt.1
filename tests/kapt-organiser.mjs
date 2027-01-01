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
const stats=Array.from({length:61},(_,i)=>db.collection('engagementStats').doc(id+'-'+i))
const additional=stats.slice(1).map(ref=>db.collection('workspaces').doc(ref.id))
const privateLead=ws.collection('leads').doc('private')
const browser=await chromium.launch({channel:'chrome'})
const before=process.argv.includes('--before')
mkdirSync('build',{recursive:true})
try {
  const batch=db.batch()
  batch.create(event,{...sample,id,name:'Nairobi Makers Fair',status:'Upcoming',startDate:'2030-04-10',endDate:'2030-04-12'})
  batch.create(ws,{...source,id,exhibitionId:id,organiserUid:sample.organiserUid,standNumber:'QA-22',companyName:'Studio QA',readinessPercent:100})
  for(const [i,ref] of additional.entries())batch.create(ref,{...source,id:ref.id,exhibitionId:id,organiserUid:sample.organiserUid,standNumber:'B'+(i+1),companyName:'Studio '+i,readinessPercent:75})
  batch.create(privateLead,{fullName:'Restricted Contact',email:'private@example.invalid'})
  for(const [i,ref] of stats.entries())batch.create(ref,{id:ref.id,workspaceId:i?ref.id:id,exhibitionId:id,organiserUid:sample.organiserUid,ownerUid:source.ownerUid,standNumber:'B'+i,companyName:'Stand '+i,interactionsCount:4,uniqueVisitorsCount:2,appointmentsCount:1,qrScansCount:3})
  await batch.commit()
  const p=await browser.newPage({viewport:{width:1440,height:1080}})
  p.setDefaultTimeout(15000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const url='http://localhost:3000/?careLocal=organiser&quickLogin=1&organiserEvent='+id+'#organiser/overview'
  await p.goto(url)
  const snapshot=p.locator('main .snapshot')
  async function capture(stage){
    await snapshot.waitFor({timeout:30000})
    await p.waitForTimeout(450)
    console.log(stage,await snapshot.innerText())
    for(const width of [1440,820]){
      await p.setViewportSize({width,height:1080})
      await p.waitForTimeout(450)
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await p.screenshot({path:'build/kapt-org-'+stage+'-'+width+'.png'})
    }
    assert.ok(!(await p.locator('main').innerText()).includes('Restricted Contact'))
  }
  await capture(before?'before':'prepare')
  assert.ok((await p.locator('main').innerText()).includes('Nairobi Makers Fair'))
  if(!before){
    assert.match(await snapshot.innerText(),/1\s*Ready/)
    const header=p.locator('[data-dashboard-header]').first()
    for(const label of ['Invitations','Licences']){
      await header.getByRole('button',{name:label,exact:true}).click()
      await p.waitForURL(u=>u.hash==='#organiser/'+label.toLowerCase())
      await p.goto(url)
      await snapshot.waitFor()
    }
    await event.update({status:'Live',startDate:'2026-01-01',endDate:'2099-01-01'})
    await p.reload()
    await header.getByText('Live analytics').waitFor()
    await capture('live')
    await p.locator('main').getByRole('button',{name:'Log incident',exact:true}).click()
    await p.locator('#incident-title').fill('Power outage Hall A')
    await p.locator('#incident-severity').selectOption('Critical')
    await p.locator('#incident-detail').fill('Stand lights are off in Hall A.')
    await p.locator('main').getByRole('button',{name:'Log incident',exact:true}).click()
    await p.locator('main').getByText('Power outage Hall A').waitFor()
    assert.match(await p.locator('main').innerText(),/1 open/)
    await p.locator('main').getByRole('button',{name:'Resolve',exact:true}).click()
    await p.locator('main').getByRole('button',{name:'Confirm resolve',exact:true}).click()
    await p.locator('main').getByText('Resolved',{exact:true}).waitFor()
    assert.match(await p.locator('main').innerText(),/0 open/)
    console.log('PASS live incident logged and resolved')
    assert.match(await snapshot.innerText(),/QR scans\s*183/)
    await stats[0].update({qrScansCount:4})
    await snapshot.getByText('184',{exact:true}).waitFor()
    const picker=p.getByLabel('Switch exhibition',{exact:true})
    await picker.selectOption('care-preview-event')
    await p.waitForURL(u=>u.searchParams.get('organiserEvent')==='care-preview-event')
    await snapshot.waitFor()
    assert.ok(!(await p.locator('main').innerText()).includes('Power outage Hall A'))
    await stats[0].update({qrScansCount:5})
    await p.waitForTimeout(500)
    assert.doesNotMatch(await snapshot.innerText(),/QR scans\s*18[345]/)
    await event.update({status:'Reporting',endDate:new Date().toISOString().slice(0,10)})
    await p.goto(url)
    await p.reload()
    await header.getByText('View results').waitFor()
    await capture('results')
    assert.match(await snapshot.innerText(),/QR scans\s*185/)
    assert.match(await snapshot.innerText(),/122\s*Stand visits/)
    await header.getByText('View results').click()
    await p.waitForURL(u=>u.hash==='#organiser/analytics')
    assert.ok(!(await p.locator('main').innerText()).includes('Restricted Contact'))
    const denied=await p.evaluate(async workspace=>{
      const {auth}=await import('/src/firebase/config.ts')
      if(auth.app.options.projectId!=='demo-kapt-local'||auth.currentUser?.uid!=='care-preview-organiser')return 'unexpected account'
      const {listLeadsForWorkspace}=await import('/src/firebase/phase4Service.ts')
      try {await listLeadsForWorkspace(workspace);return 'unexpected access'}
      catch(e){
        const detail=JSON.parse(e.message)
        if(detail.operationType!=='list'||detail.path!=='workspaces/'+workspace+'/leads')return 'wrong request'
        return /permission.denied|insufficient permissions|false for 'list'|not allowed/i.test(detail.error)?'denied':detail.error.slice(0,120)
      }
    },id)
    assert.equal(denied,'denied')
    console.log('PASS private lead list denied')
    console.log('PASS prepare, live, subscription, switch, results and analytics')
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  const cleanup=db.batch()
  for(const doc of [...additional,...stats,privateLead,ws,event])cleanup.delete(doc)
  for(const doc of (await db.collection('exhibitionIncidents').where('exhibitionId','==',id).get()).docs)cleanup.delete(doc.ref)
  await cleanup.commit()
  await deleteApp(app)
}
