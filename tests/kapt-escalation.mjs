import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
process.env.GCLOUD_PROJECT='demo-care-'+Date.now()
const {db,execute}=await import('../care/index.mjs')
assert.equal(db.projectId,process.env.GCLOUD_PROJECT)
const auth=uid=>({uid,token:{email:uid+'@example.invalid',email_verified:true}})
const now=Date.now()
try{
  for(const uid of ['agent','manager','outside']){
    await db.doc('careStaff/'+uid).set({uid,email:auth(uid).token.email,name:uid,
      state:'Active',role:uid==='agent'?'Agent':'Manager',events:[uid==='outside'?'other':'fair'],
      categories:['*'],critical:true,finance:true,presence:'Offline',languages:['English']})
  }
  const ref=db.doc('careTickets/sample')
  await ref.set({id:'sample',subject:'Cannot open KAPT',owner:'guest',eventId:'fair',eventName:'Demo',
    category:'Account',priority:'Normal',status:'In progress',agent:'agent',assignee:'agent',open:true,
    escalated:false,threshold:0,severity:25,impact:10,created:now,updated:now,seq:0})
  const data={op:'escalate',key:randomUUID(),id:'sample',reason:'Account needs specialist review'}
  await assert.rejects(execute(auth('outside'),data),/Access denied/)
  await execute(auth('agent'),data)
  await execute(auth('agent'),data)
  const ticket=(await ref.get()).data()
  assert.equal(ticket.escalated,true)
  assert.equal(ticket.open,true)
  assert.equal(ticket.agent,'agent')
  assert.equal((await db.collection('careSignals/manager/alerts').get()).size,1)
  assert.equal((await db.collection('careSignals/outside/alerts').get()).size,0)
  assert.equal((await db.collection('careAudit').get()).docs.filter(d=>d.data().reason===data.reason).length,1)
  assert.equal((await db.collection('careMail').get()).size,0)
  console.log('PASS scoped escalation, retry, audit, unchanged assignment and no email')
}finally{await db.terminate()}
