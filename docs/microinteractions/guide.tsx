import '../../src/index.css'
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence } from 'motion/react'
import { Plus, X } from 'lucide-react'
import { toast, Toaster } from 'sonner'
import { usePointerEffects } from '@/components/motion/usePointerEffects'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { MovingRow } from '@/components/motion/MovingRow'
import { CountUp } from '@/components/motion/CountUp'
import { Indicator } from '@/components/motion/Indicator'
import { MorphIcon } from '@/components/motion/MorphIcon'
import { useSlide } from '@/components/motion/useSlide'
import { useMotionPreference } from '@/components/motion/useMotionPreference'
import { Button } from '@/components/ui/button'

const entries = [
  [
    "Button press",
    "CSS 0.98 press",
    "0.96 spring and release",
    "Design system reference → Component preview. Hold Space on Outline, then release."
  ],
  [
    "Tab indicator",
    "Selected fill jumps",
    "Shared fill slides and resizes",
    "Public calendar → switch List view and By month quickly. Try Leads and Connect too."
  ],
  [
    "Counters",
    "Metrics change instantly",
    "Visible metrics count once and retarget",
    "Organiser → Analytics or Partner → Overview. Switch away and back."
  ],
  [
    "Expanding details",
    "Content appears instantly",
    "Size and fade on existing details",
    "Exhibitor → Service directory → Request a quote → Cancel. Use a sample listing."
  ],
  [
    "Magnetic CTA",
    "Stationary action",
    "Desktop attraction bounded to 8px",
    "Organiser → Overview. Move the mouse across New exhibition without clicking."
  ],
  [
    "Spotlight",
    "Static cards",
    "Soft pointer highlight",
    "Move across Overview cards with a mouse. Compare with touch."
  ],
  [
    "Icon changes",
    "State icons swap",
    "Rotating disclosure and state icons",
    "Open the account menu, collapse the sidebar or toggle Add meeting in Connect."
  ],
  [
    "Action labels",
    "Tooltip pops in",
    "Label reveals without pushing siblings",
    "Collapse the sidebar. Tab through the icons and hover on desktop."
  ],
  [
    "Directional steps",
    "Instant step replacement",
    "Next enters from right and Back from left",
    "Use previous and next on an Overview insight or in public booking. Stop before submission."
  ],
  [
    "Sorting and filtering",
    "Rows jump",
    "Moved rows glide and briefly brighten",
    "Super Admin → Accounts. Sort a column twice and filter. Try public exhibition sorting."
  ],
  [
    "Drag and drop",
    "No reordering",
    "Deferred under Option A",
    "Existing Checklist order and controls stay unchanged."
  ],
  [
    "Interruptibility",
    "Entrance animations restart",
    "Reverse from current position",
    "Rapidly toggle sidebar and account menu. Open Help & Support and press Escape."
  ],
  [
    "Removal and Undo",
    "Rows disappear immediately",
    "Collapse removed rows and animate restored rows",
    "Use the safe replay here. Only existing bulk account decisions support Undo. Do not delete real tasks or expenses."
  ]
]
function Sample({id,after,on,change}: {id:number;after:boolean;on:boolean;change:(on:boolean)=>void}) {
  const slide = useSlide<HTMLDivElement>(after && id===9 && on ? 1 : 0)
  const amount = on ? 'KES 12,450' : 'KES 4,200'
  if(id===1) return <button>Hold to press</button>
  if(id===2) return <div>{['List','By month'].map((label,i)=><button key={label} className="demo-toggle" onClick={()=>change(!!i)}>
    {on===!!i && (after ? <Indicator group="guide" className="bg-white shadow-sm"/> : <span className="absolute inset-0 -z-10 rounded-lg bg-white shadow-sm"/>)}{label}
  </button>)}</div>
  if(id===3) return <strong className="text-xl">{after ? <CountUp>{amount}</CountUp> : amount}</strong>
  if(id===4) return <details open={on} className="demo-card" ><summary onClick={e=>{e.preventDefault();change(!on)}}>Exhibition</summary><p>Hall 1 · Stand A12</p><p>Open 9 am – 5 pm</p></details>
  if(id===5) return <button data-magnetic={after ? '' : undefined}>New exhibition</button>
  if(id===6) return <div tabIndex={0} className={'demo-card '+(after?'kapt-card':'')}>Exhibitors · 120</div>
  if(id===7) return <button aria-label="Toggle icon" onClick={()=>change(!on)}>{after ? <MorphIcon active={on} first={Plus} second={X}/> : on ? <X size={17}/> : <Plus size={17}/>}</button>
  if(id===8) return <div className="flex items-center gap-2"><button aria-label="Add meeting" onClick={()=>change(!on)} onFocus={()=>change(true)} onBlur={()=>change(false)}><Plus size={16}/></button>
    <span style={{clipPath:on?'inset(0)':'inset(0 100% 0 0)',transition:after?'clip-path 200ms':''}}>Add meeting</span></div>
  if(id===9) return <div ref={slide} className="demo-card">{on?'2 · Details':'1 · Date and time'}</div>
  if(id===12) return <div className={after?'demo-step demo-card':'demo-card'} style={{transform:on?'translateX(0)':'translateX(70%)',opacity:on?1:.5}}>Support</div>
  if(id===11) return <span>Checklist order stays fixed.</span>
  const rows = id===13 && on ? ['A','C'] : id===10 && on ? ['C','B','A'] : ['A','B','C']
  const row = (name:string)=><div className="demo-row" key={name}>Stand {name}</div>
  return <div className="w-full">{after ? <AnimatePresence initial={false}>{rows.map(name=><MovingRow key={name} as="div">{row(name)}</MovingRow>)}</AnimatePresence> : rows.map(row)}</div>
}
function Review({item,id,checked,toggle}: {item:string[];id:number;checked:boolean;toggle:()=>void}) {
  const [on,change]=useState(false)
  function replay() {
    change(!on)
    if(id===13) {
      if(!on) toast('Sample row hidden',{id:'undo',action:{label:'Undo',onClick:()=>change(false)}})
      else toast.dismiss('undo')
    }
  }
  return <article id={'mi-'+id}>
    <header><h2>{String(id).padStart(2,'0')} · {item[0]}</h2><label><input type="checkbox" checked={checked} onChange={toggle}/> Reviewed</label></header>
    <div className="pair">{[false,true].map(after=><section key={String(after)} className={after?'after':'before'}>
      <small>{after?'Option A':'Before'}</small><p>{item[after?2:1]}</p>
      <div className="stage"><Sample {...{id,after,on,change}}/></div>
    </section>)}</div>
    {id===11 ? <b>Deferred</b> : id===1 ? 'Press and hold each example.' : [5,6].includes(id) ? 'Move a mouse across each example.' :
      <Button size="sm" onClick={replay}>{id===13?(on?'Undo sample':'Hide sample row'):on?'Reverse':'Play comparison'}</Button>}
    <p><b>Check in KAPT</b> · {item[3]}</p>
  </article>
}
function Guide() {
  // Historical comparison only. Workspace glass owns pointer feedback.
  usePointerEffects()
  const [done,set]=useState<number[]>(()=>JSON.parse(localStorage.getItem('kapt-motion-review')||'[]'))
  const reduced=useMotionPreference()
  return <MotionProvider><main>
    <header><strong>KAPT / PHASE 8</strong><a href="/" target="_blank" rel="noopener">Open KAPT ↗</a></header>
    <h1>Motion review</h1>
    <p>These are interactive examples with sample data. The left side recreates the previous behaviour. The right side demonstrates the new interaction. No account or database is connected.</p>
    <header><output>{done.length} / 13 reviewed</output><span>{reduced?'Reduced motion on':'Motion on'} · 12 in scope / 1 deferred</span></header>
    {entries.map((item,i)=><Review key={i} item={item} id={i+1} checked={done.includes(i)} toggle={()=>{
      const next=done.includes(i)?done.filter(x=>x!==i):[...done,i]
      set(next)
      localStorage.setItem('kapt-motion-review',JSON.stringify(next))
    }}/>)}
    <Toaster/>
  </main></MotionProvider>
}
createRoot(document.getElementById('root')!).render(<Guide/>)
