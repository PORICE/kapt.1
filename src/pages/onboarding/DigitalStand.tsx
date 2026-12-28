import {useRef,useState} from 'react'
import {CalendarDays,Copy,Download,Share2,MapPin} from 'lucide-react'
import {QrCodeSvg} from '../../components/QrCodeSvg'
import {tenantSlug} from '../../tenant/tenantProfile'
import {Field} from './ExhibitorCards'
import type {Form,Show} from './exhibitorFlow'

export function Phone({d,event}:{d:Form;event?:Show}){
  return <div className="ex-phone">
    <div>{d.logo?<img alt="" src={d.logo}/>:d.company.slice(0,1)}</div>
    <h2>{d.company}</h2><p>{d.welcome||'Welcome to our stand.'}</p>
    <small><MapPin size={16}/>{event?.name} · {d.stand||'Stand pending'}</small>
    {d.description&&<p>{d.description}</p>}
    <strong>Let’s stay connected.</strong>
    {['Full name','Company','Email'].map(x=><span key={x}>{x}</span>)}
    <b>Share details</b>{d.booking&&<small><CalendarDays size={16}/>Book a meeting</small>}
  </div>
}
export function Designer({d,set,pending}:{d:Form;set:(value:Partial<Form>)=>void;pending:boolean}){
  return <>
    <Field label="Welcome message" value={d.welcome} max={160} onChange={welcome=>set({welcome})}/>
    <label>Company description<textarea rows={3} maxLength={400} value={d.description} onChange={e=>set({description:e.target.value})}/></label>
    <p>Visitors share their name, company and email only after confirming.</p>
    {pending?<p>Private preview. You’ll choose whether to publish once the organiser grants access.</p>:<>
      <label className="ex-check"><input type="checkbox" checked={d.publish} onChange={e=>set({publish:e.target.checked,booking:e.target.checked&&d.booking})}/>Publish the visitor page and enable QR sharing when I finish</label>
      {d.publish&&<label className="ex-check"><input type="checkbox" checked={d.booking} onChange={e=>set({booking:e.target.checked})}/>Allow appointment bookings on my stand calendar</label>}
    </>}
  </>
}
export function Code({url,company}:{url:string;company:string}){
  return <div className="ex-acrylic"><QrCodeSvg size={172} value={url}/><strong>{company}</strong></div>
}
export function QrActions({url,live}:{url:string;live:boolean}){
 const ref=useRef<HTMLDivElement>(null)
 const [notice,say]=useState('')
 async function action(type:string){
   try{
     if(type==='save'){
       const svg=ref.current!.querySelector('svg')!.cloneNode(true) as SVGSVGElement
       svg.setAttribute('xmlns','http://www.w3.org/2000/svg')
       const a=document.createElement('a')
       a.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)
       a.download=tenantSlug()+'-stand-qr.svg';a.click()
     }else if(type==='share')await navigator.share({url})
     else{await navigator.clipboard.writeText(url);say('Stand link copied.')}
   }catch{say('Use the stand link below to copy or share manually.')}
 }
 return <>
  <div ref={ref} className="ex-small-qr"><QrCodeSvg value={url} size={144}/></div>
  <p>{live?'The link will be public after you confirm setup.':'This code is reserved. It won’t accept visitors until the page is published.'}</p>
  <div className="ex-tools">
    <button type="button" onClick={()=>action('save')}><Download/> Download</button>
    <button type="button" onClick={()=>action('copy')}><Copy/> Copy link</button>
    <button type="button" onClick={()=>typeof navigator.share==='function'?action('share'):say('Share this link: '+url)}><Share2/> Share</button>
  </div>
  <small role="status">{notice||url}</small>
 </>
}
