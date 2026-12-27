import {onCall,HttpsError} from 'firebase-functions/v2/https'
import {FieldValue} from 'firebase-admin/firestore'

function check(ok,message='Check your exhibition details.') {
  if(!ok)throw new HttpsError('failed-precondition',message)
}
const limits={displayName:80,phone:40,position:80,relationship:60,organisationName:120,country:80,website:200,address:240,registration:120,about:400,
  existing:128,name:140,industry:80,description:1000,startDate:10,endDate:10,venue:140,city:80,location:80,officialWebsite:200,
  exhibitors:5,visitors:9,halls:5,countries:3,format:40,installation:16,opening:5,closing:5,dismantling:16,exhibitorDeadline:10,contractorDeadline:10,
  color:7,welcome:240,subject:140,contacts:12000,access:64,invitation:800,participation:64,accreditation:240,announcement:800,
  photo:90000,logo:90000,mark:90000,cover:90000}
function clean(input){
  const form={}
  for(const [key,max] of Object.entries(limits)){
    const value=input[key]??''
    check(typeof value==='string'&&value.length<=max)
    form[key]=value.trim()
  }
  for(const key of ['photo','logo','mark','cover'])check(!form[key]||/^data:image\/webp;base64,[a-zA-Z0-9+/=]+$/.test(form[key]))
  for(const key of ['services','audiences','done']){
    const values=input[key]||[]
    check(Array.isArray(values)&&values.length<=50&&values.every(v=>typeof v==='string'&&v.length<100))
    form[key]=values
  }
  return form
}
function validDate(s){
  return /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
}
function validate(x){
  check([x.displayName,x.organisationName,x.country,x.venue,x.city,x.location,x.industry].every(s=>s.length>=2)&&x.position&&x.relationship&&x.name.length>=3)
  check(/^\+?\d[\d\s().-]{5,29}$/.test(x.phone))
  for(const url of [x.website,x.officialWebsite])if(url)check(/^https?:\/\//i.test(url)&&URL.canParse(url))
  check(validDate(x.startDate)&&validDate(x.endDate)&&x.endDate>=x.startDate)
  check(['#2455EE','#014D3E','#17305C','#6835AE'].includes(x.color))
  for(const key of ['exhibitors','visitors','countries','halls'])check(!x[key]||/^[1-9]\d*$/.test(x[key]))
  check(Number(x.exhibitors)<=50000)
}
const eventFields=['name','industry','description','startDate','endDate','venue','city','officialWebsite']
export const organiserService=db=>onCall(async({auth,data})=>{
  if(!auth?.token.email_verified||!auth.token.email)throw new HttpsError('unauthenticated','Verify your email first.')
  const uid=auth.uid
  const user=db.doc('users/'+uid),contact=user.collection('private').doc('contact'),org=db.doc('organisations/org-'+uid)
  const root=db.doc('onboardingDrafts/'+uid),draft=root.collection('organiser').doc('current')
  const owned=db.collection('exhibitions').where('organiserUid','==',uid)
  return db.runTransaction(async tx=>{
    const get=async ref=>(await tx.get(ref)).data()
    const [profile,company,saved]=await Promise.all([get(user),get(org),get(draft)])
    check(!profile||profile.role==='organiser','Use your organiser account.')
    check(!company||(company.ownerUid===uid&&company.type==='organiser'),'Check your organisation access.')
    if(data.op==='load'){
      const [privateData,personal,shows]=await Promise.all([get(contact),get(org.collection('private').doc('setup')),tx.get(owned)])
      const events=await Promise.all(shows.docs.map(async snap=>{
        const e=snap.data(),plan=await get(snap.ref.collection('private').doc('plan'))
        return {...plan,...Object.fromEntries(eventFields.map(k=>[k,e[k]||''])),existing:snap.id,location:e.country,
          exhibitors:e.expectedExhibitors?String(e.expectedExhibitors):'',welcome:plan?.welcome??e.welcomeMessage??'',status:e.status}
      }))
      return {saved:saved?{revision:saved.revision,form:saved.form}:null,events,returning:!!profile,locked:!!company,
        known:{...personal,displayName:profile?.displayName||auth.token.name||'',organisationName:company?.name||profile?.organisationName||'',
          country:company?.country||privateData?.country||'',phone:privateData?.phone||'',website:company?.website||privateData?.website||''}}
    }
    check((saved?.revision??0)===data.revision,'Another session saved changes. Reload to resume.')
    const stamp=FieldValue.serverTimestamp()
    if(data.op==='save'){
      const revision=data.revision+1
      tx.set(draft,{form:clean(data.form),revision,updatedAt:stamp})
      return {revision}
    }
    check(data.op==='finish'&&saved)
    const x=clean(saved.form)
    validate(x)
    check(!company||company.name===x.organisationName)
    const [terms,privacy,shows]=await Promise.all([get(db.doc('legalDocuments/terms')),get(db.doc('legalDocuments/privacy')),tx.get(owned)])
    check(data.consent===true&&terms?.version&&privacy?.version&&data.terms===terms.version&&data.privacy===privacy.version,'Review the current terms and privacy policy.')
    const selected=shows.docs.find(s=>s.id===x.existing)
    if(x.existing)check(selected&&selected.data().organiserUid===uid,'This exhibition is no longer available.')
    else check(!shows.docs.some(s=>s.data().name.trim().toLowerCase()===x.name.toLowerCase()&&s.data().startDate===x.startDate),'This show already exists. Select the existing exhibition.')
    const ref=selected?.ref||db.collection('exhibitions').doc()
    const audit={termsVersion:data.terms,privacyVersion:data.privacy,termsAcceptedAt:stamp,privacyAcceptedAt:stamp,updatedAt:stamp}
    if(!profile)tx.create(user,{uid,displayName:x.displayName,role:'organiser',organisationName:x.organisationName,verificationStatus:'pending',createdAt:stamp,...audit})
    else tx.update(user,audit)
    tx.set(contact,{uid,email:auth.token.email,phone:x.phone,country:x.country,website:x.website,updatedAt:stamp},{merge:true})
    if(!company)tx.create(org,{id:org.id,name:x.organisationName,type:'organiser',ownerUid:uid,country:x.country,website:x.website,verified:false,createdAt:stamp,updatedAt:stamp})
    const pick=keys=>Object.fromEntries(keys.map(k=>[k,x[k]]))
    tx.set(org.collection('private').doc('setup'),pick(['position','relationship','photo','logo','about','address','registration']))
    if(!selected)tx.create(ref,{...pick(eventFields),id:ref.id,organiserUid:uid,organiserName:x.organisationName,country:x.location,
      expectedExhibitors:Number(x.exhibitors),primaryColor:x.color,welcomeMessage:x.welcome,status:'Draft',partnershipVerified:false,createdAt:stamp,updatedAt:stamp})
    if(selected&&selected.data().expectedExhibitors===0&&x.exhibitors&&selected.data().status==='Draft')
      tx.update(ref,{expectedExhibitors:Number(x.exhibitors),updatedAt:stamp})
    tx.set(ref.collection('private').doc('plan'),pick(['visitors','countries','halls','format','installation','opening','closing','dismantling','exhibitorDeadline','contractorDeadline',
      'mark','cover','color','welcome','subject','contacts','access','invitation','services','participation','accreditation','audiences','announcement']))
    tx.delete(draft);tx.delete(root)
    return {id:ref.id,status:selected?.data().status||'Draft'}
  })
})
