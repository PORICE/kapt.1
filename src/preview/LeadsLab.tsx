import {useEffect,useRef,useState} from 'react'
import {animate,motion,useMotionValue} from 'motion/react'
import {useDragTilt} from './useDragTilt'
import {ArrowUpRight, CalendarDays, Crown, GripVertical, Plus, Search, Users, Wallet} from 'lucide-react'
import {LeadDialog,stages,type SampleLead} from './LeadDialog'
import './leads-lab.css'

export const portraits=Object.values(import.meta.glob<string>('../assets/images/avatar_*.jpg',{eager:true,query:'?url',import:'default'}))
const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0})
const empty:SampleLead={id:0,name:'',company:'',email:'',rating:'Warm',priority:'None',owner:'',interest:'',value:0,followUp:'',notes:''}
function samples():SampleLead[]{
 return ['Ayesha Khan','Daniel Ortiz','Lena Park','Omar Siddiqui','Ravi Mehta','Sara Malik'].map((name,i)=>{
  const date=new Date()
  date.setDate(date.getDate()+[4,3,0,6,1,2][i])
  return {...empty,id:i+1,name,image:portraits[i],email:name.toLowerCase().replace(' ','.')+'@example.com',
   company:['Acacia Studio','Lakeview Textiles','Nuru Logistics','Mara Foods','Jua Energy','Delta Solar'][i],
   interest:['Product catalogue','Wholesale pricing','Distribution deal','Samples','Site visit','Annual supply'][i],
   value:[1200,4500,18000,800,6400,12500][i],rating:stages[i%3],priority:i===2?'VIP':i===4?'Decision Maker':'None',
   followUp:[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-'),
   owner:i%2?'Maya':'Alex',notes:['Send the new collection.','Discuss pricing for 50 units.','Arrange a call with the procurement team.','Prepare a sample pack.','Confirm a date for the visit.','Review the volume discount.'][i]}
 })
}
type Rating=SampleLead['rating']
function TiltTicket({lead,children,over,move,disabled}:{disabled:boolean;lead:SampleLead;children:React.ReactNode;over:(stage:string)=>void;move:(rating:Rating)=>void}){
 const {angle,tilt,reduced}=useDragTilt()
 const x=useMotionValue(0),y=useMotionValue(0)
 const start=useRef<{id:number;x:number;y:number;time:number}|null>(null)
 const [active,setActive]=useState(false)
 const listeners=useRef<AbortController|null>(null)
 useEffect(()=>()=>listeners.current?.abort(),[])
 function lane(e:PointerEvent){
  const name=document.elementsFromPoint(e.clientX,e.clientY).find(el=>el.matches('.lead-grid > .lead-lane'))?.getAttribute('data-stage')
  return stages.find(s=>s===name)
 }
 function finish(stage?:Rating){
  if(!start.current)return
  start.current=null
  listeners.current?.abort()
  setActive(false);over('');angle.set(0)
  if(stage&&stage!==lead.rating)move(stage)
  for(const v of [x,y])animate(v,0,reduced?{duration:0}:{type:'spring',stiffness:330,damping:27})
 }
 return <motion.article className={'lead-ticket '+(active?'moving':'')} style={{x,y,rotate:reduced?0:angle}}>
  {children}
  <div className="between lead-foot"><small title={lead.owner}>{lead.owner?.split(' ')[0]||'Unassigned'}</small>
   <span title={'Drag '+lead.name+' to another rating'}
    onPointerDown={e=>{
     if(disabled||!e.isPrimary||e.button!==0||start.current)return
     e.preventDefault()
     e.currentTarget.setPointerCapture(e.pointerId)
     x.stop();y.stop()
     start.current={id:e.pointerId,x:e.clientX-x.get(),y:e.clientY-y.get(),time:e.timeStamp}
     setActive(true)
     listeners.current=new AbortController()
     const options={signal:listeners.current.signal,capture:true}
     window.addEventListener('pointermove',event=>{
      const p=start.current
      if(!p||p.id!==event.pointerId)return
      if(!event.buttons){finish();return}
      const next=event.clientX-p.x
      tilt((next-x.get())/Math.max(1,event.timeStamp-p.time))
      p.time=event.timeStamp;x.set(next);y.set(event.clientY-p.y)
      over(lane(event)??'')
     },options)
     window.addEventListener('pointerup',event=>{if(start.current?.id===event.pointerId)finish(lane(event))},options)
     window.addEventListener('blur',()=>finish(),{signal:options.signal})
     window.addEventListener('keydown',event=>{if(event.key==='Escape')finish()},options)
    }}
    onLostPointerCapture={()=>finish()} onPointerCancel={()=>finish()}>
    <GripVertical size={18}/>
   </span>
  </div>
 </motion.article>
}
export type BoardData={
 leads:SampleLead[]
 team:string[]
 commit:(next:SampleLead,previous?:SampleLead)=>Promise<void>
}
export function LeadsLab({data,capture=false}:{data?:BoardData;capture?:boolean}={}){
 const [preview,set]=useState(()=>data?[]:samples())
 const leads=data?.leads??preview
 const [busy,lock]=useState(false)
 const [failure,fail]=useState('')
 const editing=(v?:SampleLead)=>{if(!busy){fail('');edit(v)}}
 const [draft,edit]=useState<SampleLead|undefined>(()=>capture&&data?{...empty,id:leads.length+1}:undefined)
 const [query,search]=useState('')
 const [vip,filter]=useState(false)
 const [target,over]=useState('')
 const [status,say]=useState('')
 useEffect(()=>{
  if(!status||failure)return
  const timeout=window.setTimeout(()=>say(''),3000)
  return ()=>window.clearTimeout(timeout)
 },[status,failure])
 const rows=leads.filter(l=>(!vip||l.priority==='VIP')&&[l.name,l.company,l.email,l.owner,l.interest].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const total=rows.reduce((sum,l)=>sum+l.value,0)
 async function persist(v:SampleLead,previous?:SampleLead){
  if(busy||!data)return false
  lock(true);fail('')
  try {await data.commit(v,previous);return true}
  catch(error){
   const message=error instanceof Error?error.message:'Could not save. Try again.'
   fail(message);say(message);return false
  }finally{lock(false)}
 }
 async function save(v:SampleLead){
  if(data){
   if(!await persist(v,draft?.name?draft:undefined))return
  }else set(old=>old.some(l=>l.id===v.id)?old.map(l=>l.id===v.id?v:l):[v,...old])
  edit(undefined);filter(false);search('');say(v.name+' saved in '+v.rating+'.')
 }
 return <div className="lead-lab">
 <div className="between wrap lead-tools">
  <div className="row wrap"><button className={!vip?'dark':''} aria-pressed={!vip} onClick={()=>filter(false)}>All leads</button><button aria-pressed={vip} className={vip?'dark':''} onClick={()=>filter(true)}><Crown size={16}/>VIP</button></div>
  <div className="row wrap"><label className="row"><Search size={16}/><input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Find a lead" aria-label="Find a lead"/></label>
  <button className="dark" onClick={()=>editing({...empty,id:leads.length+1})}><Plus size={16}/>Add lead</button></div>
 </div>
 <div className="between wrap lead-stats"><div className="row wrap"><Users size={18}/>{rows.length} leads <Wallet size={18}/>{money.format(total)} estimated</div>
 <small role="status">{status||(data?'Drag a handle or open a card to change rating.':'Sample board · Drag a handle or open a card to change rating.')}</small></div>
 {!rows.length&&<div className="between panel">No matching leads<button onClick={()=>{search('');filter(false)}}>Clear filters</button></div>}
 <div className="lead-grid">{stages.map(stage=>{
  const group=rows.filter(l=>l.rating===stage)
  return <section key={stage} aria-label={stage+' leads'} className={'lead-lane '+(target===stage?'landing':'')}
   data-stage={stage}>
   <div className="lead-head between"><h2>{stage}</h2><span>{group.length}</span></div>
   {group.map(l=><TiltTicket key={l.id} lead={l} over={over} disabled={busy} move={async rating=>{
    if(data){if(!await persist({...l,rating},l))return}else
    set(old=>old.map(item=>item.id===l.id?{...item,rating}:item))
    say(l.name+' moved to '+rating+'.')
   }}>
    <button className="open-lead" aria-label={'Manage '+l.name} onClick={()=>editing(l)}>
     <span className="between"><span className="row lead-person">{l.image?<img alt="" src={l.image}/>:<span>{l.name[0]}</span>}<span><strong>{l.name}</strong><small>{l.company||'Independent'}</small></span></span><ArrowUpRight size={18}/></span>
     <span className="row wrap">{l.priority!=='None'&&<span className="lead-priority">{l.priority}</span>}{l.interest||'General enquiry'}</span>
     <span className="between wrap"><strong>{money.format(l.value)}</strong><small className="row"><CalendarDays size={15}/>{l.followUp?new Date(l.followUp+'T12:00:00').toLocaleDateString('en-GB',{month:'short',day:'numeric'}):'No date'}</small></span>
    </button>
   </TiltTicket>)}
   {!group.length&&<p>Drop a lead here or add a {stage.toLowerCase()} lead.</p>}
   <button className="lane-add" aria-label={'Add '+stage+' lead'} onClick={()=>editing({...empty,id:leads.length+1,rating:stage})}><Plus size={16}/>Add lead</button>
  </section>
 })}</div>
 {!data&&<small>Sample changes reset when you leave Leads or refresh.</small>}
 {draft&&<LeadDialog live={!!data} busy={busy} message={failure} team={data?.team} lead={draft} save={save} close={()=>edit(undefined)}/>}
 </div>
}
