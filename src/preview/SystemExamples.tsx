import {useState, useEffect} from 'react'
import {Users, UserPlus, Monitor, Check, Mail, Zap, Link, ArrowUpRight, Play, Pause, RotateCcw, ChevronDown, Search, Calendar, Building, MapPin, Clock} from 'lucide-react'

const photos = Object.values(import.meta.glob<string>('../assets/images/avatar_*.jpg',{eager:true,query:'?url',import:'default'}))
const people = ['Ayesha Khan','Daniel Ortiz','Lena Park','Omar Siddiqui','Ravi Mehta','Sara Malik']
const roles = ['Organiser','Exhibitor','Partner','Exhibitor','Partner','Exhibitor']
const cities = ['Nairobi','Kigali','Seoul','Dubai','Mumbai','Karachi']
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
const tasks = ['Confirm venue','Invite exhibitors','Upload floor plan','Review stand briefs','Send team passes']
const icons = [Monitor,Zap,Mail,Link,Users]

function Snapshot(){
 return <section className="between snapshot">
 <div className="slices">{['Confirmed','Pending','Available','Held'].map((v,i)=><div key={v} style={{flex:[20,16,50,14][i]}}>{v}<span>{[20,16,50,14][i]}%</span></div>)}</div>
 <div className="between totals">{[Users,UserPlus,Monitor].map((Icon,i)=><div key={i}><div className="row"><Icon size={22}/><span>{[78,56,203][i]}</span></div>{['Exhibitors','Partners','Leads'][i]}</div>)}</div>
 </section>
}

function Timer(){
 const [time,tick]=useState(155)
 const [run,start]=useState(false)
 useEffect(()=>{
  if(!run)return
  const id=setInterval(()=>tick(t=>t+1),1000)
  return ()=>clearInterval(id)
 },[run])
 return <div className="panel clockface"><h2>Session timer</h2>
 <div className="dial">
 <svg viewBox="0 0 120 120" aria-hidden="true">
 <circle cx="60" cy="60" r="51" fill="none" stroke="currentColor" strokeDasharray="0.8 4.54" style={{strokeWidth:5}}/>
 <circle cx="60" cy="60" r="51" fill="none" stroke="var(--sun)" strokeLinecap="round" pathLength="300" strokeDasharray={time%300+' 300'} transform="rotate(-90 60 60)" style={{strokeWidth:10}}/></svg>
 <div><div className="figure">{[Math.floor(time/60),time%60].map(n=>String(n).padStart(2,'0')).join(':')}</div><small>Live demo</small></div></div>
 <div className="between"><div className="row"><button aria-label="Start timer" aria-pressed={run} onClick={()=>start(true)}><Play size={17}/></button><button aria-label="Pause timer" onClick={()=>start(false)}><Pause size={17}/></button></div>
 <button aria-label="Reset timer" className="dark" onClick={()=>{start(false);tick(0)}}><RotateCcw size={17}/></button></div></div>
}

function Checklist(){
 const [done,set]=useState([0,1])
 return <div className="panel checklist">
 <div className="between"><h2>Preparation</h2><span className="figure">{done.length*20}%</span></div>
 <div className="steps">{['Done','Open','Later'].map((v,i)=><div key={v}>{[done.length,5-done.length,0][i]}<span>{v}</span></div>)}</div>
 <div className="dark tasklist"><div className="between"><h2>Show tasks</h2><span className="figure">{done.length}/5</span></div>
 {tasks.map((v,i)=>{const Icon=icons[i]; const checked=done.includes(i)
 return <button key={v} aria-pressed={checked} onClick={()=>set(checked?done.filter(x=>x!==i):[...done,i])}><span className="round"><Icon size={17}/></span>
 <span><span style={{textDecoration:checked?'line-through':'none'}}>{v}</span><small>Apr {12+i}, 10:30</small></span><i>{checked&&<Check size={14}/>}</i></button>})}</div></div>
}

function Agenda(){
 const [offset,shift]=useState(0)
 const date=new Date(2027,3,12+offset*7)
 return <div className="panel agenda">
 <div className="between"><button onClick={()=>shift(offset-1)}>Previous</button><strong>{date.toLocaleString('en-GB',{month:'long',year:'numeric'})}</strong><button onClick={()=>shift(offset+1)}>Next</button></div>
 <div className="week"><div>{['8:00','9:00','10:00','11:00'].map(t=><small key={t}>{t}</small>)}</div>
 {days.slice(0,6).map((day,i)=><div key={day}>{day}<br/>{new Date(2027,3,12+offset*7+i).getDate()}</div>)}
 {['Team briefing','Exhibitor check-in'].map((v,i)=><div key={v} className={'between slot '+(i?'':'dark')}><span>{v}<small>{i?'Main entrance':'Hall A'}</small></span><div>{photos.slice(i,i+3).map(src=><img key={src} src={src} alt=""/>)}</div></div>)}</div></div>
}

export function Overview({go}:{go:(s:string)=>void}){
 const [open,expand]=useState(1)
 const [day,select]=useState(5)
 const leads=[14,36,29,21,37,46,12]
 return <><Snapshot/><div className="board">
 <div className="portrait between" style={{backgroundImage:'linear-gradient(transparent 55%,#221a13aa),url('+photos[0]+')'}}><div><h2>Ayesha Khan</h2>Event organiser</div><button onClick={()=>go('Directory')}>Team ↗</button></div>
 <div className="panel activity"><div className="between"><h2>Leads</h2><button aria-label="View insights" onClick={()=>go('Insights')}><ArrowUpRight size={20}/></button></div>
 <div className="row"><span className="figure">{leads.reduce((a,b)=>a+b)}</span> This week</div>
 <div className="bars">{leads.map((n,i)=><button key={i} aria-pressed={i===day} aria-label={days[i]+', '+n+' leads'} onClick={()=>select(i)}><i style={{height:n*1.2+'%'}}>{day===i&&<small>{n}</small>}</i>{days[i][0]}</button>)}</div></div>
 <Timer/><Checklist/>
 <div className="panel folds">{['Exhibition','Stand details','Access badges','Venue contacts'].map((title,i)=><div key={title}><button aria-expanded={i===open} onClick={()=>expand(open===i?-1:i)}>{title}<ChevronDown size={18}/></button>
 {open===i&&<div className="row"><span className="round dark"><Building size={18}/></span>{['Aviation Expo · April 2027','Hall A · Stand C14','4 team passes','Ayesha Khan · Organiser'][i]}</div>}</div>)}</div>
 <Agenda/></div></>
}

export function Directory(){
 const [query,search]=useState('')
 const [role,filter]=useState('All')
 const [active,select]=useState(2)
 const rows=people.map((name,i)=>({name,i})).filter(({name,i})=>(role==='All'||roles[i]===role)&&(name+' '+cities[i]).toLowerCase().includes(query.toLowerCase()))
 return <><Snapshot/><div className="between wrap"><div className="row wrap filters">{['All','Organiser','Exhibitor','Partner'].map(v=><button aria-pressed={role===v} className={role===v?'dark':''} key={v} onClick={()=>filter(v)}>{v}</button>)}</div>
 <label className="row"><Search size={18}/><input aria-label="Search people" placeholder="Name or city" value={query} onChange={e=>search(e.target.value)}/></label></div>
 <div className="panel roster"><table><thead><tr>{['Name','Role','Location','Registration','Status'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{rows.map(({name,i})=><tr key={name} onClick={()=>select(i)} className={active===i?'gold':''}><td><button aria-pressed={i===active}><img alt="" src={photos[i]}/>{name}</button></td><td>{roles[i]}</td><td>{cities[i]}</td><td>{10+i} Apr 2027</td><td><span className={i%3?'badge':'badge pending'}>{i%3?'Confirmed':'Pending'}</span></td></tr>)}</tbody></table>{!rows.length&&<button onClick={()=>{filter('All');search('')}}>No matches · Clear filters</button>}</div></>
}

export function Schedule(){
 const [day,pick]=useState(14)
 const [who,select]=useState(0)
 return <div className="schedule"><div className="panel"><h2>Team</h2>{people.map((name,i)=><button className="person" aria-pressed={who===i} key={name} onClick={()=>select(i)}><img alt="" src={photos[i]}/><span>{name}<small>{roles[i]}</small></span><i style={{background:'linear-gradient(90deg,var(--sun) '+(20+i*7)+'%,var(--ink) 0 75%,#ddd 0)'}}/></button>)}</div>
 <div className="panel"><h2>April 2027</h2><div className="month">{days.map(v=><small key={v}>{v}</small>)}{Array.from({length:30},(_,i)=><button key={i} aria-label={'April '+(i+1)} aria-pressed={day===i+1} className={day===i+1?'gold':''} onClick={()=>pick(i+1)}>{i+1}</button>)}</div></div>
 <div className="panel record"><div className="cover"/><img alt="" src={photos[who]}/><h2>{people[who]}</h2>
 {[Calendar,Clock,MapPin,Building].map((Icon,i)=><p key={i} className="row"><Icon size={16}/>{['Date','Shift','City','Role'][i]}<i/>{[day+' April',day%2?'Morning':'Afternoon',cities[who],roles[who]][i]}</p>)}
 <h2>Documents</h2><div className="row"><span>Pass · PDF</span><span>Brief · DOC</span></div></div>
 </div>
}

function FloorPlan(){
 const [area,choose]=useState(1)
 const zones=['Main stage','Exhibitor hall','Lounge','Demo area','Meeting rooms','Registration']
 const counts=[32,64,18,40,21,28]
 return <section className="panel plan">
 <div className="between wrap"><h2>Leads by location</h2><span aria-live="polite">{zones[area]} · {counts[area]} leads</span></div>
 <div className="zones">{zones.map((zone,i)=><button key={zone} aria-pressed={i===area} onClick={()=>choose(i)}><span>{counts[i]}</span>{zone}</button>)}</div>
 </section>
}

export function Insights(){
 const [month,pick]=useState(3)
 const values=[30,78,63,108,87,130]
 return <div className="gallery">
 <div className="panel"><h2>Lead activity</h2><div className="figure">{values[month]} leads</div>
 <svg viewBox="0 0 300 155" role="img" aria-label="Lead activity from January to June compared with last year">
 <path d="M10 115 Q65 60 110 95 T200 80 T290 58" stroke="currentColor" fill="none" strokeDasharray="4 4"/>
 <path d="M10 120 C35 120 38 72 66 72 S95 87 122 87 S150 42 178 42 S205 63 234 63 S262 20 290 20" fill="none" stroke="var(--sun)" style={{strokeWidth:5}}/>
 <circle cx={10+56*month} cy={150-values[month]} r="6" fill="var(--ink)"/></svg>
 <div className="between months">{['Jan','Feb','Mar','Apr','May','Jun'].map((v,i)=><button className={month===i?'dark':''} key={v} onClick={()=>pick(i)}>{v}</button>)}</div></div>
 <div className="panel"><h2>Stand allocation</h2><div className="gauge"><div className="figure">65%</div></div><div className="between"><span>130 assigned</span><span>70 available</span></div></div>
 <div className="panel dark"><h2>Recent activity</h2>{people.slice(0,4).map((v,i)=><p className="row" style={{marginTop:20}} key={v}><img src={photos[i]} alt=""/>{v}<small style={{marginLeft:'auto'}}>{['Joined','Invited','Checked in','Joined'][i]}</small></p>)}</div>
 <FloorPlan/>
 </div>
}
