import {useState,useEffect} from 'react'
import {Play,Pause,RotateCcw} from 'lucide-react'
export function OverviewTimer({demo=false}:{demo?:boolean}){
 const [time,tick]=useState(demo?155:0)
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
 <div><div className="figure">{[Math.floor(time/60),time%60].map(n=>String(n).padStart(2,'0')).join(':')}</div><small>{demo?'Live demo':run?'Running':'Paused'}</small></div></div>
 <div className="between"><div className="row"><button aria-label="Start timer" aria-pressed={run} onClick={()=>start(true)}><Play size={17}/></button><button aria-label="Pause timer" onClick={()=>start(false)}><Pause size={17}/></button></div>
 <button aria-label="Reset timer" className="dark" onClick={()=>{start(false);tick(0)}}><RotateCcw size={17}/></button></div></div>
}
