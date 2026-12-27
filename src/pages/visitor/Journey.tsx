import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { CalendarDays, Check } from 'lucide-react'
import { getVisitorSession, clearVisitorSession, saveVisitorSession } from '../../firebase/visitorSession'
import type {Context} from './Stand'
import { Contact, blank, type Details } from './Contact'
const Booking=lazy(()=>import('./Booking'))

export default function Journey({event,profile,book,directory}:Context & {book:boolean;directory:string}){
  const [session,remember]=useState(()=>getVisitorSession(event.id))
  const [booking,open]=useState(profile.bookingEnabled&&(book||!profile.qrEnabled))
  const [done,success]=useState(false)
  const [message,note]=useState('')
  const [busy,wait]=useState(false)
  const [version,reset]=useState(0)
  const [confirm,ask]=useState(false)
  const title=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{if(booking||done||version||confirm||session)title.current?.focus()},[booking,done,version,confirm])
  function clear(expired=false){
    clearVisitorSession(event.id)
    remember(null);reset(n=>n+1);success(false);ask(false)
    note(expired?'Your saved session expired. Enter your details again to continue.':'')
  }
  useEffect(()=>{
    if(!session)return
    const timer=setTimeout(()=>clear(true),Math.max(0,session.expiresAt-Date.now()))
    return ()=>clearTimeout(timer)
  },[session])
  function valid(){
    if(!session)return true
    if(session.expiresAt<=Date.now()){clear(true);return false}
    const current=getVisitorSession(event.id)
    if(current && (current.email!==session.email||current.fullName!==session.fullName||current.company!==session.company)){
      remember(current);reset(n=>n+1);note('Your saved details changed. Please check them again.');return false
    }
    return true
  }
  async function share(details:Details,purpose:string){
    if(busy||!profile.qrEnabled||!valid())return
    wait(true);note('')
    try{
      const {recordQrLeadCheckIn}=await import('../../firebase/phase4Service')
      await recordQrLeadCheckIn({...details,profile,interestCategory:purpose,
        isNewVisitorForStand:!session?.sharedWorkspaceIds.includes(profile.workspaceId)})
      remember(saveVisitorSession({...details,exhibitionId:event.id,exhibitionEndDate:event.endDate,sharedWorkspaceId:profile.workspaceId}))
      success(true)
    }catch{note('We couldn’t share your details. Check your connection and try again.')}
    finally{wait(false)}
  }
  const passes=session?.bookedPasses?.filter(p=>p.workspaceId===profile.workspaceId)||[]
  return <section className="v-card v-task">
    {message && <p role="alert">{message}</p>}
    {confirm?<><h1 ref={title} tabIndex={-1}>Use different details?</h1><p>This clears your saved details and passes for this exhibition on this device. Existing bookings will remain, but you’ll lose access to their controls.</p>
      <button className="v-primary" onClick={()=>clear()}>Clear saved details</button><button onClick={()=>ask(false)}>Keep my details</button></>:
    booking?<Suspense fallback={<p role="status">Opening calendar…</p>}><Booking key={version} event={event} profile={profile} session={session} remember={remember}
      valid={valid} forget={()=>ask(true)} close={profile.qrEnabled?()=>{open(false);note('')}:undefined}/></Suspense>:
    <>
      {done && <div className="v-success"><Check/></div>}
      <h1 ref={title} tabIndex={-1}>{done?'You’re connected.':session?'Welcome back, '+session.firstName+'.':'Let’s stay connected.'}</h1>
      {done?<p>Your information has been shared with <strong>{profile.companyName}</strong>.</p>:
        <Contact key={version} initial={session||blank} session={session} company={profile.companyName} booking={false} busy={busy} save={share} forget={()=>ask(true)}/>}
      {profile.bookingEnabled && <button disabled={busy} className={done?'v-primary':'v-alt'} onClick={()=>{open(true);note('')}}><CalendarDays/>{passes.length?'Manage meetings':'Book a meeting'}</button>}
      {done&&<><a className="v-alt" href={directory}>Keep exploring</a><button onClick={()=>ask(true)}>Use different details</button></>}
    </>}
  </section>
}
