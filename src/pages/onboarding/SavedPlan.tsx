import {useEffect,useState} from 'react'
import {doc,getDoc} from 'firebase/firestore'
import {db} from '../../firebase/config'
import {Button} from '../../design-system/components/Primitives'
import {rows,type Plan} from './organiserFlow'

export function SavedPlan({event,apply,existing}:{event:string;apply:(v:string)=>void;existing?:string[]}){
 const [plan,set]=useState<Plan>()
 useEffect(()=>{
   let live=true
   getDoc(doc(db,'exhibitions',event,'private','plan')).then(s=>{if(live)set(s.data() as Plan)}).catch(()=>{})
   return ()=>{live=false}
 },[event])
 if(!plan)return null
 const source=existing?rows(plan.contacts).filter(r=>!existing.includes(r[2]?.toLowerCase())).map(r=>r.join(',')).join('\n'):
   plan.audiences.includes('Exhibitors')?plan.announcement:''
 if(!source)return null
 return <div className="space-y-2">
   <Button type="button" size="sm" variant="secondary" onClick={()=>apply(source)}>{existing?'Load prepared exhibitors':'Load exhibitor announcement'}</Button>
   {existing&&plan.invitation&&<details><summary>Prepared email</summary><strong>{plan.subject}</strong><p>{plan.invitation}</p></details>}
 </div>
}
export function InviteLink({id}:{id:string}){
 const [notice,say]=useState('')
 const url=location.origin+'/onboarding?invite='+encodeURIComponent(id)+(new URLSearchParams(location.search).get('salesLocal')==='buyer'?'&salesLocal=buyer':'')
 return <button type="button" className="min-h-11 underline break-all" onClick={async e=>{
   e.stopPropagation()
   try{await navigator.clipboard.writeText(url);say('Link copied')}catch{say(url)}
 }}>{notice||'Copy invitation link'}</button>
}
