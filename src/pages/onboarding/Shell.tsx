import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Eye, ArrowUpRight, BriefcaseBusiness, Building2, Handshake, Compass, Check } from 'lucide-react'
import { roles, roleKeys, type Draft, type Role } from './flow'
import './exhibitor.css'
import './setup.css'
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '../../components/ui/dialog'
import { CircleHelp } from 'lucide-react'
import { getTenantProfile } from '../../tenant/tenantProfile'

const Preview = lazy(()=>import('./Preview'))
const icons = {exhibitor:BriefcaseBusiness,organiser:Building2,partner:Handshake}

export function SelectCards({role,select,visit}:{role:Draft['selectedRole'];select:(role:Role)=>void;visit:()=>void}){
  return <div className="ob-choices" role="group" aria-label="Choose your workspace">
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
  const tenant = getTenantProfile()
  const [open,setOpen]=useState(false)
  const [wide,setWide]=useState(()=>matchMedia('(min-width:851px)').matches)
  useEffect(()=>{
    const media=matchMedia('(min-width:851px)')
    const resize=()=>setWide(media.matches)
    media.addEventListener('change',resize)
    return ()=>media.removeEventListener('change',resize)
  },[])
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{setOpen(false);heading.current?.focus({preventScroll:true});window.scrollTo(0,0)},[title])
  const task=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const panel=task.current
    if(!panel)return
    let lastAlert=''
    const observer=new MutationObserver(()=>{
      const alert=panel.querySelector<HTMLElement>('[role=alert]')
      const message=alert?.textContent?.trim()||''
      if(message===lastAlert)return
      lastAlert=message
      if(alert&&message&&!alert.contains(document.activeElement)&&!panel.querySelector('[aria-invalid=true]:focus')){
        alert.tabIndex=-1
        alert.focus()
      }
    })
    observer.observe(panel,{childList:true,subtree:true,characterData:true})
    return ()=>observer.disconnect()
  },[])
  return <main className="ob" id="kapt-main">
    <section className="ob-panel">
      <header>
        {tenant.logoUrl?<img className="ob-logo-img" src={tenant.logoUrl} alt={tenant.name}/>:<b className="ob-logo"><i>{(tenant.wordmark[0]||'K').toUpperCase()}</i>{tenant.wordmark}</b>}
        {status}
        <div className="ob-tools">
          <button type="button" className="ob-toggle" aria-expanded={open} aria-controls="ob-preview" onClick={()=>setOpen(!open)}><Eye size={16}/>{open?'Hide':'Preview'}</button>
          <Dialog>
            <DialogTrigger asChild><button type="button" aria-label="Help & Support"><CircleHelp/></button></DialogTrigger>
            <DialogContent>
              <DialogTitle>Help & Support</DialogTitle>
              <DialogDescription>For {tenant.name} sign-in or registration issues, include the step where you got stuck. Leave out passwords and payment details.</DialogDescription>
              <a className="inline-flex min-h-11 items-center underline" href={'mailto:'+tenant.supportEmail}>Email {tenant.supportEmail}</a>
            </DialogContent>
          </Dialog>
        </div>
      </header>
      <div ref={task} className="ob-task">
        <div className="ob-meta">
          {back && <button type="button" onClick={back}><ArrowLeft size={16}/> Back</button>}
          {progress && role && <strong className="ob-role">{roles[role][0]}</strong>}
          {progress && <span>{progress.optional?'Optional · '+(progress.index-1)+' of '+progress.total+' complete':'Step '+progress.index+' of '+progress.total}</span>}
        </div>
        {progress && <progress aria-label="Setup progress" aria-valuetext={progress.optional?'Optional step, '+(progress.index-1)+' required steps complete':'Step '+progress.index+' of '+progress.total} value={progress.index-(progress.optional?1:0)} max={progress.total}/>}
        <div className="ob-enter" key={title}>
          <h1 ref={heading} aria-describedby="ob-hint" tabIndex={-1}>{title}</h1>
          <p id="ob-hint">{hint}</p>
          {children}
        </div>
      </div>
    </section>
    <aside id="ob-preview" className={'ob-preview'+(open?' open':'')} aria-label="Workspace preview">
      {(wide||open)&&<Suspense fallback={<p role="status">Loading preview…</p>}>{preview??<Preview role={role} data={data}/>}</Suspense>}
    </aside>
  </main>
}
