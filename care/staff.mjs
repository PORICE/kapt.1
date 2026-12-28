import {defineSecret} from 'firebase-functions/params'
import {onCall,HttpsError} from 'firebase-functions/v2/https'
import {randomInt,randomUUID,scryptSync,timingSafeEqual} from 'node:crypto'
import {normalizeTenant,tenantId} from './branding.mjs'

const verifier=defineSecret('KAPT_OWNER_VERIFIER')
const roles=['admin','sales','care']
const local=()=>process.env.GCLOUD_PROJECT==='demo-kapt-local'&&process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8188'
const owner=email=>email===(local()?'admin@care.example.invalid':'bensonporice@gmail.com')
const requireAccess=(ok,msg='Staff access required.')=>{if(!ok)throw new HttpsError('permission-denied',msg)}
const digest=(code,id)=>scryptSync(code,id,32)
const key=(uid,role)=>uid+'_'+role
const sessionMatches=(session,auth)=>session&&session.authTime===auth.token.auth_time&&session.email===auth.token.email.toLowerCase()&&session.until>Date.now()

export async function requireSession(db,auth,role){
 requireAccess(auth?.token.email_verified&&auth.token.auth_time)
 const session=await db.doc('staffSessions/'+key(auth.uid,role)).get()
 requireAccess(sessionMatches(session.data(),auth),'Staff verification required.')
}

export function staffService(db){
 return onCall({maxInstances:5,secrets:[verifier]},async({auth,data})=>{
  requireAccess(auth?.token.email_verified&&auth.token.email&&Number.isInteger(auth.token.auth_time),'Sign in with your verified work account.')
  const email=auth.token.email.toLowerCase(),uid=auth.uid,role=data?.role,op=data?.op
  requireAccess(roles.includes(role)&&!email.includes('/')&&!uid.includes('/'))
  const isOwner=owner(email)
  const requests=db.collection('staffRequests')
  const session=db.doc('staffSessions/'+key(uid,role))
  const request=requests.doc(key(uid,role))
  const queue=db.collection('careMail')
  const audit=(tx,action,id)=>tx.create(db.collection('staffAccessAudit').doc(),{action,id,uid,at:Date.now()})
  return db.runTransaction(async tx=>{
   const now=Date.now()
   const read=async ref=>(await tx.get(ref)).data()
   const admin=isOwner||!!await read(db.doc('admins/'+uid))
   const tenant=normalizeTenant(await read(db.doc('tenants/'+tenantId())))
   const eligible=async()=>{
    if(admin)return true
    if(role==='sales')return (await read(db.collection('salesAgents').doc(email)))?.active===true
    if(role==='care'){
     const staff=await read(db.doc('careStaff/'+uid))
     return staff?.state==='Active'&&staff.email===email
    }
    return false
   }
   const current=await read(session)
   const valid=sessionMatches(current,auth)&&(!isOwner||current.method==='owner-pin'||(local()&&current.method==='local-preview'))
   if(['list','approve','deny'].includes(op)){
    requireAccess(role==='admin'&&isOwner&&valid)
    if(op==='list'){
     const pending=await tx.get(requests.where('state','==','pending'))
     return {items:pending.docs.map(d=>d.data()).filter(d=>d.expires>now&&!owner(d.email))
       .map(({id,email,role,created,uid})=>({id,email,role,created,uid}))}
    }
    requireAccess(roles.includes(data.targetRole)&&typeof data.uid==='string'&&!data.uid.includes('/'))
    const ref=requests.doc(key(data.uid,data.targetRole))
    const item=await read(ref)
    requireAccess(item&&item.id===data.id&&item.state==='pending'&&item.expires>now&&!owner(item.email),'This request is no longer pending.')
    if(op==='deny'){
     tx.update(ref,{state:'denied',decidedBy:uid})
     tx.create(queue.doc(item.id),{
      staffDecision:'denied',expires:now+3600000,to:[item.email],
      message:{subject:tenant.name+' sign-in request declined',text:'Your '+({sales:'Sales',care:'Customer Care',admin:'Super Admin'})[item.role]+' sign-in request was declined by the '+tenant.name+' owner. No access was granted. If you think this was a mistake, contact the owner before requesting access again.'}
     })
     audit(tx,'denied',item.id)
    }else return send(ref,item)
    return {ok:true}
   }
   if(op==='logout'){
    const sessions=await Promise.all(roles.map(async r=>{
     const ref=db.doc('staffSessions/'+key(uid,r))
     return {ref,data:await read(ref)}
    }))
    for(const s of sessions)if(sessionMatches(s.data,auth))tx.delete(s.ref)
    return {state:'idle'}
   }
   if(!await eligible()){
    if(role==='care'&&!admin){
     const invite=await read(db.collection('careInvites').doc(email))
     if(invite?.state==='Invited'&&invite.expires>now)return {state:'invited'}
    }
    return {state:'unauthorised'}
   }
   if(valid)return {state:'verified',until:current.until,owner:isOwner&&role==='admin'}
   // The owner never enters the staff approval or outbound mail path.
   // Share the attempt counter across roles and login sessions.
   if(isOwner){
    const limit=db.doc('staffOwnerAttempts/'+uid)
    const attempts=await read(limit)
    if(attempts?.blockedUntil>now)return {state:'ownerLocked',until:attempts.blockedUntil}
    if(op==='status')return {state:'ownerPin'}
    requireAccess(op==='verify'&&typeof data.code==='string'&&/^[0-9]{6}$/.test(data.code),'Enter the six-digit owner code.')
    const [salt,hash]=(verifier.value()||'').split(':')
    requireAccess(salt&&/^[a-f0-9]{64}$/.test(hash),'Owner sign-in is not configured.')
    if(!timingSafeEqual(digest(data.code,salt),Buffer.from(hash,'hex'))){
     const count=attempts?.blockedUntil?1:(attempts?.count||0)+1
     const blockedUntil=count>=5?now+15*60000:0
     tx.set(limit,{count,blockedUntil})
     audit(tx,blockedUntil?'owner-locked':'owner-incorrect',role)
     return blockedUntil?{state:'ownerLocked',until:blockedUntil}:{state:'ownerPin',incorrect:true}
    }
    const until=now+8*3600000
    tx.delete(limit)
    tx.set(session,{authTime:auth.token.auth_time,email,until,method:'owner-pin'})
    audit(tx,'owner-verified',role)
    return {state:'verified',until,owner:role==='admin'}
   }
   const previous=await read(request)
   const item=previous?.email===email&&previous.authTime===auth.token.auth_time?previous:null
   const state=!item?'idle':item.expires<=now?'expired':item.state
   function send(ref,r){
    const code=String(randomInt(10000000,100000000))
    const expires=Date.now()+10*60000
    tx.set(ref,{...r,state:'sent',expires,attempts:0,hash:digest(code,r.id).toString('hex'),approvedBy:uid})
    tx.create(queue.doc(r.id),{staffDecision:'approved',expires,to:[r.email],message:{subject:tenant.name+' staff sign-in code',text:'Your '+tenant.name+' '+r.role+' access code is '+code+'. It expires in 10 minutes. Never share this code. If you did not request it, contact '+tenant.name+'.'}})
    audit(tx,'approved',r.id)
    return {ok:true,code,expires}
   }
   if(op==='status'){
    if(state==='sent'){
      const mail=await read(queue.doc(item.id))
      if(mail?.delivery?.state==='ERROR')return {state:'deliveryFailed'}
    }
    return {state,owner:isOwner,expires:item?.expires??0}
   }
   if(op==='request'){
    requireAccess(!previous||now-previous.created>=60000,'Wait one minute before requesting another code.')
    const recent=previous?.recent?.filter(t=>now-t<3600000)||[]
    requireAccess(recent.length<5,'Too many requests. Try again later.')
    const r={uid,email,role,id:randomUUID(),authTime:auth.token.auth_time,created:now,expires:now+15*60000,state:'pending',recent:[...recent,now]}
    if(previous?.hash)tx.delete(queue.doc(previous.id))
    audit(tx,'requested',r.id)
    tx.set(request,r)
    return {state:'pending'}
   }
   requireAccess(op==='verify'&&state==='sent'&&typeof data.code==='string'&&/^[0-9]{8}$/.test(data.code),'Request a valid code first.')
   const attempts=item.attempts+1
   if(!timingSafeEqual(digest(data.code,item.id),Buffer.from(item.hash,'hex'))){
    const locked=attempts>=5
    tx.update(request,locked?{state:'locked',hash:null,attempts}:{attempts})
    if(locked)tx.delete(queue.doc(item.id))
    audit(tx,locked?'locked':'incorrect',item.id)
    return {state:locked?'locked':'sent',incorrect:true}
   }
   const until=Date.now()+8*3600000
   tx.set(session,{authTime:item.authTime,email,until})
   tx.update(request,{state:'used',hash:null})
   tx.delete(queue.doc(item.id))
   audit(tx,'verified',item.id)
   return {state:'verified',until,owner:isOwner&&role==='admin'}
  })
 })
}
