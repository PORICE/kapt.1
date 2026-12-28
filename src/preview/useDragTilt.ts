import {useEffect,useRef} from 'react'
import {useReducedMotion,useSpring} from 'motion/react'

export function useDragTilt(){
 const angle=useSpring(0,{stiffness:380,damping:28})
 const reduced=useReducedMotion()
 const rest=useRef(0)
 useEffect(()=>()=>clearTimeout(rest.current),[])
 function tilt(speed:number){
  clearTimeout(rest.current)
  angle.set(Math.max(-20,Math.min(20,speed*18)))
  rest.current=window.setTimeout(()=>angle.set(0),75)
 }
 return {angle,tilt,reduced}
}
