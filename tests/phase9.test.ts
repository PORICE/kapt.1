import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate,monthly,readinessLabel} from '../src/utils/phase9'
import {venueZone,bookingInstant,slotInstant} from '../src/utils/venueTime'

test('allocation spans eligible batches only, with stale capacities rejected',()=>{
 const batch={organiserUid:'a',exhibitionId:'x',assignedCount:8,licenceQuantity:10,paymentStatus:'Paid',id:'one'}
 const entries=[{...batch,exhibitionId:'y'},{...batch,organiserUid:'b'},{...batch,paymentStatus:'Cancelled'},batch,batch,{...batch,id:'two'}]
 assert.deepEqual([...allocate(entries,'a','x',3)],[['one',2],['two',1]])
 assert.deepEqual([...allocate(entries,'a','x',12)],[['one',2],['two',2]])
 assert.equal(allocate(entries,'a','z',1).size,0)
 assert.equal(allocate([{...batch,assignedCount:10}],'a','x',1).size,0)
})
test('dated totals cross the calendar year and skip missing and future dates',()=>{
 const now=new Date('2026-01-15T12:00:00Z')
 assert.deepEqual(monthly([],3,now).map(x=>x.value),[0,0,0])
 const rows=[{createdAt:{seconds:Date.parse('2025-12-31T23:59:00Z')/1000},amount:150},
  {createdAt:{toDate:()=>now},amount:20},{createdAt:'2026-02-01',amount:300},{amount:100}]
 assert.deepEqual(monthly(rows,3,now).map(x=>x.value),[0,150,20])
})
test('empty and halfway checklists are not complete',()=>{
 assert.equal(readinessLabel(0,0),'Not started')
 assert.equal(readinessLabel(10,5),'In progress')
 assert.equal(readinessLabel(10,10),'Checklist complete')
})
test('venue slot resolves to a single UTC instant independent of the browser',()=>{
 assert.equal(venueZone({country:'Kenya'}),'Africa/Nairobi')
 assert.equal(bookingInstant('2030-05-01','10:00','Africa/Nairobi'),'2030-05-01T07:00:00.000Z')
 assert.equal(bookingInstant('2030-05-01','10:00','Asia/Kathmandu'),'2030-05-01T04:15:00.000Z')
 assert.equal(slotInstant('2030-05-01','10:00',''),null)
})
test('ambiguous or skipped DST slots cannot be exported as a guessed instant',()=>{
 assert.equal(slotInstant('2026-03-08','02:30','America/New_York'),null)
 assert.equal(slotInstant('2026-11-01','01:30','America/New_York'),null)
 assert.equal(bookingInstant('2026-11-01','03:30','America/New_York'),'2026-11-01T08:30:00.000Z')
})
