import {createContext,useContext,useCallback,useEffect,useRef,useState,type ReactNode} from 'react'
import {getFunctions,httpsCallable} from 'firebase/functions'
import {LockKeyhole,ShieldCheck,MailCheck} from 'lucide-react'
import {auth} from '../firebase/config'
import {getTenantProfile} from '../tenant/tenantProfile'
import {useAuth,noteStaffAccess} from '../firebase/authContext'
import {DashboardHeader,pagePurpose} from '@/design-system/components/DashboardHeader'
import {Button} from './ui/button'
import './staff-access.css'

const names={admin:'Super Admin',care:'Customer Care',sales:'Sales'}
type Role=keyof typeof names
type Request={role:Role;id:string;email:string;uid:string;created:number}
type Status={code?:string;expires?:number;state:string;owner?:boolean;until?:number;incorrect?:boolean;items?:Request[]}
async function api(role:Role,op:string,fields={}){
 return (await httpsCallable<object,Status>(getFunctions(auth.app),'staffAccess')({role,op,...fields})).data
}
function message(e:unknown){
 return (e as {code?:string})?.code==='functions/permission-denied'&&e instanceof Error?e.message:'Couldn’t reach staff sign-in. Check your connection and retry.'
}

const Owner=createContext(false)
export function ApprovalQueue(){
 return <div className="space-y-6">
  <DashboardHeader title="Requests" purpose={pagePurpose.admin.requests}/>
  {useContext(Owner)?<Requests/>:<p>Only the verified platform owner can review staff access.</p>}
 </div>
}
function Requests(){
 const [items,set]=useState<Request[]|null>(null)
 const [error,warn]=useState('')
 const [busy,wait]=useState(false)
 const [notice,tell]=useState('')
 const [code,show]=useState('')
 const sequence=useRef(0)
 const load=useCallback(async()=>{
  const id=++sequence.current
  try{
   const result=await api('admin','list')
   if(id===sequence.current)set((result.items||[]).sort((a,b)=>a.created-b.created))
  }catch(e){if(id===sequence.current)warn(message(e))}
 },[])
 useEffect(()=>{void load();const timer=setInterval(()=>{if(!document.hidden)void load()},15000);return ()=>clearInterval(timer)},[load])
 useEffect(()=>{
  if(!code)return
  const hide=()=>show('')
  const timer=setTimeout(hide,60000)
  document.addEventListener('visibilitychange',hide)
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide)}
 },[code])
 async function decide(item:Request,op:'approve'|'deny'){
  wait(true);tell('');show('');warn('')
  try{
   const result=await api('admin',op,{id:item.id,uid:item.uid,targetRole:item.role})
   set(list=>list?.filter(r=>r.id!==item.id)??null)
   show(result.code||'')
   tell((op==='approve'?'Approved. Code':'Rejected. Decision')+' email queued for '+item.email+'.')
  }catch(e){warn(message(e))}finally{await load();wait(false)}
 }
 return <section className="staff-queue" aria-label="Staff sign-in requests">
  <header className="flex items-center gap-2">
   <ShieldCheck size={20}/><h2 className="flex-1 font-semibold">Pending sign-ins {items&&'('+items.length+')'}</h2>
   <Button variant="outline" disabled={busy} onClick={()=>{warn('');void load()}}>Refresh</Button>
  </header>
  {import.meta.env.DEV&&auth.app.options.projectId==='demo-kapt-local'&&<p className="text-muted-foreground">Local preview · Emails go to the test inbox only.</p>}
  {error&&<p role="alert">{error}</p>}
  <p role="status">{notice}</p>
  {code&&<div className="flex flex-wrap items-center gap-4 rounded-xl bg-muted p-4">
   <strong className="text-2xl tracking-widest tabular-nums">{code}</strong>
   <p className="flex-1">Single-use code · Valid for 10 minutes. Hidden here after 60 seconds.</p>
   <Button variant="outline" onClick={()=>show('')}>Hide code</Button>
  </div>}
  {!items&&!error&&<p>Checking requests…</p>}
  {items?.length===0&&!error&&<p className="py-6 text-center text-muted-foreground">No staff sign-ins awaiting approval.</p>}
  {items?.map(item=><article className="flex flex-wrap items-center gap-2 border-t border-border pt-4" key={item.id}>
   <div className="min-w-0 flex-auto [overflow-wrap:anywhere]">
    <h3 className="font-semibold">{item.email}</h3>
    <p className="text-muted-foreground">{names[item.role]} · Requested {new Date(item.created).toLocaleTimeString()}</p>
   </div>
   <Button disabled={busy} variant="outline" onClick={()=>decide(item,'deny')}>Reject</Button>
   <Button disabled={busy} onClick={()=>decide(item,'approve')}>Approve and email code</Button>
  </article>)}
 </section>
}

export default function StaffAccess({role,children}:{role:Role;children:ReactNode}){
 const {user,signInWithGoogle,signOutUser}=useAuth()
 const tenant=getTenantProfile()
 const [status,set]=useState<Status>({state:'checking'})
 const [error,warn]=useState('')
 const [code,enter]=useState('')
 const [busy,wait]=useState(false)
 const inFlight=useRef(false)
 const state=status.state
 const input=useRef<HTMLInputElement>(null)
 useEffect(()=>{if(state==='sent'||state==='ownerPin')input.current?.focus()},[state])
 const run=useCallback(async(op:string,fields={})=>{
  if(inFlight.current)return
  inFlight.current=true
  if(op!=='status')wait(true)
  try{
   if(op==='activate'){
    await httpsCallable(getFunctions(auth.app),'customerCare')({op:'activate'})
    op='status'
   }
   const next=await api(role,op,fields)
   if(next.state==='verified'&&user)noteStaffAccess(user.uid)
   set(next)
   if(op==='verify')enter('')
   if(next.incorrect){enter('');input.current?.focus();warn(next.state==='locked'?'Too many incorrect codes.':'Incorrect code. Please try again.')}
   else if(op!=='status'||next.state!=='sent'&&next.state!=='ownerPin')warn('')
  }catch(e){warn(message(e))}
  finally{inFlight.current=false;wait(false)}
 },[role,user?.uid])
 useEffect(()=>{
  if(!user?.emailVerified)return
  void run('status')
  const interval=setInterval(()=>{
   if(!document.hidden)void run('status')
  },state==='pending'?5000:60000)
  const refresh=()=>{if(!document.hidden)void run('status')}
  document.addEventListener('visibilitychange',refresh)
  return ()=>{clearInterval(interval);document.removeEventListener('visibilitychange',refresh)}
 },[run,user?.uid,user?.emailVerified,state])
 useEffect(()=>{
  if(!status.until)return
  const timer=setTimeout(()=>{enter('');set({state:'expired'})},Math.max(0,status.until-Date.now()))
  return ()=>clearTimeout(timer)
 },[status.until])
 if(user?.emailVerified&&state==='verified')return <Owner.Provider value={!!status.owner}>{children}</Owner.Provider>
 const title=!user?'Staff sign-in':!user.emailVerified?'Verify your work email':state==='sent'?'Check your email':state==='pending'?'Waiting for approval':state==='checking'?'Checking access…':state==='unauthorised'?'Access unavailable':names[role]+' sign-in'
 return <main className="staff-access">
  <section aria-labelledby="access-title">
   <b>{tenant.wordmark}</b>
   {state==='sent'?<MailCheck/>:<LockKeyhole/>}
   <small>{names[role]} · Staff only</small>
   <h1 id="access-title" aria-live="polite">{title}</h1>
   {!user?<><p>Use the work account assigned to you by {tenant.name}.</p>
    <button className="staff-primary" onClick={()=>signInWithGoogle().catch(()=>warn('Sign-in was interrupted. Try again.'))}>Continue with Google</button></>:
    <>
     <p>{user.email}</p>
     {user.emailVerified&&<>
      {state==='unauthorised'?<p>Contact the platform owner to check your staff assignment.</p>:
       state==='invited'?<button className="staff-primary" onClick={()=>run('activate')}>Activate invitation</button>:
       state==='pending'?<><p>The owner must approve this sign-in before a code can be sent. This page updates automatically.</p><button onClick={()=>run('status')}>Check approval</button></>:
       state==='ownerLocked'?<p role="alert">Too many incorrect attempts. Try again at {new Date(status.until!).toLocaleTimeString()}.</p>:
       state==='ownerPin'?<form onSubmit={e=>{e.preventDefault();void run('verify',{code})}}>
        <label>Six-digit owner code<input ref={input} type="password" autoComplete="off" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>enter(e.target.value)}/></label>
        <button disabled={busy} className="staff-primary">Verify and continue</button>
       </form>:
       state==='sent'?<form onSubmit={e=>{e.preventDefault();void run('verify',{code})}}>
        <label>Eight-digit code<input ref={input} aria-describedby="code-info" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required value={code} onChange={e=>enter(e.target.value)}/></label>
        <p id="code-info">Valid for 10 minutes. Never share this code.</p>
        {import.meta.env.DEV&&auth.app.options.projectId==='demo-kapt-local'&&<p>Test email stays on this computer. Open the local inbox with <code>npm run staff:inbox</code>.</p>}
        <button disabled={busy} className="staff-primary">Verify and continue</button>
       </form>:state==='checking'?null:<>
        <p>{({denied:'The owner declined this request.',expired:'Your request or session expired.',locked:'This code is locked.',deliveryFailed:'Email delivery failed.',used:'This code has already been used.'} as Record<string,string>)[state]|| 'Request approval from the platform owner. Once approved, your code will arrive by email.'}</p>
        <button disabled={busy} className="staff-primary" onClick={()=>run('request')}>Request approval</button>
       </>}
     </>}
     <button onClick={()=>void signOutUser()}>Sign out</button>
    </>}
   {error&&<><p role="alert">{error}</p>{state==='checking'&&<button onClick={()=>run('status')}>Retry</button>}</>}
   <a href="/">Back to {tenant.name}</a>
  </section>
 </main>
}
