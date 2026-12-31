import {localRole,localCareEnabled,previewLink,previewRoles} from '../localCare'
import React, {useEffect, useState, useRef} from 'react'
import {doc, onSnapshot} from 'firebase/firestore'
import {getFunctions, httpsCallable} from 'firebase/functions'
import {adminPages,careLink} from './careNavigation'
import {auth, db} from '../firebase/config'
import {useAuth} from '../firebase/authContext'
import {Button, SurfaceCard, CardHeader, EmptyState, ErrorState, Skeleton} from '../design-system/components/Primitives'
import {Input} from './ui/input'
import {getTenantProfile} from '../tenant/tenantProfile'
import {Textarea} from './ui/textarea'
import type {CareAlert} from './StaffInbox'
import {StaffShell,StaffNavigation} from './StaffShell'
import {ComparisonPages} from './ComparisonPages'
import {useMotionPreference} from './motion/useMotionPreference'
import {Bell, Inbox, ArrowLeft, Headphones, Plus, Send, Search, Clock, CheckCircle, Users, BookOpen, Calendar, Settings, ChartColumn, ShieldAlert, Menu, Lock, LayoutDashboard, MessagesSquare, TicketCheck, Timer, CircleAlert, MessageSquareText, ListChecks, Star, Workflow, Building2, ScrollText} from 'lucide-react'

type Context={page:string;workspaceId?:string;eventId?:string;exhibitionName?:string}
type Agent={days?:string[];uid:string;employeeId:string;name:string;email:string;state:string;role:string;admin?:boolean;phone:string;country:string;department:string;categories:string[];languages:string[];events:string[];start:string;end:string;zone:string;seen:number;presence:string;capacity:number;allEvents:boolean;finance:boolean;transfer:boolean;critical:boolean;knowledge:boolean}
type Ticket={id:string;subject:string;category:string;owner:string;customer:string;role:string;company:string;assignee:string;agent:string;status:string;priority:string;open:boolean;escalated:boolean;eventName:string;eventId:string;created:number;responded?:number;resolved?:number;updated:number;replyDue:number;resolveDue:number;threshold:number;reference:string;page:string;rating?:number;feedback?:string;incident?:string}
type Entry={seq:number;author:string;body:string;at:number;staff:boolean}
type Resource={id:string;kind:string;title:string;body:string;eventId:string;published:boolean}
type CareEvent={id:string;name:string;organiserName:string;city:string;country:string;venue:string;startDate:string;endDate:string;timeZone:string;expectedExhibitors:number;staff:string[]}
type Feed={catalog:Record<string,string[]>|null;exhibitions:CareEvent[];categories:string[];queue:Pick<Ticket,'id'|'category'|'priority'|'eventName'|'replyDue'>[];me:Agent|null;team:Agent[];invites:Agent[];tickets:Ticket[];resources:Resource[];alerts:CareAlert[];audit:{uid:string;action:string;target:string;at:number;reason?:string}[];policy:{categories:Record<string,string[]>;departments:string[];weights:number[];targets:Record<string,number[]>}}
type Params=Record<string,unknown>
type Result={id?:string;mailQueued?:boolean}
type Run=(op:string,data?:Params)=>Promise<Result>
const api=async <T,>(op:string,params:Params={})=>(await httpsCallable<Params,T>(getFunctions(auth.app),'customerCare')({...params,op})).data
const date=(n:number)=>new Date(n).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
const minutes=(n:number)=>Math.ceil(n/60000)+' min'
const errorText=(e:unknown)=>e instanceof Error && !/internal|not-found|failed to fetch/i.test(e.message)?e.message:'Customer Care could not connect. Retry or use the existing support queue.'
const escapePattern=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const tenantName=()=>getTenantProfile().name
const brandLabel=(value:string)=>{const name=tenantName();return name==='KAPT'?value:value.replace(/\bKAPT\b/g,()=>name)}
const unbrandLabel=(value:string)=>{const name=tenantName();if(name==='KAPT')return value;const start=/^\w/.test(name)?'\\b':'';const end=/\w$/.test(name)?'\\b':'';return value.replace(new RegExp(start+escapePattern(name)+end,'g'),'KAPT')}

const availability=['Available','Busy','On break','Away','Offline']
import {WorkspaceOverview} from './WorkspaceOverview'
import {dashboardDesign} from '../design-system/rollout'
const filters:Record<string,(t:Ticket)=>boolean>={
  'All tickets':()=>true,Open:t=>t.open,'Live queue':t=>t.open&&!t.agent,'In progress':t=>t.status==='In progress',
  'Awaiting customer':t=>t.status==='Waiting for customer',Resolved:t=>!t.open,
  Pending:t=>t.open&&t.status.startsWith('Waiting'),Overdue:t=>t.open&&t.threshold>=100,Critical:t=>t.open&&t.priority==='Critical',
  Priority:t=>t.open&&['Critical','High'].includes(t.priority),Escalations:t=>t.open&&t.escalated,
}
const ticketViews=['My tickets','Live inbox','Ticket queue',...Object.keys(filters)]
const agentPages=['Overview','My tickets','Live inbox','Ticket queue','Priority','Pending','Escalations','Resolved','Exhibitions','Knowledge base','Saved replies','Team','Performance','Notifications','Settings']
const icons:Record<string,typeof Inbox>={
 'My tickets':TicketCheck,'All tickets':TicketCheck,'Live inbox':MessagesSquare,Priority:CircleAlert,Pending:Timer,
 'Ticket queue':ListChecks,Departments:Building2,Incidents:CircleAlert,Automation:Workflow,Satisfaction:Star,
 'Activity logs':ScrollText,'Saved replies':MessageSquareText,Overview:LayoutDashboard,Team:Users,Escalations:ShieldAlert,Shifts:Clock,Performance:ChartColumn,Settings,Notifications:Bell,'Knowledge base':BookOpen,Exhibitions:Calendar,Resolved:CheckCircle}
function Select({options,...props}:React.SelectHTMLAttributes<HTMLSelectElement>&{options:string[]}){
  return <select {...props} className="min-h-11 min-w-0 max-w-full rounded-xl border border-border bg-card px-3 text-sm">{options.map(o=><option key={o} value={o}>{brandLabel(o)}</option>)}</select>
}
function Form({run,op,extra,children,label,done}:{run:Run;op:string;extra?:Params;children?:React.ReactNode;label:string;done?:(result:Result)=>void}){
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const request=useRef({data:'',key:''})
 return <form className="space-y-4" onSubmit={async e=>{
   e.preventDefault()
   const form=e.currentTarget
   const data:Params={...Object.fromEntries(new FormData(form)),...extra}
   if(op==='settings')for(const key of ['exhibitor','organiser','partner','departments'])if(typeof data[key]==='string')data[key]=unbrandLabel(data[key] as string)
   form.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(i=>data[i.name]=i.checked)
   for(const k of ['impact','severity','rating','capacity'])if(k in data)data[k]=Number(data[k])
   const snapshot=JSON.stringify(data)
   if(request.current.data!==snapshot)request.current={data:snapshot,key:crypto.randomUUID()}
   setBusy(true);setError('')
   try{const result=await run(op,{...data,key:request.current.key});request.current={data:'',key:''};form.reset();done?.(result)}
   catch(err){setError(errorText(err))}finally{setBusy(false)}
 }}>
   {children}
   {error&&<p role="alert" className="text-danger">{error}</p>}
   <Button type="submit" loading={busy}>{label}</Button>
 </form>
}
function Request({context,run,open,categories}:{categories:string[];context:Context;run:Run;open:(id:string)=>void}){
 return <Form run={run} op="create" extra={context} label="Submit request" done={r=>open(r.id!)}>
   <CardHeader title={`What’s happening in ${getTenantProfile().name}?`} subtitle={[context.exhibitionName,context.page].filter(Boolean).join(' · ')}/>
   <label className="block">Subject<Input required name="subject" maxLength={140}/></label>
   <div className="grid gap-4 sm:grid-cols-2">
     <label className="grid gap-2">Category<Select name="category" options={categories} defaultValue={context.page==='leads'?'Lead collection':'Technical'}/></label>
     <label>{getTenantProfile().name} reference (optional)<Input name="reference" maxLength={160}/></label>
     <label className="grid gap-2">Severity<select name="severity" defaultValue="20" className="min-h-11 min-w-0 rounded-xl px-3">
       {['General question','Minor issue','Partially affected','Major disruption','Blocked without workaround'].map((x,i)=><option key={x} value={[5,10,20,30,40][i]}>{x}</option>)}
     </select></label>
     <label className="grid gap-2">Who is affected?<select name="impact" className="min-h-11 min-w-0 rounded-xl px-3">
       {['Just me','Our organisation','Multiple companies','Whole exhibition'].map((x,i)=><option key={x} value={5*(i+1)}>{x}</option>)}
     </select></label>
   </div>
   <label className="block">Required language, if any<Input name="language" maxLength={50}/></label>
   <label className="block">Details<Textarea required name="body" maxLength={4000} placeholder={`Which ${getTenantProfile().name} feature did you use? What happened? Leave out passwords and payment details.`}/></label>
 </Form>
}
function Thread({ticket:t,feed,run,back,revision}:{ticket:Ticket;feed:Feed;run:Run;back:()=>void;revision:number}){
 const {me,team}=feed
 const [history,setHistory]=useState<Entry[]>([])
 const [notes,setNotes]=useState<Entry[]>([])
 const [error,setError]=useState('')
 const [mode,setMode]=useState('Reply')
 const draftKey='care.'+auth.currentUser?.uid+'.'+(me?'staff':'customer')+'.'+t.id+'.'+mode
 const [body,setBody]=useState('')
 const [retry,setRetry]=useState(0)
 useEffect(()=>{setBody(sessionStorage.getItem(draftKey)||'')},[draftKey])
 const draft=(s:string)=>{setBody(s);sessionStorage.setItem(draftKey,s)}
 useEffect(()=>{
   let live=true
   api<{messages:Entry[];notes:Entry[]}>('history',{id:t.id,customer:!me}).then(r=>{
     if(!live)return
     setHistory(prev=>[...prev.filter(m=>m.seq<r.messages[0]?.seq),...r.messages])
     setNotes(r.notes);setError('')
   }).catch(e=>{if(live)setError(errorText(e))})
   return ()=>{live=false}
 },[t.id,revision,retry])
 const [busy,setBusy]=useState(false)
 const actions=['Reply',...(me?['Internal note','Status','Resolve','Escalate',...(me.admin||me.transfer||me.role==='Manager'?['Transfer']:[]),...(me.admin||me.role==='Manager'?['Link incident']:[])]:[])]
 const op:Record<string,string>={'Reply':'reply','Internal note':'note',Status:'status',Resolve:'status',Escalate:'escalate',Transfer:'transfer','Link incident':'incident'}
 return <div className="space-y-4">
   <Button variant="ghost" onClick={back}><ArrowLeft/> Back to tickets</Button>
   <CardHeader title={t.subject} subtitle={[t.id,t.priority,t.status,t.eventName,t.page,t.reference].filter(Boolean).join(' · ')}/>
   {me&&<p>{[t.customer,t.company,brandLabel(t.category)].filter(Boolean).join(' · ')}</p>}
   <p className="text-sm">{t.assignee?'Assigned to '+t.assignee:t.open?me?'Unassigned':'Your request is in the queue.':'Resolved'} {t.open&&' · '+(t.responded?'Resolution':'First response')+' target '+date(t.responded?t.resolveDue:t.replyDue)}</p>
   {error&&<ErrorState description={error} onRetry={()=>setRetry(x=>x+1)}/>}
   {history[0]?.seq>1&&<Button variant="secondary" loading={busy} onClick={async()=>{
     setBusy(true)
     try{const r=await api<{messages:Entry[]}>('history',{id:t.id,customer:!me,before:history[0].seq})
       setHistory(prev=>[...r.messages,...prev.filter(m=>m.seq>r.messages.at(-1)!.seq)])}
     catch(e){setError(errorText(e))}finally{setBusy(false)}
   }}>Earlier messages</Button>}
   <div role="log" className="max-h-[42vh] space-y-2 overflow-auto">
     {history.map(m=><div key={m.seq} className={'rounded-xl p-4 max-w-[92%] '+(m.staff?'bg-secondary ml-auto':'border border-border')}>
       <p className="text-sm font-medium">{m.author} · {date(m.at)}</p>
       <p className="whitespace-pre-wrap break-words">{m.body}</p>
     </div>)}
   </div>
   {me&&notes.length>0&&<details><summary className="cursor-pointer">Private notes ({notes.length})</summary>
     {notes.map(n=><p key={n.at} className="py-2">{n.author} · {date(n.at)} — {n.body}</p>)}</details>}
   {t.open?<>
   {me&&<Select aria-label="Ticket action" options={actions} value={mode} onChange={e=>{setBody('');setMode(e.target.value)}}/>}
   <Form key={mode} op={op[mode]} run={run} extra={{id:t.id,...(mode==='Resolve'?{value:'Resolved'}:{})}} label={mode==='Reply'?'Send reply':mode==='Internal note'?'Save private note':mode} done={()=>{draft('');setMode('Reply')}}>
     {mode==='Status'?<Select name="value" aria-label="New status" options={['In progress','Waiting for customer','Waiting for internal assistance']}/>:
      mode==='Link incident'?<select required name="incident" aria-label="Incident"><option value="">Select an incident</option>{feed.resources.filter(r=>r.kind==='Incident'&&r.eventId===t.eventId).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>:
      <>
        {mode==='Transfer'&&<select required aria-label="Transfer to" name="to"><option value="">Select employee</option>{team.filter(a=>a.uid!==t.agent&&a.state==='Active').map(a=><option value={a.uid} key={a.uid}>{a.name} · {a.presence}</option>)}</select>}
        {me&&mode==='Reply'&&<select value="" aria-label="Insert saved reply" onChange={e=>draft(body+e.target.value)}><option value="">Insert saved reply</option><option value={`${getTenantProfile().name} support handles account, billing and software questions. Please contact your organiser or supplier directly for physical services at the exhibition. If a ${getTenantProfile().name} feature is failing, tell us which page you were using.`}>Refer to organiser or supplier</option>{feed.resources.filter(r=>r.kind==='Reply').map(r=><option key={r.id} value={r.body}>{r.title}</option>)}</select>}
        <label className="block">{mode==='Internal note'?'Private · Customer Care only':mode==='Resolve'?'Resolution sent to customer':mode==='Reply'?'Message':'Reason'}
         <Textarea required name={['Transfer','Escalate'].includes(mode)?'reason':'body'} maxLength={['Transfer','Escalate'].includes(mode)?500:4000} value={body} onChange={e=>draft(e.target.value)}/>
        </label>
      </>}
   </Form></>:!me&&<>
     {!t.rating&&<Form run={run} op="rate" extra={{id:t.id}} label="Submit rating">
       <label>How was your support? <Select name="rating" options={['5','4','3','2','1']}/></label>
       <Textarea name="feedback" placeholder="Optional feedback" aria-label="Feedback"/>
     </Form>}
     <Form run={run} op="reopen" extra={{id:t.id}} label="Reopen request"><Textarea name="body" aria-label="Reason for reopening" required placeholder="What still needs attention?"/></Form>
   </>}
 </div>
}

function Team({feed,run,now}:{feed:Feed;run:Run;now:number}){
 const [edit,setEdit]=useState<Partial<Agent>|null>(null)
 const [notice,setNotice]=useState('')
 const admin=feed.me?.admin
 if(edit&&admin)return <Form run={run} op={edit.uid?'edit':'invite'} extra={edit.uid?{id:edit.uid}:{}} label={edit.uid?'Save employee':'Create invitation'} done={r=>{
   setEdit(null);setNotice(r.id?r.id+(r.mailQueued?' · Invitation queued for delivery':' · Invitation recorded. Email delivery is not configured.'):'Employee updated')
 }}>
   <CardHeader title={edit.uid?'Edit employee':'Add Customer Care Agent'} action={<Button variant="ghost" onClick={()=>setEdit(null)}>Cancel</Button>}/>
   <div className="grid gap-4 sm:grid-cols-2">
     <label>Full name<Input name="name" defaultValue={edit.name} required/></label>
     <label>Work email<Input type="email" name="email" defaultValue={edit.email} readOnly={!!edit.uid} required/></label>
     <label>Phone<Input name="phone" defaultValue={edit.phone}/></label>
     <label>Country<Input name="country" defaultValue={edit.country}/></label>
     <label className="grid">Role<Select name="role" defaultValue={edit.role} options={['Agent','Manager']}/></label>
     <label className="grid">Department<Select name="department" defaultValue={edit.department} options={feed.policy.departments}/></label>
     <label>Time zone<Input required name="zone" defaultValue={edit.zone||Intl.DateTimeFormat().resolvedOptions().timeZone}/></label>
     <label>Capacity in units<Input required type="number" min={1} max={1000} name="capacity" defaultValue={edit.capacity||20}/></label>
     <label className="sm:col-span-2">Shift days<Input name="days" required defaultValue={edit.days?.join(', ')||'Mon, Tue, Wed, Thu, Fri, Sat, Sun'}/></label>
     <label>Shift start<Input type="time" required name="start" defaultValue={edit.start||'09:00'}/></label>
     <label>Shift end<Input type="time" required name="end" defaultValue={edit.end||'17:00'}/></label>
     <label>Languages, comma separated<Input name="languages" defaultValue={edit.languages?.join(', ')||'English'} required/></label>
     <label>Exhibition IDs, comma separated<Input name="events" defaultValue={edit.events?.join(', ')}/></label>
     <label className="sm:col-span-2">Categories, primary first (* for general support)<Input name="categories" required defaultValue={edit.categories?.join(', ')||'*'}/><span className="text-sm text-muted-foreground">{feed.categories.join(', ')}</span></label>
     {(['allEvents','finance','critical','transfer','knowledge'] as const).map((key,i)=><label key={key} className="flex items-center gap-2 min-h-11"><input type="checkbox" name={key} defaultChecked={edit[key]}/>{['All exhibitions','Financial inquiries','Critical tickets','Transfer tickets','Manage articles and replies'][i]}</label>)}
   </div>
 </Form>
 return <div className="space-y-4">
   {admin&&<Button onClick={()=>setEdit({})}><Plus/>Add Customer Care Agent</Button>}
   {notice&&<p role="status">{notice}</p>}
   {!feed.team.length&&!feed.invites.length&&<EmptyState title="No employees yet" description="Invite your first agent to start routing tickets."/>}
   {[...feed.team,...feed.invites].map(a=><div data-team-member="" key={a.uid||a.employeeId} className="flex flex-wrap items-center gap-4 border-t border-border py-4">
     <div className="min-w-0 flex-1"><strong>{a.name}</strong> · {a.role}
       <p>{a.department} · {a.state==='Active'?(now-a.seen<120000?a.presence:'Offline'):a.state}</p>
       {admin&&<p className="text-sm break-words">{a.employeeId} · {a.email} · {a.zone} · {a.start}–{a.end} · {a.capacity} units</p>}
     </div>
     {admin&&<Button variant="secondary" onClick={()=>setEdit(a)}>{a.uid?'Edit':'Review invitation'}</Button>}
     {admin&&!a.uid&&<Form run={run} op="cancelInvite" extra={{email:a.email,id:a.employeeId}} label="Cancel invitation"/>}
     {admin&&a.uid&&<Form run={run} op="state" extra={{id:a.uid,value:a.state==='Active'?'Suspended':'Active'}} label={a.state==='Active'?'Suspend':'Reactivate'}/>}
   </div>)}
 </div>
}
function Reporting({rows,team}:{rows:Ticket[];team:Agent[]}){
 const avg=(xs:number[])=>xs.length?(xs.reduce((s,v)=>s+v,0)/xs.length).toFixed(1):'—'
 const metrics=(a:Ticket[])=>[
  ['First response (min)',avg(a.filter(t=>t.responded).map(t=>(t.responded!-t.created)/60000))],
  ['Resolution (min)',avg(a.filter(t=>t.resolved).map(t=>(t.resolved!-t.created)/60000))],
  ['Rating / 5',avg(a.filter(t=>t.rating).map(t=>t.rating!))],
  ['Response SLA (%)',avg(a.filter(t=>t.responded).map(t=>t.responded!<=t.replyDue?100:0))]
 ]
 return <div className="space-y-4">
  <div data-care-stats="" className="grid grid-cols-2 gap-4 lg:grid-cols-4">{metrics(rows).map(([label,v])=><div className="kapt-panel p-4" key={label}>{label}<p className="text-2xl font-semibold">{v}</p></div>)}</div>
  {team.map(a=>{
    const assigned=rows.filter(t=>t.agent===a.uid)
    return <div data-team-member="" key={a.uid} className="border-t border-border py-2"><strong>{a.name}</strong> · {assigned.filter(t=>t.open).length} active · {assigned.filter(t=>!t.open).length} resolved
      <p className="text-sm">{metrics(assigned).map(([label,v])=>label+' '+v).join(' · ')}</p></div>
  })}
 </div>
}
function Desk({context}:{context?:Context}){
 const reducedMotion=useMotionPreference()
 const {user,signOutUser,signInWithGoogle,authReady}=useAuth()
 const customer=!!context
 const [feed,setFeed]=useState<Feed>()
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [selected,setSelected]=useState('')
 const [pending,setPending]=useState(false)
 const [polling,setPolling]=useState(false)
 const [historyHost,setHistoryHost]=useState<HTMLDivElement|null>(null)
 const [view,setView]=useState(customer?'My tickets':[...adminPages,...agentPages,...ticketViews].find(page=>careLink(page)===location.hash)||'Overview')
 const [query,setQuery]=useState('')
 const [event,setEvent]=useState('')
 const [since,setSince]=useState('')
 const [until,setUntil]=useState('')
 const [refresh,setRefresh]=useState(0)
 const [now,setNow]=useState(Date.now)
 const [menu,setMenu]=useState(false)
 const me=feed?.me
 const [policy,setPolicy]=useState<Feed['policy']>()
 const [editing,setEditing]=useState<Resource>()
 const load=()=>{setPending(true);setRefresh(n=>n+1)}
 const run:Run=async(op,params={})=>{
   const r=await api<Result>(op,{customer,key:crypto.randomUUID(),...params})
   load()
   return r
 }
 const act=async(op:string,data:Params={})=>{
   try{await run(op,data);setNotice('')}catch(e){setNotice(errorText(e))}
 }
 const go=(next:string)=>{setPolicy(feed?.policy);if(!customer)history.replaceState(null,'',careLink(next));setSelected('');setView(next);setMenu(false);setEditing(undefined);setQuery('');setNotice('')}
 const open=(id:string)=>{setSelected(id);setMenu(false)}
 const uid=user?.uid
 const manager=me?.role==='Manager'||!!me?.admin
 useEffect(()=>{
   if(!uid||!user?.emailVerified)return
   let live=true
   api<Feed>('list',{customer,logs:view==='Activity logs',exhibitions:['Exhibitions','Incidents'].includes(view)}).then(r=>{
     if(live){
       setPending(false);setFeed(r);setError('');setPolicy(p=>p||r.policy)
       if(!customer&&!r.me?.admin&&!agentPages.includes(view)&&!filters[view]&&!(r.me?.role==='Manager'&&['Satisfaction','Incidents'].includes(view)))go('Overview')
     }
   }).catch(e=>{if(live){setFeed(undefined);setError(errorText(e))}})
   return ()=>{live=false}
 },[uid,customer,refresh,view,user?.emailVerified])
 useEffect(()=>{
   if(!uid||!feed)return
   const listen=(key:string)=>onSnapshot(doc(db,'careSignals',key),snap=>{
     if(!snap.metadata?.fromCache){if(key==='operations')setPolling(false);load()}
   },()=>{
     // Operations can require a second admin grant. Revalidate with the
     // authorised list endpoint and keep its normal one-minute refresh.
     if(key==='operations'&&me?.admin){setPolling(true);load();return}
     setError('Live updates interrupted. Reconnecting…');setFeed(undefined)
   })
   const unsub=listen(manager?'operations':uid)
   const queueListener=!customer&&!manager&&view==='Ticket queue'?listen('queue'):undefined
   return ()=>{unsub();queueListener?.()}
 },[uid,manager,me?.admin,!!feed,customer,view==='Ticket queue'])
 useEffect(()=>{
   const timer=setInterval(()=>setNow(Date.now()),15000)
   const retry=setInterval(load,60000)
   window.addEventListener('online',load)
   return ()=>{clearInterval(timer);clearInterval(retry);window.removeEventListener('online',load)}
 },[])
 useEffect(()=>{
   if(!me?.uid||me.admin||me.presence==='Offline')return
   const timer=setInterval(()=>{if(!document.hidden)void api('heartbeat').catch(()=>load())},45000)
   return ()=>clearInterval(timer)
 },[me?.uid,me?.presence])
 if(!authReady)return <Skeleton className="h-20"/>
 if(!user||!user.emailVerified)return <SurfaceCard className="space-y-4"><CardHeader title="Customer Care" subtitle="Use your verified work account."/><Button onClick={()=>void signInWithGoogle()}>Sign in with Google</Button></SurfaceCard>
 if(error)return <SurfaceCard className="space-y-4"><ErrorState title="Customer Care unavailable" description={error} onRetry={load}/>
   {!customer&&<>{error.startsWith('A Customer Care account is required.')&&<Button onClick={()=>void act('activate')}>Activate invitation</Button>}<Button variant="ghost" onClick={()=>void signOutUser()}>Sign out</Button></>}
   {notice&&<p role="alert">{notice}</p>}
 </SurfaceCard>
 if(!feed)return <Skeleton className="h-20"/>
 const pages=customer?['My tickets','New request','Knowledge base','Notifications']:me?.admin?[...adminPages,'Notifications']:manager?[...agentPages.filter(p=>p!=='Ticket queue'),'All tickets','Live queue','Satisfaction','Incidents']:agentPages
 const queues=[...new Set([...pages.filter(p=>ticketViews.includes(p)),...Object.keys(filters).filter(k=>manager||!['All tickets','Live queue'].includes(k))])]
 const grouped=!customer&&dashboardDesign==='current'
 const inQueue=grouped&&queues.includes(view)
 const records=feed.tickets.filter(t=>(!event||t.eventId===event)&&(!since||t.created>=Date.parse(since))&&(!until||t.created<Date.parse(until)+86400000))
 const events=[...new Map([...feed.tickets.filter(t=>t.eventId).map(t=>[t.eventId,t.eventName] as const),...feed.exhibitions.map(e=>[e.id,e.name] as const)]).entries()]
 const current=feed.tickets.find(t=>t.id===selected)
 const visible=records.filter(t=>{
   if(view==='My tickets'&&me&&t.agent!==uid)return false
   if((view==='Live inbox'||view==='Overview')&&!t.open)return false
   if(filters[view]&&!filters[view](t))return false
   return [t.id,t.customer,t.subject,t.category,t.eventName,t.company,t.assignee,t.status].join(' ').toLowerCase().includes(query.toLowerCase())
 })
 const kind=view==='Knowledge base'?'Article':view==='Saved replies'?'Reply':view==='Incidents'?'Incident':''
 const resources=feed.resources.filter(r=>r.kind===kind&&(r.title+' '+r.body).toLowerCase().includes(query.toLowerCase()))
 const manage=me?.admin||(kind==='Incident'?manager:me?.knowledge)
 const search=<div data-care-search="" className="flex items-center gap-2"><Search size={18}/><Input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search" placeholder="Search"/></div>
 const nav=<nav aria-label="Customer Care" className={customer?'kapt-filter-rail':'space-y-1'}>
   {pages.map(page=>{
     const Icon=icons[page]||Inbox
     return <React.Fragment key={page}>{!customer&&['Team','Performance','Knowledge base','Settings'].includes(page)&&<div className="my-2 border-t border-border"/>}<Button size="sm" className={customer?'':'w-full justify-start'} variant={page===view?'default':customer?'outline':'ghost'} aria-current={page===view?'page':undefined} onClick={()=>go(page)}>
       {!customer&&<Icon size={16}/>}{page}
       {customer&&page==='Notifications'&&feed.alerts.length>0&&(
         <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ef4444] px-1 text-xs font-bold leading-none text-white tabular-nums">
           {feed.alerts.length>9?'9+':feed.alerts.length}
         </span>
       )}
     </Button></React.Fragment>
   })}
 </nav>
 const sharedSettings=me?.admin&&['Automation','Settings','Departments'].includes(view)
 const matchingEvents=feed.exhibitions.filter(e=>(!event||e.id===event)&&[e.name,e.city,e.organiserName].join(' ').toLowerCase().includes(query.toLowerCase()))
 const noMatches=dashboardDesign==='current' && query.trim() ? <EmptyState title="No matches" description="Try a different search or clear it to see all results in this view." action={<Button variant="secondary" onClick={()=>setQuery('')}>Clear search</Button>}/> : null
 const queue=<>
    {search}
    {!visible.length&&(noMatches||<EmptyState title={customer&&!feed.tickets.length?'You haven’t created any support requests yet.':'No tickets in this view'} description={customer?'Create a request whenever you need assistance.':'New requests will appear here automatically.'}/>)}
    {visible.sort((a,b)=>Number(b.open)-Number(a.open)||(a.open?(a.responded?a.resolveDue:a.replyDue)-(b.responded?b.resolveDue:b.replyDue):b.updated-a.updated)).map(t=><button data-ticket-row="" key={t.id} type="button" onClick={()=>open(t.id)} className="flex w-full flex-wrap items-center gap-4 border-t border-border py-4 text-left hover:bg-secondary">
      <span className="min-w-0 flex-[1_1_15rem] break-words"><strong>{t.subject}</strong><span className="block text-sm text-muted-foreground">{[t.id,t.eventName,me?t.customer:t.assignee].filter(Boolean).join(' · ')}</span></span>
      <span className="text-sm">{t.priority} · {t.status}{t.escalated&&t.open?' · Escalated':''}</span>
      {t.open&&<span className={t.threshold>=90?'text-danger':'text-muted-foreground'}>{t.responded?'Resolve':'Reply'} · {minutes((t.responded?t.resolveDue:t.replyDue)-now)}</span>}
    </button>)}
 </>

 return <div className='space-y-4'>
   {customer?<>{localRole==='customer' && location.hash.startsWith('#care/') &&
      <ComparisonPages items={pages.map(label=>({label,active:view===label,onClick:()=>go(label)}))}/>}
      {nav}</>:<>
     <StaffNavigation pages={grouped?[...new Set([...pages,...queues])]:pages} ticketViews={grouped?queues:undefined} current={view} go={go} icon={page=>icons[page]||Inbox}
       inbox={{alerts:feed.alerts, historyHost, detail:!!current, eventId:event,
         openRecord:(id,page)=>{
           if(!feed.tickets.some(t=>t.id===id))return false
           go(page)
           open(id)
           return true
         }
       }}/>
     <Button variant="secondary" className="md:hidden" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu/>Customer Care</Button>
     <aside className={(menu?'':'hidden ')+'md:hidden kapt-card bg-card p-4 max-h-[90dvh] overflow-auto'}>
       <div className="mb-4 flex items-center gap-2"><Headphones/>Customer Care</div>
       {nav}
     </aside>
   </>}
   <div data-care-page={selected?'Conversation':view} data-customer-desk={customer||undefined} className="min-w-0 space-y-4">
     <div className="flex flex-wrap items-center justify-between gap-2">
       {customer?<h2 className="font-display text-2xl font-semibold">{selected?'Conversation':view}</h2>:<h1 className="text-2xl font-semibold">{selected?'Conversation':view==='Overview'&&me&&!me.admin?'Welcome, '+me.name.split(' ')[0]:view}</h1>}
       {customer?view!=='New request'&&!selected&&<Button onClick={()=>go('New request')}><Plus/>New request</Button>:
        <div className="flex flex-wrap items-center gap-2">
          <span>{me?.name}</span>
          {!me?.admin&&<Select aria-label="Availability" value={me?.presence} options={availability} onChange={e=>void act('presence',{value:e.target.value})}/>}
          {localRole?<a className="underline" href="/">Exit preview</a>:<Button variant="outline" onClick={()=>void signOutUser()}>Sign out</Button>}
        </div>}
     </div>
     {polling&&me?.admin&&<p role="status" className="text-sm text-muted-foreground">Live ticket updates unavailable. Refreshing every minute.</p>}
     {notice&&<p role="alert">{notice}</p>}
     {inQueue&&!selected&&<div className="ds2 workspace-overview">
       <div className="worklab" style={{marginBottom:0}}>
         <select aria-label="Ticket view" value={view} onChange={e=>go(e.currentTarget.value)}>
           {queues.map(name=><option key={name} value={name}>{name}</option>)}
         </select>
       </div>
     </div>}
     {!customer&&!selected&&(inQueue&&view!=='Ticket queue'||['Overview','Performance','All tickets','Exhibitions','Satisfaction','Live inbox'].includes(view)||!!event||!!since||!!until)&&<div data-care-filters="" className="flex flex-wrap items-center gap-2">
       <select className="min-h-11 rounded-xl px-3 max-w-full" aria-label="Exhibition" value={event} onChange={e=>setEvent(e.target.value)}><option value="">All exhibitions</option>{events.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>
       <Input className="w-auto" type="date" aria-label="From date UTC" value={since} onChange={e=>setSince(e.target.value)}/>
       <Input className="w-auto" type="date" aria-label="Through date UTC" value={until} onChange={e=>setUntil(e.target.value)}/>
       <Button variant="ghost" onClick={()=>{setSince('');setUntil('');setEvent('')}}>Reset</Button>
     </div>}
     {!selected&&view==='Overview'&&dashboardDesign==='current'&&<WorkspaceOverview
       role={manager?'Care manager':'Care agent'} activity="Tickets" dates={records.map(t=>t.created)}
       metrics={['Open',manager?'Critical':'Priority','Pending','Overdue','In progress','Escalations','Resolved'].map(key=>[
         key,records.filter(filters[key]).length,()=>go(key)
       ])}/>}
     {!selected&&view==='Overview'&&dashboardDesign==='classic'&&<div className="care-metrics grid grid-cols-2 gap-4 md:grid-cols-4">
       {Object.entries(filters).filter(([key])=>(manager?['Open','Live queue','Critical','Overdue']:['Open','Pending','Priority','Overdue']).includes(key)).map(([key,match])=>
         <button key={key} className="kapt-card p-4 text-left" onClick={()=>go(key)}>
           <span className="text-sm text-muted-foreground">{key}</span>
           <span className="block font-display text-3xl font-semibold">{records.filter(match).length}</span>
         </button>)}
     </div>}
     <SurfaceCard className="space-y-4">
       {selected?current?<Thread key={current.id} ticket={current} revision={refresh} run={run} feed={feed} back={()=>{setSelected('');setNotice('')}}/>:pending?<Skeleton className="h-20"/>:<EmptyState title="Ticket unavailable" action={<Button onClick={()=>go('My tickets')}>Back to tickets</Button>}/>:
        view==='Exhibitions'?<>
          {search}
          {matchingEvents.map(e=>{
            const tickets=records.filter(t=>t.eventId===e.id&&t.open)
            let local
            try{local=new Intl.DateTimeFormat('en-CA',{timeZone:e.timeZone||'UTC',dateStyle:'short',timeStyle:'short'}).format(now)}catch{local=date(now)}
            return <div data-care-event="" key={e.id} className="space-y-2 border-b border-border py-4">
              <CardHeader title={e.name} subtitle={[e.organiserName,e.venue,e.city,e.country].filter(Boolean).join(' · ')}/>
              <p>{e.startDate} – {e.endDate} · {local} {e.timeZone||'UTC'}</p>
              <p>{e.expectedExhibitors||0} expected exhibitors · {e.staff.join(', ')||'No staff assigned'}</p>
              <p>{tickets.length} open · {tickets.filter(filters.Critical).length} critical · {tickets.filter(filters.Overdue).length} overdue</p>
              <Button variant="secondary" onClick={()=>{setEvent(e.id);go('Live inbox')}}>Open inbox</Button>
            </div>
          })}
          {!matchingEvents.length&&(noMatches||<EmptyState title={event?'No exhibitions match this filter':'No assigned exhibitions'}/>)}
        </>:
        view==='Ticket queue'?feed.queue.length?feed.queue.map(t=><p className="border-b border-border py-3" key={t.id}>{t.id} · {brandLabel(t.category)} · {t.eventName} · {t.priority} · Reply by {date(t.replyDue)}</p>):<EmptyState title="No eligible requests waiting"/>:
        view==='New request'&&context?<Request categories={feed.categories} run={run} context={context} open={id=>{setView('My tickets');open(id)}}/>:
        ['Team','Shifts'].includes(view)?<Team feed={feed} now={now} run={run}/>:
        sharedSettings&&policy?<Form key={view} run={run} op="settings" extra={{weights:policy.weights,targets:policy.targets}} label="Save settings" done={()=>{setPolicy(undefined);setNotice('Settings saved')}}>
          {view==='Departments'&&<>
          <label className="block">Departments, comma separated<Textarea name="departments" defaultValue={policy.departments.map(brandLabel).join(', ')}/></label>
          {Object.entries(policy.categories).map(([role,values])=><label key={role} className="block">{role} categories<span className="block text-sm text-muted-foreground">Available in {getTenantProfile().name} · {feed.catalog?.[role].map(brandLabel).join(', ')}</span><Textarea required name={role} defaultValue={values.map(brandLabel).join(', ')}/></label>)}
          </>}
          {view==='Automation'&&<>
          <h3>Routing weights · total must equal 100</h3>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {['Capacity','Expertise','Exhibition','Idle time','Continuity'].map((name,i)=><label key={name}>{name}<Input type="number" required min={0} max={100} value={policy.weights[i]} onChange={e=>setPolicy({...policy,weights:policy.weights.map((n,j)=>i===j?Number(e.target.value):n)})}/></label>)}
          </div>
          </>}
          {view==='Settings'&&<>
          <h3>SLA minutes · first reply and resolution</h3>
          {Object.entries(policy.targets).map(([key,values])=><div key={key} className="grid grid-cols-3 items-center gap-2">{key}
            {values.map((n,i)=><Input key={i} type="number" min={1} required aria-label={key+(i?' resolution':' reply')} value={n} onChange={e=>setPolicy({...policy,targets:{...policy.targets,[key]:values.map((v,j)=>i===j?Number(e.target.value):v)}})}/>)}
          </div>)}
          </>}
        </Form>:
        view==='Settings'?<><p>{me?.department} · {me?.zone} · {me?.start}–{me?.end}</p><p>Capacity {me?.capacity} units</p><p>{me?.categories.join(', ')}</p></>:
        view==='Performance'?<Reporting rows={records} team={feed.team.filter(a=>manager||a.uid===uid)}/>:
        view==='Notifications'&&!customer?<div ref={setHistoryHost}/>:
        view==='Notifications'?feed.alerts.length?feed.alerts.map(a=><Button key={a.at+a.ticket} variant="ghost" className="w-full justify-start" onClick={()=>open(a.ticket)}><Bell/>{a.label} · {a.ticket} · {date(a.at)}</Button>):<EmptyState title="No notifications yet"/>:
        view==='Activity logs'?feed.audit.length?feed.audit.map((a,i)=><p key={i} className="break-words text-sm">{date(a.at)} · {a.uid} · {a.action} · {a.target} {a.reason}</p>):<EmptyState title="No recorded actions"/>:
        view==='Satisfaction'?records.some(t=>t.rating)?records.filter(t=>t.rating).map(t=><p key={t.id}>{t.id} · {t.rating}/5 · {t.feedback}</p>):<EmptyState title="No ratings yet"/>:
        kind?<>
           {search}
           {manage&&<Form key={editing?.id||kind} run={run} op="resource" extra={{kind,id:editing?.id||''}} label={editing?'Update':'Create '+kind.toLowerCase()} done={()=>setEditing(undefined)}>
             <Input required name="title" aria-label="Title" placeholder="Title" defaultValue={editing?.title}/>
             {kind==='Incident'&&<select required name="eventId" aria-label="Exhibition" defaultValue={editing?.eventId||''} className="min-h-11 max-w-full rounded-xl px-3"><option value="">Choose exhibition</option>{feed.exhibitions.filter(e=>!editing||e.id===editing.eventId).map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select>}
             <Textarea required name="body" aria-label="Content" placeholder="Content" defaultValue={editing?.body}/>
             {editing&&kind==='Incident'&&<label className="block">Optional public update for all linked open requests<Textarea name="update" maxLength={2000}/></label>}
             {kind==='Article'&&<label className="block"><input type="checkbox" name="published" defaultChecked={editing?.published}/> Publish to customers</label>}
           </Form>}
           {!resources.length&&(noMatches||<EmptyState title="No entries in this view"/>)}
           {resources.map(r=><details key={r.id}><summary className="cursor-pointer font-semibold">{r.title}</summary><p className="whitespace-pre-wrap">{r.body}</p>
             {r.kind==='Incident'&&<p>{records.filter(t=>t.incident===r.id).length} linked tickets</p>}
             {manage&&<Button variant="secondary" onClick={()=>setEditing(r)}>Edit</Button>}</details>)}
        </>:<>
          {view==='Overview'&&<CardHeader title="Live inbox" subtitle="Open requests by next deadline"/>}
          {queue}
        </>}
     </SurfaceCard>
   </div>
 </div>
}
export function CustomerDesk({context}:{context:Context}){
 const {user}=useAuth()
 return <Desk key={user?.uid} context={context}/>
}
export default function CustomerCare(){
 const {user}=useAuth()
 return <StaffShell role="care" standalone={localRole==='customer'} preview={localCareEnabled&&<nav aria-label="Local Customer Care preview" className="flex flex-wrap items-center gap-2 text-sm">
       {localRole?<><strong className="mr-2">Test data only</strong>
         {previewRoles.map(role=><a key={role} href={previewLink(role)} aria-current={role===localRole?'page':undefined}
           className="rounded-full px-3 py-2 capitalize hover:underline aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">{role}</a>)}</>
         :<a className="underline" href={previewLink('admin')}>Open local Customer Care preview</a>}
     </nav>}>
     {localRole==='customer'?<SurfaceCard><CustomerDesk context={{page:'overview',workspaceId:'care-preview-workspace',exhibitionName:`${getTenantProfile().name} Preview Expo`}}/></SurfaceCard>:<Desk key={user?.uid}/>}
 </StaffShell>
}
