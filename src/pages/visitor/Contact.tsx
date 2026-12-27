import { useState } from 'react'
import { ArrowRight, Pencil } from 'lucide-react'
import { cleanEmail,cleanName } from '../../utils/contact'
import type { VisitorSession } from '../../firebase/phase4Service'

export type Details=Pick<VisitorSession,'fullName'|'email'|'company'|'phone'|'jobTitle'>
export const blank:Details={fullName:'',email:'',company:'',phone:'',jobTitle:''}
const purposes=['Products','Quotation','Opportunities','Meeting','Partnership','Information']
const required=[
  ['fullName','Full name','name',100],
  ['company','Company','organization',120],
  ['email','Email','email',120],
] as const
export function Contact({company,initial,session,forget,save,booking,busy}:{
  company:string;initial:Details;session:VisitorSession|null;forget:()=>void;save:(d:Details,purpose:string)=>void;booking:boolean;busy:boolean
}){
  const [draft,set]=useState(initial)
  const [editing,edit]=useState(!session||booking)
  const [purpose,pick]=useState('')
  const [consent,allow]=useState(false)
  const [error,warn]=useState('')
  const [invalid,mark]=useState('')
  return <form onSubmit={e=>{
    e.preventDefault()
    const clean={...draft,fullName:cleanName(draft.fullName),company:draft.company.trim(),email:cleanEmail(draft.email)}
    if(clean.fullName.length<2||!clean.company||!/^\S+@[^@\s]+\.\S+$/.test(clean.email)){
      const key=clean.fullName.length<2?'fullName':!clean.company?'company':'email'
      const form=e.currentTarget
      mark(key);edit(true);warn(key==='fullName'?'Enter your full name.':key==='company'?'Enter your company.':'Enter a valid email address.')
      requestAnimationFrame(()=>form.querySelector<HTMLInputElement>('input[name="'+key+'"]')?.focus())
      return
    }
    if(!booking&&!consent)return
    save({...clean,jobTitle:'',phone:''},purpose)
  }}>
    {editing?required.map(([key,label,auto,max])=><label key={key}>{label}
      <input name={key} aria-invalid={invalid===key} aria-describedby={invalid===key?'visit-error':undefined} required type={key==='email'?'email':'text'} autoComplete={auto} value={draft[key]} maxLength={max}
        minLength={key==='fullName'?2:1} onChange={e=>{allow(false);warn('');mark('');set({...draft,[key]:e.target.value})}}/>
    </label>):<div className="v-summary">
      <button type="button" aria-label="Edit details" onClick={()=>{allow(false);edit(true)}}><Pencil/></button>
      <strong>{draft.fullName}</strong><p>{draft.company}<br/>{draft.email}</p>
    </div>}
    {session && <button type="button" className="v-link" onClick={forget}>Use different details</button>}
    {error && <p id="visit-error" role="alert">{error}</p>}
    {!booking && <>
      <fieldset><legend>Purpose of visit <span>Optional</span></legend>
        {purposes.map(p=><button key={p} type="button" aria-pressed={purpose===p} onClick={()=>{allow(false);pick(purpose===p?'':p)}}>{p}</button>)}
      </fieldset>
      <label className="v-check"><input type="checkbox" required checked={consent} onChange={e=>allow(e.target.checked)}/>
        <span>I agree to share my name, company{purpose?', email and selected purpose':' and email'} with <strong>{company}</strong>.</span>
      </label>
      <small>Details are remembered on this device for this exhibition. Each stand needs your confirmation.</small>
    </>}
    <div className="v-bottom"><button className="v-primary" disabled={busy||(!booking&&!consent)}>{busy?'Sharing…':booking?'Review meeting':'Share details'} <ArrowRight/></button></div>
  </form>
}
