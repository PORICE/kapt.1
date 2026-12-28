import {useEffect,useRef,useState} from 'react'
import {Check, ChevronDown, Crown, Search, X} from 'lucide-react'
import {Command} from 'cmdk'
import type {LeadPriorityTag,LeadRating} from '../firebase/phase4Service'

export const stages:LeadRating[]=['Cold','Warm','Hot']
const priorities:LeadPriorityTag[]=['None','VIP','Decision Maker','Key Account','Urgent']
export type SampleLead={
 id:number; name:string; email:string; company:string; image?:string; rating:LeadRating
 priority:LeadPriorityTag; owner:string; value:number; followUp:string; interest:string; notes:string
}
const team=['Alex','Maya','Samira','David','Grace','Joseph']
function SalesPicker({owner,choose}:{owner:string;choose:(name:string)=>void}){
 const [open,toggle]=useState(false)
 const trigger=useRef<HTMLButtonElement>(null)
 function close(){toggle(false);trigger.current?.focus()}
 return <div className="sales-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))toggle(false)}}
  onKeyDown={e=>{if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}}}>
  Assigned to
  <button type="button" ref={trigger} aria-expanded={open} aria-label={'Assigned to '+(owner||'Unassigned')} onClick={()=>toggle(!open)}>
   {owner||'Unassigned'}<ChevronDown size={16}/>
  </button>
  {open&&<Command label="Sales team" loop className="sales-list">
   <div className="row"><Search size={15}/><Command.Input autoFocus placeholder="Search team" aria-label="Search sales team"/></div>
   <Command.List>
    <Command.Empty>No team members found</Command.Empty>
    {['',...team].map(name=><Command.Item key={name} value={name||'Unassigned'} onSelect={()=>{choose(name);close()}}>
     {name||'Unassigned'}{name===owner&&<Check size={16}/>}
    </Command.Item>)}
   </Command.List>
  </Command>}
 </div>
}
export function LeadDialog({lead,close,save}:{lead:SampleLead;close:()=>void;save:(v:SampleLead)=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const [draft,set]=useState(lead)
 const [error,warn]=useState('')
 useEffect(()=>{
  const dialog=ref.current!
  dialog.showModal()
  return ()=>dialog.close()
 },[])
 function field(key:'name'|'company'|'email'|'owner'|'interest'|'followUp'|'notes'){
  return {value:draft[key],onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>set({...draft,[key]:e.target.value})}
 }
 return <dialog ref={ref} aria-labelledby="lead-title" className="lead-dialog" onCancel={close}>
  <form onSubmit={e=>{
   e.preventDefault()
   if(!draft.name.trim()){warn('Enter a contact name.');e.currentTarget.querySelector('input')?.focus();return}
   save({...draft,name:draft.name.trim(),company:draft.company.trim(),owner:draft.owner.trim()})
  }}>
   <div className="between"><h2 id="lead-title">{lead.name?'Manage lead':'Add lead'}</h2><button type="button" className="round" aria-label="Close without saving" onClick={close}><X size={18}/></button></div>
   <div className="lead-editor">
    <section>
     <div className="row lead-person">{draft.image?<img src={draft.image} alt=""/>:<span>{draft.name[0]||'+'}</span>}
      <div><h2>{draft.name||'New contact'}</h2>{draft.company||'Company'}</div>
     </div>
     <label>Contact name<input required maxLength={70} {...field('name')}/></label>
     {error&&<span role="alert">{error}</span>}
     <label>Email<input type="email" required {...field('email')}/></label>
     <label>Company<input maxLength={90} {...field('company')}/></label>
     <label>Interested in<input {...field('interest')} maxLength={70}/></label>
    </section>
    <section>
     <fieldset><legend>Lead rating</legend><div className="row">{stages.map(r=><button type="button" key={r} aria-pressed={r===draft.rating} className={r===draft.rating?'dark':''} onClick={()=>set({...draft,rating:r})}>{r}</button>)}</div></fieldset>
     <div className="lead-pair">
      <label><span><Crown size={14}/> Priority</span><select value={draft.priority} onChange={e=>set({...draft,priority:e.target.value as LeadPriorityTag})}>{priorities.map(p=><option key={p}>{p}</option>)}</select></label>
      <label>Estimated value · USD<input required type="number" min="0" max="999999999" step="0.01" defaultValue={draft.value} onChange={e=>set({...draft,value:e.target.valueAsNumber})}/></label>
      <SalesPicker owner={draft.owner} choose={owner=>set({...draft,owner})}/>
      <label>Follow-up date<input type="date" {...field('followUp')}/></label>
     </div>
     <label>Notes<textarea rows={3} placeholder="What’s the next step?" {...field('notes')}/></label>
    </section>
   </div>
   <div className="between wrap"><small>Preview only · No messages sent</small><div className="row">
    <button type="button" onClick={close}>Cancel</button><button className="dark" type="submit"><Check size={16}/>{lead.name?'Save changes':'Add to board'}</button>
   </div></div>
  </form>
 </dialog>
}
