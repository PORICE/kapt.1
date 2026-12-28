import {useState} from 'react'
import {Moon, Sun, ArrowUpRight, Check, Clock, CircleAlert, Info, X} from 'lucide-react'

export function FoundationsLab(){
 const [night,setNight]=useState(false)
 const [blue,setBlue]=useState(false)
 const [system,setSystem]=useState(false)
 return <div className="worklab lookbook" data-night={night}>
 <div className="between wrap">
  <div className="row">{[false,true].map(v=><button key={String(v)} aria-pressed={night===v} className={night===v?'dark':''} onClick={()=>setNight(v)}>{v?<Moon size={16}/>:<Sun size={16}/>}{v?'Dark':'Light'}</button>)}</div>
  <div className="row"><span>Primary action</span>{[false,true].map(v=><button key={String(v)} aria-pressed={blue===v} className={blue===v?'dark':''} onClick={()=>setBlue(v)}>{v?'Blue':'Charcoal'}</button>)}</div>
 </div>
 <div className="spec-grid">
 <div className="type-poster">
 <div className="between"><h2>Urbanist</h2><span className="brand">kapt.</span></div>
 <div className="letters">Aa</div>
 <div className="between"><span>Light</span><span>Regular</span><strong>Medium</strong></div>
 </div>
 <div className="swatch-stack">{[['Sunshine','#FFDB61'],['Charcoal','#2F2F2F'],['Cool mist','#E3E5E7'],['White','#FFFFFF']].map(([n,c])=><div className="between" key={n} style={{background:c,color:n==='Charcoal'?'white':'#171716'}}>{n}<span>{c}</span></div>)}</div>
 <div className="data-poster">
 <div className="between"><h2>Exhibitor invoices</h2><ArrowUpRight size={20}/></div>
 <div className="row wrap">{[false,true].map(v=><button key={String(v)} aria-pressed={system===v} className={system===v?'gold':''} onClick={()=>setSystem(v)}>{v?'System sans':'Urbanist'}</button>)}</div>
 <div style={{fontFamily:system?'system-ui':'inherit',fontVariantNumeric:'tabular-nums'}}><div className="figure">$18,405.00</div>INV–0241 · Nairobi Design Collective</div>
 <div className="between wrap"><span>Solid · 100%</span><span className={'chip '+(blue?'blue':'ink')}>Preview · {blue?'Blue':'Charcoal'}</span></div>
 </div>
 </div>
 <div className="between wrap status-strip"><span>Translucent · 65%</span><div className="row wrap">
 <span className="signal ok"><Check/>Approved</span><span className="signal wait"><Clock/>Pending</span><span className="signal bad"><CircleAlert/>Overdue</span><span className="signal bad"><X/>Rejected</span><span className="signal info"><Info/>Read only</span>
 </div></div></div>
}
