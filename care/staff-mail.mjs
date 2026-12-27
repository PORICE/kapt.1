// Only staff decisions use this sender. Never forward unrelated care messages.
export async function deliverDecision(ref, apiKey, from, send=fetch) {
 const mail=(await ref.get()).data()
 if(!['approved','denied'].includes(mail?.staffDecision)||mail.delivery?.state==='SUCCESS')return
 if(!(mail.expires>Date.now())||!apiKey||!from||mail.to.length!==1||mail.to[0].endsWith('.invalid')){
  await ref.update({delivery:{state:'ERROR'}})
  return
 }
 const response=await send('https://api.resend.com/emails',{
  method:'POST',
  headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json','Idempotency-Key':'staff/'+ref.id},
  body:JSON.stringify({from,to:mail.to,subject:mail.message.subject,text:mail.message.text}),
  signal:AbortSignal.timeout(10000)
 })
 if(response.status===429||response.status>=500)throw Error('Retry staff email delivery')
 try{
  await ref.update({delivery:{state:response.ok?'SUCCESS':'ERROR',at:Date.now()}})
 }catch(e){
  // A consumed or superseded code deletes the mail while delivery is in flight.
  if(e.code!==5)throw e
 }
}
