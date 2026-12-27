import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeApp,deleteApp} from 'firebase/app'
import {connectFirestoreEmulator,getFirestore,setDoc,getDocFromServer,doc,terminate} from 'firebase/firestore'
const host='127.0.0.1:8188',projectId='demo-staff-'+Date.now()
const rules=await fetch('http://'+host+'/emulator/v1/projects/'+projectId+':securityRules',{
 method:'PUT',headers:{'content-type':'application/json'},
 body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:readFileSync('firestore.rules','utf8')}]}})})
assert.equal(rules.status,200,await rules.text())
const app=initializeApp({projectId,apiKey:'local'})
const db=getFirestore(app)
const email='admin@example.invalid',uid='sample',time=Math.floor(Date.now()/1000)
connectFirestoreEmulator(db,'127.0.0.1',8188,{mockUserToken:{sub:uid,email,email_verified:true,auth_time:time}})
async function fixture(path,fields){
 const response=await fetch('http://'+host+'/v1/projects/'+projectId+'/databases/(default)/documents/'+path,{
 method:'PATCH',headers:{authorization:'Bearer owner','content-type':'application/json'},body:JSON.stringify({fields})})
 assert(response.ok,await response.text())
}
const deny=promise=>assert.rejects(promise,e=>e.code==='permission-denied')
const admin=()=>getDocFromServer(doc(db,'admins/other'))
const grant=(at,until)=>fixture('staffSessions/sample_admin',{email:{stringValue:email},authTime:{integerValue:String(at)},until:{integerValue:String(until)}})
try{
 await fixture('admins/sample',{active:{booleanValue:true}})
 await deny(admin())
 for(const path of ['staffRequests/sample_admin','staffSessions/sample_admin','staffAccessAudit/id','careMail/id']){
  await deny(setDoc(doc(db,path),{until:Date.now()+100000}))
  await deny(getDocFromServer(doc(db,path)))
 }
 await grant(time-1,Date.now()+60000)
 await deny(admin())
 await grant(time,Date.now()-1000)
 await deny(admin())
 await grant(time,Date.now()+60000)
 await admin()
 await deny(getDocFromServer(doc(db,'careMail/id')))
 console.log('PASS staff rule isolation, previous login, expired grant, verified admin, private mailbox')
}finally{await terminate(db);await deleteApp(app)}
