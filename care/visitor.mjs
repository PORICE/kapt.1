import {onCall,HttpsError} from 'firebase-functions/v2/https'
import {FieldValue} from 'firebase-admin/firestore'
import {readTenant} from './branding.mjs'

const requireValid=ok=>{if(!ok)throw new HttpsError('failed-precondition','Meeting unavailable')}
const slotKey=(date,time)=>date+'_'+time.replace(/[^0-9]/g,'')

// Only the persisted stand determines the recipient. Guests cannot write inbox events.
export async function notifyVisitorActivity(db,event,meeting){
  const record=event.data?.data()
  if(!record || record.source!==(meeting?'public_link':'Stand QR code'))return
  const workspace=meeting?record.workspaceId:event.params.workspace
  const profile=(await db.collection('bookingProfiles').doc(workspace).get()).data()
  if(!profile||profile.exhibitionId!==record.exhibitionId)return
  const entityId=event.params.id
  const entityType=meeting?'appointment':'lead'
  const eventKey=entityType+'-'+entityId
  const id='evt-'+eventKey
  const tenant=await readTenant(db)
  await db.collection('notificationEvents').doc(id).create({
    id,eventKey,entityId,entityType,eventType:meeting?'appointment_booked':'qr_lead_checked_in',
    category:meeting?'appointments':'leads',priority:meeting?'action_required':'informational',
    actionStatus:meeting?'pending':'none',title:meeting?'New stand meeting booked':'New QR stand check-in',
    description:meeting?'A visitor booked a meeting at '+record.slotTime+' on '+record.slotDate+'.':'A visitor shared details at stand '+profile.standNumber+'.',
    recipientUids:[profile.ownerUid],senderUid:'kapt',senderName:tenant.name,role:'exhibitor',
    exhibitionId:profile.exhibitionId,exhibitionName:profile.exhibitionName,
    destination:{role:'exhibitor',route:'exhibitor/leads',tab:'leads',entityId,exhibitionId:profile.exhibitionId},
    createdAt:FieldValue.serverTimestamp()
  }).catch(error=>{if(error.code!==6)throw error})
}
export const visitorService=db=>onCall(async({data})=>{
  requireValid(typeof data?.id==='string'&&/^apt-[\w-]{1,100}$/.test(data.id))
  const access=db.doc('visitorBookingAccess/'+data.id)
  const meeting=db.doc('appointments/'+data.id)
  return db.runTransaction(async tx=>{
    const token=(await tx.get(access)).data()
    requireValid(token && typeof data.key==='string' && data.key===token.key)
    const apt=(await tx.get(meeting)).data()
    requireValid(apt?.source==='public_link' && ['Scheduled','Rescheduled'].includes(apt.status) &&
      apt.startsAt===data.original && Date.parse(apt.startsAt)>Date.now() && apt.createdAt.isEqual(token.createdAt))
    const profile=db.doc('bookingProfiles/'+apt.workspaceId)
    const slots=profile.collection('bookedSlots')
    const old=slots.doc(slotKey(apt.slotDate,apt.slotTime))
    const lock=(await tx.get(old)).data()
    requireValid(lock?.status==='Booked' && lock.createdAt.isEqual(token.lockAt||token.createdAt))
    const now=FieldValue.serverTimestamp()
    if(data.action==='cancel'){
      tx.delete(old)
      tx.delete(access)
      tx.update(meeting,{status:'Cancelled',updatedAt:now})
      return {status:'Cancelled'}
    }
    const p=(await tx.get(profile)).data()
    const event=(await tx.get(db.doc('exhibitions/'+apt.exhibitionId))).data()
    const {date,time,startsAt}=data
    requireValid(data.action==='move'&&p?.bookingEnabled&&p.exhibitionId===apt.exhibitionId&&
      p.ownerUid===apt.ownerUid&&p.durationMinutes===apt.durationMinutes&&
      p.availableDates.includes(date)&&p.timeSlots.includes(time)&&date>=event.startDate&&date<=event.endDate&&
      typeof startsAt==='string'&&Date.parse(startsAt)>Date.now()+p.bufferMinutes*60000)
    const instant=new Date(startsAt)
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:apt.timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(instant).map(x=>[x.type,x.value]))
    requireValid(instant.toISOString()===startsAt && instant.getTime()%60000===0 &&
      date===[parts.year,parts.month,parts.day].join('-') && time.padStart(5,'0')===parts.hour+':'+parts.minute)
    const next=slots.doc(slotKey(date,time))
    const daily=await tx.get(slots.where('slotDate','==',date))
    requireValid(!daily.docs.some(d=>d.id===next.id) &&
      daily.docs.filter(d=>d.id!==old.id&&d.data().status==='Booked').length<p.maxDailyBookings)
    tx.create(next,{...lock,id:next.id,slotDate:date,slotTime:time,createdAt:now})
    tx.delete(old)
    tx.update(access,{lockAt:now})
    tx.update(meeting,{status:'Rescheduled',slotDate:date,slotTime:time,startsAt,updatedAt:now})
    return {status:'Rescheduled'}
  })
})
