import {useEffect,useRef,useState} from 'react'
import {Inbox,WifiOff,LockKeyhole,CircleAlert,Check,Trash2} from 'lucide-react'

const scenarios=['Ready','Loading','Empty','Offline','Partial error','Failed','Restricted','Removed'] as const
type Scenario=typeof scenarios[number]
export function FeedbackLab(){
 const [state,set]=useState<Scenario>('Ready')
 const [toast,say]=useState(false)
 const [remove,mode]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const timer=useRef<number>(undefined)
 useEffect(()=>()=>clearTimeout(timer.current),[])
 function change(next:Scenario){
  clearTimeout(timer.current);say(false);set(next)
  if(next==='Loading')timer.current=window.setTimeout(()=>set('Ready'),2200)
 }
 function confirm(deleting:boolean){mode(deleting);dialog.current?.showModal()}
 const offline=state==='Offline'
 const partial=state==='Partial error'
 const restricted=state==='Restricted'
 const empty=state==='Empty'
 const removed=state==='Removed'
 const Icon=restricted?LockKeyhole:state==='Failed'?CircleAlert:Inbox
 return <div className="worklab">
 <div className="between wrap"><h2>Invitation alerts</h2><p>Choose a scenario · Sample data only</p></div>
 <div className="row wrap">{scenarios.map(s=><button key={s} className={s===state?'ink':''} aria-pressed={s===state} onClick={()=>change(s)}>{s}</button>)}</div>
 <div className="sheet response-demo" aria-live="polite">
 {state==='Loading'?<><p>Loading invitations…</p><div aria-hidden className="skeleton-demo"><i/><i/><i/></div></>:
 state==='Ready'||offline||partial?<>
 <div className="between wrap"><h2>Nairobi Design Collective</h2><span className="signal wait">Draft</span></div>
 {offline||partial?<div className="between wrap"><p>{offline?<WifiOff size={18}/>:<CircleAlert size={18}/>} {offline?'Offline · Showing the last saved copy.':'Delivery history unavailable. You can still edit this draft.'}</p><button onClick={()=>change('Loading')}>{offline?'Reconnect':'Retry history'}</button></div>:<p>East Africa Trade Expo · Hall A · Stand A10</p>}
 <div className="row wrap"><button className="ink" disabled={offline} onClick={()=>{change('Ready');say(true);timer.current=window.setTimeout(()=>say(false),3000)}}>Save draft</button>
 <button disabled={offline} onClick={()=>confirm(false)}>Discard edits</button>
 <button className="danger" disabled={offline} onClick={()=>confirm(true)}><Trash2 size={16}/>Remove</button></div></>:
 <div className="message-demo"><Icon size={28}/><h2>{restricted?'Access restricted':empty?'No invitations yet':removed?'Draft removed':'Invitations unavailable'}</h2>
 <p>{restricted?'Ask the organiser for invitation access.':empty?'Create your first exhibitor draft to get started.':removed?'Nairobi Design Collective · Sample only':'Try again or share reference DEMO–042 with KAPT support.'}</p>
 <button className="ink" onClick={()=>change(state==='Failed'?'Loading':'Ready')}>{restricted?'Back to preview':empty?'Create sample draft':removed?'Undo removal':'Retry'}</button></div>}
 </div>
 <div className="demo-toast" role="status">{toast&&<span className="signal ok"><Check/>Sample draft saved</span>}</div>
 <dialog ref={dialog} className="demo-confirm" aria-labelledby="demo-title">
 <h2 id="demo-title">{remove?'Remove this draft?':'Discard unsaved edits?'}</h2><p>{remove?'Nairobi Design Collective will leave this preview. You can undo the removal.':'Your saved draft will remain available.'}</p>
 <div className="row wrap"><button onClick={()=>dialog.current?.close()}>Cancel</button><button className="danger" onClick={()=>{dialog.current?.close();change(remove?'Removed':'Ready')}}>{remove?'Remove draft':'Discard edits'}</button></div>
 </dialog></div>
}
