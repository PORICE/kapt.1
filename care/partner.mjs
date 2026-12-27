import {onCall,HttpsError} from 'firebase-functions/v2/https'
import {FieldValue} from 'firebase-admin/firestore'
import {createRequire} from 'node:module'
const categories=createRequire(import.meta.url)('./partnerCategories.json')
const check=(ok,msg='Check your business details.')=>{if(!ok)throw new HttpsError('failed-precondition',msg)}
const limits={displayName:80,phone:40,position:80,organisationName:120,country:80,city:80,website:200,about:400,
 registration:100,coverage:200,materials:180,technical:180,scope:180,products:180,details:240,availability:140,currency:3,billing:120,photo:90000,logo:90000}
const image=s=>typeof s==='string'&&s.length<=90000&&/^data:image\/webp;base64,[\w+/=]+$/.test(s)
function clean(data){
 const out={}
 for(const [k,max] of Object.entries(limits)){
   const v=data[k]??''
   check(typeof v==='string'&&v.length<=max)
   out[k]=v.trim()
 }
 for(const k of ['photo','logo'])check(!out[k]||image(out[k]))
 for(const k of ['categories','options','interests','notices','done']){
   const a=data[k]||[]
   check(Array.isArray(a)&&a.length<=24&&a.every(s=>typeof s==='string'&&s.length<=128))
   out[k]=Array.from(new Set(a))
 }
 check(out.categories.every(k=>Object.hasOwn(categories,k)))
 const work=data.work||[]
 const evidence=data.evidence||[]
 check(Array.isArray(evidence)&&evidence.length<=4)
 out.evidence=evidence.map(({name,src})=>{
   check(typeof name==='string'&&name.length<=120&&image(src))
   return {name,src}
 })
 check(Array.isArray(work)&&work.length<=4)
 out.work=work.map(({src,caption})=>{
   check(image(src)&&typeof caption==='string'&&caption.length<=150)
   return {src,caption:caption.trim()}
 })
 return out
}
const status=(profile,review)=>profile?.verificationStatus==='verified'?'Approved':profile?.verificationStatus==='rejected'?'Rejected':
 ['Submitted','Under review','More information required'].includes(review?.status)?review.status:'Not submitted'
const publicStates=['Upcoming','Live','Preparing']
export const partnerService=db=>onCall(async({auth,data})=>{
 if(!auth?.token.email_verified||!auth.token.email)throw new HttpsError('unauthenticated','Verify your email first.')
 const uid=auth.uid,user=db.doc('users/'+uid),org=db.doc('organisations/org-'+uid),contact=user.collection('private').doc('contact')
 const info=org.collection('private').doc('partner'),root=db.doc('onboardingDrafts/'+uid),draft=root.collection('partner').doc('current')
 const request=db.doc('partnerReviews/'+uid)
 return db.runTransaction(async tx=>{
   const get=async ref=>(await tx.get(ref)).data()
   const [profile,company,saved,review,policy]=await Promise.all([get(user),get(org),get(draft),get(request),get(db.doc('partnerPolicies/current'))])
   check(!profile||profile.role==='partner','Use your partner account.')
   check(!company||(company.ownerUid===uid&&company.type==='partner'),'Check your organisation access.')
   const state=status(profile,review)
   const stamp=FieldValue.serverTimestamp()
   if(data.op==='save'){
     check((saved?.revision||0)===data.revision,'Another session saved changes. Reload to resume.')
     const revision=data.revision+1
     tx.set(draft,{revision,form:clean(data.form),updatedAt:stamp})
     return {revision}
   }
   const partners=await tx.get(db.collection('partners').where('ownerUid','==',uid))
   const existing=partners.docs[0]
   const builder=existing?.data()
   if(data.op==='load'){
     const [c,prior,available]=await Promise.all([get(contact),get(info),tx.get(db.collection('exhibitions').where('status','in',publicStates))])
     const events=available.docs.filter(d=>d.data().partnershipVerified===true).map(doc=>{
       const e=doc.data()
       return {id:doc.id,name:e.name,venue:e.venue,location:[e.city,e.country].filter(Boolean).join(', '),start:e.startDate,end:e.endDate,status:e.status}
     })
     return {returning:!!profile,locked:!!company,state,events,requirements:policy?.documents||[],portfolioRequired:!!policy?.portfolioRequired,
       saved:saved?{revision:saved.revision,form:saved.form}:null,known:{displayName:profile?.displayName||auth.token.name||'',organisationName:company?.name||profile?.organisationName||builder?.companyName||'',
       phone:c?.phone||'',country:company?.country||c?.country||'',website:company?.website||c?.website||'',coverage:company?.serviceLocations||builder?.serviceLocations||'',
       about:builder?.portfolioHighlight||'',...prior}}
   }
   check(data.op==='finish'&&saved&&saved.revision===data.revision,'Reload to check your latest draft.')
   const x=clean(saved.form)
   check(x.displayName.length>=2&&x.position&&/^\+?\d[\d\s().-]{5,29}$/.test(x.phone)&&x.organisationName.length>=2&&x.country.length>=2&&x.city.length>=2)
   check(!company||company.name===x.organisationName)
   check(!x.website||(/^https?:\/\//i.test(x.website)&&URL.canParse(x.website)))
   check(x.categories.length&&x.coverage.length>=2&&x.about.length>=2)
   const has=(...keys)=>x.categories.some(k=>keys.includes(k))
   const builds=has('design','construction')
   check(!builds||(x.scope&&x.technical))
   check(!has('furniture','equipment','av','electronics')||x.products)
   check(!policy?.portfolioRequired||x.work.length,'Add your required portfolio example.')
   const [terms,privacy]=await Promise.all([get(db.doc('legalDocuments/terms')),get(db.doc('legalDocuments/privacy'))])
   check(data.consent===true&&terms?.version&&privacy?.version&&data.terms===terms.version&&data.privacy===privacy.version,'Review the latest terms and privacy policy.')
   const submit=data.submitVerification===true
   if(submit){
     check(['Not submitted','More information required'].includes(state),'Review your verification status.')
     const documents=policy?.documents||[]
     check(documents.every(doc=>x.evidence.some(file=>file.name===doc.name))&&x.evidence.length===documents.length,
       'Attach each required document before submitting for verification.')
   }
   const interested=await Promise.all(x.interests.map(id=>{
     check(/^[\w-]{1,128}$/.test(id))
     return get(db.doc('exhibitions/'+id))
   }))
   check(interested.every(e=>e?.partnershipVerified&&publicStates.includes(e.status)),'An exhibition is no longer available. Review your interests.')
   const audit={termsVersion:data.terms,privacyVersion:data.privacy,termsAcceptedAt:stamp,privacyAcceptedAt:stamp,updatedAt:stamp}
   if(!profile)tx.create(user,{uid,displayName:x.displayName,role:'partner',organisationName:x.organisationName,verificationStatus:'pending',createdAt:stamp,...audit})
   else tx.update(user,audit)
   tx.set(contact,{uid,email:auth.token.email,phone:x.phone,country:x.country,website:x.website,updatedAt:stamp},{merge:true})
   if(!company)tx.create(org,{id:org.id,name:x.organisationName,type:'partner',ownerUid:uid,country:x.country,website:x.website,serviceLocations:x.coverage,verified:false,createdAt:stamp,updatedAt:stamp})
   if(builds&&!existing){
     const ref=db.doc('partners/partner-'+uid.slice(0,24))
     tx.create(ref,{id:ref.id,ownerUid:uid,companyName:x.organisationName,serviceLocations:x.coverage,capabilities:[...x.categories.map(k=>categories[k]),x.scope].join(' · ').slice(0,240),
      portfolioHighlight:x.about.slice(0,240),completedProjects:0,rating:0,verified:false,createdAt:stamp,updatedAt:stamp})
   }
   delete x.done
   if(submit)tx.set(request,{ownerUid:uid,organisationId:org.id,status:'Submitted',submittedAt:stamp,evidence:x.evidence,
     business:{name:x.organisationName,city:x.city,country:x.country,website:x.website,registration:x.registration,categories:x.categories,about:x.about},
     portfolio:policy?.portfolioRequired?x.work:[]})
   delete x.evidence
   tx.set(info,x)
   tx.delete(root);tx.delete(draft)
   return {id:org.id,status:submit?'Submitted':state}
 })
})
