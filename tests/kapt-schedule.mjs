import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {computeSchedule, resolveAccess, exhibitionSchedule, resolveAccountAccess} from '../care/schedule-service.mjs'
import {schedule as clientSchedule, resolveAccess as clientAccess} from '../src/platform/access.ts'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'schedule-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const eventRef=db.collection('exhibitions').doc('qa-'+randomUUID())
const overrideRef=db.collection('exhibitionScheduleOverrides').doc(eventRef.id)
const buyer={uid:'buyer-'+randomUUID(),token:{email_verified:true}}
const entRef=db.collection('accountEntitlements').doc(buyer.uid+'__'+eventRef.id)
const day=86_400_000

try{
  // 08.03 · official dates become authoritative instants in the exhibition zone.
  await eventRef.create({status:'Upcoming',name:'QA Schedule Expo',startDate:'2030-04-10',endDate:'2030-04-12',timeZone:'Africa/Nairobi'})
  const info=await exhibitionSchedule(db,eventRef.id,{now:Date.parse('2030-01-01T00:00:00Z')})
  assert.equal(info.zone,'Africa/Nairobi')
  assert.equal(info.opens,Date.parse('2030-04-09T21:00:00Z'))
  assert.equal(info.closes,Date.parse('2030-04-12T21:00:00Z'))
  assert.equal(info.prepare,Date.parse('2029-12-09T21:00:00Z'))
  assert.equal(info.reviewEnd,Date.parse('2030-04-16T21:00:00Z'))
  assert.equal(info.resultsEnd,Date.parse('2030-05-12T21:00:00Z'))
  assert.equal(info.source,'schedule')
  assert.equal(info.overridden,false)
  assert.equal(info.phase,'Prepare')

  // The server schedule matches the shared client schedule for the same instants.
  const shared=clientSchedule(info.opens,info.closes,'Africa/Nairobi')
  assert.equal(info.prepare,shared.prepare)
  assert.equal(info.reviewEnd,shared.reviewEnd)
  assert.equal(info.resultsEnd,shared.resultsEnd)
  for(const now of [info.prepare-1,info.prepare,info.opens-1,info.opens,info.closes,info.resultsEnd-1,info.resultsEnd]){
    for(const owned of [['Prepare','Live','Results'],['Live'],[]]){
      const a=resolveAccess(info,now,owned)
      const b=clientAccess(shared,now,owned)
      assert.equal(a.phase,b.phase)
      assert.equal(a.access,b.access)
      assert.equal(a.capture,b.capture)
      assert.equal(a.reviewOnly,b.reviewOnly)
      assert.equal(a.eventDay,b.eventDay)
    }
  }

  // DST zone and date-only schedule.
  const london=computeSchedule(Date.parse('2030-05-28T23:00:00Z'),Date.parse('2030-06-04T23:00:00Z'),'Europe/London')
  assert.equal(london.zone,'Europe/London')
  await eventRef.update({timeZone:'America/New_York',startDate:'2030-03-09',endDate:'2030-03-11'})
  const dst=await exhibitionSchedule(db,eventRef.id)
  assert.equal(dst.opens,Date.parse('2030-03-09T05:00:00Z'))
  assert.equal(dst.closes,Date.parse('2030-03-12T04:00:00Z'))

  // Blank and invalid schedules fail closed.
  for(const bad of [{timeZone:'UTC',startDate:'',endDate:'2030-04-12'},{timeZone:'UTC',startDate:'2030-04-12',endDate:'2030-04-10'},
    {timeZone:'Mars/Olympus',startDate:'2030-04-10',endDate:'2030-04-12'},{timeZone:'UTC',startDate:'2030-02-30',endDate:'2030-03-02'}]){
    await eventRef.update(bad)
    await assert.rejects(exhibitionSchedule(db,eventRef.id),/Invalid exhibition dates|Invalid time zone/)
  }
  await eventRef.update({timeZone:'UTC',startDate:'2030-04-10',endDate:'2030-04-12'})
  await assert.rejects(exhibitionSchedule(db,'missing-'+randomUUID()),/Exhibition unavailable/)
  assert.throws(()=>computeSchedule(0,0,'UTC'),/Invalid schedule/)
  assert.throws(()=>computeSchedule(Date.parse('2030-01-02T00:00:00Z'),Date.parse('2030-01-01T00:00:00Z'),'UTC'),/Invalid schedule/)
  assert.throws(()=>computeSchedule(Date.parse('2030-01-01T00:00:00Z'),Date.parse('2030-01-02T00:00:00Z'),''),/Invalid time zone/)
  assert.throws(()=>resolveAccess({zone:'UTC',opens:5,closes:1,prepare:0,reviewEnd:5,resultsEnd:9},10,[]),/Invalid schedule/)

  // Account access uses the authoritative schedule and the stored entitlement.
  const starts=Date.parse('2030-04-10T00:00:00Z'), ends=Date.parse('2030-04-13T00:00:00Z')
  // Unverified accounts are refused.
  await assert.rejects(resolveAccountAccess(db,{...buyer,token:{email_verified:false}},{exhibitionId:eventRef.id,now:starts}),/Authentication required/)
  let noLic=await resolveAccountAccess(db,buyer,{exhibitionId:eventRef.id,now:starts})
  assert.equal(noLic.access,'No license')
  await entRef.create({accountUid:buyer.uid,exhibitionId:eventRef.id,modules:['Prepare','Live','Results'],status:'active'})
  const at=(now)=>resolveAccountAccess(db,buyer,{exhibitionId:eventRef.id,now})
  assert.equal((await at(starts-130*day)).access,'Upcoming')
  assert.equal((await at(starts-1000)).access,'Prepare')
  assert.equal((await at(starts)).access,'Live')
  assert.equal((await at(starts)).capture,true)
  assert.equal((await at(ends)).access,'Results')
  assert.equal((await at(ends)).capture,false)
  assert.equal((await at(Date.parse('2030-05-13T00:00:00Z'))).access,'Expired')
  // Server clock is used when no test clock is passed.
  const serverNow=await resolveAccountAccess(db,buyer,{exhibitionId:eventRef.id})
  assert.ok(serverNow.schedule.opens===starts)

  // A Live-only entitlement gets review access after closure, then expires.
  await entRef.update({modules:['Live']})
  assert.equal((await at(ends)).access,'Review')
  assert.equal((await at(ends)).reviewOnly,true)
  assert.equal((await at(ends+8*day)).access,'Expired')
  await entRef.update({modules:['Prepare','Live','Results'],status:'suspended'})
  assert.equal((await at(starts)).access,'Suspended')
  assert.equal((await at(starts)).capture,false)
  await entRef.update({status:'active'})

  // Postponement and extension change the official dates.
  await eventRef.update({startDate:'2030-04-17',endDate:'2030-04-19'})
  const moved=await exhibitionSchedule(db,eventRef.id,{now:ends})
  assert.equal(moved.opens,Date.parse('2030-04-17T00:00:00Z'))
  assert.equal(moved.closes,Date.parse('2030-04-20T00:00:00Z'))
  assert.equal(moved.phase,'Prepare')

  // Audited overrides are authoritative; unauthorised or incomplete overrides fail closed.
  await overrideRef.create({authorized:false,approvedBy:'admin-1',reason:'Extension',opens:Date.parse('2030-04-10T00:00:00Z'),closes:Date.parse('2030-04-15T00:00:00Z')})
  await assert.rejects(exhibitionSchedule(db,eventRef.id),/Schedule override not authorised/)
  await overrideRef.update({authorized:true,approvedBy:'',reason:'Extension'})
  await assert.rejects(exhibitionSchedule(db,eventRef.id),/Schedule override not authorised/)
  await overrideRef.update({authorized:true,approvedBy:'',reason:''})
  await assert.rejects(exhibitionSchedule(db,eventRef.id),/Schedule override not authorised/)
  await overrideRef.update({authorized:true,approvedBy:'admin-1',reason:'Official extension',zone:'UTC',
    opens:new Date('2030-04-10T00:00:00Z'),closes:'2030-04-15T00:00:00Z'})
  const extended=await resolveAccountAccess(db,buyer,{exhibitionId:eventRef.id,now:Date.parse('2030-04-13T00:00:00Z')})
  assert.equal(extended.source,'override')
  assert.equal(extended.schedule.closes,Date.parse('2030-04-15T00:00:00Z'))
  assert.equal(extended.phase,'Live')
  assert.equal(extended.access,'Live')
  await overrideRef.update({approvedBy:'',reason:'Official extension'})
  await assert.rejects(exhibitionSchedule(db,eventRef.id),/Schedule override not authorised/)
  console.log('PASS 08.03 authoritative schedule from exhibition zone and server instants, parity with shared client logic, fail-closed invalid or unauthorised input, entitlement access, postponement and audited override')
}finally{
  await overrideRef.delete().catch(()=>{})
  await entRef.delete().catch(()=>{})
  await eventRef.delete().catch(()=>{})
  await deleteApp(app)
}
