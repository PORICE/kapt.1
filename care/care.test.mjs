import assert from 'node:assert/strict'
import test from 'node:test'
import {prioritize,choose,load,route} from './policy.mjs'
const now=Date.now()
const t={id:'1',created:now,eventId:'event',opens:now-300,ends:now+50000,severity:40,impact:10,category:'Technical',status:'New'}
const employee={uid:'a',name:'Ann',state:'Active',presence:'Available',seen:now,start:'00:00',end:'00:00',zone:'UTC',allEvents:true,categories:['Technical'],languages:['English'],events:[],capacity:5,critical:true}
test('Live exhibition, waiting thresholds and immutable transfer deadlines',()=>{
 const item=prioritize({...t},now)
 assert.equal(item.priority,'Critical')
 assert.equal(item.replyDue,now+300000)
 assert.equal(item.resolveDue,now+1800000)
 assert.equal(prioritize(item,now+270000).threshold,90)
 route(item,[employee],[],now)
 assert.equal(item.agent,'a')
 assert.equal(item.replyDue,now+300000)
 assert.equal(load({...item,status:'Waiting for customer'}),1.25)
 assert.equal(prioritize({...t,eventId:'',severity:5,impact:5},now).priority,'Low')
})
test('Eligibility and weighted distribution',()=>{
 const item=prioritize({...t},now)
 for(const patch of [{capacity:4},{state:'Suspended'},{seen:0},{presence:'Offline'},{allEvents:false},{critical:false},{categories:[]}]){
  assert.equal(choose(item,[{...employee,...patch}],[],now),undefined)
 }
 assert.equal(choose({...item,financial:true},[employee],[],now),undefined)
 assert.equal(choose(item,[employee],[{...item,id:'2',agent:'a'}],now),undefined)
})
test('Concurrent allocation, duplicate retries, isolation, replies, notes, revocation and feedback',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async()=>{
 assert.match(process.env.FIRESTORE_EMULATOR_HOST,/^127\.0\.0\.1:/)
 process.env.GCLOUD_PROJECT='demo-kapt-care-'+Date.now()
 process.env.CARE_MAILBOX='support@example.invalid'
 const {db,execute,ingestMail}=await import('./index.mjs')
 const auth=uid=>({uid,token:{email:uid+'@example.test',email_verified:true}})
 const run=(uid,op,data={})=>execute(auth(uid),{key:crypto.randomUUID(),op,...data})
 await db.collection('admins').doc('admin').set({})
 await db.collection('users').doc('owner').set({role:'exhibitor'})
 await db.collection('workspaces').doc('space').set({ownerUid:'owner',exhibitionId:'event'})
 await db.collection('exhibitions').doc('event').set({startDate:'2020-01-01',endDate:'2099-01-01'})
 for(const uid of ['a','b']){
   await run('admin','invite',{...employee,email:auth(uid).token.email,categories:'Technical',languages:'English',events:'',department:'Technical Support',role:'Agent'})
   await run(uid,'activate')
   await run(uid,'presence',{value:'Available'})
 }
 const request={customer:true,workspaceId:'space',subject:'Cannot export leads',body:'CSV export unavailable',severity:40,impact:10,category:'Technical'}
 for(const category of ['Stand construction','Delivery','Power & utilities','Equipment rental','Damaged equipment']){
   await assert.rejects(run('owner','create',{...request,category}),/Invalid selection/)
 }
 const policy=(await run('admin','list')).policy
 await assert.rejects(run('admin','settings',{weights:policy.weights,targets:policy.targets,exhibitor:'Stand construction'}),/KAPT software/)
 const [{id},second]=await Promise.all([run('owner','create',request),run('owner','create',{...request,subject:'Disconnected'})])
 assert.notEqual(id,second.id)
 assert.equal((await run('owner','create',request)).id,id)
 const tickets=(await run('admin','list')).tickets
 assert.equal(new Set(tickets.map(t=>t.agent)).size,2)
 const first=tickets.find(t=>t.id===id), agent=first.agent
 const assigned=(await run(agent,'list')).alerts.find(a=>a.ticket===id)
 assert.ok(assigned.notificationId)
 const notice=(await db.doc('notificationEvents/'+assigned.notificationId).get()).data()
 assert.deepEqual(notice.recipientUids,[agent])
 assert.equal(notice.destination.route,'care/notifications')
 assert.equal(notice.destination.entityId,id)
 assert.equal(notice.description,'Ticket '+id)
 assert.equal(notice.category,'support')
 assert.equal((await run('owner','list',{customer:true})).alerts.some(a=>a.notificationId),false)
 await assert.rejects(run('stranger','history',{customer:true,id}))
 await assert.rejects(run('owner','note',{customer:true,id,body:'spoof'}))
 await assert.rejects(run(agent,'settings'))
 await run(agent,'note',{id,body:'Internal only'})
 const reply={id,key:crypto.randomUUID(),body:'We are investigating'}
 await run(agent,'reply',reply)
 await run(agent,'reply',reply)
 const history=await run('owner','history',{customer:true,id})
 assert.equal(history.notes.length,0)
 assert.equal(history.messages.length,2)
 await run('owner','reply',{customer:true,id,body:'Thanks'})
 assert.ok((await run(agent,'list')).alerts.some(a=>a.ticket===id))
 const raw=(await db.doc('careTickets/'+id).get()).data()
 assert.equal(first.replyToken,undefined)
 const mail={from:'owner@example.test',to:'support+'+raw.replyToken+'@example.invalid',authenticated:true,bulk:false,automatic:false,deliveryId:'abc',token:raw.replyToken,text:'Reply by email'}
 const lookup=async()=>({emailVerified:true,email:mail.from})
 await assert.rejects(ingestMail({...mail,automatic:true},lookup))
 await assert.rejects(ingestMail({...mail,from:'stranger@example.test'},lookup))
 await ingestMail(mail,lookup)
 await ingestMail(mail,lookup)
 assert.equal((await run(agent,'history',{id})).messages.filter(m=>m.body===mail.text).length,1)
 const incident=(await run('admin','resource',{kind:'Incident',eventId:'event',title:'Export failure',body:'Outage'})).id
 for(const key of [id,second.id])await run('admin','incident',{id:key,incident})
 assert.equal((await run('admin','list')).tickets.filter(t=>t.incident===incident).length,2)
 await assert.rejects(run(agent,'incident',{id,incident}))
 await run('admin','state',{id:agent,value:'Suspended'})
 await assert.rejects(run(agent,'history',{id}))
 assert.equal((await run('admin','list')).tickets.find(t=>t.id===id).agent,'')
 const other=agent==='a'?'b':'a'
 await run('admin','status',{id:second.id,value:'Resolved',body:'Second account restored'})
 await run('admin','state',{id:agent,value:'Active'})
 await run(agent,'presence',{value:'Available'})
 const before=(await run('admin','list')).tickets.find(t=>t.id===id)
 await run('admin','transfer',{id,to:before.agent===other?agent:other,reason:'Shift change'})
 const moved=(await run('admin','list')).tickets.find(t=>t.id===id)
 assert.notEqual(moved.agent,before.agent)
 assert.equal(moved.replyDue,first.replyDue)
 await run('admin','status',{id,value:'Resolved',body:'Export restored'})
 await run('owner','reopen',{customer:true,id,body:'It stopped again'})
 await run('admin','status',{id,value:'Resolved',body:'Export fixed'})
 await run('owner','rate',{customer:true,id,rating:5})
 assert.equal((await run('owner','list',{customer:true})).tickets.find(t=>t.id===id).rating,5)
 await db.terminate()
})
