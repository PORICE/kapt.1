import { getFunctions,httpsCallable } from 'firebase/functions'
import { db } from '../../firebase/config'
import { getVisitorSession, type VisitorBookedPass } from '../../firebase/phase4Service'
import { bookingInstant } from '../../utils/venueTime'

export async function manage(pass:VisitorBookedPass, move:{date:string;time:string;zone:string}|null){
  const input={id:pass.id,key:pass.managementKey,original:pass.startsAt}
  const call=httpsCallable(getFunctions(db.app),'visitorMeeting')
  if(!move){await call({...input,action:'cancel'});return null}
  const {date,time,zone}=move
  const startsAt=bookingInstant(date,time,zone)
  await call({...input,action:'move',date,time,startsAt})
  return {...pass,status:'Rescheduled' as const,slotDate:date,slotTime:time,startsAt}
}
export function updatePass(id:string,passId:string,changed:VisitorBookedPass|null){
  const current=getVisitorSession(id)
  if(!current)return null
  const bookedPasses=(current.bookedPasses||[]).filter(p=>p.id!==passId)
  if(changed)bookedPasses.unshift(changed)
  const result={...current,bookedPasses}
  try{localStorage.setItem('kapt_visitor_session_'+id,JSON.stringify(result))}catch{ /* in-memory only */ }
  return result
}
