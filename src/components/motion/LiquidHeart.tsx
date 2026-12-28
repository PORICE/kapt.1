import {useId} from 'react'
import {animate,motion,useMotionValue,useReducedMotion,useTransform} from 'motion/react'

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
