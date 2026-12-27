import { useEffect,useRef,useState } from 'react'
import { CalendarCheck,ArrowLeft } from 'lucide-react'
import { downloadAppointmentIcs, bookAppointment, saveVisitorSession, subscribePublicBookedSlotsForWorkspace, type BookedSlot, type VisitorSession, type VisitorBookedPass } from '../../firebase/phase4Service'
import { venueZone,slotInstant } from '../../utils/venueTime'
import { formatDate } from '../../utils/format'
import { Contact,blank } from './Contact'
import type {Context} from './Stand'
import { manage, updatePass } from './manage'

type Props=Context & {session:VisitorSession|null;remember:(value:VisitorSession)=>void;forget:()=>void;valid:()=>boolean;close?:()=>void}
export default function Booking({event,profile,session,remember,forget,valid,close}:Props){
  const [slots,load]=useState<BookedSlot[]>()
  const [retry,again]=useState(0)
  const [error,warn]=useState('')
  const [step,go]=useState<'date'|'time'|'details'|'review'|'done'|'cancel'>('date')
  const [date,day]=useState('')
  const [time,pick]=useState('')
  const [details,set]=useState(session?{fullName:session.fullName,email:session.email,company:session.company,phone:'',jobTitle:''}:blank)
  const [rep,assign]=useState(profile.representatives[0]||'Stand Lead')
  const [busy,wait]=useState(false)
  const [selected,select]=useState<VisitorBookedPass>()
  const [consent,allow]=useState(false)
  const [notice,show]=useState('')
  const heading=useRef<HTMLHeadingElement>(null)
  const zone=venueZone(event)
  const passes=(session?.bookedPasses||[]).filter(p=>p.workspaceId===profile.workspaceId)
  useEffect(()=>subscribePublicBookedSlotsForWorkspace({workspaceId:profile.workspaceId,onData:load,onError:()=>{load(undefined);warn('Could not check availability.')}}),[profile.workspaceId,retry])
  useEffect(()=>{heading.current?.focus();allow(false)},[step])
  function available(d:string){
    const taken=slots?.filter(s=>s.slotDate===d)??[]
    if(!slots||taken.length>=profile.maxDailyBookings||d<event.startDate||d>event.endDate)return []
    return profile.timeSlots.filter(t=>!taken.some(s=>s.slotTime===t)&&(slotInstant(d,t,zone)?.getTime()||0)>Date.now()+profile.bufferMinutes*60000)
  }
  function reset(){select(undefined);go('date');warn('');day('');pick('')}
  async function confirm(){
    if(busy||!valid()||step!=='cancel'&&!consent)return
    if(step!=='cancel'&&!available(date).includes(time)){warn('This time is unavailable. Please choose another.');go('time');return}
    wait(true);warn('')
    try{
      if(selected){
        const changed=await manage(selected,step==='cancel'?null:{date,time,zone})
        const updated=updatePass(event.id,selected.id,changed)
        if(updated)remember(updated)
        show(changed?'Meeting rescheduled':'Meeting cancelled')
      }else{
        const secret=crypto.randomUUID()
        const apt=await bookAppointment({profile,timeZone:zone,slotDate:date,slotTime:time,assignedRep:rep,visitorName:details.fullName,
          visitorEmail:details.email,visitorCompany:details.company,source:'public_link',managementKey:secret,
          isNewVisitorForStand:!session?.sharedWorkspaceIds.includes(profile.workspaceId)})
        const pass:VisitorBookedPass={id:apt.id,passCode:apt.passCode,companyName:apt.companyName,standNumber:apt.standNumber,
          workspaceId:profile.workspaceId,slotDate:date,slotTime:time,durationMinutes:apt.durationMinutes,assignedRep:rep,
          timeZone:zone,startsAt:apt.startsAt,visitorCompany:details.company,visitorName:details.fullName,visitorEmail:details.email,
          meetingLocation:apt.meetingLocation,managementKey:secret}
        remember(saveVisitorSession({...details,exhibitionId:event.id,exhibitionEndDate:event.endDate,sharedWorkspaceId:profile.workspaceId,bookedPass:pass}))
        show('Meeting confirmed')
      }
      select(undefined);go('done')
    }catch{warn('We couldn’t confirm the change. Check your connection and availability, or contact the exhibitor.')}
    finally{wait(false)}
  }
  const back=()=>{warn('');if(step==='review')go(selected?'time':'details');else if(step==='details')go('time');else if(step==='time')go('date');else if(selected)reset();else close?.()}
  const dates=profile.availableDates.filter(d=>available(d).length)
  return <>
    {(step!=='date'&&step!=='done'||selected||close)&&<button disabled={busy} onClick={back} className="v-link"><ArrowLeft/> Back</button>}
    <h1 ref={heading} tabIndex={-1}>{({date:selected?'Choose a new date.':'Book a meeting.',time:'Choose a time.',details:'Your details.',review:'Review your meeting.',cancel:'Cancel this meeting?',done:notice})[step]}</h1>
    {error&&<p role="alert">{error} <button onClick={()=>{warn('');again(n=>n+1)}}>Retry availability</button></p>}
    {(step==='date'&&!selected||step==='done')&&passes.map(pass=><article className="v-summary" key={pass.id}>
      <strong><CalendarCheck/> {pass.status||'Scheduled'} · {pass.passCode}</strong>
      <p>{formatDate(pass.slotDate)} · {pass.slotTime} {pass.timeZone}<br/>{pass.meetingLocation} · {pass.assignedRep}</p>
      <button className="v-link" onClick={()=>downloadAppointmentIcs({...pass,exhibitionId:event.id,exhibitionName:event.name,ownerUid:profile.ownerUid,
        organiserUid:profile.organiserUid,status:pass.status||'Scheduled',source:'public_link'},zone)}>Add to calendar</button>
      {pass.managementKey && <div className="v-controls">
        <button onClick={()=>{select(pass);go('date')}}>Reschedule</button>
        <button onClick={()=>{select(pass);go('cancel')}}>Cancel meeting</button>
      </div>}
    </article>)}
    {step==='date'&&<>
      <p>{profile.durationMinutes} minutes · {zone||'Time zone unavailable'}</p>
      {!slots&&!error?<p role="status">Checking dates…</p>:!dates.length?<p>No times are available right now.</p>:
        dates.map(d=><button className="v-alt" key={d} onClick={()=>{day(d);go('time')}}>{formatDate(d)}</button>)}
    </>}
    {step==='time'&&<>
      <p>{formatDate(date)} · {zone}</p>
      {!selected && profile.representatives.length>1&&<label>Meet with<select value={rep} onChange={e=>assign(e.target.value)}>{profile.representatives.map(r=><option key={r}>{r}</option>)}</select></label>}
      <div className="v-controls">{available(date).map(t=><button key={t} onClick={()=>{pick(t);go(selected?'review':'details')}}>{t}</button>)}</div>
      {!available(date).length&&<p>Choose another date for more times.</p>}
    </>}
    {step==='details'&&<Contact initial={details} booking busy={busy} session={session} company={profile.companyName} forget={forget} save={d=>{set(d);go('review')}}/>}
    {step==='review'&&<>
      <div className="v-summary"><strong>{formatDate(date)} · {time} {zone}</strong><p>{profile.meetingLocation} · {selected?.assignedRep||rep}</p>
        {!selected&&<p>{details.fullName} · {details.company}<br/>{details.email}</p>}
      </div>
      {profile.cancellationPolicy&&<p>{profile.cancellationPolicy}</p>}
      <label className="v-check"><input type="checkbox" checked={consent} onChange={e=>allow(e.target.checked)}/>
        <span>{selected?'I agree to move this meeting with ':'I agree to share my name, email, company and meeting details with '}{profile.companyName}.</span></label>
      <div className="v-bottom"><button className="v-primary" disabled={!consent||busy} onClick={confirm}>{busy?'Saving…':selected?'Confirm new time':'Confirm meeting'}</button></div>
    </>}
    {step==='cancel'&&selected&&<><p>{formatDate(selected.slotDate)} · {selected.slotTime} · {selected.meetingLocation}</p><button className="v-primary" disabled={busy} onClick={confirm}>Confirm cancellation</button></>}
    {step==='done'&&<button className="v-alt" onClick={reset}>See available dates</button>}
  </>
}
