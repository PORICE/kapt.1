import {useSyncExternalStore} from 'react'

// Firestore owns retry and acknowledgement. Track only the pending count,
// never copies of notes, contact details or workspace records.
let pending=0
const listeners=new Set<()=>void>()
function warn(event:BeforeUnloadEvent){
  event.preventDefault()
  event.returnValue=true
}
function subscribe(listener:()=>void){
  listeners.add(listener)
  return ()=>{listeners.delete(listener)}
}
export async function trackSync<T>(write:Promise<T>){
  if(++pending===1) window.addEventListener('beforeunload',warn)
  listeners.forEach(fn=>fn())
  try{return await write}
  finally{
    if(--pending===0) window.removeEventListener('beforeunload',warn)
    listeners.forEach(fn=>fn())
  }
}
export function usePendingSync(){
  return useSyncExternalStore(subscribe,()=>pending)
}
