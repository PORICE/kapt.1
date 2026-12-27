import {useEffect,useRef,useState} from 'react'
import {getFunctions,httpsCallable} from 'firebase/functions'
import {auth} from '../../firebase/config'
import {getLegalDocumentForDisplay} from '../../firebase/legalService'
import type {LegalDocument} from '../../content/legalDocuments'
import type {Draft} from './flow'

const message=(e:unknown)=>(e as {code?:string}).code==='functions/failed-precondition'?(e as Error).message:'Couldn’t sync setup. Check your connection and retry.'
export function useSetupDraft<
 Plan extends Pick<Draft,'displayName'|'organisationName'|'country'|'website'|'phone'>,
 Context extends {known:Partial<Plan>;saved?:{revision:number;form:Plan}}
>(endpoint:string,initial:Plan,resume:(d:Plan,c:Context)=>number,seed?:Draft){
 const api=()=>httpsCallable(getFunctions(auth.app),endpoint)
 const [ctx,load]=useState<Context>(),[d,update]=useState(initial),[index,move]=useState(0)
 const [docs,legal]=useState<LegalDocument[]>([]),[error,fail]=useState(''),[sync,status]=useState('Loading'),[attempt,retry]=useState(0)
 const rev=useRef(0),saved=useRef(''),queue=useRef(Promise.resolve())
 useEffect(()=>{
   let live=true
   Promise.all([api()({op:'load'}),getLegalDocumentForDisplay('terms'),getLegalDocumentForDisplay('privacy')]).then(([r,t,p])=>{
     if(!live)return
     const c=r.data as Context
     const form={...initial,...c.known,...c.saved?.form}
     if(!c.saved&&seed)for(const key of ['displayName','organisationName','country','website','phone'] as const)form[key] ||= seed[key]
     rev.current=c.saved?.revision||0
     saved.current=c.saved?JSON.stringify(form):''
     if(c.saved)move(resume(form,c))
     legal([t,p]);update(form);load(c)
   }).catch(e=>{if(live)fail(message(e))})
   return ()=>{live=false}
 },[attempt])
 useEffect(()=>{
   if(!ctx)return
   const value=JSON.stringify(d)
   let live=true
   status('Saving…')
   const timer=setTimeout(()=>{
     queue.current=queue.current.then(async()=>{
       if(!live)return
       try{
         if(value!==saved.current){
           const result=await api()({op:'save',form:d,revision:rev.current})
           rev.current=(result.data as {revision:number}).revision
           saved.current=value
         }
         if(live)status('Saved')
       }catch(e){if(live){fail(message(e));status('Unsaved')}}
     })
   },300)
   return ()=>{live=false;clearTimeout(timer)}
 },[ctx,d])
 async function finish(submitVerification=false){
   if(sync!=='Saved'||saved.current!==JSON.stringify(d))throw Error()
   const result=await api()({op:'finish',submitVerification,consent:true,revision:rev.current,terms:docs[0].version,privacy:docs[1].version})
   return result.data as {id:string;status:string}
 }
 return {ctx,d,index,docs,error,sync,update,move,fail,finish,message,retry:()=>{fail('');if(ctx)update({...d});else retry(v=>v+1)}}
}
