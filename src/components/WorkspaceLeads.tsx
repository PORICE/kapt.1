import {useState} from 'react'
import {createPortal} from 'react-dom'
import {SlidersHorizontal} from 'lucide-react'
import {useAuth} from '../firebase/authContext'
import type {ExhibitorWorkspace} from '../firebase/kaptService'
import {createManualLead,updateWorkspaceLead,type WorkspaceLead} from '../firebase/phase4Service'
import '../preview/design-system-2.css'
import {LeadsLab,portraits,type BoardData} from '../preview/LeadsLab'
import type {SampleLead} from '../preview/LeadDialog'
import './workspace-leads.css'

const demoFaces=['Ayesha Khan','Daniel Ortiz','Lena Park','Omar Siddiqui','Ravi Mehta','Sara Malik']
function ticket(l:WorkspaceLead):SampleLead{
  const demo=import.meta.env.DEV && location.hostname==='localhost' && l.workspaceId==='care-preview-workspace' && l.id.startsWith('ds2-lead-')
  return {id:l.id,name:l.fullName,company:l.company,email:l.email,interest:l.interestCategory??'',
    rating:l.rating,priority:l.priorityTag??'None',value:l.estimatedValue,owner:l.assignedTo??'',
    followUp:l.followUpDate??'',notes:l.notes??'',image:demo?portraits[demoFaces.indexOf(l.fullName)]:undefined}
}

export function WorkspaceLeads({workspace,leads,owners,refresh,enabled,children,entry}:{
  entry?:'capture'|'meetings'
  workspace:ExhibitorWorkspace
  leads:WorkspaceLead[]
  owners:string[]
  refresh:()=>Promise<void>
  enabled:boolean
  children:React.ReactNode
}){
  const {user}=useAuth()
  const [tools,show]=useState<boolean|null>(entry==='meetings'?true:null)
  if(!enabled)return <>{children}</>
  const slot=document.getElementById('lead-tools-slot')
  const actor={actorUid:user?.uid??'',actorName:user?.displayName||'Workspace member'}
  const team=[...new Set([actor.actorName,...owners].map(n=>n.trim()).filter(n=>n&&n.length<=80))]
  const commit:BoardData['commit']=async(next,prev)=>{
    if(!user||!navigator.onLine)throw Error('Reconnect before saving this lead.')
    if(!next.company.trim())throw Error('Enter a company.')
    if(next.email!==prev?.email&&leads.some(l=>l.id!==next.id&&l.email.toLowerCase()===next.email.trim().toLowerCase()))throw Error('This email already belongs to a lead.')
    const record=(l:SampleLead)=>({fullName:l.name,email:l.email.trim(),company:l.company,rating:l.rating,
      priorityTag:l.priority,interestCategory:l.interest,estimatedValue:l.value,
      assignedTo:l.owner,followUpDate:l.followUp,notes:l.notes})
    try{
      if(prev){
        const original=record(prev)
        const changes=Object.fromEntries(Object.entries(record(next)).filter(([key,v])=>original[key as keyof typeof original]!==v))
        await updateWorkspaceLead({workspaceId:workspace.id,ownerUid:workspace.ownerUid,actor,leadId:String(prev.id),changes})
      }else{
        const result=await createManualLead({workspace,actor,existingLeads:leads,...record(next)})
        if(result.status==='duplicate')throw Error()
      }
    }catch{throw Error('Could not save this lead. Check your changes and try again.')}
    try {await refresh()}catch{throw Error('Saved. Reload the page to refresh this board.')}
  }
  const toggle=<button type="button" className="lead-tools-toggle" aria-label={tools?'Back to board':'Lead tools'} aria-pressed={!!tools} onClick={()=>show(!tools)}>
    <SlidersHorizontal size={16}/>{tools?'Back to board':'Lead tools'}
  </button>
  return <>
    {slot?createPortal(toggle,slot):toggle}
    <div className="ds2 workspace-leads" hidden={!!tools}>
      <h1>Leads</h1>
      <LeadsLab capture={entry==='capture'} data={{leads:leads.map(ticket),team,commit}}/>
    </div>
    {tools!==null&&<div hidden={!tools}><h1>Lead tools</h1>{children}</div>}
  </>
}
