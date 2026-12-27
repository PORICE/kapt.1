import {onCall,HttpsError} from 'firebase-functions/v2/https'
import {FieldValue} from 'firebase-admin/firestore'

const check=(ok,msg='Check the setup details and try again.')=>{if(!ok)throw new HttpsError('failed-precondition',msg)}
const id=value=>typeof value==='string'&&/^[\w-]{1,128}$/.test(value)
const publicStates=['Upcoming','Preparing','Live']
const limits={name:80,position:80,company:120,industry:80,country:80,phone:40,stand:32,hall:60,size:32,type:40,sides:8,
  welcome:160,description:400,invite:128,event:128,workspace:128,logo:90000,photo:90000}
function clean(data){
  const out={}
  for(const [key,max] of Object.entries(limits)){
    const value=data[key]??''
    check(typeof value==='string'&&value.length<=max)
    out[key]=value.trim()
  }
  for(const key of ['photo','logo'])check(!out[key]||/^data:image\/webp;base64,[a-zA-Z0-9+/=]+$/.test(out[key]))
  for(const key of ['goals','services','completed']){
    const values=data[key]||[]
    check(Array.isArray(values)&&values.length<=24&&values.every(x=>typeof x==='string'&&x.length<100))
    out[key]=values
  }
  for(const key of ['publish','booking'])out[key]=data[key]===true
  check(Array.isArray(data.team)&&data.team.length<=20)
  out.team=data.team.map(({name,email,role})=>{
    check(typeof name==='string'&&name.length<=80&&typeof email==='string'&&email.length<=120&&['Stand staff','Lead capture','Meetings'].includes(role))
    return {name:name.trim(),email:email.toLowerCase().trim(),role}
  })
  return out
}
const publicEvent=e=>({id:e.id,name:e.name,city:e.city||'',venue:e.venue||'',country:e.country||'',startDate:e.startDate,endDate:e.endDate,organiser:e.organiserName||''})
const locked=n=>n&&!/^(tbd|pending allocation|pending)$/i.test(n)?n:''
const matches=(space,e)=>space.organiserUid===e.organiserUid||
  (space.accessSource==='direct_request'&&space.organiserUid==='kapt-direct')
const expired=i=>i.expiresAt!=null&&!(Number(i.expiresAt?.toMillis?.()??i.expiresAt)>Date.now())
export const exhibitorService=db=>onCall(async({auth,data})=>{
  if(!auth?.token.email_verified||!auth.token.email)throw new HttpsError('unauthenticated','Verify your email first.')
  const uid=auth.uid,email=auth.token.email.toLowerCase()
  const user=db.doc('users/'+uid),org=db.doc('organisations/org-'+uid),contact=user.collection('private').doc('contact')
  const scope=data.scope||'default'
  check(id(scope))
  const base=db.doc('onboardingDrafts/'+uid)
  const draft=base.collection('exhibitor').doc(scope)
  const read=async ref=>(await ref.get()).data()
  if(data.op==='load'){
    const [profile,company,privateData,saved,events,invites,spaces,listings]=await Promise.all([
      read(user),read(org),read(contact),read(draft),
      db.collection('exhibitions').where('status','in',publicStates).get(),
      db.collection('invitations').where('contactEmail','==',email).get(),
      db.collection('workspaces').where('ownerUid','==',uid).get(),
      db.collection('serviceListings').where('active','==',true).get()
    ])
    check(!profile||profile.role==='exhibitor','Use your exhibitor account to continue.')
    const available=events.docs.map(d=>publicEvent(d.data()))
    const links=[]
    for(const snap of [...spaces.docs,...invites.docs]){
      const x=snap.data(),inv=snap.ref.parent.id==='invitations'
      if(inv?(x.status!=='sent'||expired(x)):x.licenceStatus!=='active')continue
      if(!id(x.exhibitionId))continue
      const e=await read(db.doc('exhibitions/'+x.exhibitionId))
      if(!e||(inv?e.organiserUid!==x.organiserUid:!matches(x,e)))continue
      const sale=!inv&&x.organiserUid==='kapt-direct'?await read(db.doc('salesClients/'+x.id)):null
      const known=sale?.ownerUid===uid?{industry:sale.industry||'',country:sale.country||'',phone:sale.phone||'',hall:sale.hall||''}:{}
      if(!available.some(item=>item.id===e.id))available.push(publicEvent(e))
      const completed=!inv&&!!(await read(snap.ref.collection('private').doc('setup')))
      const page=inv?null:await read(db.doc('bookingProfiles/'+x.id))
      links.push({completed,known,id:x.id,kind:inv?'invite':'workspace',event:e.id,company:x.companyName,name:x.contactName||'',stand:locked(x.standNumber),
        published:!!page?.qrEnabled,booking:!!page?.bookingEnabled,welcome:page?.tagline||''})
    }
    const prior=scope==='default'||saved?null:await read(base.collection('exhibitor').doc('default'))
    const carry=prior&&links.some(l=>l.id===scope&&l.event===prior.form.event)?prior.form:null
    return {carry,saved:saved||null,links,events:available,services:[...new Set(listings.docs.map(d=>d.data().category))],
      known:{name:profile?.displayName||auth.token.name||'',company:company?.name||profile?.organisationName||'',country:privateData?.country||company?.country||'',phone:privateData?.phone||''}}
  }
  const stamp=FieldValue.serverTimestamp()
  return db.runTransaction(async tx=>{
    const get=async ref=>(await tx.get(ref)).data()
    const record=await get(draft)
    check(data.revision===(record?.revision||0),'This draft changed elsewhere. Reload to see the latest version.')
    if(data.op==='save'){
      const revision=data.revision+1
      tx.set(draft,{form:clean(data.form),revision,updatedAt:stamp})
      return {revision}
    }
    check(data.op==='finish'&&record)
    const x=clean(record.form)
    check(x.name.length>=2&&x.company.length>=2&&x.position&&x.industry&&x.country&&id(x.event))
    const [profile,company,e,terms,privacy,existing]=await Promise.all([get(user),get(org),get(db.doc('exhibitions/'+x.event)),
      get(db.doc('legalDocuments/terms')),get(db.doc('legalDocuments/privacy')),tx.get(db.collection('workspaces').where('ownerUid','==',uid))])
    check(!profile||profile.role==='exhibitor')
    check(!company||company.ownerUid===uid)
    check(e&&e.id===x.event,'This exhibition is no longer available.')
    check(data.consent===true&&terms?.version&&terms.version===data.terms&&privacy?.version&&privacy.version===data.privacy,'Review the current terms and privacy policy.')
    const existingSpace=existing.docs.find(d=>d.data().exhibitionId===e.id)
    const wsId=x.workspace||('ws-'+e.id.slice(0,32)+'-'+uid.slice(0,24))
    check(id(wsId)&&(!x.invite||id(x.invite)))
    const ws=db.doc('workspaces/'+wsId),page=db.doc('bookingProfiles/'+wsId)
    const invitation=x.invite?db.doc('invitations/'+x.invite):null
    const [space,prior,inv]=await Promise.all([get(ws),get(page),invitation?get(invitation):null])
    if(x.workspace)check(!(await get(ws.collection('private').doc('setup'))),'Setup is complete. Open your workspace instead.')
    if(x.workspace)check(space?.ownerUid===uid&&space.exhibitionId===e.id&&space.licenceStatus==='active'&&matches(space,e),'Workspace access is unavailable.')
    else check(!existingSpace&&!space&&!prior,'You already have a workspace for this show. Open it from your dashboard.')
    if(invitation)check(!space&&inv?.status==='sent'&&inv.contactEmail.toLowerCase()===email&&inv.exhibitionId===e.id&&inv.organiserUid===e.organiserUid&&!expired(inv),'Invitation unavailable. Ask the organiser for a new link.')
    const pending=!inv&&!space
    check(!pending||publicStates.includes(e.status))
    const priorDraft=scope==='default'?null:await get(base.collection('exhibitor').doc('default'))
    const stand=locked(inv?.standNumber||space?.standNumber)||x.stand||'Pending allocation'
    const audit={termsVersion:terms.version,privacyVersion:privacy.version,termsAcceptedAt:stamp,privacyAcceptedAt:stamp,updatedAt:stamp}
    if(!profile)tx.create(user,{uid,displayName:x.name,organisationName:x.company,role:'exhibitor',verificationStatus:'verified',createdAt:stamp,...audit})
    else tx.update(user,audit)
    tx.set(contact,{uid,email,country:x.country,phone:x.phone,updatedAt:stamp},{merge:true})
    if(!company)tx.create(org,{id:org.id,name:x.company,type:'exhibitor',ownerUid:uid,country:x.country,verified:false,createdAt:stamp,updatedAt:stamp})
    const request=db.doc('exhibitionAccessRequests/'+wsId)
    if(pending){
      tx.set(request,{exhibitionId:e.id,organiserUid:e.organiserUid,ownerUid:uid,contactName:x.name,contactEmail:email,companyName:x.company,standNumber:stand,status:'pending',updatedAt:stamp})
      const eventKey='access-'+wsId
      tx.set(db.doc('notificationEvents/evt-'+eventKey),{
        id:'evt-'+eventKey,eventKey,entityId:wsId,entityType:'invitation',eventType:'exhibitor_access_requested',
        category:'system',priority:'action_required',actionStatus:'pending',title:'Exhibitor access requested',
        description:x.name+' ('+email+') requested an invitation for '+x.company+' at '+e.name+'.',
        recipientUids:[e.organiserUid],senderUid:uid,senderName:x.name,role:'organiser',exhibitionId:e.id,exhibitionName:e.name,
        destination:{role:'organiser',route:'organiser/invitations',tab:'invitations',entityId:wsId,exhibitionId:e.id},createdAt:stamp
      })
      return {pending:true}
    }
    if(invitation){
      tx.create(ws,{id:wsId,ownerUid:uid,organiserUid:e.organiserUid,companyName:x.company,standNumber:stand,licenceStatus:'active',
        exhibitionId:e.id,exhibitionName:e.name,accessSource:'organiser_invited',invitationId:invitation.id,readinessPercent:0,createdAt:stamp,updatedAt:stamp})
      tx.update(invitation,{status:'accepted',workspaceId:wsId,updatedAt:stamp})
      tx.delete(request)
    }else if(!locked(space.standNumber))tx.update(ws,{standNumber:stand,updatedAt:stamp})
    const common={id:wsId,workspaceId:wsId,exhibitionId:e.id,organiserUid:e.organiserUid,ownerUid:uid,companyName:x.company,standNumber:stand,updatedAt:stamp}
    if(!prior){
      const dates=[]
      for(let t=Date.parse(e.startDate);t<=Date.parse(e.endDate)&&dates.length<60;t+=86400000)dates.push(new Date(t).toISOString().slice(0,10))
      check(dates.length,'Ask the organiser to confirm exhibition dates.')
      tx.create(page,{...common,exhibitionName:e.name,tagline:x.welcome,meetingLocation:'Stand '+stand,durationMinutes:30,bufferMinutes:15,
        maxDailyBookings:12,availableDates:dates,timeSlots:['09:30','10:15','11:00','11:45','14:00','14:45','15:30','16:15'],representatives:[x.name],
        bookingEnabled:x.booking,qrEnabled:x.publish,createdAt:stamp})
      tx.create(db.doc('engagementStats/'+wsId),{...common,interactionsCount:0,uniqueVisitorsCount:0,appointmentsCount:0,qrScansCount:0})
    }else{
      check(prior.ownerUid===uid&&prior.exhibitionId===e.id)
      tx.update(page,{tagline:x.welcome,standNumber:stand,bookingEnabled:x.booking,qrEnabled:x.publish,updatedAt:stamp})
    }
    if(x.publish||x.booking)tx.set(db.doc('visitorPages/'+wsId),{logo:x.logo,description:x.description,updatedAt:stamp})
    else tx.delete(db.doc('visitorPages/'+wsId))
    const recipients=new Set()
    for(const member of x.team){
      check(data.inviteTeam===true&&member.name&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(member.email)&&member.email!==email&&
        !recipients.has(member.email)&&member.email.length<=120,'Check teammate names, email addresses and invitation confirmation.')
      recipients.add(member.email)
      const ref=ws.collection('teamMembers').doc()
      tx.create(ref,{id:ref.id,name:member.name,email:member.email,roleTitle:member.role,status:'invited',createdAt:stamp,updatedAt:stamp})
    }
    tx.set(ws.collection('private').doc('setup'),{...x,stand,completedAt:stamp})
    if(priorDraft?.form?.event===x.event)tx.delete(base.collection('exhibitor').doc('default'))
    tx.delete(base);tx.delete(draft)
    return {workspace:wsId}
  })
})
