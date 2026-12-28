import {defineSecret,defineString} from 'firebase-functions/params'
import {deliverDecision} from './staff-mail.mjs'
import {staffService,requireSession} from './staff.mjs'
import {partnerService} from './partner.mjs'
import {organiserService} from './organiser.mjs'
import {exhibitorService} from './exhibitor.mjs'
import {salesService,expireSales} from './sales.mjs'
import {visitorService,notifyVisitorActivity} from './visitor.mjs'
import {randomUUID} from 'node:crypto'
import {getAuth} from 'firebase-admin/auth'
import {onDocumentCreated} from 'firebase-functions/v2/firestore'
import {initializeApp} from 'firebase-admin/app'
import {FieldValue,getFirestore} from 'firebase-admin/firestore'
import {onCall,HttpsError} from 'firebase-functions/v2/https'
import {onSchedule} from 'firebase-functions/v2/scheduler'
import {active,canHandle,canRead,closed,prioritize,route,targets,weights} from './policy.mjs'
import {normalizeTenant,tenantId,tenantPrefix} from './branding.mjs'

initializeApp()
const database='ai-studio-kaptdesignsystem-f057036c-ff17-4f30-9637-b44b58a18c61'
export const db=getFirestore(database)
export const staffAccess=staffService(db)
const staffKey=defineSecret('KAPT_STAFF_RESEND_KEY')
const staffFrom=defineString('KAPT_STAFF_FROM',{default:''})
const preview=process.env.GCLOUD_PROJECT==='demo-kapt-local'||!!process.env.FIRESTORE_EMULATOR_HOST
export const staffDecisionEmail=onDocumentCreated({
 database,document:'careMail/{id}',retry:true,secrets:preview?[]:[staffKey]
},event=>{
 if(preview||!event.data?.data()?.staffDecision)return
 return deliverDecision(event.data.ref,staffKey.value(),staffFrom.value())
})
export const partnerSetup=partnerService(db)
export const organiserSetup=organiserService(db)
export const exhibitorSetup=exhibitorService(db)
export const visitorMeeting=visitorService(db)
export const visitorLeadCreated=onDocumentCreated({database,document:'workspaces/{workspace}/leads/{id}'},
  event=>notifyVisitorActivity(db,event,false))
export const visitorAppointmentCreated=onDocumentCreated({database,document:'appointments/{id}'},
  event=>notifyVisitorActivity(db,event,true))
export const directSales=salesService(db)
export const salesExpiry=onSchedule('every 5 minutes',()=>expireSales(db))
const col=name=>db.collection('care'+name)
const check=(ok,message='Access denied')=>{if(!ok)throw new HttpsError('failed-precondition',message)}
const str=(s,max=120)=>{check(typeof s==='string'&&s.trim()&&s.length<=max,'Check the required fields and length');return s.trim()}
const id=s=>{check(typeof s==='string'&&/^[a-zA-Z0-9_.-]{1,150}$/.test(s),'Invalid reference');return s}
const list=a=>[...new Set(str(a,1200).split(',').map(s=>s.trim()).filter(Boolean))]
const either=(x,values)=>{check(values.includes(x),'Invalid selection');return x}
const docs=s=>s.docs.map(d=>d.data())
const ticketRef=key=>col('Tickets').doc(id(key))
const member=key=>col('Staff').doc(id(key))
const config=col('Config').doc('policy')
const common=['Account access','Technical','KAPT billing','Company profile','Notifications','Privacy and security','Other KAPT software issue']
const categories={
  exhibitor:[...common,'Appointments','Visitor QR','Lead collection','Registration','Lead exports','Post-event reports','Exclusives app'],
  organiser:[...common,'Event settings','Exhibitor onboarding','Bulk invitations','Exhibitor accounts','Exhibition analytics','Visitor statistics','Workspace access','Data exports','Post-event reports'],
  partner:[...common,'Verification','Portfolio editor','Service listing editor','KAPT messages','Quotation tools','Order dashboard','Workspace access','Commission reports']
}
const settings={weights,targets,categories,departments:['KAPT Support','Technical Support','Accounts','KAPT Billing','Data and reporting','Security']}
const trimTicket=({past,internal,replyToken,mailbox,description,resolution,...t})=>t
const publicMember=({uid,name,department,presence,seen,capacity,state,role})=>({uid,name,department,presence,seen,capacity,state,role})
const audit=(tx,uid,action,target,details={})=>tx.create(col('Audit').doc(),{uid,action,target,at:Date.now(),...details})
function signal(tx,key) {
  if(key)tx.set(col('Signals').doc(key),{at:Date.now()})
}
const server=Symbol('scheduler')
export async function execute(auth,d) {
  const system=auth===server
  check(system||auth?.token?.email_verified===true,'Sign in with a verified email')
  const uid=system?'scheduler':id(auth.uid)
  const email=system?'':str(auth.token.email,254).toLowerCase()
  const op=system?'tick':str(d.op)
  check(system||op!=='tick')
  return db.runTransaction(async tx=>{
    const now=Date.now()
    const get=async ref=>(await tx.get(ref)).data()
    const read=async q=>docs(await tx.get(q))
    const staff=await get(member(uid))
    const admin=!system && (email==='bensonporice@gmail.com'||!!await get(db.collection('admins').doc(uid)))
    const customer=d.customer===true
    const policy={...settings,...await get(config)}
    const tenant=normalizeTenant(await get(db.doc('tenants/'+tenantId())))
    const me=customer?null:admin?{admin:true,uid,name:tenant.name+' support'}:active(staff)&&staff.email===email?staff:null
    const manager=me?.admin||me?.role==='Manager'
    const owner=t=>customer && t.owner===uid
    const allowed=t=>owner(t)||canRead(me,t)
    for(const role of Object.keys(categories)){
      const scoped=policy.categories[role]?.filter(c=>categories[role].includes(c))
      policy.categories[role]=scoped?.length?scoped:categories[role]
    }
    const tickets=col('Tickets')
    const requestKey=()=>col('Requests').doc(uid+'_'+id(d.key))
    if(op==='activate'){
      const invite=await get(col('Invites').doc(email))
      check(invite && invite.state==='Invited' && invite.expires>now && !staff && !admin,'No valid invitation for this verified account.')
      tx.create(member(uid),{...invite,uid,state:'Active',presence:'Offline',seen:0})
      tx.delete(col('Invites').doc(email))
      audit(tx,uid,op,invite.employeeId)
      signal(tx,'operations')
      return {activated:true}
    }
    check(system||me||customer,'A Customer Care account is required.')
    if(op==='heartbeat'){
      check(me&&!admin)
      if(now-me.seen>30000 && me.presence!=='Offline'){
        tx.update(member(uid),{seen:now})
        if(now-me.seen>=120000)signal(tx,'operations')
      }
      return {ok:true}
    }
    if(op==='list'){
      const profile=customer?await get(db.collection('users').doc(uid)):null
      const q=customer?tickets.where('owner','==',uid):manager?tickets:tickets.where('agent','==',uid)
      const all=(await read(q)).filter(allowed).sort((a,b)=>b.updated-a.updated)
      const team=me?await read(col('Staff')):[]
      const resources=await read(col('Resources'))
      const queue=me&&!manager?(await read(tickets.where('agent','==',''))).filter(t=>t.open&&canHandle(me,t))
        .map(({id,eventName,priority,category,replyDue})=>({id,eventName,priority,category,replyDue})):[]
      const exhibitions=[]
      if(me && d.exhibitions){
        const snapshot=await tx.get(db.collection('exhibitions'))
        for(const doc of snapshot.docs){
          if(!me.admin&&!me.allEvents&&!me.events.includes(doc.id))continue
          const e=doc.data()
          const fields=['name','organiserName','city','country','venue','startDate','endDate','timeZone','expectedExhibitors']
          exhibitions.push({id:doc.id,...Object.fromEntries(fields.map(k=>[k,e[k]??''])),staff:team.filter(a=>active(a)&&(a.allEvents||a.events.includes(doc.id))).map(a=>a.name)})
        }
      }
      const permitted=resources.filter(r=>r.kind==='Article'&&r.published||me && (r.kind!=='Incident'||me.admin||me.allEvents||me.events.includes(r.eventId)))
      return {me:me||null,queue,exhibitions,catalog:me?.admin?categories:null,categories:customer?policy.categories[profile?.role]||common:[...new Set(Object.values(policy.categories).flat())],policy:me?policy:null,tickets:all.map(trimTicket),
        team:team.map(a=>me.admin?a:publicMember(a)),
        invites:me?.admin?await read(col('Invites')):[],
        audit:me?.admin && d.logs?await read(col('Audit').orderBy('at','desc').limit(100)):[],
        resources:permitted,alerts:await read(col('Signals').doc(uid).collection('alerts').orderBy('at','desc').limit(30))}
    }
    if(op==='history'){
      const ref=ticketRef(d.id),t=await get(ref)
      check(t && allowed(t))
      let query=ref.collection('messages').orderBy('seq','desc')
      if(d.before)query=query.startAfter(Number(d.before))
      return {messages:(await read(query.limit(40))).reverse(),notes:me?await read(ref.collection('notes').orderBy('at','desc').limit(40)):[]}
    }
    if(!system){
      const existing=await get(requestKey())
      if(existing)return existing
    }
    const result={ok:true}
    const finish=()=>{
      if(!system){
        tx.create(requestKey(),result)
        audit(tx,uid,op,result.id||d.id||uid)
      }
      signal(tx,'operations')
      return result
    }
    if(op==='settings'){
      check(me?.admin)
      check(Array.isArray(d.weights)&&d.weights.length===5&&d.weights.every(n=>Number.isFinite(n)&&n>=0)&&d.weights.reduce((s,x)=>s+x,0)===100,'Weights must total 100%')
      for(const name of Object.keys(targets)){
        const pair=d.targets[name]
        check(pair?.length===2&&pair.every(n=>Number.isInteger(n)&&n>0&&n<=43200)&&pair[1]>=pair[0],'Check response and resolution minutes')
      }
      const next={...policy.categories}
      for(const role of Object.keys(categories))if(d[role]!==undefined){
        next[role]=list(d[role])
        check(next[role].every(c=>categories[role].includes(c)),`Choose ${tenant.name} software categories only.`)
      }
      const departments=d.departments?list(d.departments):policy.departments
      check(departments.length && Object.values(next).every(values=>values.length&&values.every(v=>v.length<=80)),'Keep at least one category and department')
      tx.set(config,{weights:d.weights,targets:d.targets,departments,categories:next})
      return finish()
    }
    if(op==='resource'){
      check(me && (me.admin || (d.kind==='Incident'?manager:me.knowledge)))
      const ref=d.id?col('Resources').doc(id(d.id)):col('Resources').doc()
      if(d.id){
        const prior=await get(ref)
        check(prior?.kind===d.kind && (prior.kind!=='Incident'||prior.eventId===d.eventId))
      }
      const kind=either(d.kind,['Article','Reply','Incident'])
      const eventId=kind==='Incident'?id(d.eventId):''
      if(eventId)check((me.admin||me.allEvents||me.events.includes(eventId)) && await get(db.collection('exhibitions').doc(eventId)))
      result.id=ref.id
      if(kind==='Incident'&&d.update){
        const linked=await read(tickets.where('incident','==',ref.id))
        const recipients=linked.filter(t=>t.open)
        check(recipients.length<=75 && recipients.every(allowed),'Check linked ticket permissions or notify individually')
        for(const t of recipients){
          const ticket=ticketRef(t.id)
          const body=str(d.update,2000)
          tx.create(ticket.collection('messages').doc(),{seq:t.seq+1,at:now,author:me.name,staff:true,body})
          tx.update(ticket,{seq:t.seq+1,updated:now})
          tx.create(col('Signals').doc(t.owner).collection('alerts').doc(),{ticket:t.id,label:'Incident update',at:now})
          signal(tx,t.owner)
          signal(tx,t.agent)
          audit(tx,uid,'incident update',t.id)
        }
      }
      tx.set(ref,{id:ref.id,kind,title:str(d.title),body:str(d.body,4000),published:kind==='Article'&&!!d.published,eventId,at:now})
      return finish()
    }
    if(op==='cancelInvite'){
      check(me?.admin)
      const ref=col('Invites').doc(str(d.email,254))
      const invite=await get(ref)
      check(invite?.employeeId===d.id)
      tx.delete(ref)
      return finish()
    }
    if(op==='invite'||op==='edit'){
      check(me?.admin)
      const address=str(d.email,254).toLowerCase()
      check(/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(address),'Invalid work email')
      const zone=str(d.zone)
      try{new Intl.DateTimeFormat('en',{timeZone:zone})}catch{check(false,'Invalid time zone')}
      check(Number.isInteger(d.capacity)&&d.capacity>0&&d.capacity<=1000,'Invalid capacity')
      for(const v of [d.start,d.end])check(/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'Invalid hours')
      const days=d.days?list(d.days).map(v=>either(v,['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])):undefined
      const profile={days:days||['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],name:str(d.name),email:address,role:either(d.role,['Manager','Agent']),department:either(d.department,policy.departments),
        phone:String(d.phone||'').slice(0,40),country:String(d.country||'').slice(0,80),zone,start:d.start,end:d.end,
        categories:list(d.categories),languages:list(d.languages),events:d.events?list(d.events):[],allEvents:!!d.allEvents,
        capacity:d.capacity,critical:!!d.critical,finance:!!d.finance,transfer:!!d.transfer,knowledge:!!d.knowledge}
      check(profile.categories.every(c=>c==='*'||Object.values(categories).flat().includes(c)),`Choose a ${tenant.name} software category.`)
      if(op==='edit'){
        const a=await get(member(d.id))
        check(a?.email===address)
        tx.update(member(d.id),profile)
        signal(tx,d.id)
      }else{
        check(!(await read(col('Staff').where('email','==',address))).length,'Employee already registered')
        const ref=col('Invites').doc(address)
        const prior=await get(ref)
        const count=col('Config').doc('employees')
        const n=((await get(count))?.n||0)+1
        if(!prior)tx.set(count,{n})
        result.id=prior?.employeeId||tenantPrefix(tenant)+'-CC-'+String(n).padStart(4,'0')
        tx.set(ref,{...profile,employeeId:result.id,state:'Invited',expires:now+604800000})
        const origin=process.env.CARE_ORIGIN
        if(origin){
          tx.create(col('Mail').doc(),{to:[address],message:{subject:'Activate '+tenant.name+' Customer Care',text:'Sign in with your verified work email within seven days at '+origin+'/#care/activate'}})
        }
        result.mailQueued=!!origin
      }
      return finish()
    }

    const team=await read(col('Staff'))
    const open=await read(tickets.where('open','==',true))
    const old=new Map(open.map(t=>[t.id,{...t}]))
    const originalTeam=new Map(team.map(a=>[a.uid,JSON.stringify(a)]))
    const dirty=new Set()
    let force, current, message, note, reason
    if(op==='presence'){
      check(me&&!admin)
      const a=team.find(a=>a.uid===uid)
      a.presence=either(d.value,['Available','Busy','On break','Away','Offline'])
      a.seen=now
    }else if(op==='state'){
      check(me?.admin)
      const a=team.find(a=>a.uid===d.id)
      check(a)
      a.state=either(d.value,['Active','Suspended','Deactivated'])
      a.presence='Offline'
    }else if(op==='create'){
      check(customer)
      const user=await get(db.collection('users').doc(uid))
      check(['exhibitor','organiser','partner'].includes(user?.role))
      const counter=col('Config').doc('tickets')
      const n=((await get(counter))?.n||0)+1
      const key=tenantPrefix(tenant)+'-'+new Date(now).getUTCFullYear()+'-'+String(n).padStart(6,'0')
      const category=either(d.category,policy.categories[user.role])
      let eventId='',event,workspace
      if(d.workspaceId){
        workspace=await get(db.collection('workspaces').doc(id(d.workspaceId)))
        check(workspace?.ownerUid===uid)
        eventId=workspace.exhibitionId
      }else if(d.eventId)eventId=id(d.eventId)
      if(eventId){
        event=await get(db.collection('exhibitions').doc(id(eventId)))
        check(event && (workspace||event.organiserUid===uid))
      }
      const rate=col('Limits').doc(uid)
      const times=((await get(rate))?.times||[]).filter(t=>now-t<60000)
      check(times.length<5,'Please wait before submitting more requests.')
      const severity=either(d.severity,[5,10,20,30,40]),impact=either(d.impact,[5,10,15,20])
      message=str(d.body,4000)
      const duplicate=open.find(t=>t.owner===uid&&t.eventId===eventId&&t.subject===d.subject?.trim()&&t.description===message&&now-t.created<120000)
      if(duplicate){result.id=duplicate.id;return finish()}
      current={id:key,owner:uid,mailbox:email,replyToken:randomUUID(),customer:user.displayName||email,company:user.organisationName||workspace?.companyName||'',role:user.role,
        eventId,eventName:event?.name||'',opens:Date.parse(event?.startDate)||0,ends:(Date.parse(event?.endDate)||0)+86400000,
        workspaceId:d.workspaceId||'',page:String(d.page||'').slice(0,120),
        reference:String(d.reference||'').slice(0,160),subject:str(d.subject,140),description:message,
        category,financial:/billing|refund|commission|settlement|payment|invoice|finance/i.test(category),language:String(d.language||'').trim().slice(0,50),severity,impact,
        status:'New',agent:'',created:now,seq:0,open:true,escalated:false}
      open.push(current)
      tx.set(counter,{n})
      tx.set(rate,{times:[...times,now]})
    }else if(!system){
      current=open.find(t=>t.id===d.id)
      if(!current){
        current=await get(ticketRef(d.id))
        check(current)
        old.set(current.id,{...current})
        open.push(current)
      }
      const t=current
      check(allowed(t))
      if(op==='reply'||op==='note'){
        const limiter=col('MessageLimits').doc(uid)
        const recent=((await get(limiter))?.times||[]).filter(time=>now-time<60000)
        check(recent.length<30,'Please wait before posting another message.')
        tx.set(limiter,{times:[...recent,now]})
      }
      if(op==='rate'){
        check(owner(t)&&closed(t)&&!t.rating)
        t.rating=either(d.rating,[1,2,3,4,5])
        t.feedback=String(d.feedback||'').slice(0,1000)
        t.status='Closed'
      }else if(op==='reopen'){
        check(owner(t)&&closed(t))
        message=str(d.body,4000)
        t.status='Reopened'
        t.agent=''
        t.resolved=null
        t.reopens=(t.reopens||0)+1
      }else{
        check(!closed(t),'Ticket already resolved')
        if(op==='reply'){
          message=str(d.body,4000)
          if(me)t.responded??=now
          t.status=me?'Waiting for customer':t.agent?'In progress':'New'
        }else{
          check(me)
          if(op==='note')note=str(d.body,4000)
          else if(op==='transfer'){
            check(manager||me.transfer)
            reason=str(d.reason,500)
            force=id(d.to)
          }else if(op==='escalate'){
            t.escalated=true
            reason=str(d.reason,500)
          }else if(op==='incident'){
            check(manager)
            const incident=await get(col('Resources').doc(id(d.incident)))
            check(incident?.kind==='Incident' && incident.eventId===t.eventId)
            t.incident=incident.id
          }else if(op==='status'){
            t.status=either(d.value,['In progress','Waiting for internal assistance','Waiting for customer','Resolved'])
            if(t.status==='Resolved'){
              message=str(d.body,4000)
              t.responded??=now
              t.resolved=now
              t.resolution=message
            }
          }else check(false)
        }
      }
      t.open=!closed(t)
    }
    if(current){
      result.id=current.id
      dirty.add(current.id)
      const ref=ticketRef(current.id)
      if(message){
        current.seq++
        tx.create(ref.collection('messages').doc(),{seq:current.seq,at:now,author:me?.name||current.customer,staff:!!me,body:message})
      }
      if(note)tx.create(ref.collection('notes').doc(),{uid,author:me.name,body:note,at:now})
    }
    const alert=(who,t,label,staff=false)=>{
      if(!who)return
      const alerts=col('Signals').doc(who).collection('alerts')
      const ref=alerts.doc()
      const notificationId='care-'+ref.id
      tx.create(ref,{ticket:t.id,label,at:now,...(staff?{notificationId}:{})})
      // Reuse the already-authorised individual audience. Never copy ticket text.
      if(staff){
        const urgent=!closed(t)&&(t.escalated||t.threshold>=90)
        tx.create(db.collection('notificationEvents').doc(notificationId),{
          id:notificationId,eventKey:notificationId,eventType:'care_ticket_update',
          recipientUids:[who],role:'care',category:'support',priority:urgent?'urgent':'informational',
          title:label,description:'Ticket '+t.id,entityType:'supportTicket',entityId:t.id,
          ...(t.eventId?{exhibitionId:t.eventId}:{}),
          senderUid:'kapt',senderName:tenant.name+' Customer Care',actionStatus:'none',
          destination:{role:'care',route:'care/notifications',tab:'notifications',entityId:t.id},
          createdAt:FieldValue.serverTimestamp()
        })
      }
      signal(tx,who)
    }
    for(const t of open)if(!closed(t))prioritize(t,now,policy.targets)
    open.sort((a,b)=>b.score-a.score||a.created-b.created)
    for(const t of open){
      const prior=old.get(t.id)
      if(!closed(t)){
        try{route(t,team,open,now,policy.weights,t===current?force:undefined)}
        catch(error){if(force)check(false,'Employee unavailable or outside permitted scope');throw error}
      }
      if(!dirty.has(t.id)&&prior?.agent===t.agent&&prior?.priority===t.priority&&prior?.threshold===t.threshold)continue
      const ref=ticketRef(t.id)
      t.updated=now
      tx.set(ref,t)
      const change={from:prior?.agent||'',to:t.agent,status:t.status,priority:t.priority,threshold:t.threshold,reason:t===current?reason||'':''}
      audit(tx,uid,'ticket',t.id,change)
      if((!t.agent || !prior?.agent)&&op!=='note')signal(tx,'queue')
      if(prior?.agent!==t.agent)signal(tx,prior?.agent)
      if(!(op==='note' && t===current))signal(tx,t.owner)
      if(t.agent && (t.agent!==uid || prior?.agent!==t.agent || prior?.threshold!==t.threshold || prior?.escalated!==t.escalated))alert(t.agent,t,t.threshold>=100?'Overdue':t.status,true)
      if(t===current && (op==='create'||op==='reopen'||op==='status'||me&&message)){
        alert(t.owner,t,t.status==='Resolved'?'Resolved · Rate your support':t.status)
        const address=process.env.CARE_MAILBOX
        if(address && t.mailbox && t.replyToken){
          const [name,domain]=address.split('@')
          const replyTo=name+'+'+t.replyToken+'@'+domain
          const text=me&&message?message:'Your ticket is '+t.status.toLowerCase()+'.'
          tx.create(col('Mail').doc(),{to:[t.mailbox],replyTo,from:(me?.name.split(' ')[0].replace(/[^a-zA-Z-]/g,'')||'Support')+' at '+tenant.name+' Customer Care <'+address+'>',
            message:{subject:tenant.name+' Customer Care · '+t.id,text:text+'\n\n'+(process.env.CARE_ORIGIN||'')+' · '+t.id}})
        }
      }
      if((t.escalated||t.threshold>=90||!t.agent)&&!closed(t)){
        for(const a of team)if(a.role==='Manager'&&canHandle(a,t)&&a.uid!==t.agent)alert(a.uid,t,t.priority+' · '+t.status,true)
      }
    }
    for(const a of team)if(JSON.stringify(a)!==originalTeam.get(a.uid)){
      tx.set(member(a.uid),a)
      signal(tx,a.uid)
    }
    if(system&&!dirty.size&&!open.some(t=>old.get(t.id)?.updated!==t.updated))return result
    return finish()
  })
}
export const customerCare=onCall({maxInstances:10},async request=>{
  if(request.auth?.token.email_verified&&request.data?.customer!==true&&request.data?.op!=='activate')
    await requireSession(db,request.auth,'care')
  return execute(request.auth,request.data)
})
export const careClock=onSchedule('every 1 minutes',()=>execute(server,{}))

// Only a trusted mailbox adapter may write here after authenticating the provider.
export async function ingestMail(mail,lookup=uid=>getAuth().getUser(uid)){
  const address=process.env.CARE_MAILBOX
  check(address && mail.authenticated===true && mail.automatic===false && mail.bulk===false)
  const sender=str(mail.from,254).toLowerCase()
  check(sender!==address.toLowerCase())
  const [alias,domain]=address.split('@')
  const token=id(mail.token)
  check(mail.to===alias+'+'+token+'@'+domain)
  const matches=await col('Tickets').where('replyToken','==',token).limit(2).get()
  check(matches.size===1)
  const t=matches.docs[0].data()
  const account=await lookup(t.owner)
  check(!account.disabled && account.emailVerified && account.email?.toLowerCase()===sender && t.mailbox===sender)
  return execute({uid:t.owner,token:{email:sender,email_verified:true}},
    {customer:true,op:'reply',id:t.id,key:'mail-'+id(mail.deliveryId),body:str(mail.text,4000)})
}
export const careInbound=onDocumentCreated({database,document:'careInbound/{delivery}',retry:true},async event=>{
  const snap=event.data
  if(!snap)return
  try{
    await ingestMail(snap.data())
    await snap.ref.update({state:'Received'})
  }catch(err){
    if(!(err instanceof HttpsError))throw err
    await snap.ref.update({state:'Rejected'})
  }
})
