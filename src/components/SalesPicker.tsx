import {useRef,useState} from 'react'
import {Check,ChevronDown,Search} from 'lucide-react'
import {Command} from 'cmdk'

export function SalesPicker({owner,choose,team,disabled=false}:{
  owner:string
  choose:(name:string)=>void
  team:string[]
  disabled?:boolean
}){
  const [open,toggle]=useState(false)
  const trigger=useRef<HTMLButtonElement>(null)
  function close(){toggle(false);trigger.current?.focus()}
  return <div className="sales-picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))toggle(false)}}
    onKeyDown={e=>{if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}}}>
    Assigned to
    <button type="button" disabled={disabled} ref={trigger} aria-expanded={open} aria-label={'Assigned to '+(owner||'Unassigned')} onClick={()=>toggle(!open)}>
      {owner||'Unassigned'}<ChevronDown size={16}/>
    </button>
    {open&&!disabled&&<Command label="Sales team" loop className="sales-list">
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
