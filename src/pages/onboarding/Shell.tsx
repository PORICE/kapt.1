import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Eye, ArrowUpRight, BriefcaseBusiness, Building2, Handshake, Compass, Check } from 'lucide-react'
import { roles, roleKeys, type Draft, type Role } from './flow'
import './setup.css'
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { CircleHelp } from 'lucide-react'

const Preview = lazy(()=>import('./Preview'))
const icons = {exhibitor:BriefcaseBusiness,organiser:Building2,partner:Handshake}

export function SelectCards({role,select,visit}:{role:Draft['selectedRole'];select:(role:Role)=>void;visit:()=>void}){
  return <div className="ob-choices">
    {roleKeys.map(key=>{
      const Icon=icons[key]
      return <label key={key} className="ob-choice">
        <input type="radio" name="role" checked={role===key} onChange={()=>select(key)}/>
        <Icon aria-hidden/><span><strong>{roles[key][0]}</strong><small>{roles[key][1]}</small></span>
        <i>{role===key && <Check size={14}/>}</i>
      </label>
    })}
    <button type="button" className="ob-choice" onClick={visit}><Compass/><span><strong>Visitor</strong><small>Explore exhibitions without an account.</small></span><ArrowUpRight size={18}/></button>
  </div>
}

export function Shell({title,hint,role,children,back,progress,status,data,preview}:{
 title:string;hint:string;role:Draft['selectedRole'];children:ReactNode;back?:()=>void
 progress?:{index:number;total:number;optional?:boolean};status?:ReactNode;data?:Draft;preview?:ReactNode
}){
  const [open,setOpen]=useState(false)
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{setOpen(false);heading.current?.focus({preventScroll:true});window.scrollTo(0,0)},[title])
  return <main className="ob" id="kapt-main">
    <section className="ob-panel">
      <header>
        <b className="ob-logo"><i>K</i>kapt.</b>
        {status}
        <div className="ob-tools">
          <button type="button" className="ob-toggle" aria-expanded={open} onClick={()=>setOpen(!open)}><Eye size={16}/>{open?'Hide':'Preview'}</button>
          <Dialog>
            <DialogTrigger asChild><button type="button" aria-label="Help & Support"><CircleHelp/></button></DialogTrigger>
            <DialogContent>
              <DialogTitle>Help & Support</DialogTitle>
              <DialogDescription>For KAPT sign-in or registration issues, include the step where you got stuck. Leave out passwords and payment details.</DialogDescription>
              <a className="inline-flex min-h-11 items-center underline" href="mailto:support@kapt.com">Email support@kapt.com</a>
            </DialogContent>
          </Dialog>
        </div>
      </header>
      <div className="ob-task">
        <div className="ob-meta">
          {back && <button type="button" onClick={back}><ArrowLeft size={16}/> Back</button>}
          {progress && <span>{progress.optional?'Optional · '+(progress.index-1)+' of '+progress.total+' complete':'Step '+progress.index+' of '+progress.total}</span>}
        </div>
        {progress && <progress aria-label="Essential setup steps completed" value={progress.index-1} max={progress.total}/>}
        <div className="ob-enter" key={title}>
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          <p>{hint}</p>
          {children}
        </div>
      </div>
    </section>
    <aside className={'ob-preview'+(open?' open':'')} aria-label="Workspace preview">
      <Suspense fallback={null}>{preview??<Preview role={role} data={data}/>}</Suspense>
    </aside>
  </main>
}
