import {rememberEntry} from './workspaceEntry'
import {lazy,useState} from 'react'
import {ArrowRight,Check} from 'lucide-react'
import {useAuth} from '../../firebase/authContext'
import {buildPublicStandUrl} from '../../firebase/phase4Service'
import {clearDevice} from './useDraft'
import {Shell} from './Shell'
const Preview=lazy(()=>import('./Preview'))
import {SummaryCard} from './steps'
import {readFields,type Draft} from './flow'
import {useExhibitor,entry,steps,optional,params,message,type Step,type Form} from './exhibitorFlow'
import {EventCard,Personal,Company} from './ExhibitorCards'
import {Exhibition,Space,Interests,goals} from './ExhibitorSpace'
import {Designer,Phone,Code,QrActions} from './DigitalStand'
import {Services,Team} from './ExhibitorExtras'
import {Drawer} from '../../design-system/components/Primitives'
import {LegalDocumentView} from '../../components/LegalDocumentView'
import {getTenantProfile} from '../../tenant/tenantProfile'
import type {LegalDocument} from '../../content/legalDocuments'


export function ExhibitorSetup({seed,back}:{seed?:Draft;back:()=>void}){
 const {user}=useAuth()
 const {form,context,docs,error,fail,invalid,active,go,sync,finish,update,retry}=useExhibitor(seed)
 const [edits,edit]=useState<Form>()
 const [agreed,consent]=useState(false)
 const [inviteTeam,approve]=useState(false)
 const [terms,show]=useState<LegalDocument>()
 const [busy,wait]=useState(false)
 const [result,arrive]=useState<{pending?:boolean;workspace?:string}>()
 const local=params.get('salesLocal')==='buyer'?'salesLocal=buyer':''
 const home='/?'+local
 if(invalid||!context||!user)return <Shell role="exhibitor" title={invalid?'Check your invitation.':error?'Setup paused.':'Opening your invitation…'} hint={invalid?'The link may be expired, already used or linked to another account. Ask your organiser for a new link.':error||'Checking your exhibition details.'} back={back}>
   {error&&<button className="ob-primary" onClick={retry}>Retry</button>}
   {invalid&&<a href={home}>Return to {getTenantProfile().name}</a>}
 </Shell>
 const d=edits??form
 const event=context.events.find(e=>e.id===d.event)
 const link=context.links.find(l=>l.id===(d.invite||d.workspace)&&l.event===d.event)
 const pending=!link
 const ws=d.workspace||'ws-'+d.event.slice(0,32)+'-'+user.uid.slice(0,24)
 const url=buildPublicStandUrl(d.event,d.stand,ws)
 const index=steps.findIndex(s=>s[0]===active)
 const [,title,hint]=steps[index]
 const canSkip=optional.includes(active)
 const previewData=readFields({organisationName:d.company,displayName:d.name,country:d.country})
 const preview=active==='qr'?<Code url={url} company={d.company}/>:active==='page'?<Phone d={d} event={event}/>:
   <Preview role="exhibitor" data={previewData} stand={d}/>
 const set=(patch:Partial<Form>)=>{
   fail('')
   if(edits)edit({...d,...patch})
   else update({...d,...patch})
 }
 function move(id:Step){fail('');go(id);consent(false);approve(false)}
 function previous(){
   if(edits){edit(undefined);move('review')}
   else if(index===0)back()
   else move(steps[index-1][0])
 }
 function problem(id:Step){
   if(id==='person'&&(d.name.trim().length<2||!d.position.trim()||(d.phone&&!/^[+]?[0-9][0-9\s().-]{5,29}$/.test(d.phone.trim()))))return 'Check your name, job title and phone number.'
   if(id==='company'&&(d.company.trim().length<2||!d.industry.trim()||!d.country.trim()))return 'Enter your company, industry and country.'
   if(id==='event'&&(!event||((d.invite||d.workspace)&&!link)))return 'Select an available exhibition or check your invitation.'
   if(id==='team'&&!pending&&(d.team.some(m=>!m.name.trim()||!/^\S+@[^@\s]+\.\S+$/.test(m.email)||m.email.toLowerCase()===user?.email?.toLowerCase())||new Set(d.team.map(m=>m.email.toLowerCase())).size!==d.team.length))return 'Check teammate details. Each person needs a different email.'
   return ''
 }
 const missing=steps.find(([key])=>problem(key))
 async function next(skip=false){
   if(busy)return
   if(!skip&&problem(active)){fail(problem(active));return}
   if(active==='review'){
     if(missing){edit(form);move(missing[0]);return}
     if(!agreed||sync!=='Saved'||(d.team.length&&!pending&&!inviteTeam))return
     wait(true)
     try{
       const output=await finish(inviteTeam)
       clearDevice(user!.uid);arrive(output)
     }catch(e){fail(message(e))}finally{wait(false)}
     return
   }
   const complete=[...new Set([...d.completed,active])]
   const nextForm={...d,completed:complete}
   if(skip&&active==='team')nextForm.team=[]
   if(skip&&active==='goals')nextForm.goals=[]
   if(skip&&active==='services')nextForm.services=[]
   if(edits){
     update(nextForm);edit(undefined);move('review');return
   }
   let cursor=index+1
   while(cursor<steps.length-1){
     const key=steps[cursor][0]
     const known=(key==='person'||key==='company')&&!problem(key)
     if(!known&&!(key==='event'&&link)&&!(key==='team'&&pending))break
     if(!complete.includes(key))complete.push(key)
     cursor++
   }
   update(nextForm);move(steps[cursor][0])
 }
 if(link?.completed)return <Shell role="exhibitor" title="Your workspace is ready." hint={event?.name||link.company} back={back}>
   <a className="ex-launch" href={home+'&workspace='+encodeURIComponent(link.id)+'#exhibitor/overview'}>Open workspace <ArrowRight/></a>
 </Shell>
 if(result){
   const dashboard=home+'&workspace='+encodeURIComponent(ws)+'#exhibitor/'
   return <Shell role="exhibitor" preview={preview} title={result.pending?'Access requested.':'Welcome to your exhibition workspace, '+d.name.split(' ')[0]+'.'}
     hint={result.pending?'Your request is with the organiser. Your stand is private until you receive and accept an invitation.':event?.name+' · '+(d.stand||'Stand pending allocation')}>
     <div className="ob-stack">
       {!result.pending&&<>
         {d.team.length>0&&<p>{d.team.length} team invitation(s) recorded · Pending</p>}
         {!d.publish&&<a href={dashboard+'leads'}>Finish your visitor page and QR</a>}
         {d.publish&&!d.booking&&<a href={dashboard+'leads'}>Set up appointments</a>}
         {d.services.length>0&&<a href={dashboard+'exclusives'}>Explore selected services</a>}
         {d.goals.includes('New leads')&&<a href={dashboard+'leads'}>Prepare lead capture</a>}
         {!d.team.length&&<a href={dashboard+'team'}>Add your team</a>}
       </>}
       <a className="ex-launch" onClick={result.pending||!user||context?.links.some(l=>l.completed)?undefined:rememberEntry(user.uid,'exhibitor',event?.name||d.stand)} href={result.pending?home:dashboard+'overview'}>{result.pending?`Return to ${getTenantProfile().name}`:'Open workspace'} <ArrowRight/></a>
     </div>
   </Shell>
 }
 const items:[Step,string,string][]=[
   ['person','Contact',[d.name,d.position,user.email,d.phone].filter(Boolean).join(' · ')],
   ['company','Business',[d.company,d.industry,d.country].join(' · ')],
   ['event','Exhibition',event?.name||'Select an exhibition'],
   ['stand','Stand',[link?.stand||d.stand||'Pending allocation',d.hall,d.size,d.type,d.sides&&d.sides+' open sides'].filter(Boolean).join(' · ')],
   ['goals','Goals',d.goals.join(', ')],
   ['page','Visitor page',pending||!d.publish?'Private':d.booking?'Publish with bookings':'Publish with QR sharing'],
   ['qr','QR code',pending||!d.publish?'Reserved':'Ready to activate'],
   ['services','Services',d.services.join(', ')],
   ['team','Team',d.team.map(m=>m.name+' · '+m.email+' · '+m.role).join(', ')]
 ]
 return <Shell title={title} hint={hint} role="exhibitor" preview={preview} back={busy?undefined:previous}
   status={<span className="ob-sync" role="status">{edits?'Editing':sync==='Saved'?<><Check size={16}/> Saved</>:sync}</span>}
   progress={{index:1+steps.slice(0,index).filter(([k])=>!optional.includes(k)).length,total:steps.length-optional.length,optional:canSkip}}>
   <form className="ob-stack ex-form" onSubmit={e=>{e.preventDefault();void next()}}>
     {active==='start'&&(event?<EventCard event={event} link={link}/>:<article className="ex-card"><small>Exhibitor setup</small><h2>{d.company||'Your exhibition workspace'}</h2><p>Connect to an exhibition, prepare your stand and create your visitor QR.</p></article>)}
     {active==='person'&&<Personal d={d} set={set} email={user.email||''}/>}
     {active==='company'&&<Company d={d} set={set}/>}
     {active==='event'&&<Exhibition context={context} d={d} set={set} event={event} link={link} fixed={!!entry}/>}
     {active==='stand'&&<Space d={d} set={set} link={link}/>}
     {active==='goals'&&<Interests items={goals} selected={d.goals} change={goals=>set({goals})}/>}
     {active==='page'&&<Designer d={d} set={set} pending={pending}/>}
     {active==='qr'&&<QrActions url={url} live={d.publish&&!pending}/>}
     {active==='services'&&<Services available={context.services} value={d.services} change={services=>set({services})}/>}
     {active==='team'&&<Team members={d.team} change={team=>set({team})}/>}
     {active==='review'&&<>
       {pending&&<p>You’re requesting access. Your contact details and company will be shared with the organiser of {event?.name}. No workspace will be activated yet.</p>}
       {items.filter(([id])=>!(pending&&id==='team')).map(([id,title,value])=><SummaryCard key={id} title={title}
         rows={[{label:problem(id)?'Required':optional.includes(id)?'Optional':'',value:problem(id)||value||'Skipped'}]}
         onEdit={!busy&&!(id==='event'&&entry)?()=>{edit(form);move(id)}:undefined}/>)}
       {!pending&&d.team.length>0&&<label className="ex-check"><input type="checkbox" checked={inviteTeam} onChange={e=>approve(e.target.checked)}/>Create the listed team invitations</label>}
       <div className="ex-tools">{docs.map(doc=><button key={doc.title} type="button" onClick={()=>show(doc)}>{doc.title}</button>)}</div>
       <label className="ex-check"><input type="checkbox" checked={agreed} onChange={e=>consent(e.target.checked)}/>I agree to the Terms of Service and Privacy Policy.</label>
     </>}
     {error&&<p role="alert">{error} {sync==='Unsaved'&&<button type="button" onClick={retry}>Retry save</button>}</p>}
     <div className="ob-actions">
       {edits?<button type="button" onClick={previous}>Cancel</button>:canSkip&&<button type="button" onClick={()=>next(true)}>Skip</button>}
       <button className="ob-primary" disabled={busy||(active==='review'&&!missing&&(!agreed||sync!=='Saved'||!!(!pending&&d.team.length&&!inviteTeam)))}>
        {busy?'Saving…':edits?'Save changes':active==='start'?'Set up my workspace':active==='review'?missing?'Complete required details':pending?'Request access':'Create my workspace':active==='team'?'Review':'Continue'} <ArrowRight size={18}/>
       </button>
     </div>
   </form>
   {terms&&<Drawer open onClose={()=>show(undefined)} title={terms.title} ariaLabel={terms.title}><div className="h-full overflow-y-auto p-6"><LegalDocumentView document={terms}/></div></Drawer>}
 </Shell>
}
