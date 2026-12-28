import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowRight,Check,RotateCw} from 'lucide-react'
import {GlassSlideToConfirm} from '../../../vendor/liquid-glass/glass-slide-to-confirm'
import {finishEntry,type Checks,type readEntry} from './workspaceEntry'
import {getTenantProfile} from '../../tenant/tenantProfile'
import './reveal.css'

type Props={
 entry:NonNullable<ReturnType<typeof readEntry>>
 checks:Checks
 permissions:boolean
 profile:boolean
 navigation:boolean
 close:()=>void
}
export default function WorkspaceReveal({entry,checks,permissions,profile,navigation,close}:Props){
 const dialog=useRef<HTMLDialogElement>(null)
 const [welcome,open]=useState(false)
 const [timeout,expire]=useState(false)
 const steps=[
   [permissions,'Checking access'],[profile,'Opening your profile'],
   [checks.configuration,'Loading workspace settings'],[checks.context,'Preparing your '+(entry.role==='partner'?'business':'exhibition')],
   [navigation,'Setting up navigation'],[checks.dashboard,'Loading dashboard records']
 ] as const
 const remaining=steps.find(([ok])=>!ok)
 const percent=Math.round(100*steps.filter(([ok])=>ok).length/steps.length)
 const failed=checks.failed||!!remaining&&timeout
 useLayoutEffect(()=>{
   const el=dialog.current!
   el.showModal()
   return ()=>el.close()
 },[])
 useEffect(()=>{
   if(!remaining)return
   const timer=setTimeout(()=>expire(true),30000)
   return ()=>clearTimeout(timer)
 },[!!remaining])
 useEffect(()=>{
   if(!welcome)return
   const el=dialog.current!
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
   const animation=el.animate([{opacity:1},{opacity:0}],{delay:reduced?200:300,duration:reduced?0:120,fill:'forwards'})
   animation.onfinish=dismiss
   return ()=>animation.cancel()
 },[welcome])
 function dismiss(){
   dialog.current?.close()
   close()
   document.getElementById('kapt-main')?.focus({preventScroll:true})
 }
 function confirm(){
   finishEntry(entry.uid)
   open(true)
 }
 return <dialog ref={dialog} className="space-reveal" aria-labelledby="space-title"
   onCancel={e=>{e.preventDefault();finishEntry(entry.uid);dismiss()}}>
   <div className="space-content">
    <div className="space-emblem" aria-hidden="true">
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
       <path d="M5 4.5V15.5M5 10L12 4.5M8 7.5L15 15.5"/>
      </svg>
      {!remaining&&!failed&&<span><Check size={18} strokeWidth={3}/></span>}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <p className="space-label">{entry.role} workspace</p>
      <h1 id="space-title">{welcome?'Welcome to '+getTenantProfile().name:failed?'Setup paused.':remaining?'Your space is loading.':'Your space is ready.'}</h1>
      <p>{welcome?entry.label:failed?'Your setup is saved. Check your connection or workspace access and try again.':remaining?remaining[1]+'…':'Everything is in its place.'}</p>
    </div>
    {welcome?<div className="space-exit" aria-hidden="true"/>:failed?
     <div><button className="space-retry" onClick={()=>location.reload()}><RotateCw size={16}/>Try again</button>
     <button className="space-skip" onClick={()=>{finishEntry(entry.uid);dismiss()}}>View dashboard status</button></div>:
     remaining?<div className="space-meter"><progress aria-label="Workspace preparation" max={100} value={percent}/><span>{percent}%</span></div>:
     <div className="space-controls">
       <GlassSlideToConfirm size="lg" resetAfter={0} shimmer={false} hint={false} mirror={false}
         fillClassName="bg-blue-600 text-white" onConfirm={confirm}>Slide to open your space</GlassSlideToConfirm>
       <button className="space-skip" onClick={confirm}>Open without sliding <ArrowRight size={16}/></button>
     </div>}
   </div>
 </dialog>
}
