import './design-system-2.css'
import './leads-lab.css'
import './FoundationsLab.css'
import {Glide} from './MotionExamples'
import {Overview,Snapshot} from './SystemExamples'
import {modules, type Role} from '../platform/config'
import {day} from '../platform/access'
import {dataModes,devices,defaults,events,packages,presets,scenario} from './scenario'
import {useEffect, useRef, useState} from 'react'
import {Clock, CodeXml, X, BookOpen, RotateCcw, BriefcaseBusiness, Building2, Headphones, MapPin, ShieldCheck, Store, UserRoundCog, Users, Wallet} from 'lucide-react'

export const roles=[
  ['Super Admin',ShieldCheck,'careLocal=admin','admin/overview'],
  ['Organiser',Building2,'careLocal=organiser','organiser/overview'],
  ['Exhibitor',Store,'careLocal=customer','exhibitor/overview'],
  ['Partner',BriefcaseBusiness,'careLocal=partner','partner/overview'],
  ['Visitor',MapPin,'salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&stand=A14&mode=qr',''],
  ['Sales agent',Wallet,'salesLocal=seller','sales/home'],
  ['Sales lead',Users,'salesLocal=lead','sales/team'],
  ['Customer Care agent',Headphones,'careLocal=agent','care/overview'],
  ['Customer Care manager',UserRoundCog,'careLocal=manager','care/overview'],
] as const


const metrics:Record<Role,string[][]>={
  Exhibitor:[['Tasks completed','Stand approvals','Bookings','Meetings'],['Leads','Hot leads','Stand visits','Meetings'],['Qualified leads','Follow-ups','Meetings held','Downloads']],
  Organiser:[['Exhibitors','Activations','Pending stands','Visitors'],['Visitors','Active stands','Check-ins','Incidents'],['Attendance','Exhibitors','Feedback','Reports']],
  Partner:[['Requests','Quotes','Bookings','Listings'],['Deliveries','Installations','Requests','Orders'],['Returns','Collections','Settlements','Orders']],
  Visitor:[['Saved stands','Meetings','Resources','Exhibitors']],
  Salesperson:[['Sales','Customers','Activations','Pending payments']],
  'Customer Care':[['Assigned tickets','Urgent','Escalations','Resolved']],
  'Super Admin':[['Exhibitions','Accounts','Licenses','Critical alerts']],
}
const key='kapt:workstation:panel'
export default function QuickLogin(){
  const dialog=useRef<HTMLDialogElement>(null)
  const [open,setOpen]=useState(()=>sessionStorage.getItem(key)==='1')
  const [tracker,setTracker]=useState('')
  useEffect(()=>{
    if(open) dialog.current?.showModal()
    else dialog.current?.close()
    sessionStorage.setItem(key,open?'1':'0')
    if(!open)setTracker('')
  },[open])
  async function readTracker(){
    if(tracker)return setTracker('')
    try{
      const response=await fetch('/__kapt_dev/tracker',{method:'POST'})
      if(!response.ok)throw Error()
      setTracker((await response.json()).tracker)
    }catch{setTracker('Tracker unavailable. Check workstation access.')}
  }
  const [index,select]=useState(()=>Number(sessionStorage.getItem('kapt:dev:role')??2)||0)
  const [replay,setReplay]=useState("")
  const [reload,refresh]=useState(0)
  const [options,setOptions]=useState(()=> {
    try{return {...defaults,...JSON.parse(sessionStorage.getItem('kapt:scenario')||'{}')} as typeof defaults}
    catch{return defaults}
  })
  const update=(patch:Partial<typeof defaults>)=>setOptions(old=>({...old,...patch}))
  useEffect(()=>{sessionStorage.setItem('kapt:scenario',JSON.stringify(options))},[options])
  const [name,,query,hash]=roles[index]??roles[0]
  const role:Role=name.startsWith('Sales')?'Salesperson':name.startsWith('Customer')?'Customer Care':name as Role
  const src='/?'+query+'&compare=1'+(hash?'&quickLogin=1#'+hash:'')
  const model=scenario(options,role)
  const data=options.data
  const dismiss=()=>setReplay('')
  const retry=()=>update({data:defaults.data})
  const {event,phase,now,eventDay,access,price,pages,active,remaining}=model
  const {opens,resultsEnd}=event.dates
  const info=phase==='Live'?'Day '+eventDay:phase==='Prepare'?Math.ceil((opens-now)/day)+' days to go':now>=resultsEnd?'Closed':Math.ceil((resultsEnd-now)/day)+' days left'
  const [waiting,setWaiting]=useState(data==='Slow network')
  useEffect(()=>{
    setWaiting(data==='Slow network')
    if(data!=='Slow network')return
    const timer=setTimeout(()=>setWaiting(false),2400)
    return ()=>clearTimeout(timer)
  },[data,reload])
  const labels=metrics[role][modules.indexOf(phase)]??metrics[role][0]
  const scale=([0,0,1,6,175,30][dataModes.indexOf(data)]??3)*(event.venue==='KICC'?1:2)
  const figures=[5,1,9,2].map(v=>v*scale)
  const note=({'Incomplete profile':'Complete your profile','Pending payments':'Payment confirmation pending','Pending activation':'Activation required'} as Record<string,string>)[data]
  const focus=active?pages[1]??pages[0]:pages[0]
  const welcome=phase==='Prepare'?'Get ready for opening':phase==='Live'?'Welcome to exhibition day':'Review your exhibition'
  const guidance:Record<string,string>={
    Onboarding:role+' · Start with '+focus,
    Opening:'Welcome to '+event.name,
    'Phase transition':welcome+' · '+info,
    Notifications:note??(active?focus+' · '+(scale?'Sample activity updated':'No recent activity'):'License · '+access),
  }
  const [detail,setDetail]=useState(-1)
  useEffect(()=>setDetail(-1),[name,phase,options,reload])
  const simulation=(
<div className="dev-sample" data-phase={phase}>
    {replay&&<div className="panel dark between" role="status"><span>{replay} · {guidance[replay]}</span><button onClick={dismiss}>Dismiss</button></div>}
    <div className="between wrap">
      <div><small>Developer preview · {role} · {phase}</small><h2>{event.name}</h2>
      <p>{event.venue} · {model.clock.replace('T',' ')} · {event.dates.zone}</p></div>
      <div><small>{phase}</small><h2>{info}</h2></div>
    </div>
    <div className="row wrap" aria-label="Proposed destinations">{pages.map(page=><span key={page}>{page}</span>)}</div>
    {note&&<p role="status">{note}</p>}
    {!active?<div className="panel"><Clock/><h2>{access}</h2><p>{access==='Review'?'Basic contacts only. Capture has closed.':remaining.length?'Available to add · '+remaining.map(m=>m.module).join(', '):'Check license status before opening this workspace.'}</p></div>
    :data==='Error'?<div className="panel" role="alert">Sample data could not load. <button onClick={retry}>Retry</button></div>
    :waiting||data==='Loading'?<div className="panel" role="status">Loading sample records…</div>
    :scale===0?<div className="panel"><Users/><h2>{data==='New exhibitor'?'Welcome to your stand':'No activity yet'}</h2>
      <button onClick={retry}>Load sample records</button></div>
    :<>
      <Snapshot labels={labels} values={figures.map(String)} totals={[]} captions={[]} selected={Math.max(detail,0)} onSelect={setDetail}/>
      <Overview key={name+phase+options.event} go={()=>setDetail((Math.max(0,detail)+1)%labels.length)} sample={{
        metric:labels[Math.max(detail,0)],
        series:Array.from({length:7},(_,i)=>{
          const n=figures[Math.max(detail,0)]
          const cumulative=[0,6,20,32,53,71,94,100]
          return Math.floor(n*cumulative[i+1]/100)-Math.floor(n*cumulative[i]/100)
        }),
        titles:['Exhibition','Workspace','Event clock','Access'],
        details:[event.name+' · '+event.venue,role+' · '+phase,model.clock.replace('T',' ')+' · '+event.dates.zone,
          role==='Exhibitor'?access:'Role permissions'],
      }}/>
    </>}
    {role==='Exhibitor'&&<div className="panel row">
      <Wallet size={20}/> <span>License · {access}<br/>{price?.chosen.join(' + ')||'No package'}</span>
      {price&&<strong>${price.total/100}</strong>}
    </div>}
    <p>Sample data · Changes stay in this preview.</p>
  </div>
  )
  return <div className="ds2 dev-tools">
    <button className="dev-launch dark" onClick={()=>setOpen(true)} aria-haspopup="dialog"><CodeXml size={18}/>Dev</button>
    <dialog className="lead-dialog dev-panel" aria-label="Developer preview" ref={dialog} onClose={()=>setOpen(false)}>
      <header className="between">
        <h2 className="row"><CodeXml size={20}/> Developer preview</h2>
        <div className="row">
          <button onClick={readTracker} aria-pressed={!!tracker}><BookOpen size={16}/>{tracker?'Back':'Tracker'}</button>
          <button className="round" aria-label="Exit developer mode" onClick={()=>setOpen(false)}><X size={18}/></button>
        </div>
      </header>
      {tracker?<pre tabIndex={0}>{tracker}</pre>:open && (
<div className="dev-studio">
    <aside className="worklab panel">
      <label>Device
        <select aria-label="Device" value={options.device} onChange={e=>update({device:e.target.value as keyof typeof devices})}>
          {Object.entries(devices).map(([device,width])=><option key={device} value={device}>{device}{width?' · '+width+'px':''}</option>)}
        </select>
      </label>
      <h2>Dashboard</h2>
      <div className="dev-roles">
        {roles.map(([label,Icon],i)=><button className={index===i?"ink":""} key={label} aria-pressed={index===i}
          onClick={()=>{select(i);sessionStorage.setItem('kapt:dev:role',String(i))}}>
          <Icon size={18} aria-hidden/>{label}
        </button>)}
      </div>
      {!options.current&&<>
      <label>Data
        <select aria-label="Data" value={options.data} onChange={e=>update({data:e.target.value})}>
          {dataModes.map(text=><option key={text}>{text}</option>)}
        </select>
      </label>
      <label>Exhibition
        <select aria-label="Exhibition" value={options.event} onChange={e=>update({event:+e.target.value})}>
          {events.map((event,i)=><option key={event.name} value={i}>{event.name}</option>)}
        </select>
      </label>
      <label>Event time · {model.event.dates.zone}
        <select aria-label="Event time" value={options.preset} onChange={e=>update({preset:+e.target.value,custom:model.clock})}>
          {presets.map((text,i)=><option key={text} value={i}>{text}</option>)}
        </select>
      </label>
      <input aria-label="Custom exhibition date and time" type="datetime-local" value={model.clock}
        onChange={e=>{if(e.target.value)update({preset:11,custom:e.target.value})}}/>
      <label>License
        <select aria-label="License" value={options.license} onChange={e=>update({license:e.target.value})}>
          {Object.keys(packages).map(text=><option key={text}>{text}</option>)}
        </select>
      </label>
      <label>Preview action
        <select aria-label="Preview action" value="" onChange={e=>{
          const action=e.target.value
          if(action==='Empty')update({data:'Empty account'})
          else {setReplay(action);refresh(n=>n+1)}
        }}>
          <option value="">Choose an action</option>
          <option>Onboarding</option><option>Opening</option><option>Phase transition</option>
          <option>Notifications</option><option>Empty</option>
        </select>
      </label>
      </>}
    </aside>
    <section>
      <div className="dev-context row wrap">
        <Glide items={['Simulation','Current dashboard']} label="Dashboard mode" value={Number(options.current)} onChange={i=>update({current:!!i})}/>
        {!options.current&&<Glide items={modules} label="Exhibition phase" value={modules.indexOf(phase)} onChange={i=>update({preset:[2,5,7][i]})}/>}

        <button onClick={()=>{setOptions(defaults);select(2);sessionStorage.setItem('kapt:dev:role','2');setReplay('');refresh(n=>n+1)}}>Reset</button>
        <button aria-label="Reload dashboard" onClick={()=>refresh(n=>n+1)}><RotateCcw size={15}/></button>
      </div>
      <div className="dev-stage">
        {options.current?<iframe onLoad={e=>{
          const frame=e.currentTarget
          frame.contentDocument?.addEventListener('keydown',event=>{
            if(event.key==='Escape'&&!event.defaultPrevented&&!frame.contentDocument?.querySelector('[role="dialog"],dialog[open],[aria-haspopup][aria-expanded="true"],[role="menu"]'))setOpen(false)
          })
        }} style={{width:devices[options.device]||"100%",maxWidth:"none"}} title="Local dashboard" key={src+reload} src={src}/>:<div className="dev-frame panel" style={{width:devices[options.device]||"100%"}}>
          {simulation}
        </div>}
      </div>
    </section>
  </div>
      )}
    </dialog>
  </div>
}
