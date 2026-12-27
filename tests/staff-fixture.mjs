// Emulator-only feature tests start with a verified staff fixture.
// tests/staff-access.mjs exercises the full approval and code exchange.
import assert from 'node:assert/strict'
export async function staffFixture(page,role){
 await page.waitForURL(url=>url.hostname==='localhost'&&(role==='admin'||url.hash.startsWith('#'+role)))
 await page.locator('.staff-access').waitFor()
 await page.getByText('Checking access…').waitFor({state:'hidden'})
 await page.waitForFunction(async()=>{
  const {auth}=await import('/src/firebase/config.ts')
  return !!auth.currentUser
 })
 const identity=await page.evaluate(async()=>{
  const {auth}=await import('/src/firebase/config.ts')
  const {claims}=await auth.currentUser.getIdTokenResult()
  return {project:auth.app.options.projectId,uid:auth.currentUser.uid,email:auth.currentUser.email,authTime:claims.auth_time}
 })
 assert.equal(identity.project,'demo-kapt-local')
 assert.match(identity.email,/@(care\.)?example\.invalid$/)
 const database=JSON.parse((await import('node:fs')).readFileSync('firebase-applet-config.json','utf8')).firestoreDatabaseId
 const url='http://127.0.0.1:8188/v1/projects/demo-kapt-local/databases/'+database+'/documents/staffSessions/'+identity.uid+'_'+role
 const r=await fetch(url,{method:'PATCH',headers:{authorization:'Bearer owner','content-type':'application/json'},body:JSON.stringify({fields:{
   method:{stringValue:'owner-pin'},email:{stringValue:identity.email},authTime:{integerValue:String(identity.authTime)},until:{integerValue:String(Date.now()+300000)}
 }})})
 assert(r.ok,await r.text())
 // Recheck with the existing login. Reloading creates a new in-memory preview login.
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
}
