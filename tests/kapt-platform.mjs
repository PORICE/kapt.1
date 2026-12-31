import assert from 'node:assert/strict'
import {modules,dashboards,destinations} from '../src/platform/config.ts'
for(const role of Object.keys(dashboards))for(const phase of modules){
 const pages=destinations(role,phase)
 assert.ok(pages.length>=3 && pages.length<=9)
 assert.equal(pages.length,new Set(pages).size)
}
assert.ok(!destinations('Exhibitor','Live').includes('Marketplace'))
assert.ok(destinations('Exhibitor','Results').includes('Reports'))
import {schedule,day} from '../src/platform/access.ts'
const start=Date.parse('2028-01-30T09:00Z')
const end=start+day
const event=schedule(start,end,'Africa/Nairobi')
assert.equal(event.prepare,Date.parse('2027-09-30T09:00Z'))
assert.equal(event.resultsEnd,Date.parse('2028-02-29T09:00Z'))
assert.equal(event.reviewEnd,start+7*day)
assert.equal(schedule(start,start+9*day,'UTC').reviewEnd,start+9*day)
assert.equal(schedule(start,end,'America/New_York').prepare,Date.parse('2027-09-30T08:00Z'))
assert.throws(()=>schedule(end,start,'UTC'))

import {resolveAccess} from '../src/platform/access.ts'
const access=(now,owned=modules,state)=>resolveAccess(event,now,owned,state)
assert.equal(access(start-1).access,'Prepare')
assert.equal(access(event.prepare-1).access,'Upcoming')
assert.equal(access(start).capture,true)
assert.equal(access(end).access,'Results')
assert.equal(access(end,['Live']).reviewOnly,true)
assert.equal(access(end,['Live']).capture,false)
assert.equal(access(event.reviewEnd,['Live']).access,'Expired')
assert.equal(access(event.resultsEnd).access,'Expired')
assert.equal(access(start,modules,'Suspended').capture,false)
assert.equal(access(start,[]).access,'No license')

import {quote} from '../src/platform/access.ts'
for(let i=1;i<8;i++){
 const choice=modules.filter((_,j)=>i&(1<<j))
 const price=quote(choice)
 assert.equal(price.total,[0,4000,8000,10000][choice.length])
 assert.equal(price.commission,price.total/10)
}
assert.equal(quote(modules).saving,2000)
assert.throws(()=>quote(['Live','Live']))
assert.throws(()=>quote([]))

import {offers} from '../src/platform/access.ts'
assert.deepEqual(offers(event,start,[]).map(x=>x.module),['Live','Results'])
assert.deepEqual(offers(event,start,['Live']).map(x=>x.module),['Results'])
assert.equal(offers(event,start-50,[])[0].from,start-50)
assert.equal(offers(event,end,[]).length,1)
assert.equal(offers(event,event.resultsEnd,[]).length,0)

import {belongsToWorkspace,projectsFor} from '../src/platform/context.ts'
const ws={id:'stand',exhibitionId:'fair',ownerUid:'owner'}
const brief={id:'b',workspaceId:'stand',exhibitionId:'fair',ownerUid:'owner'}
const project={briefId:'b',exhibitionName:'Expo',exhibitorUid:'owner'}
assert.equal(belongsToWorkspace(ws,brief),true)
for(const key of ['workspaceId','exhibitionId','ownerUid']){
  assert.equal(belongsToWorkspace(ws,{...brief,[key]:'other'}),false)
}
assert.deepEqual(projectsFor(ws,[brief,{...brief,id:'other',workspaceId:'other'}],
  [project,{...project,briefId:'other'},{...project,exhibitorUid:'other'}]),[project])
assert.deepEqual(projectsFor(ws,[],[project]),[])

import {parseProfit,roiPending} from '../src/platform/roi.ts'
for(const raw of ['', '1e4','0x12','-1','12.345','1,020','Infinity','9007199254740992'])assert.equal(parseProfit(raw),null)
assert.equal(parseProfit('0'),0)
assert.equal(parseProfit(' 120.05 '),120.05)
assert.equal(parseProfit('.25'),0.25)
assert.equal(roiPending(0),'Awaiting expenditure')
assert.equal(roiPending(null),'Awaiting confirmed gross profit')

import {estimatedPipeline,realisedReturn} from '../src/platform/roi.ts'
assert.equal(estimatedPipeline([{estimatedValue:123},{estimatedValue:-1},{estimatedValue:Infinity},{}]),123)
assert.equal(realisedReturn(null,100),null)
assert.equal(realisedReturn(123,0),null)
assert.equal(realisedReturn(0,100),-100)
assert.equal(realisedReturn(125,100),25)

import {venueDay,openingCountdown} from '../src/utils/venueTime.ts'
assert.equal(venueDay('Africa/Nairobi',new Date('2027-01-03T22:00:00Z')),'2027-01-04')
assert.equal(openingCountdown('2027-01-04','2027-01-06'),'2 days until opening')
assert.equal(openingCountdown('2027-01-04','2027-01-05'),'Opens tomorrow')
assert.equal(openingCountdown('2027-01-04','2027-01-04'),'Opens today')
assert.equal(openingCountdown('2027-01-04','2027-02-30'),'')
assert.equal(openingCountdown('2027-01-04','2027-01-03'),'')
