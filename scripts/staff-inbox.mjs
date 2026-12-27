// Developer test mailbox. Only the reserved emulator and synthetic preview addresses.
process.env.GCLOUD_PROJECT='demo-kapt-local'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const {db}=await import('../care/index.mjs')
console.log('Local test mail only. Keep this window open. Press Ctrl+C to stop.')
const stop=db.collection('staffRequests').where('state','in',['sent','denied']).onSnapshot(async snapshot=>{
 for(const change of snapshot.docChanges()){
  const item=change.doc.data()
  if(change.type!=='added'||item.expires<=Date.now()||!item.email.endsWith('@care.example.invalid'))continue
  const mail=(await db.doc('careMail/'+item.id).get()).data()
  if(mail?.to?.[0]===item.email)console.log(item.email,mail.message.text)
 }
})
process.on('SIGINT',async()=>{stop();await db.terminate()})
