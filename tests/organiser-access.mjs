import assert from 'node:assert/strict'
import {uid,email,password,db} from './organiser-local.mjs'
const {organiserSetup}=await import('../care/index.mjs')
const auth={uid,token:{email,email_verified:true}}
const call=data=>organiserSetup.run({auth,data})
try{
 await assert.rejects(organiserSetup.run({data:{op:'load'}}),/Verify your email/)
 const context=await call({op:'load'})
 assert.equal(context.events.length,0)
 const form={displayName:'Local Test',phone:'+254700000000',position:'Director',relationship:'Owner or director',organisationName:'Local Org',country:'Kenya',existing:'sales-preview-expo',name:'Test show',industry:'Trade',venue:'KICC',city:'Nairobi',location:'Kenya',startDate:'2027-11-11',endDate:'2027-11-13',color:'#2455EE'}
 const save={op:'save',revision:0,form}
 await call(save)
 await assert.rejects(call(save),/Another session/)
 const version=async id=>(await db.doc('legalDocuments/'+id).get()).data().version
 const finish={op:'finish',revision:1,consent:true,terms:await version('terms'),privacy:await version('privacy')}
 await assert.rejects(call({...finish,consent:false}),/current terms/)
 await assert.rejects(call(finish),/no longer available/)
 assert(!(await db.doc('users/'+uid).get()).exists)
 const login=await fetch('http://127.0.0.1:9198/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})})
 const {idToken}=await login.json()
 assert(idToken)
 const path='http://127.0.0.1:8188/v1/projects/demo-kapt-local/databases/'+db.databaseId+'/documents/exhibitions/sales-preview-expo/private/plan'
 const res=await fetch(path,{headers:{Authorization:'Bearer '+idToken}})
 assert.equal(res.status,403)
 console.log('PASS anonymous access, conflict, missing consent, foreign event rejection, private plan isolation')
}finally{await db.terminate()}
