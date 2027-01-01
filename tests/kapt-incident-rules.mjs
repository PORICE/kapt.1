import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initializeApp as initClient, deleteApp as deleteClient} from 'firebase/app'
import {connectFirestoreEmulator, getFirestore, setDoc, updateDoc, doc, serverTimestamp, terminate} from 'firebase/firestore'

const host='127.0.0.1:8188'
process.env.FIRESTORE_EMULATOR_HOST=host
const projectId='demo-incidents-'+Date.now()
const rules=await fetch('http://'+host+'/emulator/v1/projects/'+projectId+':securityRules',{
 method:'PUT',headers:{'content-type':'application/json'},
 body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:readFileSync('firestore.rules','utf8')}]}})})
assert.equal(rules.status,200,await rules.text())

const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore:getAdminFirestore}=local('firebase-admin/firestore')
const adminApp=initializeApp({projectId},'incident-rules-test')
const db=getAdminFirestore(adminApp)
const client=initClient({projectId,apiKey:'local'})
const rdb=getFirestore(client)
const time=Math.floor(Date.now()/1000)
connectFirestoreEmulator(rdb,'127.0.0.1',8188,{mockUserToken:{sub:'org-1',email:'org1@example.invalid',email_verified:true,auth_time:time}})
const deny=promise=>assert.rejects(promise,e=>e.code==='permission-denied')

const payload=(id,exhibitionId)=>({
 id,exhibitionId,exhibitionName:'QA Expo',organiserUid:'org-1',
 title:'Power cut',detail:'Lights off on aisle 2',severity:'High',status:'Open',
 createdAt:serverTimestamp(),updatedAt:serverTimestamp(),
})

try{
 await db.doc('exhibitions/ex-own').set({organiserUid:'org-1'})
 await db.doc('exhibitions/ex-foreign').set({organiserUid:'org-2'})
 await deny(setDoc(doc(rdb,'exhibitionIncidents/inc-foreign'),payload('inc-foreign','ex-foreign')))
 await deny(setDoc(doc(rdb,'exhibitionIncidents/inc-missing'),payload('inc-missing','ex-missing')))
 console.log('PASS incident create denied for an exhibition the organiser does not own')

 const incident=doc(rdb,'exhibitionIncidents/inc-1')
 await setDoc(incident,payload('inc-1','ex-own'))
 await updateDoc(incident,{status:'Resolved',resolvedAt:serverTimestamp(),updatedAt:serverTimestamp()})
 console.log('PASS organiser creates and resolves an owned exhibition incident once')
 await deny(updateDoc(incident,{status:'Resolved',resolvedAt:serverTimestamp(),updatedAt:serverTimestamp()}))
 await deny(updateDoc(incident,{status:'Open',updatedAt:serverTimestamp()}))
 console.log('PASS repeat resolve and reopen are denied')
}finally{
 await terminate(rdb).catch(()=>{})
 await deleteClient(client).catch(()=>{})
 await deleteApp(adminApp).catch(()=>{})
}
