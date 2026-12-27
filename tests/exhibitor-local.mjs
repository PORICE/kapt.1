import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
process.env.GCLOUD_PROJECT='demo-kapt-local'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9198'
const {db}=await import('../care/index.mjs')
const {getAuth}=createRequire(new URL('../care/package.json',import.meta.url))('firebase-admin/auth')
export const email=randomUUID()+'@example.invalid', password=randomUUID()
export const {uid}=await getAuth().createUser({email,password,emailVerified:true})
const event=(await db.doc('exhibitions/sales-preview-expo').get()).data()
export const invite='inv-'+uid
await db.doc('invitations/'+invite).create({id:invite,exhibitionId:event.id,exhibitionName:event.name,organiserUid:event.organiserUid,organiserName:event.organiserName,companyName:'KAPT · Local preview',contactName:'Local Exhibitor',contactEmail:email,standNumber:'A14',status:'sent',sentCount:1,createdAt:new Date(),updatedAt:new Date()})
export const url='http://localhost:3000/onboarding?salesLocal=buyer&invite='+invite
export async function login(p,before=false,target=url){
 await p.goto(target,{waitUntil:'domcontentloaded'})
 if(before)await p.getByText('Already have an account? Sign in').click()
 await p.getByLabel('Email',{exact:true}).waitFor()
 if(await p.evaluate(async()=> (await import('/src/firebase/config.ts')).auth.app.options.projectId)!=='demo-kapt-local')throw Error('Expected emulator')
 await p.getByLabel('Email',{exact:true}).fill(email)
 await p.locator('input[type=password]').fill(password)
 await p.getByRole('button',{name:'Sign in',exact:true}).click()
 if(before){
   await p.getByRole('radio',{name:/Exhibitor/}).first().check()
   await p.getByRole('button',{name:'Continue'}).click()
   await p.getByLabel('Full name').waitFor()
 }
}
export async function capture(p,stage){
 for(const [name,width,height] of [['desktop',1440,940],['mobile',390,844]]){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(650)
  if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow on '+stage+' '+name)
  await p.screenshot({path:'build/exhibitor-'+stage+'-'+name+'.png',fullPage:true})
 }
}
export {db}
