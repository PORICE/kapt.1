import {useEffect,useRef,useState} from 'react'
import {getFunctions,httpsCallable} from 'firebase/functions'
import {auth} from '../../firebase/config'
import {getLegalDocumentForDisplay} from '../../firebase/legalService'
import type {LegalDocument} from '../../content/legalDocuments'
import type {Draft} from './flow'

export const steps=[
 ['start','Let’s make your next exhibition count.','Your exhibition workspace is waiting for you.'],
 ['person','First, let’s meet you.','Your verified email is already connected.'],
 ['company','Introduce your business.','See how your business will appear to visitors.'],
 ['event','Where are you exhibiting?','Choose your exhibition or enter an invitation code.'],
 ['stand','Let’s find your space.','Add what you know. You can leave unconfirmed details blank.'],
 ['goals','What would make this exhibition a success for you?','Choose any that apply. These only personalise your suggestions.'],
 ['page','Meet your digital exhibition stand.','Visitors can connect without creating an account.'],
 ['qr','One scan. Endless opportunities.','Use this code on your counter, signs or printed materials.'],
 ['services','What do you need for your exhibition?','Save your interests. No orders or requests will be sent.'],
 ['team','Great exhibitions are built together.','Prepare invitations. No one gets automatic access.'],
 ['review','Everything is coming together.','Check your details before creating your workspace.']
] as const
export type Step=typeof steps[number][0]
export const optional:Step[]=['goals','services','team']
export type Show={id:string;name:string;city:string;venue:string;country:string;organiser:string;startDate:string;endDate:string}
export type Link={completed?:boolean;known?:Partial<Form>;id:string;kind:'invite'|'workspace';event:string;company:string;name:string;stand:string;published:boolean;booking:boolean;welcome:string}
export type Member={name:string;email:string;role:string}
export const initial={name:'',position:'',phone:'',photo:'',company:'',industry:'',country:'',logo:'',event:'',workspace:'',invite:'',
  stand:'',hall:'',size:'',type:'',sides:'',goals:[] as string[],welcome:'',description:'',publish:false,booking:false,
  services:[] as string[],team:[] as Member[],completed:[] as Step[]}
export type Form=typeof initial
export type Data={carry?:Form;links:Link[];events:Show[];services:string[];known:Partial<Form>;saved?:{revision:number;form:Form}}
export const params=new URLSearchParams(location.search)
export const entry=params.get('invite')||params.get('workspace')||''
const scope=entry||'default'
const api=()=>httpsCallable(getFunctions(auth.app),'exhibitorSetup')
export function assignment(link?:Link):Partial<Form>{
  return {invite:link?.kind==='invite'?link.id:'',workspace:link?.kind==='workspace'?link.id:'',event:link?.event||'',stand:link?.stand||'',
    welcome:link?.welcome||'',publish:link?.published||false,booking:link?.booking||false}
}
export const message=(e:unknown)=> (e as {code?:string})?.code==='functions/failed-precondition'?(e as Error).message:'Check your connection and try again.'
export function useExhibitor(seed?:Draft){
  const [context,load]=useState<Data>()
  const [form,update]=useState<Form>(initial)
  const [docs,legal]=useState<LegalDocument[]>([])
  const [error,fail]=useState('')
  const [attempt,retry]=useState(0)
  const [sync,status]=useState('Loading')
  const revision=useRef(0),queue=useRef(Promise.resolve()),saved=useRef('')
  const [active,go]=useState<Step>('start')
  const [invalid,block]=useState(false)
  useEffect(()=>{
    let live=true
    fail('')
    Promise.all([api()({op:'load',scope}),getLegalDocumentForDisplay('terms'),getLegalDocumentForDisplay('privacy')])
      .then(([response,t,p])=>{
        if(!live)return
        const ctx=response.data as Data
        const last=ctx.saved?.form
        const link=ctx.links.find(l=>l.id===(entry||last?.invite||last?.workspace))||(!entry&&!last?.event&&ctx.links.length===1?ctx.links[0]:undefined)
        if(entry&&!link){block(true);return}
        const d={...initial,...assignment(link),...ctx.known,
          name:ctx.known.name||link?.name||seed?.displayName||'',company:link?.company||ctx.known.company||seed?.organisationName||'',
          country:ctx.known.country||seed?.country||'',phone:ctx.known.phone||seed?.phone||'',...link?.known,
          ...(ctx.carry?{...ctx.carry,...assignment(link),stand:link?.stand||ctx.carry.stand,completed:[]}:{}),...last}
        if(link?.stand)d.stand=link.stand
        if(!entry&&!last&&!link&&params.get('exhibition'))d.event=params.get('exhibition')||''
        revision.current=ctx.saved?.revision||0
        saved.current=last?JSON.stringify(last):''
        if(last)go(steps.find(([id])=>!optional.includes(id)&&!d.completed.includes(id))?.[0]||'review')
        update(d);legal([t,p]);load(ctx)
      }).catch(e=>{if(live)fail(message(e))})
    return ()=>{live=false}
  },[attempt])
  useEffect(()=>{
    if(!context||context.links.some(l=>l.completed&&l.id===form.workspace))return
    const value=JSON.stringify(form)
    let live=true
    status('Saving…')
    const timer=setTimeout(()=>{
      queue.current=queue.current.then(async()=>{
        if(!live)return
        try{
          if(value!==saved.current){
            const result=await api()({op:'save',form,revision:revision.current,scope})
            revision.current=(result.data as {revision:number}).revision
            saved.current=value
          }
          if(live)status('Saved')
        }catch(e){if(live){status('Unsaved');fail(message(e))}}
      })
    },300)
    return ()=>{live=false;clearTimeout(timer)}
  },[form,context])
  async function finish(inviteTeam:boolean){
    if(sync!=='Saved'||saved.current!==JSON.stringify(form))throw Error()
    const result=await api()({op:'finish',scope,revision:revision.current,terms:docs[0].version,privacy:docs[1].version,consent:true,inviteTeam})
    return result.data as {pending?:boolean;workspace?:string}
  }
  return {form,context,docs,error,fail,invalid,active,go,sync,finish,update,
    retry:()=>{fail('');if(context)update({...form});else retry(n=>n+1)}}
}
