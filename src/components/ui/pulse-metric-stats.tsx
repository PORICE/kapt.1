'use client'

// Adapted from the supplied Pulse Metric Stats. Keep the SVG decorative and
// expose each actual value through a focusable control and the chart table.
import {useId, useState, type ReactNode} from 'react'
import {motion, useReducedMotion} from 'motion/react'
import {ArrowDownRight, ArrowUpRight, Minus} from 'lucide-react'
import {CountUp} from '../motion/CountUp'

export type PulsePoint = {label:string; value:number; display:string}

export function PulsePlot({points, title, selected, onSelect, baseline, labels=true, compact=false}:{
  points:PulsePoint[]; title:string; selected?:number; onSelect?:(index:number)=>void
  baseline?:number; labels?:boolean; compact?:boolean
}) {
  const id=useId()
  const reduced=useReducedMotion()
  const [hover,setHover]=useState<number>()
  const [pinned,setPinned]=useState<number>()
  if (!points.length) return <p className="text-sm text-muted-foreground">No data yet</p>
  const w=120,h=36
  const values=points.map(p=>p.value)
  const min=Math.min(baseline ?? Infinity,...values)
  const max=Math.max(...values)
  const pts=values.map((value,i)=>({
    x:values.length===1?w/2:i*w/(values.length-1),
    y:max===min ? (value===0?h-4:h/2) : h-4-(value-min)/(max-min)*(h-8)
  }))
  const line=pts.map(({x,y},i)=>(i?'L':'M')+x.toFixed(2)+','+y.toFixed(2)).join(' ')
  const area=line+' L120,36 L0,36 Z'
  const active=hover ?? selected ?? pinned
  const index=active!==undefined && pts[active] ? active : values.indexOf(max)
  const point=points[index]
  const left=(i:number)=>pts[i].x/w*100+'%'
  return <div className={labels?"pulse-chart kapt-trend":"pulse-chart"} role="group" aria-label={title}>
    <p className="pulse-readout" aria-live="polite">{point.label} · <b>{point.display}</b></p>
    <div className={compact?'pulse-plot pulse-compact':'pulse-plot'}>
      <motion.svg initial={reduced?false:{opacity:0}} whileInView={{opacity:1}}
        viewport={{once:true}} transition={{duration:reduced?0:.24,ease:'easeOut'}}
        viewBox="0 0 120 36"  aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".25"/>
            <stop offset="100%" stopColor="currentColor" stopOpacity="0"/>
          </linearGradient>
        </defs>
        {pts.length>1 && <>
          <path d={area} fill={'url(#'+id+')'}/>
          <path d={line} fill="none" stroke="currentColor" strokeWidth="1.75"
            strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
          />
        </>}
      </motion.svg>
      {points.map((p,i)=><button type="button" key={p.label+i}
        aria-label={p.label+': '+p.display}
        aria-pressed={onSelect?selected===i:pinned===i}
        className="pulse-point" data-active={i===index || undefined}
        style={{left:left(i),width:points.length===1?'100%':(i===0 || i===points.length-1?50:100)/(points.length-1)+'%', '--point-y':pts[i].y/h*100+'%'} as React.CSSProperties}
        onPointerEnter={e=>{if(e.pointerType==='mouse')setHover(i)}} onPointerLeave={()=>setHover(undefined)}
        onFocus={()=>setHover(i)} onBlur={()=>setHover(undefined)}
        onClick={()=>onSelect?onSelect(i):setPinned(pinned===i?undefined:i)}/>)}
    </div>
    {labels && <div className="pulse-axis relative h-6 text-sm text-subtle" aria-hidden="true">
      {points.map((p,i)=><span key={p.label+i} style={{left:left(i)}}
        className={i===0 || i===pts.length-1?'endpoint':i%Math.ceil(pts.length/4)===0 && i<pts.length-2?'major':undefined}>
        {p.label}
      </span>)}
    </div>}
  </div>
}

export function PulseMetric({value,context,trend}:{value:string;context?:ReactNode;trend?:number}){
  const Icon=trend===0?Minus:trend && trend>0?ArrowUpRight:ArrowDownRight
  return <div className="space-y-2">
    <div className="font-display text-3xl font-semibold tracking-tight tabular-nums"><CountUp>{value}</CountUp></div>
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      {trend!==undefined && <span className="pulse-delta">
        <Icon size={14} aria-hidden="true"/>{trend>0?'+':''}{trend.toLocaleString('en-GB',{maximumFractionDigits:1})}%
      </span>}
      {context}
    </div>
  </div>
}
