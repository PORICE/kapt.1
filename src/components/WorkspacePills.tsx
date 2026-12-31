import {useLayoutEffect, useRef, useState} from 'react'
import '../design-system/shortcuts.css'
import {Popover} from 'radix-ui'
import {Check, ChevronDown, Search} from 'lucide-react'

type Destination = {id:string; label:string; active:boolean; onClick:()=>void}

export function WorkspacePills({items, preferred, sections, counts={}}:{sections?:[string,string[]][]; counts?:Partial<Record<string,number>>;items:Destination[]; preferred:string[]}) {
  const host=useRef<HTMLElement>(null)
  const probe=useRef<HTMLDivElement>(null)
  const [limit,setLimit]=useState(1)
  const [open,setOpen]=useState(false)
  const [query,setQuery]=useState('')
  const sorted=[...new Set([...preferred,...items.map(i=>i.id)])].flatMap(id=>items.filter(i=>i.id===id))
  const current=sorted.find(i=>i.active)
  const label=(i:Destination)=>i.label+(counts[i.id]?' · '+counts[i.id]:'')
  const labels=JSON.stringify(sorted.map(label))
  const active=sorted.findIndex(i=>i.active)
  useLayoutEffect(()=>{
    const bar=host.current!
    const ruler=probe.current!
    function fit(){
      const widths=Array.from(ruler.children,el=>el.getBoundingClientRect().width+4)
      const available=bar.clientWidth-16
      let n=Math.min(7,widths.length)
      while(n>1){
        const visible=widths.slice(0,n)
        if(active>=n) visible[n-1]=widths[active]
        const required=visible.reduce((a,b)=>a+b,0)+(n<widths.length?108:0)
        if(required<=available)break
        n--
      }
      setLimit(n)
    }
    const observer=new ResizeObserver(fit)
    observer.observe(bar)
    observer.observe(ruler)
    fit()
    return ()=>observer.disconnect()
  },[labels,active])
  const visible=sorted.slice(0,limit)
  if(current && !visible.includes(current))visible[visible.length-1]=current
  const hidden=sorted.filter(i=>!visible.includes(i))
  const needle=query.trim().toLowerCase()
  const candidates=needle?sorted:hidden
  const groups=sections??[['',items.map(i=>i.id)] as [string,string[]]]
  const matches=groups.map(([group,ids])=>({
    group,rows:candidates.filter(i=>ids.includes(i.id)&&(group+' '+i.label).toLowerCase().includes(needle))
  })).filter(g=>g.rows.length)
  return <nav ref={host} aria-label="Workspace shortcuts" className="workspace-pills ds2-shortcuts">
    <div className="pill-ruler" aria-hidden="true" ref={probe}>{sorted.map(i=><span key={i.id}>{label(i)}</span>)}</div>
    <div className="pill-strip">
    {visible.map(i=><button key={i.id} type="button" aria-label={'Go to '+label(i)} title={i.label}
      aria-current={i.active?'page':undefined} onClick={i.onClick}>{label(i)}</button>)}
    {hidden.length>0 && <Popover.Root open={open} onOpenChange={value=>{setOpen(value);setQuery('')}}>
      <Popover.Trigger className="pill-more">More <span>{hidden.length}</span><ChevronDown size={14}/></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="ds2-destinations" align="end" sideOffset={8} collisionPadding={12} aria-label="More pages">
          <label><Search size={16}/><input type="search" placeholder="Find a page" aria-label="Find a page" value={query} onChange={e=>setQuery(e.target.value)}/></label>
          {matches.length===0 && <p role="status">No matching pages</p>}
          {matches.map(({group,rows})=><div key={group} role="group" aria-label={group||'Pages'}>
            {group&&<h2>{group}</h2>}
            {rows.map(i=><button type="button" key={i.id} aria-current={i.active?'page':undefined}
            onClick={()=>{setOpen(false);setQuery('');i.onClick()}}>
            {label(i)}{i.active?<Check size={16}/>:visible.includes(i)&&<small>In bar</small>}
          </button>)}
          </div>)}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>}
    </div>
  </nav>
}
