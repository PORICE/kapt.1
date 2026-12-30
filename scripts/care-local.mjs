import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'

const project='demo-kapt-local'
const hub='http://127.0.0.1:4400/emulators'
const status=()=>fetch(hub).then(r=>r.json()).catch(()=>null)
let services=await status()
let child
if(!services){
  child=spawn('firebase',['emulators:start','--config','firebase.care.json','--project',project,'--only','auth,functions,firestore','--non-interactive'],{
    stdio:'inherit',shell:process.platform==='win32',
    env:{...process.env,CARE_MAILBOX:'support@example.invalid',CARE_ORIGIN:'http://localhost:3000'},
  })
  child.on('error',error=>{throw error})
  child.on('exit',code=>process.exit(code??1))
}
for(let i=0;i<120&&!(services?.functions&&services.auth&&services.firestore);i++){
  await wait(1000)
  services=await status()
}
if(services?.auth?.port!==9198||services.firestore?.port!==8188||services.functions?.port!==5101)
  throw new Error('Expected KAPT emulators on ports 9198, 8188 and 5101.')
const endpoint='http://127.0.0.1:5101/'+project+'/us-central1/customerCare'
let ready=false
for(let i=0;i<100&&!ready;i++){
  const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:{op:'list'}})}).catch(()=>null)
  ready=res?.status===400 && (await res.json().catch(()=>null))?.error?.message==='Sign in with a verified email'
  if(!ready)await wait(1000)
}
if(!ready)throw new Error('The local Customer Care callable did not start.')
process.env.GCLOUD_PROJECT=project
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9198'
const requireCare=createRequire(new URL('../care/package.json',import.meta.url))
const {db,execute}=await import('../care/index.mjs')
// Account setup checks the published legal versions even in an empty emulator.
if(process.env.GCLOUD_PROJECT===project && process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8188'){
  const {build}=await import('esbuild')
  const result=await build({entryPoints:['src/content/legalDocuments.ts'],bundle:true,write:false,format:'esm'})
  const {LEGAL_DOCUMENTS}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  for(const [id,document] of Object.entries(LEGAL_DOCUMENTS)){
    const ref=db.doc('legalDocuments/'+id)
    if(!(await ref.get()).exists)await ref.create(document)
  }
}
const tenantRef=db.doc('tenants/default')
if(!(await tenantRef.get()).exists)await tenantRef.create({id:'default',name:'KAPT',wordmark:'kapt.',tagline:'Everything exhibition. One place.',description:'KAPT is the global exhibition management and commercial services platform: exhibition discovery, role dashboards for organisers, exhibitors, partners and admins, and zero-account visitor booking.',supportEmail:'support@kapt.com',emailDomain:'kapt.com',colors:{primary:'#121212',accent:'#2455EE'}})
const auth=requireCare('firebase-admin/auth').getAuth()
const uid=role=>'care-preview-'+role
const email=role=>role+'@care.example.invalid'
const call=(role,op,data={})=>execute({uid:uid(role),token:{email:email(role),email_verified:true}},{op,key:crypto.randomUUID(),...data})
const names={organiser:'Preview Organiser',partner:'Preview Partner',lead:'Morgan Lee',seller:'Sam Rivera',customer:'Preview Exhibitor',admin:'Preview Admin',agent:'Sam Agent',manager:'Alex Manager'}
for(const [role,displayName] of Object.entries(names)){
  try{await auth.getUser(uid(role))}
  catch(e){
    if(e.code!=='auth/user-not-found')throw e
    await auth.createUser({uid:uid(role),email:email(role),displayName,emailVerified:true,password:'kapt-local-'+role})
  }
}
for(const role of ['organiser','partner']){
  const ref=db.doc('users/'+uid(role))
  if(!(await ref.get()).exists)await ref.create({uid:uid(role),role,displayName:names[role],organisationName:names[role],verificationStatus:'verified'})
}
const partner=db.doc('partners/partner-'+uid('partner'))
if(!(await partner.get()).exists)await partner.create({id:partner.id,ownerUid:uid('partner'),companyName:names.partner,verified:true,serviceLocations:'Nairobi',rating:5,completedProjects:0,capabilities:'Exhibition stands',portfolioHighlight:'Preview studio'})
await db.doc('admins/'+uid('admin')).set({active:true})
await db.doc('users/'+uid('customer')).set({uid:uid('customer'),role:'exhibitor',displayName:names.customer,organisationName:'Preview Exhibitor',verificationStatus:'verified'})
await db.doc('exhibitions/care-preview-event').set({id:'care-preview-event',name:'KAPT Preview Expo',organiserUid:uid('organiser'),organiserName:names.organiser,city:'Nairobi',country:'Kenya',venue:'KICC',expectedExhibitors:80,startDate:'2026-01-01',endDate:'2099-01-01',status:'Live'})
await db.doc('workspaces/care-preview-workspace').set({
  id:'care-preview-workspace',ownerUid:uid('customer'),organiserUid:uid('organiser'),
  exhibitionId:'care-preview-event',exhibitionName:'KAPT Preview Expo',
  companyName:names.customer,licenceStatus:'active'
},{merge:true})
for(const role of ['agent','manager']){
  if((await db.doc('careStaff/'+uid(role)).get()).exists)continue
  await call('admin','invite',{name:names[role],email:email(role),role:role==='agent'?'Agent':'Manager',department:'Technical Support',
    zone:'UTC',start:'00:00',end:'00:00',categories:'*',languages:'English',events:'care-preview-event',capacity:50,finance:true,critical:true,transfer:true,knowledge:true})
  await call(role,'activate')
}
const eventId='sales-preview-expo'
const day=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10)
await db.doc('exhibitions/'+eventId).set({id:eventId,organiserUid:'kapt-direct',organiserName:'KAPT',name:'Nairobi Trade Expo',country:'Kenya',city:'Nairobi',venue:'KICC, Nairobi',industry:'Trade',startDate:day(-1),endDate:day(2),status:'Live',partnershipVerified:false,expectedExhibitors:80})
const {seedVisitorPreview}=await import('./visitor-preview.mjs')
await seedVisitorPreview(db)
console.log('Visitor preview http://localhost:3000/?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&stand=A14&mode=qr')
const agent=db.doc('salesAgents/'+email('seller'))
if(!(await agent.get()).exists)await agent.set({email:email('seller'),name:names.seller,eventId,hall:'Hall A',team:'Nairobi',manager:'',active:true,rate:null,discount:10,cashLimit:1000,target:10})
const lead=db.doc('salesAgents/'+email('lead'))
if(!(await lead.get()).exists)await lead.set({email:email('lead'),name:names.lead,managerRole:true,eventId,active:true})
if(!(await agent.get()).data().manager)await agent.update({manager:email('lead')})
console.log('Sales preview http://localhost:3000/?salesLocal=seller#sales/home')
await db.doc('previewStatus/local').set({ready:true,updatedAt:Date.now()})
await db.terminate()
console.log('Customer Care is ready at http://localhost:3000/?careLocal=admin#care/overview with npm run dev running.')
