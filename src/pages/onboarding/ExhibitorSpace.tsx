import {useState} from 'react'
import {assignment,type Data,type Form,type Link,type Show} from './exhibitorFlow'
import {EventCard,Field} from './ExhibitorCards'

type Props={d:Form;set:(value:Partial<Form>)=>void}
export function Exhibition({context,d,set,event,link,fixed}:{context:Data;event?:Show;link?:Link;fixed:boolean}&Props){
 const [code,enter]=useState(''),[error,fail]=useState('')
 function choose(id:string){
   const assigned=context.links.find(l=>l.event===id)
   set({...assignment(assigned),event:id,company:assigned?.company||d.company,team:[],hall:'',type:'',size:'',sides:''})
 }
 return <>
  {!fixed&&<>
    <label>Exhibition<select value={d.event} required onChange={e=>choose(e.target.value)}>
      <option value="">Select an exhibition</option>
      {context.events.map(e=><option key={e.id} value={e.id}>{e.name} · {e.city}</option>)}
    </select></label>
    <details><summary>Use an invitation code</summary>
      <Field label="Invitation code" value={code} max={128} onChange={enter}/>
      <button type="button" onClick={()=>{
        const matching=context.links.find(l=>l.kind==='invite'&&l.id===code.trim())
        if(!matching)fail('Check the code and sign in with the invited email. Ask the organiser for a fresh invitation if needed.')
        else {fail('');choose(matching.event)}
      }}>Check code</button>{error&&<p role="alert">{error}</p>}
    </details>
  </>}
  {event&&<EventCard event={event} link={link}/>}
  {event&&!link&&<p>At review you can request access from the organiser. Your page and QR stay private until access is granted and setup is completed.</p>}
 </>
}
export function Space({d,set,link}:Props & {link?:Link}){
 return <>
  <Field label={link?.stand?'Stand · Allocated by organiser':'Stand number'} value={d.stand} max={32} locked={!!link?.stand} onChange={stand=>set({stand})}/>
  <Field label="Hall" value={d.hall} max={60} onChange={hall=>set({hall})}/>
  <Field label="Size (e.g. 3 × 4 m)" value={d.size} max={32} onChange={size=>set({size})}/>
  <label>Stand type<select value={d.type} onChange={e=>set({type:e.target.value})}>
    {['','Shell scheme','Space only','Custom build','Modular'].map(x=><option key={x} value={x}>{x||'To be confirmed'}</option>)}
  </select></label>
  <label>Open sides<select value={d.sides} onChange={e=>set({sides:e.target.value})}>
    {['','1','2','3','4'].map(x=><option key={x} value={x}>{x||'To be confirmed'}</option>)}
  </select></label>
 </>
}
export const goals=['New leads','New customers','Existing customers','Distributors','Partnerships','Product showcase','Awareness','Meetings','New markets']
export function Interests({items,selected,change}:{items:string[];selected:string[];change:(a:string[])=>void}){
  return <div className="ex-choices">{items.map(item=><button type="button" key={item} aria-pressed={selected.includes(item)}
    onClick={()=>change(selected.includes(item)?selected.filter(i=>i!==item):[...selected,item])}>{item}</button>)}</div>
}
