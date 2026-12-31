import {useState, type ReactNode} from 'react'
import {ArrowUpRight, Building, Check, ChevronDown, Mail, Monitor, Users, UserPlus, Zap} from 'lucide-react'
import {useAuth} from '../firebase/authContext'
import {dashboardDesign} from '../design-system/rollout'
import {asDate} from '../utils/phase9'
import {OverviewTimer} from './OverviewTimer'
import '../preview/design-system-2.css'
import '../design-system/overview.css'

type Metric = [string,number|string,()=>void]
type Props = {
  calendarDay?:string
  role:string
  metrics:Metric[]
  activity:string
  dates:unknown[]
  schedule?:{date:unknown,title:string}[]
  preparation?:{title:string,done:boolean,due?:string,toggle?:()=>void}[]
  children?:ReactNode
}
const icons=[Users,UserPlus,Monitor,Mail,Zap]
const day=86400000
const iso=(d:Date)=>d.toISOString().slice(0,10)

export function WorkspaceOverview({role,calendarDay,metrics,activity,dates,schedule,preparation,children}:Props){
  const {user}=useAuth()
  const [open,expand]=useState(1)
  const [selected,select]=useState(6)
  const [offset,shift]=useState(0)
  if(dashboardDesign==='classic')return <>{children}</>
  const name=user?.displayName || role
  const done=preparation?.filter(t=>t.done).length??0
  const total=preparation?.length??0
  const progress=total?Math.round(done*100/total):0
  const today=calendarDay?new Date(calendarDay):new Date()
  const week=Array.from({length:7},(_,i)=>new Date(+today+(i-6)*day))
  const counts=new Map<string,number>()
  for(const value of dates){
    const date=asDate(value)
    if(date) counts.set(iso(date),(counts.get(iso(date))||0)+1)
  }
  const series=week.map(d=>counts.get(iso(d))||0)
  const peak=Math.max(1,...series)
  const monday=+today-((today.getUTCDay()+6)%7)*day+offset*7*day
  const calendar=Array.from({length:7},(_,i)=>new Date(monday+i*day))
  const entries=(schedule??dates.map(date=>({date,title:activity}))).flatMap(item=>{
    const date=asDate(item.date)
    if(!date)return []
    const index=calendar.findIndex(d=>iso(date)===iso(d))
    return index<0?[]:[{index,title:item.title}]
  }).sort((a,b)=>a.index-b.index)
  const label=(date:Date)=>date.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
  const portrait=user?.photoURL || (import.meta.env.DEV && user?.email?.endsWith('@care.example.invalid')
    ? new URL('../assets/images/avatar_ayesha_khan_1797893693507.jpg',import.meta.url).href : '')
  return <>
    <div className="ds2 workspace-overview">
      <section className="between snapshot">
        <div className="slices">{metrics.slice(0,4).map(([title,n,go])=>
          <div key={title}><button onClick={go}>{title}<span>{n}</span></button></div>)}</div>
        <div className="between totals">{metrics.slice(-3).map(([title,n,go],i)=>{
          const Icon=icons[i]
          return <button key={title} onClick={go}><span className="row"><Icon size={22}/><span>{n}</span></span>{title}</button>
        })}</div>
      </section>
      <div className="board">
        <div className="portrait between" style={portrait?{backgroundImage:'linear-gradient(transparent 45%,#171716cc),url('+JSON.stringify(portrait)+')'}:undefined}>
          {!portrait&&<strong aria-hidden>{name.split(' ').slice(0,2).map(s=>s[0]).join('')}</strong>}
          <div><h2>{name}</h2>{role}</div><button onClick={metrics[0][2]}>{metrics[0][0]} ↗</button>
        </div>
        <div className="panel activity">
          <div className="between"><h2>{activity}</h2><button aria-label={'Open '+metrics[0][0]} onClick={metrics[0][2]}><ArrowUpRight size={20}/></button></div>
          <div className="row"><span className="figure">{series.reduce((sum,n)=>sum+n,0)}</span> Last 7 days</div>
          <div className="bars">{week.map((date,i)=><button key={i} aria-pressed={selected===i} aria-label={label(date)+', '+series[i]+' '+activity} onClick={()=>select(i)}>
            <i style={{height:series[i]/peak*72+'%'}}>{selected===i&&<small>{series[i]}</small>}</i>{'SMTWTFS'[date.getUTCDay()]}</button>)}</div>
        </div>
        <OverviewTimer/>
        <div className="panel checklist">
          {preparation ? <>
            <div className="between"><h2>Preparation</h2><span className="figure">{progress}%</span></div>
            <div className="steps"><div>{done}<span>Done</span></div><div>{total-done}<span>Open</span></div><div>{metrics[2][1]}<span>Overdue</span></div></div>
            <div className="dark tasklist">
              <div className="between"><h2>Checklist</h2><span className="figure">{done}/{total}</span></div>
              {total===0&&<p>No tasks yet</p>}
              {preparation.slice(0,5).map((task,i)=>{
                const Icon=icons[i]
                return <button key={i} aria-pressed={task.done} disabled={!task.toggle} onClick={task.toggle}>
                  <span className="round"><Icon size={17}/></span>
                  <span>{task.title}<small>{task.due}</small></span><i>{task.done&&<Check size={14}/>}</i>
                </button>
              })}
              <button onClick={metrics[0][2]}>Open checklist <ArrowUpRight size={16}/></button>
            </div>
          </> : <>
          <div className="between"><h2>Workspace</h2><span className="figure">{metrics.length}</span></div>
          <div className="steps">{metrics.slice(0,3).map(([title,n])=><div key={title}>{n}<span>{title}</span></div>)}</div>
          <div className="dark tasklist">
            <div className="between"><h2>Quick access</h2><ArrowUpRight/></div>
            {metrics.map(([title,n,go],i)=>{const Icon=icons[i%icons.length]
              return <button key={title} onClick={go}><span className="round"><Icon size={17}/></span><span>{title}</span>{typeof n==='string'?<small>{n}</small>:<i>{n}</i>}</button>})}
          </div>
          </>}
        </div>
        <div className="panel folds">{metrics.slice(0,4).map(([title,n,go],i)=><div key={title}>
          <button aria-expanded={i===open} onClick={()=>expand(i===open?-1:i)}>{title}<ChevronDown size={18}/></button>
          {open===i&&<button className="row" onClick={go}><span className="round dark"><Building size={18}/></span>{n} {title.toLowerCase()} <ArrowUpRight size={16}/></button>}
        </div>)}</div>
        <div className="panel agenda">
          <div className="between"><button onClick={()=>shift(offset-1)}>Previous</button><strong>{label(calendar[0])} – {label(calendar[6])} · {calendar[6].getUTCFullYear()}</strong><button onClick={()=>shift(offset+1)}>Next</button></div>
          <div className="week">{calendar.map((date,i)=><div key={i}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}<br/>{date.getUTCDate()}</div>)}
            {entries.length===0?<p className="slot">No {schedule?'scheduled items':activity.toLowerCase()} this week</p>:
              entries.slice(0,2).map((entry,i)=><div key={i} className={'slot '+(i?'':'dark')} style={{left:Math.min(44,entry.index*14)+'%',top:i?'66%':'32%'}}>
                {entry.title}<small>{label(calendar[entry.index])}{i===1&&entries.length>2?' · +'+(entries.length-2)+' more':''}</small>
              </div>)}
          </div>
        </div>
      </div>
    </div>
    {children&&<details className="overview-details"><summary>{role} details</summary>{children}</details>}
  </>
}
