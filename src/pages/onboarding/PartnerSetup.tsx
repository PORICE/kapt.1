import {rememberEntry} from './workspaceEntry'
import {useState} from 'react'
import {ArrowRight,Check,FolderOpen} from 'lucide-react'
import {useAuth} from '../../firebase/authContext'
import {normaliseUrl} from '../../utils/format'
import {Shell} from './Shell'
import {getTenantProfile} from '../../tenant/tenantProfile'
import {SummaryCard} from './steps'
import {SetupConsent} from './SetupConsent'
import {clearDevice} from './useDraft'
import type {Draft} from './flow'
import {useSetupDraft} from './useSetupDraft'
import {initial,steps,problem,resume,optional,labels,builds,supplies,services,type Business,type Context} from './partnerFlow'
import {PartnerPreview,Identity} from './PartnerDetails'
import {Work,Portfolio} from './PartnerWork'
import {Preferences} from './PartnerPreferences'

import './organiser.css'
import './partner.css'

export default function PartnerSetup({seed,back}:{seed?:Draft;back:()=>void}){
 const {user,signOutUser}=useAuth()
 const {ctx,d:form,index,docs,error,sync,update,move,fail,finish,message,retry}=useSetupDraft<Business,Context>('partnerSetup',initial,resume,seed)
 const [editing,edit]=useState<Business>(),[busy,wait]=useState(false),[consent,accept]=useState(false)
 const [submit,request]=useState(false),[result,arrive]=useState('')
 const local=new URLSearchParams(location.search).get('salesLocal')==='buyer'?'?salesLocal=buyer':''
 const base='/'+local+'#partner/'
 if(!ctx||!user)return <Shell role="partner" title={error?'Setup paused.':'Opening your business profile…'} hint={error||'Checking saved details.'} back={back}>
  {error&&<button className="ob-primary" onClick={retry}>Retry</button>}
 </Shell>
 const d=editing||form
 const preview=<PartnerPreview d={d}/>
 if(result)return <Shell role="partner" title="Welcome to your business workspace." hint={d.organisationName+' · Verification: '+result} preview={preview}>
   <div className="ob-stack">
    <article className="ex-card"><FolderOpen/><strong>Exhibition folders</strong><p>Confirmed projects appear here by exhibition. Saving an interest won’t create a project.</p></article>
    <div className="org-tasks">
     <a href={base+'profile'}>Verification and portfolio <ArrowRight size={16}/></a>
     {result==='Approved'?<a href={base+'service_quotes'}>Listings and quote requests <ArrowRight size={16}/></a>:<p>Listings and restricted requests unlock after approval.</p>}
     <p>Payout details can wait until you have work to settle.</p>
    </div>
    <a className="ex-launch" onClick={ctx.returning?undefined:rememberEntry(user.uid,'partner',d.organisationName)} href={base+'overview'}>Open workspace <ArrowRight/></a>
   </div>
 </Shell>
 const set=(patch:Partial<Business>)=>{fail('');const next={...d,...patch};if(editing)edit(next);else update(next)}
 const go=(n:number)=>{accept(false);request(false);fail('');move(n)}
 function previous(){
   if(editing){edit(undefined);go(9)}
   else if(index)go(index-1)
   else if(ctx?.returning)location.assign(base+'profile')
   else back()
 }
 const issue=(i:number)=>i===5&&ctx.portfolioRequired&&!d.work.length?'Add a portfolio image to continue.':problem(i,d)
 async function next(){
   if(busy||!user||!ctx)return
   if(issue(index)){fail(issue(index));return}
   if(index===9){
     const invalid=steps.findIndex((_,i)=>issue(i))
     if(invalid>=0){edit(d);go(invalid);fail(issue(invalid));return}
     if(!consent||sync!=='Saved')return
     wait(true)
     try{const out=await finish(submit);clearDevice(user.uid);arrive(out.status)}
     catch(e){fail(message(e))}finally{wait(false)}
     return
   }
   const plan={...d,done:[...new Set([...d.done,String(index)])]}
   if(index===2)plan.website=normaliseUrl(d.website)||''
   if(index===3){
     if(!builds(d)){plan.scope=plan.technical=plan.materials=''}
     if(!supplies(d))plan.products=''
     if(!services(d).length)plan.details=''
     plan.options=d.options.filter(k=>['Installation','Dismantling'].includes(k)?builds(d):supplies(d))
   }
   if(editing){update(plan);edit(undefined);go(9);return}
   let n=index+1
   while(n<=2&&!problem(n,plan)){plan.done.push(String(n));n++}
   update(plan);go(n)
 }
 const props={d,set,ctx,index}
 const cards=[
  ['Contact',d.displayName,d.position,d.phone],
  ['Business',d.organisationName,d.city,d.country,d.website,d.about],
  ['Services',...d.categories.map(k=>labels[k])],
  ['Capabilities',d.coverage,d.scope,d.products,d.details,...d.options],
  ['Portfolio',d.work.length?d.work.length+' examples':''],
  ['Verification',ctx.state,...ctx.requirements.map(r=>r.name+(d.evidence.some(f=>f.name===r.name)?' attached':' required'))],
  ['Exhibitions',...ctx.events.filter(e=>d.interests.includes(e.id)).map(e=>e.name)],
  ['Preferences',d.availability,d.billing,d.currency,...d.notices]
 ]
 const label=editing?'Save changes':index===0?'Set up my business':index===9?ctx.returning?'Save partner profile':'Create my partner workspace':'Continue'
 const required=steps.map((_,i)=>!optional(i,ctx))
 return <Shell role="partner" title={steps[index][0]} hint={steps[index][1]} preview={preview} back={busy?undefined:previous}
   progress={{index:1+required.slice(0,index).filter(Boolean).length,total:required.filter(Boolean).length,optional:!required[index]}}
   status={<span className="ob-sync" role="status">{editing?'Editing':sync==='Saved'?<><Check size={16}/> Saved</>:sync}</span>}>
   <form className="ob-stack ex-form org-form" onSubmit={e=>{e.preventDefault();void next()}}>
    {index<3&&<Identity {...props} email={user.email||''}/>}
    {(index===3||index===4)&&<Work {...props}/>}
    {index===5&&<Portfolio {...props}/>}
    {index>=6&&index<=8&&<Preferences {...props}/>}
    {index===9&&<>
      {cards.map(([title,...values],i)=><SummaryCard key={title} title={title} onEdit={busy?undefined:()=>{edit(d);go(i+1)}} rows={[{label:required[i+1]?'Required':'Optional',value:values.filter(Boolean).join(' · ')||'Not provided'}]}/>)}
      {['Not submitted','More information required'].includes(ctx.state)&&(ctx.requirements.some(r=>!d.evidence.some(f=>f.name===r.name))?
        <p>Complete the verification attachments to submit for review. You can still save your profile.</p>:
        <label className="ex-check"><input type="checkbox" checked={submit} onChange={e=>request(e.target.checked)}/>Submit my business profile{d.evidence.length?' and attached documents':''} for {getTenantProfile().name} verification</label>)}
      <SetupConsent {...{docs,consent,accept}}/>
    </>}
    {error&&<p role="alert">{error}</p>}
    {sync==='Unsaved'&&<button type="button" onClick={retry}>Retry save</button>}
    <div className="ob-actions">
     {editing?<button type="button" onClick={previous}>Cancel</button>:!required[index]&&<button type="button" onClick={()=>void next()}>Skip</button>}
     <button className="ob-primary" disabled={busy||(index===9&&(!consent||sync!=='Saved'))}>{busy?'Saving…':label} <ArrowRight size={18}/></button>
    </div>
    {index>0&&!editing&&<button className="org-exit" type="button" disabled={busy||sync!=='Saved'} onClick={()=>ctx.returning?location.assign(base+'profile'):void signOutUser()}>Save and finish later{!ctx.returning?' · Sign out':''}</button>}
   </form>
 </Shell>
}
