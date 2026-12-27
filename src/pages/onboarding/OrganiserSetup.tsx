import {lazy,useState} from 'react'
import {ArrowRight,Check} from 'lucide-react'
import {useAuth} from '../../firebase/authContext'
import {Shell} from './Shell'
import {clearDevice} from './useDraft'
import type {Draft} from './flow'
import {steps,problem,usePlan,optional,cleanUrl,type Plan} from './organiserFlow'
import {Identity,EventDetails} from './OrganiserDetails'
import {Planning} from './OrganiserPlanning'
import {Billing,Review,Arrival} from './OrganiserReview'
import './exhibitor.css'
import './organiser.css'
const Preview=lazy(()=>import('./OrganiserPreview'))

export default function OrganiserSetup({seed,back}:{seed?:Draft;back:()=>void}){
 const {user,signOutUser}=useAuth()
 const {ctx,d:form,index,docs,error,sync,update,move,fail,finish,message,retry}=usePlan(seed)
 const [editing,edit]=useState<Plan>(),[busy,wait]=useState(false),[consent,accept]=useState(false)
 const [result,arrive]=useState<{id:string;status:string}>()
 const home=new URLSearchParams(location.search).get('salesLocal')==='buyer'?'/?salesLocal=buyer':'/?'
 if(!ctx||!user)return <Shell title={error?'Setup paused.':'Opening your setup…'} hint={error||'Looking for saved plans.'} role="organiser" back={back}>
  {error&&<button className="ob-primary" onClick={retry}>Retry</button>}
 </Shell>
 const d=editing||form
 const [id,title,hint]=steps[index]
 const preview=<Preview d={d} id={id}/>
 if(result)return <Arrival firstUid={ctx.returning?undefined:user.uid} {...{d,result,home,preview}}/>
 const set=(patch:Partial<Plan>)=>{fail('');const next={...d,...patch};if(editing)edit(next);else update(next)}
 const go=(n:number)=>{accept(false);fail('');move(n)}
 function previous(){
   if(editing){edit(undefined);go(steps.length-1)}
   else if(index)go(index-1)
   else if(ctx?.returning)location.assign(home+'#organiser/overview')
   else back()
 }
 async function next(skip=false){
   if(busy||!user)return
   const issue=problem(id,d)
   if(issue&&!skip){fail(issue);return}
   if(id==='review'){
     const invalid=steps.findIndex(([step])=>problem(step,d))
     if(invalid>=0){edit(d);go(invalid);fail(problem(steps[invalid][0],d));return}
     if(!consent||sync!=='Saved')return
     wait(true)
     try{const out=await finish();clearDevice(user.uid);arrive(out)}
     catch(e){fail(message(e))}finally{wait(false)}
     return
   }
   const plan={...d,done:[...new Set([...d.done,id])]}
   if(id==='organisation')plan.website=cleanUrl(d.website)
   if(id==='event')plan.officialWebsite=cleanUrl(d.officialWebsite)
   if(editing){update(plan);edit(undefined);go(steps.length-1);return}
   let n=index+1
   while(n<=2&&!problem(steps[n][0],plan)){plan.done.push(steps[n][0]);n++}
   update(plan);go(n)
 }
 const props={d,set,ctx}
 const start=ctx.locked?'Open my organisation':'Create my organisation'
 const label=editing?'Save changes':index===0?start:id==='review'?d.existing?'Save exhibition plan':'Create exhibition workspace':'Continue'
 const total=steps.filter((_,i)=>!optional(i)).length
 const count=steps.slice(0,index).filter((_,i)=>!optional(i)).length
 return <Shell role="organiser" title={title} hint={index===0&&ctx.locked?'Continue with your organisation. You can plan a new show or revisit an existing one.':hint}
   preview={preview} back={busy?undefined:previous} progress={{index:count+1,total,optional:optional(index)}}
   status={<span className="ob-sync" role="status">{editing?'Editing':sync==='Saved'?<><Check size={16}/> Saved</>:sync}</span>}>
   <form className="ob-stack ex-form org-form" onSubmit={e=>{e.preventDefault();void next()}}>
     {index<3&&<Identity {...props} id={id} email={user.email||''}/>}
     {index===3&&<EventDetails {...props}/>}
     {optional(index)&&<Planning {...props} id={id}/>}
     {id==='billing'&&<Billing d={d}/>}
     {id==='review'&&<Review {...{d,docs,consent,accept,busy}} open={n=>{edit(d);go(n)}}/>}
     {error&&<p role="alert">{error}</p>}
     {sync==='Unsaved'&&<button type="button" onClick={retry}>Retry save</button>}
     <div className="ob-actions">
       {editing?<button type="button" onClick={previous}>Cancel</button>:optional(index)&&<button type="button" onClick={()=>void next(true)}>Skip</button>}
       <button className="ob-primary" disabled={busy||(id==='review'&&(!consent||sync!=='Saved'))}>{busy?'Saving…':label} <ArrowRight size={18}/></button>
     </div>
     {index>0&&!editing&&<button type="button" className="org-exit" disabled={sync!=='Saved'||busy} onClick={()=>ctx.returning?location.assign(home+'#organiser/overview'):void signOutUser()}>Save and finish later{!ctx.returning?' · Sign out':''}</button>}
   </form>
 </Shell>
}
