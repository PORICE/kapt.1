import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {closureReminderStage, markDownloadsComplete, queueClosureReminders} from '../care/closure-service.mjs'
import {requireWorkspaceAccess} from '../care/schedule-service.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'closure-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const eventRef=db.collection('exhibitions').doc('qa-'+randomUUID())
const badRef=db.collection('exhibitions').doc('qa-'+randomUUID())
const entCol=db.collection('accountEntitlements')
const users={}
const entRefs=[]
const uid=name=>{const u='qa-'+name+'-'+randomUUID();users[name]=u;return u}
const day=86_400_000
const closes=Date.parse('2030-04-13T00:00:00Z')
const resultsEnd=Date.parse('2030-05-13T00:00:00Z')
const auth=name=>({uid:users[name],token:{email_verified:true}})
async function entitlement(name,fields){
  const ref=entCol.doc('x__'+eventRef.id)
  const u=uid(name)
  const target=entCol.doc(u+'__'+eventRef.id)
  entRefs.push(target)
  await target.create({accountUid:u,exhibitionId:eventRef.id,modules:['Results'],status:'active',...fields})
  return target
}
async function noticesFor(){
  return (await db.collection('notificationEvents').where('exhibitionId','==',eventRef.id).get()).docs.map(d=>d.data())
}
async function reminder(uidValue){
  return (await db.collection('workspaceClosureReminders').doc(uidValue+'__'+eventRef.id).get()).data()
}

try{
  await eventRef.create({status:'Upcoming',name:'QA Closure Expo',startDate:'2030-04-10',endDate:'2030-04-12',timeZone:'UTC'})
  await badRef.create({status:'Upcoming',name:'Bad Dates',startDate:'',endDate:'',timeZone:'UTC'})
  await entitlement('reviewed',{})
  await entitlement('plain',{})
  await entitlement('live',{modules:['Live']})
  await entitlement('suspended',{status:'suspended'})

  // 34.01 · Reminder stage boundaries and download suppression.
  const base={opens:Date.parse('2030-04-10T00:00:00Z'),closes,resultsEnd}
  assert.equal(closureReminderStage(base,closes-1),null)
  assert.equal(closureReminderStage(base,closes).stage,'results_welcome')
  assert.equal(closureReminderStage(base,resultsEnd-15*day).stage,'results_welcome')
  assert.equal(closureReminderStage(base,resultsEnd-14*day).stage,'review_records')
  assert.equal(closureReminderStage(base,resultsEnd-8*day).stage,'review_records')
  assert.equal(closureReminderStage(base,resultsEnd-7*day).stage,'outstanding_downloads')
  assert.equal(closureReminderStage(base,resultsEnd-4*day).stage,'outstanding_downloads')
  assert.equal(closureReminderStage(base,resultsEnd-3*day).stage,'upcoming_closure')
  assert.equal(closureReminderStage(base,resultsEnd-25*60*60*1000).stage,'upcoming_closure')
  assert.equal(closureReminderStage(base,resultsEnd-day).stage,'final_reminder')
  assert.equal(closureReminderStage(base,resultsEnd).stage,'workspace_closed')
  assert.equal(closureReminderStage(base,resultsEnd-7*day,true).suppressed,true)
  assert.equal(closureReminderStage(base,resultsEnd-day,true).suppressed,true)
  assert.equal(closureReminderStage(base,resultsEnd-3*day,true).suppressed,false)
  assert.throws(()=>closureReminderStage({...base,opens:closes,closes:base.opens},closes),/Invalid schedule/)
  assert.throws(()=>closureReminderStage(base,NaN),/Missing clock/)

  // Downloads completion is owner-only and idempotent.
  const plainRef=entRefs[1]
  const reviewedRef=entRefs[0]
  await assert.rejects(markDownloadsComplete(db,{...auth('plain'),token:{email_verified:false}},{exhibitionId:eventRef.id}),/Authentication required/)
  await assert.rejects(markDownloadsComplete(db,{uid:'qa-foreign-'+randomUUID(),token:{email_verified:true}},{exhibitionId:eventRef.id}),/Entitlement unavailable/)
  assert.deepEqual(await markDownloadsComplete(db,auth('reviewed'),{exhibitionId:eventRef.id}),{exhibitionId:eventRef.id,completed:true})
  assert.deepEqual(await markDownloadsComplete(db,auth('reviewed'),{exhibitionId:eventRef.id}),{exhibitionId:eventRef.id,completed:true})
  assert.ok((await db.collection('downloadRecords').doc(users.reviewed+'__'+eventRef.id).get()).get('completedAt'))

  // Stage 1: results welcome, queued once.
  let summary=await queueClosureReminders(db,{now:closes+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,2)
  assert.equal(summary.skipped,2)
  let notices=await noticesFor()
  assert.equal(notices.length,2)
  const welcome=notices.find(n=>n.recipientUids[0]===users.reviewed)
  assert.equal(welcome.title,'Your exhibition results are ready')
  assert.equal(welcome.eventType,'workspace_closure_reminder')
  assert.equal(welcome.category,'reports')
  assert.equal(welcome.role,'exhibitor')
  assert.equal(welcome.priority,'informational')
  assert.equal(welcome.destination.route,'exhibitor/reports')
  assert.equal(welcome.exhibitionName,'QA Closure Expo')
  assert.equal(welcome.senderUid,'kapt')
  assert.equal((await reminder(users.reviewed)).lastStage,'results_welcome')
  summary=await queueClosureReminders(db,{now:closes+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,0)
  assert.equal((await noticesFor()).length,2)

  // Stage 2: review records (14 days remaining).
  summary=await queueClosureReminders(db,{now:resultsEnd-10*day,exhibitionId:eventRef.id})
  assert.equal(summary.queued,2)
  assert.equal((await noticesFor()).length,4)

  // Stage 3: outstanding downloads — suppressed for the completed account.
  summary=await queueClosureReminders(db,{now:resultsEnd-5*day,exhibitionId:eventRef.id})
  assert.equal(summary.queued,1)
  assert.equal(summary.suppressed,1)
  assert.equal((await noticesFor()).length,5)
  assert.equal((await reminder(users.reviewed)).lastStage,'outstanding_downloads')
  assert.equal((await reminder(users.reviewed)).suppressed,true)
  summary=await queueClosureReminders(db,{now:resultsEnd-5*day,exhibitionId:eventRef.id})
  assert.equal(summary.queued,0)
  assert.equal(summary.suppressed,0)

  // Stage 4: upcoming closure reaches every active Results account.
  summary=await queueClosureReminders(db,{now:resultsEnd-2*day,exhibitionId:eventRef.id})
  assert.equal(summary.queued,2)
  assert.equal((await noticesFor()).length,7)

  // Stage 5: final 24-hour reminder suppressed for completed downloads only.
  summary=await queueClosureReminders(db,{now:resultsEnd-12*3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,1)
  assert.equal(summary.suppressed,1)
  notices=await noticesFor()
  assert.equal(notices.length,8)
  assert.ok(notices.some(n=>n.recipientUids[0]===users.plain&&n.title.includes('Final reminder')))

  // Stage 6: closure notice is still queued for both accounts after expiry.
  summary=await queueClosureReminders(db,{now:resultsEnd+3600000,exhibitionId:eventRef.id})
  assert.equal(summary.queued,2)
  notices=await noticesFor()
  assert.equal(notices.length,10)
  assert.ok(notices.some(n=>n.title==='Workspace closed'&&n.recipientUids[0]===users.reviewed))
  const liveNotices=notices.filter(n=>n.recipientUids[0]===users.live)
  const suspendedNotices=notices.filter(n=>n.recipientUids[0]===users.suspended)
  assert.equal(liveNotices.length,0)
  assert.equal(suspendedNotices.length,0)

  // Invalid exhibition schedule fails closed: no reminder is queued.
  const badUser=uid('bad')
  const badEnt=entCol.doc(badUser+'__'+badRef.id)
  entRefs.push(badEnt)
  await badEnt.create({accountUid:badUser,exhibitionId:badRef.id,modules:['Results'],status:'active'})
  summary=await queueClosureReminders(db,{now:resultsEnd+3600000,exhibitionId:badRef.id})
  assert.equal(summary.queued,0)
  assert.equal(summary.errors,1)
  await assert.rejects(queueClosureReminders(db,{now:NaN}),/Missing clock/)

  // 34.02 · Active workspaces pass the guard; module and identity checks hold.
  const allowed=await requireWorkspaceAccess(db,auth('reviewed'),{exhibitionId:eventRef.id,module:'Results'})
  assert.equal(allowed.owned.includes('Results'),true)
  await assert.rejects(requireWorkspaceAccess(db,auth('reviewed'),{exhibitionId:eventRef.id,module:'Prepare'}),/Module not licensed/)
  await assert.rejects(requireWorkspaceAccess(db,auth('reviewed'),{exhibitionId:eventRef.id,module:'Other'}),/Invalid module/)
  await assert.rejects(requireWorkspaceAccess(db,{...auth('reviewed'),token:{email_verified:false}},{exhibitionId:eventRef.id}),/Authentication required/)
  await assert.rejects(requireWorkspaceAccess(db,auth('suspended'),{exhibitionId:eventRef.id}),/Workspace unavailable/)
  const noLicense=uid('none')
  await assert.rejects(requireWorkspaceAccess(db,{uid:noLicense,token:{email_verified:true}},{exhibitionId:eventRef.id}),/No license/)

  // Expired workspace: official schedule has passed, so the guard closes it.
  const pastRef=db.collection('exhibitions').doc('qa-'+randomUUID())
  await pastRef.create({status:'Completed',name:'Past Expo',startDate:'2020-01-01',endDate:'2020-01-02',timeZone:'UTC'})
  const pastUser=uid('past')
  const pastEnt=entCol.doc(pastUser+'__'+pastRef.id)
  entRefs.push(pastEnt)
  await pastEnt.create({accountUid:pastUser,exhibitionId:pastRef.id,modules:['Prepare','Live','Results'],status:'active'})
  await assert.rejects(requireWorkspaceAccess(db,{uid:pastUser,token:{email_verified:true}},{exhibitionId:pastRef.id}),/Workspace expired/)
  await assert.rejects(requireWorkspaceAccess(db,{uid:pastUser,token:{email_verified:true}},{exhibitionId:pastRef.id,module:'Results'}),/Workspace expired/)
  console.log('PASS 34.01 closure reminders at welcome, 14-day, 7-day, 3-day, 24-hour and expiry stages, dedupe, owner-only download completion, suppression after downloads and fail-closed invalid schedule')
  console.log('PASS 34.02 workspace guard allows active access, rejects expired, suspended, unlicensed and unverified requests and enforces module ownership')
  await pastEnt.delete()
  await pastRef.delete()
}finally{
  const batch=db.batch()
  for(const doc of (await db.collection('notificationEvents').where('exhibitionId','==',eventRef.id).get()).docs)batch.delete(doc.ref)
  for(const doc of (await db.collection('workspaceClosureReminders').where('exhibitionId','==',eventRef.id).get()).docs)batch.delete(doc.ref)
  for(const ref of entRefs){
    batch.delete(db.collection('downloadRecords').doc(ref.id))
    const ent=await ref.get()
    if(ent.exists)batch.delete(ref)
  }
  batch.delete(eventRef)
  batch.delete(badRef)
  await batch.commit()
  await deleteApp(app)
}
