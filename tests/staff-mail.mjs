import assert from 'node:assert/strict'
import {deliverDecision} from '../care/staff-mail.mjs'

for(const staffDecision of ['approved','denied']){
 const mail={staffDecision,to:['staff@example.org'],message:{subject:'Decision',text:staffDecision},expires:Date.now()+60000}
 const ref={id:'test',get:async()=>({data:()=>mail}),update:async updates=>Object.assign(mail,updates)}
 let calls=0
 const send=async(url,opts)=>{
  calls++
  assert.equal(url,'https://api.resend.com/emails')
  assert.equal(opts.headers['Idempotency-Key'],'staff/test')
  assert.deepEqual(JSON.parse(opts.body),{from:'sender@example.org',to:mail.to,...mail.message})
  return new Response(null,{status:calls===1?503:200})
 }
 const run=()=>deliverDecision(ref,'test','sender@example.org',send)
 await assert.rejects(run,/Retry/)
 await run()
 await run()
 assert.equal(mail.delivery.state,'SUCCESS')
 delete mail.delivery
 mail.expires=0
 await run()
 assert.equal(mail.delivery.state,'ERROR')
 assert.equal(calls,2)
}
console.log('PASS mocked approval and rejection sender, retry, duplicate and expiry checks')
