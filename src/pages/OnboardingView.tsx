import { lazy, useEffect, useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { useAuth } from '../firebase/authContext'
import { completeUserOnboarding } from '../firebase/kaptService'
import { normaliseUrl } from '../utils/format'
import { LegalDocumentView } from '../components/LegalDocumentView'
import { Drawer } from '../design-system/components/Primitives'
import { getLegalDocumentForDisplay } from '../firebase/legalService'
import type { LegalDocument } from '../content/legalDocuments'
import { Account } from './onboarding/Account'
import { WelcomeStage, intentKey } from './onboarding/WelcomeStage'
import { SelectCards, Shell } from './onboarding/Shell'
import { SummaryCard } from './onboarding/steps'
import { clearDevice, useDraft } from './onboarding/useDraft'
import { readFields, fields, flow, roles, resume, incomplete, validate, type StepId, type Draft } from './onboarding/flow'

const ExhibitorSetup=lazy(()=>import('./onboarding/ExhibitorSetup').then(m=>({default:m.ExhibitorSetup})))

const PartnerSetup=lazy(()=>import('./onboarding/PartnerSetup'))
const OrganiserSetup=lazy(()=>import('./onboarding/OrganiserSetup'))
type Props = {onComplete:()=>void;onBrowseVisitor:()=>void}
export function OnboardingView(props:Props) {
  const {user,signOutUser,privateContact}=useAuth()
  const params=new URLSearchParams(location.search)
  const direct=params.has('invite')||params.get('setup')==='exhibitor'
  const partner=params.get('setup')==='partner'
  if(!user&&partner)return <Account initial="signin" role="partner" back={props.onBrowseVisitor}/>
  const organiser=params.get('setup')==='organiser'
  if(!user&&organiser)return <Account initial="signin" role="organiser" back={props.onBrowseVisitor}/>
  if(!user&&direct)return <Account initial="signin" role="exhibitor" back={props.onBrowseVisitor}/>
  if(!user)return <WelcomeStage visit={props.onBrowseVisitor}/>
  if(!user.emailVerified)return <Account initial="signin" role="" back={signOutUser}/>
  if(partner)return <PartnerSetup back={props.onBrowseVisitor}/>
  if(organiser)return <OrganiserSetup back={props.onBrowseVisitor}/>
  if(direct)return <ExhibitorSetup back={props.onBrowseVisitor}/>
  let intent=''
  try{intent=sessionStorage.getItem(intentKey)||''}catch{ /* Storage may be blocked */ }
  const seed=readFields({...privateContact,displayName:user.displayName||'',selectedRole:intent as Draft['selectedRole']})
  return <Setup {...props} uid={user.uid} seed={seed}/>
}

function Setup({uid,seed,onBrowseVisitor,onComplete}:Props & {uid:string;seed:Draft}) {
  const {user,refreshProfile}=useAuth()
  const {data,setData,status,retry,paused,sessionOnly}=useDraft(uid,seed)
  const [id,go]=useState<StepId>()
  const [editing,edit]=useState<Draft>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [checked,check]=useState(false)
  const [terms,show]=useState<LegalDocument>()
  const [docs,setDocs]=useState<LegalDocument[]>([])
  const [accepted,accept]=useState(false)
  useEffect(()=>{
    if(!data || id)return
    go(resume(data))
    try{sessionStorage.removeItem(intentKey)}catch{ /* Optional */ }
  },[data,id])
  useEffect(()=>{
    if(id!=='review') return
    let live=true
    Promise.all([getLegalDocumentForDisplay('terms'),getLegalDocumentForDisplay('privacy')])
      .then(result=>{if(live)setDocs(result)})
      .catch(()=>{if(live)setError('Could not load the terms. Please reload to retry.')})
    return ()=>{live=false}
  },[id])
  if(!data||!id||!user)return <Shell role={seed.selectedRole} title={status==='Unavailable'?'Let’s reconnect.':'Opening your setup…'} hint={status==='Unavailable'?'We couldn’t retrieve your private draft. Check your connection and retry.':'Checking for saved details.'} back={onBrowseVisitor}>
    {status==='Unavailable' && <button className="ob-primary" onClick={retry}>Retry</button>}
  </Shell>
  if(!sessionOnly&&data.selectedRole==='partner' && id!=='role')return <PartnerSetup seed={data} back={()=>go('role')}/>
  if(!sessionOnly&&data.selectedRole==='organiser' && id!=='role')return <OrganiserSetup seed={data} back={()=>go('role')}/>
  if(!sessionOnly&&data.selectedRole==='exhibitor' && id!=='role')return <ExhibitorSetup seed={data} back={()=>go('role')}/>
  const ready=sessionOnly||status==='Saved'
  const draft=editing??data
  const role=draft.selectedRole
  const steps=flow(role)
  const index=steps.findIndex(step=>step.id===id)
  const step=steps[index]
  const bad=step.keys.find(key=>validate(key,draft[key]))
  function change(patch:Partial<Draft>){
    const next={...draft,...patch}
    if(editing)edit(next)
    else setData(next)
  }
  function move(to:StepId){
    setError('');check(false);go(to)
    if(to!=='review')accept(false)
  }
  function back(){
    if(editing){edit(undefined);move('review')}
    else if(index)move(steps[index-1].id)
    else onBrowseVisitor()
  }
  async function submit(){
    if(!role || !user || !data || busy)return
    if(bad){check(true);document.getElementById('ob-'+bad)?.focus();return}
    if(editing){setData(editing);edit(undefined);move('review');return}
    if(id!=='review'){
      const next=steps.slice(index+1).find(s=>incomplete(s,draft)||(s.optional && s.keys.every(k=>!draft[k])))
      move(next?.id??'review')
      return
    }
    if(resume(data)!=='review'){move(resume(data));return}
    if(!accepted||docs.length!==2||!ready)return
    setBusy(true);paused.current=true;setError('')
    try{
      await completeUserOnboarding({
        ...data,uid,sessionOnly,email:user.email||'',displayName:data.displayName.trim(),role,
        organisationName:data.organisationName.trim(),country:data.country.trim(),
        phone:data.phone.trim(),website:normaliseUrl(data.website)||'',
        serviceLocations:role==='partner'?data.serviceLocations.trim():'',
        termsVersion:docs[0].version,privacyVersion:docs[1].version,
      })
      clearDevice(uid)
      await refreshProfile()
      onComplete()
    }catch{
      paused.current=false;setBusy(false)
      setError('We couldn’t confirm account setup. Check your connection and reload to check your saved progress.')
    }
  }
  const sync=<span role="status" className="ob-sync">{editing?'Editing':sessionOnly?'Draft sync unavailable':status==='Saved'?<><Check size={16}/> Saved</>:status}</span>
  return <Shell {...step} role={role} data={draft} status={sync} back={busy?undefined:back}
    progress={{index:index+1-steps.slice(0,index).filter(s=>s.optional).length,total:steps.filter(s=>!s.optional).length,optional:step.optional}}>
    <form className="ob-stack" noValidate onSubmit={e=>{e.preventDefault();void submit()}}>
      {sessionOnly&&<p className="text-sm">You can create your account here. Finish in this tab because changes won’t be saved until you create the account.</p>}
      {status==='Offline'&&<p role="alert">Changes haven’t synced. <button type="button" onClick={retry}>Retry save</button></p>}
      {status==='Conflict'&&<p role="alert">Another session saved changes. Copy your edits before you <button type="button" onClick={()=>location.reload()}>load the latest version</button>.</p>}
      {id==='role' && <SelectCards role={role} select={selectedRole=>change({selectedRole})} visit={onBrowseVisitor}/>}
      {id==='personal' && <SummaryCard title="Email" locked lockedHint="Verified" rows={[{label:'Account',value:user.email||''}]}/>}
      {step.keys.map(k=>{
        const [label,autoComplete,maxLength]=fields[k]
        const message=checked && validate(k,draft[k])
        return <div key={k}><label htmlFor={'ob-'+k}>{label}</label>
          <input id={'ob-'+k} value={draft[k]} required={!step.optional} autoComplete={autoComplete}
            type={k==='phone'?'tel':'text'} inputMode={k==='website'?'url':undefined}
            maxLength={maxLength} onChange={e=>change({[k]:e.target.value})}
            aria-invalid={!!message} aria-describedby={message?'err-'+k:undefined}/>
          {message && <p role="alert" id={'err-'+k}>{message}</p>}
        </div>
      })}
      {id==='review' && role && <>
        {steps.slice(0,-1).map(s=><SummaryCard key={s.id} title={{role:'Role',personal:'Contact',business:'Organisation',extras:'Additional details',review:''}[s.id]}
          rows={s.id==='role'?[{label:'Workspace',value:roles[role][0]}]:
            s.keys.map(k=>({label:String(fields[k][0]),value:data[k]||'Not provided'})).concat(s.id==='personal'?[{label:'Email',value:user.email||''}]:[])}
          onEdit={busy?undefined:()=>{edit(data);move(s.id)}}/>)}
        {role!=='exhibitor' && <p>Verification is required for restricted features.</p>}
        <div className="ob-consent"><input type="checkbox" id="ob-consent" checked={accepted} disabled={busy||!docs.length} onChange={e=>accept(e.target.checked)}/>
          <div><label htmlFor="ob-consent">I agree to the Terms of Service and Privacy Policy.</label>
          {docs.map(doc=><button key={doc.title} type="button" onClick={()=>show(doc)}>{doc.title}</button>)}</div>
        </div>
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="ob-actions">
        {editing?<button type="button" onClick={back}>Cancel</button>:step.optional?<button type="button" onClick={()=>{
          change(Object.fromEntries(step.keys.filter(k=>validate(k,draft[k])).map(k=>[k,''])))
          move('review')
        }}>Skip</button>:null}
        <button className="ob-primary" disabled={busy||!role||(id==='review'&&(!accepted||!ready))}>
          {busy?'Creating account…':editing?'Save changes':id==='review'?'Create account':step.optional?'Review':'Continue'} <ArrowRight/>
        </button>
      </div>
    </form>
    {terms && <Drawer open onClose={()=>show(undefined)} title={terms.title} ariaLabel={terms.title}><div className="h-full overflow-y-auto p-6"><LegalDocumentView document={terms}/></div></Drawer>}
  </Shell>
}
