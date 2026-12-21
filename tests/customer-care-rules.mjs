import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeApp,deleteApp} from 'firebase/app'
import {connectFirestoreEmulator,getFirestore,setDoc,getDoc,doc,serverTimestamp,terminate} from 'firebase/firestore'
const host=process.env.FIRESTORE_EMULATOR_HOST||''
assert.match(host,/^127\.0\.0\.1:\d+$/)
const projectId='demo-rules-'+Date.now()
const result=await fetch('http://'+host+'/emulator/v1/projects/'+projectId+':securityRules',{
 method:'PUT',headers:{'content-type':'application/json'},
 body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:readFileSync(process.env.CARE_RULES||'firestore.rules','utf8')}]}})
})
assert.equal(result.status,200,await result.text())
const app=initializeApp({projectId,apiKey:'local'})
const db=getFirestore(app)
connectFirestoreEmulator(db,'127.0.0.1',Number(host.split(':')[1]),{mockUserToken:{sub:'test',email:'test@example.invalid',email_verified:true}})
try{
 const deny=promise=>assert.rejects(promise,e=>e.code==='permission-denied')
 for(const category of ['Stand construction','Equipment rental','Technical']){
   const id=category.replace(' ','-')
   const write=setDoc(doc(db,'supportTickets',id),{id,requesterUid:'test',requesterName:'Test user',requesterEmail:'test@example.invalid',requesterRole:'exhibitor',category,priority:'Normal',subject:'Help with KAPT',description:'Account problem',status:'Open',createdAt:serverTimestamp(),updatedAt:serverTimestamp()})
   if(category==='Technical')await write
   else await deny(write)
 }
 await getDoc(doc(db,'careSignals/test'))
 await deny(getDoc(doc(db,'careSignals/other')))
 await deny(getDoc(doc(db,'careTickets/private')))
 await deny(setDoc(doc(db,'careStaff/test'),{role:'Manager'}))
 await deny(setDoc(doc(db,'careInbound/message'),{authenticated:true}))
 console.log('PASS KAPT software categories, private records and staff access')
}finally{await terminate(db);await deleteApp(app)}
