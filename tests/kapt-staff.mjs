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
const browser=await chromium.launch({channel:'chrome'})
const before=process.argv.includes('--before')
const tickets=['Escalated access','Resolved access','Other event'].map((subject,i)=>({
 id:id+i,subject,customer:'QA Customer',owner:source.ownerUid,category:'Technical Support',company:'QA',role:'Exhibitor',
 agent:'care-preview-agent',assignee:'Sam Agent',eventName:i===2?'Other fair':'KAPT Preview Expo',eventId:i===2?id:'care-preview-event',
 priority:'High',status:i===1?'Resolved':'In progress',open:i!==1,escalated:true,threshold:100,seq:0,
 created:Date.now()-10000,updated:Date.now(),replyDue:Date.now()-1000,resolveDue:Date.now()+120000
}))
const refs=tickets.map(t=>db.collection('careTickets').doc(t.id))
mkdirSync('build',{recursive:true})
try{
  const batch=db.batch()
  refs.forEach((r,i)=>batch.create(r,tickets[i]))
  await batch.commit()
  for(const role of ['manager','agent','admin']){
    const p=await browser.newPage({viewport:{width:1440,height:1080}})
    p.setDefaultTimeout(13000)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    const admin=role==='admin'
    const url='http://localhost:3000/?careLocal='+role+'&quickLogin=1#'+(admin?'admin/overview':'care/escalations')
    await p.goto(url)
    await p.locator(admin?'main .snapshot':'[data-care-page]').first().waitFor({timeout:25000})
    console.log(role,(await p.locator('body').innerText()).slice(0,245))
    for(const width of [1440,820]){
      await p.setViewportSize({width,height:1080})
      await p.waitForTimeout(650)
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await p.screenshot({path:'build/kapt-'+role+'-'+(before?'before':'after')+'-'+width+'.png'})
    }
    if(!before){
      const nav=p.getByRole('navigation',{name:'Workspace shortcuts'})
      if(!admin){
        const picker=p.getByLabel('Ticket view',{exact:true})
        assert.equal(await picker.inputValue(),'Escalations')
        const list=p.locator('[data-care-page]')
        const row=list.locator('[data-ticket-row]').filter({hasText:id})
        assert.equal(await row.count(),1)
        assert.match(await row.innerText(),/Escalated access/)
        assert.equal(await nav.locator('[aria-current=page]').innerText().then(v=>v.split(' ·')[0]),'Tickets')
        const search=list.getByRole('searchbox')
        await search.fill('Escalated access')
        await row.click()
        await p.getByRole('button',{name:'Back to tickets'}).click()
        assert.equal(await search.inputValue(),'Escalated access')
        await picker.selectOption('Resolved')
        assert.match(await row.innerText(),/Resolved access/)
        await picker.selectOption('Overdue')
        // Staff preview sessions require a fresh development login on full navigation.
        const target=new URL(p.url())
        assert.equal(target.hash,'#care/overdue')
        target.searchParams.set('quickLogin','1')
        await p.goto(target.href)
        await picker.waitFor({timeout:35000})
        assert.equal(await picker.inputValue(),'Overdue')
        assert.equal(await row.count(),1)
        console.log('PASS',role,'scoped queue, search, return and reload')
      }else{
        const more=nav.locator('.pill-more')
        await more.click()
        const panel=p.locator('.ds2-destinations')
        const input=panel.getByRole('searchbox')
        await input.fill('governance')
        assert.equal(await panel.getByRole('button').count(),2)
        await p.screenshot({path:'build/kapt-admin-governance.png'})
        await p.keyboard.press('Escape')
        await panel.waitFor({state:'hidden'})
        assert.ok(await more.evaluate(el=>el===document.activeElement))
        await more.click()
        await input.fill('audit')
        await panel.getByRole('button',{name:/Audit/}).click()
        await p.waitForURL(u=>u.hash==='#admin/audit')
        await p.getByRole('heading',{name:'Immutable audit trail'}).first().waitFor()
        console.log('PASS admin navigation, focus and audit route')
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
  }
}finally{
  await browser.close()
  const cleanup=db.batch()
  for(const ref of refs)cleanup.delete(ref)
  await cleanup.commit()
  await deleteApp(app)
}
