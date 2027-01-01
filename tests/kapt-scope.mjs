import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {queueScopeTransitions, scopeNotice} from '../care/scope-service.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'scope-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const eventRef=db.collection('exhibitions').doc('qa-'+randomUUID())
const badRef=db.collection('exhibitions').doc('qa-'+randomUUID())
const entCol=db.collection('accountEntitlements')
const entRefs=[]
const userRefs=[]
const day=86_400_000
const opens=Date.parse('2030-04-10T00:00:00Z')
const closes=Date.parse('2030-04-13T00:00:00Z')
const resultsEnd=Date.parse('2030-05-13T00:00:00Z')
const reviewEnd=opens+7*day
const uid=name=>'qa-'+name+'-'+randomUUID()
async function account(name,modules,status='active',displayName){
  const u=uid(name)
  const ent=entCol.doc(u+'__'+eventRef.id)
  entRefs.push(ent)
  await ent.create({accountUid:u,exhibitionId:eventRef.id,modules,status})
  const user=db.collection('users').doc(u)
  userRefs.push(user)
  await user.create({uid:u,role:'exhibitor',displayName:displayName??name})
  return u
}
const stateOf=u=>(db.collection('workspaceScopeNotices').doc(u+'__'+eventRef.id).get()).then(s=>s.data())
const notices=async()=>(await db.collection('notificationEvents').where('exhibitionId','==',eventRef.id).get())
  .docs.map(d=>d.data()).sort((a,b)=>String(a.createdAt?.toMillis?.()??0).localeCompare(String(b.createdAt?.toMillis?.()??0))||a.id.localeCompare(b.id))

try{
  await eventRef.create({status:'Upcoming',name:'QA Scope Expo',startDate:'2030-04-10',endDate:'2030-04-12',timeZone:'UTC'})
  await badRef.create({status:'Upcoming',name:'Bad Dates',startDate:'',endDate:'',timeZone:'UTC'})
  const ada=await account('ada',['Prepare','Live','Results'],'active','Ada Lovelace')
  const live=await account('live',['Live'],'active','')
  const suspended=await account('susp',['Prepare'],'suspended','Sam Suspended')

  // Notice text for each scope, with and without a first name.
  assert.equal(scopeNotice('Live','Live','Ada').title,'Welcome to exhibition day, Ada.')
  assert.equal(scopeNotice('Live','Live','').title,'Welcome to exhibition day.')
  assert.equal(scopeNotice('Results','Results','Ada').title,"That's a wrap, Ada!")
  assert.equal(scopeNotice('Results','Results','').title,"That's a wrap!")
  assert.equal(scopeNotice('Results','Review').title,'Exhibition closed: review your leads')
  assert.equal(scopeNotice('Results','Expired','Ada').title,'Your workspace is now closed')
  assert.equal(scopeNotice('Live','Suspended').priority,'urgent')
  assert.equal(scopeNotice('Prepare','No license'),null)

  // First run stores a baseline and sends nothing.
  let summary=await queueScopeTransitions(db,{now:Date.parse('2029-12-15T00:00:00Z'),exhibitionId:eventRef.id})
  assert.equal(summary.checked,3)
  assert.equal(summary.baselined,2)
  assert.equal(summary.skipped,1)
  assert.equal(summary.queued,0)
  assert.equal((await notices()).length,0)
  assert.equal((await stateOf(ada)).key,'Prepare:Prepare')
  assert.equal((await stateOf(live)).key,'Prepare:Upcoming')
  assert.equal(await stateOf(suspended),undefined)

  // Exhibition opens: Prepare -> Live for full licence, Upcoming -> Live for Live-only.
  summary=await queueScopeTransitions(db,{now:opens+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,2)
  let rows=await notices()
  assert.equal(rows.length,2)
  const adaWelcome=rows.find(n=>n.recipientUids[0]===ada)
  assert.equal(adaWelcome.title,'Welcome to exhibition day, Ada.')
  assert.ok(adaWelcome.description.includes('Your stand is now live'))
  assert.equal(adaWelcome.eventType,'workspace_scope_changed')
  assert.equal(adaWelcome.category,'system')
  assert.equal(adaWelcome.priority,'action_required')
  assert.equal(adaWelcome.role,'exhibitor')
  assert.equal(adaWelcome.senderUid,'kapt')
  assert.equal(adaWelcome.exhibitionName,'QA Scope Expo')
  assert.equal(adaWelcome.destination.route,'exhibitor/overview')
  assert.deepEqual(adaWelcome.recipientUids,[ada])
  const allowedKeys=['id','eventKey','eventType','category','priority','title','description','senderUid','senderName','role','exhibitionId','exhibitionName','entityType','entityId','destination','actionStatus','recipientUids','createdAt']
  assert.ok(Object.keys(adaWelcome).every(k=>allowedKeys.includes(k)))
  const liveWelcome=rows.find(n=>n.recipientUids[0]===live)
  assert.equal(liveWelcome.title,'Welcome to exhibition day.')
  assert.equal((await stateOf(ada)).seq,1)

  // Same clock does not repeat the notice.
  summary=await queueScopeTransitions(db,{now:opens+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,0)
  assert.equal((await notices()).length,2)

  // Exhibition closes: full licence moves to Results, Live-only starts Review.
  summary=await queueScopeTransitions(db,{now:closes+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,2)
  rows=await notices()
  assert.equal(rows.length,4)
  const adaWrap=rows.find(n=>n.recipientUids[0]===ada&&n.title.includes('wrap'))
  assert.equal(adaWrap.title,"That's a wrap, Ada!")
  assert.ok(adaWrap.description.includes('results are ready'))
  assert.equal(adaWrap.priority,'informational')
  const liveReview=rows.find(n=>n.recipientUids[0]===live&&n.title.includes('review'))
  assert.equal(liveReview.title,'Exhibition closed: review your leads')

  // Live-only review ends after seven days; full licence continues to resultsEnd.
  summary=await queueScopeTransitions(db,{now:reviewEnd+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,1)
  assert.equal(summary.queued,1)
  const liveClosed=(await notices()).find(n=>n.recipientUids[0]===live&&n.title==='Your workspace is now closed')
  assert.ok(liveClosed)
  assert.equal((await stateOf(ada)).access,'Results')

  // Full licence closes at resultsEnd.
  summary=await queueScopeTransitions(db,{now:resultsEnd+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,1)
  rows=await notices()
  assert.equal(rows.length,6)
  assert.ok(rows.some(n=>n.recipientUids[0]===ada&&n.title==='Your workspace is now closed'))
  assert.equal((await stateOf(ada)).seq,3)
  assert.equal(rows.filter(n=>n.recipientUids[0]===suspended).length,0)

  // Invalid exhibition schedule fails closed and bad inputs are rejected.
  const badUser=uid('bad')
  const badEnt=entCol.doc(badUser+'__'+badRef.id)
  entRefs.push(badEnt)
  await badEnt.create({accountUid:badUser,exhibitionId:badRef.id,modules:['Prepare'],status:'active'})
  summary=await queueScopeTransitions(db,{now:Date.parse('2030-04-10T01:00:00Z'),exhibitionId:badRef.id})
  assert.equal(summary.queued,0)
  assert.equal(summary.errors,1)
  await assert.rejects(queueScopeTransitions(db,{now:NaN}),/Missing clock/)
  await assert.rejects(queueScopeTransitions(db,{now:Date.now(),limit:0}),/Invalid limit/)
  console.log('PASS 31.02 scope transition notices on open, close, review end and expiry, personalised greeting text, baseline run, no repeat, allowed event shape and fail-closed invalid schedule')
}finally{
  const batch=db.batch()
  for(const doc of (await db.collection('notificationEvents').where('exhibitionId','==',eventRef.id).get()).docs)batch.delete(doc.ref)
  for(const doc of (await db.collection('workspaceScopeNotices').where('exhibitionId','==',eventRef.id).get()).docs)batch.delete(doc.ref)
  for(const ref of entRefs){const doc=await ref.get();if(doc.exists)batch.delete(ref)}
  for(const ref of userRefs){const doc=await ref.get();if(doc.exists)batch.delete(ref)}
  batch.delete(eventRef)
  batch.delete(badRef)
  await batch.commit()
  await deleteApp(app)
}
