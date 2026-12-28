import {useEffect,useId,useLayoutEffect,useRef,useState,type ComponentType} from 'react'
import {animate,motion,useMotionValue,useReducedMotion,useTransform} from 'motion/react'
import {useDragTilt} from './useDragTilt'
import {Bell,Calendar,Download,Ellipsis,GripVertical,RotateCcw,Search,Trash2,X} from 'lucide-react'
import portrait from '../assets/images/avatar_ayesha_khan_1797893693507.jpg'
import artwork from '../../newdesignsystem/original-5ab2d714d0771c9e0db7b7cd21a0e19e.webp'
import './motion-examples.css'

function Toggle(){
 const [on,set]=useState(false)
 const reduced=useReducedMotion()
 const progress=useMotionValue(0)
 const x=useTransform(progress,v=>v*34)
 const scaleX=useTransform(progress,v=>1+.4*Math.sin(v*Math.PI))
 useEffect(()=>{
  const control=animate(progress,on?1:0,{duration:reduced?0:.21,ease:'easeOut'})
  return ()=>control.stop()
 },[on,reduced,progress])
 return <button role="switch" className="squash" aria-label="Enable reminders" aria-checked={on} onClick={()=>set(!on)}>
  <motion.span style={{x,scaleX}}/>
 </button>
}

function Hold(){
 const [deleted,setDeleted]=useState(false)
 const fill=useMotionValue(0)
 const active=useRef(false)
 const timer=useRef(0)
 const held=useRef('')
 const reduced=useReducedMotion()
 function cancel(){
  if(!active.current)return
  active.current=false
  clearTimeout(timer.current)
  held.current=''
  animate(fill,0,{duration:reduced?0:.3,ease:'easeOut'})
 }
 function begin(key:string){
  if(active.current||deleted)return
  held.current=key
  active.current=true
  fill.jump(0)
  animate(fill,1,{duration:1.5,ease:'linear'})
  // Hold duration is independent of motion preferences and frame rate.
  timer.current=window.setTimeout(()=>{
   if(!active.current)return
   fill.jump(1)
   active.current=false
   setDeleted(true)
  },1500)
 }
 useEffect(()=>{
  window.addEventListener('blur',cancel)
  document.addEventListener('visibilitychange',cancel)
  return ()=>{
   active.current=false
   clearTimeout(timer.current)
   fill.stop()
   window.removeEventListener('blur',cancel)
   document.removeEventListener('visibilitychange',cancel)
  }
 },[fill,reduced])
 const opacity=useTransform(fill,v=>reduced?v:1)
 return <button className="hold" aria-live="polite" onPointerDown={e=>{if(deleted)held.current='';else if(e.button===0&&e.isPrimary)begin('pointer')}}
  onPointerMove={e=>{
   const r=e.currentTarget.getBoundingClientRect()
   if(held.current==='pointer'&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))cancel()
  }}
  onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onBlur={()=>{cancel();held.current=''}}
  onKeyDown={e=>{
   if([' ','Enter'].includes(e.key)&&(!deleted||held.current||e.repeat)){e.preventDefault();if(!e.repeat)begin(e.key)}
   if(e.key==='Escape')cancel()
  }}
  onKeyUp={e=>{if(e.key===held.current){e.preventDefault();cancel();held.current=''}}}
  onClick={e=>{if(deleted&&(e.detail===0||held.current!=='pointer')){fill.jump(0);setDeleted(false)}held.current=''}}
  onContextMenu={e=>e.preventDefault()}>
  <motion.i style={{scaleX:reduced?1:fill,opacity}}/>
  {deleted?<><RotateCcw size={17}/>Restore sample</>:<><Trash2 size={17}/>Hold to delete</>}
 </button>
}

function Glide(){
 const bar=useRef<HTMLDivElement>(null)
 const [index,select]=useState(1)
 const previous=useRef(index)
 const left=useMotionValue(0),right=useMotionValue(0)
 const width=useTransform(()=>Math.max(0,right.get()-left.get()))
 const reduced=useReducedMotion()
 useLayoutEffect(()=>{
  const el=bar.current!
  const buttons=el.querySelectorAll('button')
  const b=buttons[index]
  function position(){
   const forward=index>previous.current
   const instant=index===previous.current||reduced
   previous.current=index
   const end=b.offsetLeft+b.offsetWidth
   if(instant){left.jump(b.offsetLeft);right.jump(end);return}
   animate(left,b.offsetLeft,{duration:forward?.32:.22,ease:'easeOut'})
   animate(right,end,{duration:forward?.22:.32,ease:'easeOut'})
  }
  position()
 },[index,reduced,left,right])
 useLayoutEffect(()=>{
  const el=bar.current!
  const obs=new ResizeObserver(()=>{
   const b=el.querySelectorAll('button')[previous.current]
   left.jump(b.offsetLeft);right.jump(b.offsetLeft+b.offsetWidth)
  })
  obs.observe(el)
  el.querySelectorAll('button').forEach(b=>obs.observe(b))
  return ()=>obs.disconnect()
 },[left,right])
 return <div ref={bar} className="glide" role="group" aria-label="Date range">
  <motion.i style={{x:left,width}}/>
  {['Day','Week','Month','Year'].map((v,i)=><button key={v} aria-pressed={index===i} onClick={()=>select(i)}>{v}</button>)}
 </div>
}

function Unroll(){
 const [open,set]=useState(false),[value,type]=useState('')
 const input=useRef<HTMLInputElement>(null),button=useRef<HTMLButtonElement>(null)
 const reduced=useReducedMotion()
 useEffect(()=>{
  if(!open)return
  const id=setTimeout(()=>input.current?.focus({preventScroll:true}),reduced?0:300)
  return ()=>clearTimeout(id)
 },[open,reduced])
 function close(){type('');set(false);button.current?.focus()}
 return <div className="unroll" data-open={open} onKeyDown={e=>{if(e.key==='Escape')close()}}
  onBlur={e=>{if(!value&&!e.currentTarget.contains(e.relatedTarget as Node))set(false)}}>
  <div><button aria-label={open?'Close search':'Open search'} ref={button} aria-expanded={open} onClick={()=>open?close():set(true)}>{open?<X size={18}/>:<Search size={18}/>}</button>
   <input aria-label="Search events" type="search" ref={input} inert={!open} value={value} onChange={e=>type(e.target.value)} placeholder="Search events"/>
  </div>
  <Calendar size={19} aria-hidden/><Bell size={19} aria-hidden/>
 </div>
}

function Tilt(){
 const x=useMotionValue(0),y=useMotionValue(0)
 const {angle,tilt,reduced}=useDragTilt()
 const pointer=useRef<{id:number,x:number,y:number,t:number}|null>(null)
 function release(){
  pointer.current=null
  angle.set(0)
  for(const v of [x,y])animate(v,0,reduced?{duration:0}:{type:'spring',stiffness:330,damping:27})
 }
 return <motion.button className="tilt dark" style={{x,y,rotate:reduced?0:angle}} aria-label="Drag sample card or use arrow keys"
  onPointerDown={e=>{
   if(!e.isPrimary||e.button!==0)return
   e.currentTarget.setPointerCapture(e.pointerId)
   x.stop();y.stop()
   pointer.current={id:e.pointerId,x:e.clientX-x.get(),y:e.clientY-y.get(),t:e.timeStamp}
  }}
  onPointerMove={e=>{
   const p=pointer.current
   if(!p||p.id!==e.pointerId)return
   const next=e.clientX-p.x
   const speed=(next-x.get())/Math.max(1,e.timeStamp-p.t)
   tilt(speed)
   p.t=e.timeStamp
   x.set(next);y.set(e.clientY-p.y)
  }}
  onLostPointerCapture={release}
  onKeyDown={e=>{
   if(!e.key.startsWith('Arrow'))return
   e.preventDefault()
   const dir=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1
   const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight'
   const axis=horizontal?x:y
   axis.jump(dir*36)
   angle.set(horizontal?dir*14:0)
  }} onKeyUp={release} onBlur={release}>
  <GripVertical size={18}/> Hall A · C14
 </motion.button>
}

function Pull(){
 const list=useRef<HTMLDivElement>(null)
 const y=useMotionValue(0)
 const reduced=useReducedMotion()
 function move(distance:number){if(!reduced)y.jump(Math.min(68,Math.max(0,distance*.48)))}
 function reset(){animate(y,0,reduced?{duration:0}:{type:'spring',stiffness:290,damping:23})}
 useEffect(()=>{
  const el=list.current!
  let start:number|null=null
  function down(e:TouchEvent){start=el.scrollTop<=0&&e.touches.length===1?e.touches[0].clientY:null}
  function drag(e:TouchEvent){
   if(start===null||e.touches.length!==1)return
   const d=e.touches[0].clientY-start
   if(d<=0||el.scrollTop>0){start=null;reset();return}
   if(e.cancelable){e.preventDefault();move(d)}
  }
  el.addEventListener('touchstart',down,{passive:true})
  el.addEventListener('touchmove',drag,{passive:false})
  return ()=>{el.removeEventListener('touchstart',down);el.removeEventListener('touchmove',drag)}
 },[reduced])
 const origin=useRef(0)
 return <div className="pull" role="region" aria-label="Pull sample list, or press Space at the top" ref={list} tabIndex={0}
  onPointerDown={e=>{
   if(e.pointerType==='touch'||e.button!==0||e.currentTarget.scrollTop>0)return
   origin.current=e.clientY
   e.currentTarget.setPointerCapture(e.pointerId)
  }}
  onPointerMove={e=>{if(e.pointerType!=='touch'&&e.currentTarget.hasPointerCapture(e.pointerId))move(e.clientY-origin.current)}}
  onLostPointerCapture={e=>{if(e.pointerType!=='touch')reset()}}
  onTouchEnd={reset} onTouchCancel={reset}
  onKeyDown={e=>{if(e.key===' '&&!e.currentTarget.scrollTop){e.preventDefault();move(94)}}}
  onKeyUp={reset} onBlur={reset}>
  <motion.div style={{y}}>{['Exhibitor check-in','Opening remarks','Product showcase','Lunch break','Partner meetings'].map((v,i)=><div className="between" key={v}><small>{9+i}:00</small>{v}</div>)}</motion.div>
 </div>
}

const savedKey='kapt.ds2.saved-heart'
function Liquid(){
 const [saved,set]=useState(()=>{try{return localStorage.getItem(savedKey)==='yes'}catch{return false}})
 return <LiquidHeart saved={saved} label="Save favourite" onChange={next=>{
  set(next)
  try{localStorage.setItem(savedKey,next?'yes':'no')}catch{/* Session state still works. */}
 }}/>
}

export function LiquidHeart({saved,label,onChange,size=50,className=''}:{
 saved:boolean;label:string;onChange:(next:boolean)=>void;size?:number;className?:string
}){
 const reduced=useReducedMotion()
 const uid=useId()
 const level=useMotionValue(saved?1:0)
 const y=useTransform(level,[0,1],[51,-5])
 const x=useTransform(level,[0,1],[-40,0])
 const burst=useMotionValue(0)
 const opacity=useTransform(burst,[0,.15,1],[0,1,0])
 const spread=useTransform(burst,[0,1],[.6,1.3])
 function toggle(){
  const next=!saved
  onChange(next)
  burst.jump(0)
  const target=next?1:0
  animate(level,target,{duration:reduced?0:.6*Math.abs(target-level.get()),ease:'easeInOut',onComplete:()=>{
   if(next&&!reduced)animate(burst,1,{duration:.32})
  }})
 }
 const shape='M25 46 C21 42 3 30 3 17 C3 4 18 1 25 12 C32 1 47 4 47 17 C47 30 29 42 25 46Z'
 return <button type="button" className={'liquid '+className} aria-label={label} aria-pressed={saved} onClick={toggle}>
  <svg viewBox="0 0 50 50" width={size} height={size} aria-hidden="true">
   <defs><clipPath id={uid}><path d={shape}/></clipPath></defs>
   <g clipPath={'url(#'+uid+')'}><motion.path style={{x,y}} fill="currentColor" d="M0 0 q6 -6 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 v60 h-96Z"/></g>
   <path d={shape} fill="none" stroke="currentColor" strokeWidth={size<30?3.6:2}/>
   <motion.g style={{opacity,scale:spread,transformOrigin:'25px 25px'}} fill="currentColor">
    {[[-1,5],[9,-5],[23,-9],[38,-6],[51,4]].map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r={size<30?3:2}/>)}
   </motion.g>
  </svg>
 </button>
}

const demos:Record<string,ComponentType>={
 'Toggle squash':Toggle,'Hold to delete':Hold,'Gliding tab':Glide,'Menu from the button':GrowMenu,
 'Skeleton handoff':Handoff,'Button to progress':Transfer,'Search unroll':Unroll,'Drag tilt':Tilt,
 'Elastic pull':Pull,'Liquid heart':Liquid
}
export function MotionExample({name}:{name:string}){
 const Demo=demos[name]
 return <div className="motion-stage"><Demo/></div>
}

function GrowMenu(){
 const [open,setOpen]=useState(false)
 const [choice,pick]=useState('')
 const box=useRef<HTMLDivElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 const id=useId()
 function close(){setOpen(false);trigger.current?.focus({preventScroll:true})}
 useLayoutEffect(()=>{
  if(!open)return
  const node=box.current!
  const anchor=trigger.current!
  function place(){
   const r=anchor.getBoundingClientRect()
   node.dataset.up=String(innerHeight-r.bottom<150&&r.top>innerHeight-r.bottom)
   node.dataset.left=String(r.right<178)
  }
  function outside(e:PointerEvent){if(!node.contains(e.target as Node))close()}
  place()
  document.addEventListener('pointerdown',outside)
  window.addEventListener('resize',place)
  window.addEventListener('scroll',place,true)
  return ()=>{
   document.removeEventListener('pointerdown',outside)
   window.removeEventListener('resize',place)
   window.removeEventListener('scroll',place,true)
  }
 },[open])
 return <div className="growbox" ref={box} data-open={open} onKeyDown={e=>{if(e.key==='Escape')close()}}
  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setOpen(false)}}>
  <span aria-live="polite">{choice}</span>
  <button className="dark" aria-label="Sample actions" ref={trigger} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(!open)}><Ellipsis/></button>
  <div id={id} inert={!open} aria-hidden={!open}>{['Pin','Archive','Reset'].map(p=><button key={p} onClick={()=>{pick(p==='Pin'?'Pinned':p==='Archive'?'Archived':'');close()}}>{p}</button>)}</div>
 </div>
}

function Handoff(){
 const [attempt,reload]=useState(1)
 const [state,set]=useState('loading')
 useEffect(()=>{
  let live=true
  const img=new Image()
  img.src=portrait
  const timer=setTimeout(async()=>{
   try{await img.decode();if(live)set(attempt<0?'error':'ready')}
   catch{if(live)set('error')}
  },850)
  return ()=>{live=false;clearTimeout(timer)}
 },[attempt])
 function load(fail=false){set('loading');reload(v=>(Math.abs(v)+1)*(fail?-1:1))}
 return <div className="handoff">
  <div className="identity" data-state={state} role="status" aria-busy={state==='loading'}>
   <div className="bones" aria-hidden="true"><i/><i/><i/></div>
   <div className="loaded">{state==='error'?<button onClick={()=>load()}>Couldn’t load · Retry</button>:state==='ready'?<><img src={portrait} alt=""/><span>Ayesha Khan<small>Event organiser</small></span></>:null}</div>
  </div>
  <div className="row"><button onClick={()=>load()}>Replay</button><button onClick={()=>load(true)}>Test error</button></div>
 </div>
}

function Transfer(){
 const [status,set]=useState('idle')
 const [percent,progress]=useState<number|null>(null)
 const file=useRef('')
 const request=useRef<AbortController|null>(null)
 const [mode,change]=useState('Known size')
 useEffect(()=>()=>{request.current?.abort();URL.revokeObjectURL(file.current)},[])
 function reset(){
  request.current?.abort()
  request.current=null
  URL.revokeObjectURL(file.current)
  file.current=''
  progress(null)
  set('idle')
 }
 async function start(){
  if(request.current)return
  const controller=new AbortController()
  request.current=controller
  const signal=controller.signal
  set('loading')
  progress(null)
  try{
   if(mode==='Test error'&&status!=='error')throw Error()
   const res=await fetch(artwork,{signal})
   if(!res.ok||!res.body)throw Error()
   const total=mode==='Unknown size'?0:Number(res.headers.get('Content-Length'))
   const reader=res.body.getReader()
   const chunks:BlobPart[]=[]
   let received=0
   while(true){
    const {value,done}=await reader.read()
    if(done)break
    // Pace local reads so even a cached file shows byte progress.
    for(let offset=0;offset<value.length;offset+=4096){
     if(signal.aborted)return
     const chunk=value.slice(offset,offset+4096)
     chunks.push(chunk)
     received+=chunk.length
     if(total)progress(Math.min(99,Math.floor(received/total*100)))
     await new Promise(resolve=>setTimeout(resolve,65))
    }
   }
   if(signal.aborted)return
   if(!received||total&&received!==total)throw Error()
   file.current=URL.createObjectURL(new Blob(chunks,{type:'image/webp'}))
   set('done')
  }catch{if(!signal.aborted)set('error')}
  finally{if(request.current===controller)request.current=null}
 }
 const loading=status==='loading'
 return <div className="transfer">
  <div className="row"><button className="transfer-button" aria-disabled={loading} onClick={()=>{
   if(status==='done')window.open(file.current,'_blank','noopener')
   else if(!loading)void start()
  }}>
   {loading&&<i className={percent===null?'unknown':''} style={{transform:'scaleX('+((percent??30)/100)+')'}}/>}
   {status==='idle'?<><Download size={16}/>Download</>:status==='done'?'Open file ↗':status==='error'?'Failed · Retry':percent===null?'Downloading…':percent+'%'}
  </button>
  <button aria-label="Reset download" onClick={reset}><RotateCcw size={16}/></button></div>
  <span className="sr-only" role="status">{status}</span>
  <select aria-label="Download scenario" value={mode} onChange={e=>{reset();change(e.target.value)}}>
   {['Known size','Unknown size','Test error'].map(v=><option key={v}>{v}</option>)}
  </select>
 </div>
}
