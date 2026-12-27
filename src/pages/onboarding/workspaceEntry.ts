import {createContext,useContext,useEffect,type MouseEvent} from 'react'

type Role='partner'|'organiser'|'exhibitor'
const key='kapt.firstWorkspace'
export function rememberEntry(uid:string,role:Role,label:string){
 return (event:MouseEvent<HTMLAnchorElement>)=>{
   if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return
   try{
     if(localStorage.getItem(key+uid))return
     sessionStorage.setItem(key,JSON.stringify({uid,role,label,url:event.currentTarget.href}))
   }catch{/* Storage restrictions must never prevent dashboard access. */}
 }
}
export function readEntry():{uid:string;role:Role;label:string}|null{
 try{
   const item=JSON.parse(sessionStorage.getItem(key)||'null')
   if(item?.url===location.href && ['partner','organiser','exhibitor'].includes(item.role) &&
      typeof item.label==='string' && !localStorage.getItem(key+item.uid))return item
   sessionStorage.removeItem(key)
 }catch{}
 return null
}
export function finishEntry(uid:string){
 try{sessionStorage.removeItem(key);localStorage.setItem(key+uid,'1')}catch{}
}

export type Checks={context:boolean;configuration:boolean;dashboard:boolean;failed:boolean}
export const EntryContext=createContext<((changes:Partial<Checks>)=>void)|undefined>(undefined)
export function useDashboardReady(loading:boolean,error:string){
 const report=useContext(EntryContext)
 useEffect(()=>{report?.({dashboard:!loading&&!error,...(error?{failed:true}:{})})},[report,loading,error])
}
