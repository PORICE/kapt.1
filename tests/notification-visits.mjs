import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { workspaceBundle } from './workspace-fixture.mjs'

// Only synthetic documents. Capture individual read patches and simulate a live inbox.
const bundle = await workspaceBundle(`
  const [role,tab] = [location.pathname.slice(1),location.hash.split('/')[1]]
  const row = (id, overrides={}) => ({
    id, eventId:id, role, recipientUid:'sample', title:id, description:'Test',
    category:'reports', actionStatus:'pending', priority:'urgent',
    read:false, archived:false, muted:false, createdAt:Date.now()-10000,
    destination:{role,route:role+'/'+tab}, ...overrides
  })
  const rows = records.userNotifications = [
    row('target'), row('archived',{archived:true}), row('quiet',{muted:true}),
    row('account',{recipientUid:'someone-else'}),
    row('role',{destination:{role:'visitor',route:'visitor/meetings'}}),
    row('unrelated',{destination:{role,route:role+'/overview'}})
  ]
  if (role==='organiser'||role==='exhibitor') rows.push(row('elsewhere',{exhibitionId:'different'}))
  const subscribe = module.exports.onSnapshot
  let refresh
  module.exports.onSnapshot=(path,options,cb)=>{
    if(path==='userNotifications') refresh=()=>cb(snapshot(path))
    return subscribe(path,options,cb)
  }
  module.exports.doc=(_,path,id)=>path==='userNotifications'?id:path
  window.patches=[]
  module.exports.writeBatch=()=>({
    update(id,patch){
      window.patches.push({id,patch})
      Object.assign(rows.find(x=>x.id===id),patch)
    },
    async commit(){refresh()}
  })
  window.arrive=()=>{rows.push(row('new',{createdAt:Date.now()}));refresh()}
`)

const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
try {
  for (const [role,route] of [
    ['organiser','organiser/analytics'], ['exhibitor','exhibitor/budget'],
    ['partner','partner/projects'], ['super_admin','admin/billing']
  ]) {
    const page = await browser.newPage({ reducedMotion:'reduce' })
    await page.route('**/*', r => r.request().isNavigationRequest()
      ? r.fulfill({contentType:'text/html',body:'<div id="root"></div>'}) : r.abort())
    await page.goto('http://localhost:3000/'+role+'#'+route)
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    await page.waitForFunction(()=>window.patches?.length,null,{timeout:6000})
    await page.evaluate(()=>window.arrive())
    await page.waitForFunction(()=>document.querySelector('[data-notification-trigger]')?.ariaLabel.includes('unread'))
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    assert.deepEqual(await page.evaluate(()=>window.patches),[{id:'target',patch:{read:true,readAt:0}}],role)
    console.log('PASS',route,'only an existing matching unread row is acknowledged')
    await page.close()
  }
} finally { await browser.close() }
