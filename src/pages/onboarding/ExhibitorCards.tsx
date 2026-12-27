import {useState} from 'react'
import {CalendarDays,MapPin,Building2,Upload,LockKeyhole} from 'lucide-react'
import {formatDate} from '../../utils/format'
import type {Form,Show,Link} from './exhibitorFlow'

export function EventCard({event,link}:{event:Show;link?:Link}){
  const days=Math.ceil((Date.parse(event.startDate)-Date.now())/86400000)
  return <article className="ex-card">
    <small>{link?.kind==='invite'?'Organiser invitation':link?'Exhibitor workspace':'Exhibition'} {days>0?' · In '+days+' days':''}</small>
    <h2>{event.name}</h2>
    <p><CalendarDays/>{formatDate(event.startDate)} – {formatDate(event.endDate)}</p>
    <p><MapPin/>{[event.venue,event.venue.includes(event.city)?'':event.city,event.country].filter(Boolean).join(' · ')||'Venue to be confirmed'}</p>
    {event.organiser&&<p><Building2/>{event.organiser}</p>}
    {link&&<footer>{link.company}{link.stand&&' · Stand '+link.stand}</footer>}
  </article>
}
export function Field({label,value,onChange,max=80,locked=false,required=false,type='text'}:{
  label:string;value:string;onChange?:(s:string)=>void;max?:number;locked?:boolean;required?:boolean;type?:string
}){
  if(locked)return <div className="ex-locked"><small><LockKeyhole size={14}/>{label}</small><strong>{value}</strong></div>
  return <label>{label}<input required={required} value={value} maxLength={max} type={type} onChange={e=>onChange?.(e.target.value)}/></label>
}
export function ImageField({title,value,change,resolution=360}:{title:string;value:string;change:(data:string)=>void;resolution?:number}){
  const [error,fail]=useState('')
  const [busy,wait]=useState(false)
  async function resize(file:File){
    wait(true);fail('')
    try{
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error()
      const bitmap=await createImageBitmap(file)
      const scale=Math.min(1,resolution/Math.max(bitmap.width,bitmap.height))
      const canvas=document.createElement('canvas')
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale))
      canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
      const encoded=canvas.toDataURL('image/webp',.78)
      if(encoded.length>90000||!encoded.startsWith('data:image/webp;'))throw Error()
      change(encoded)
    }catch{fail('Choose a smaller JPG, PNG or WebP image under 8 MB.')}
    finally{wait(false)}
  }
  return <div><label className="ex-upload">{value?<img src={value} alt={title}/>:<Upload/>}
    {busy?'Preparing…':title}<input type="file" disabled={busy} accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void resize(f);e.target.value=''}}/></label>
    {value&&<button type="button" onClick={()=>change('')}>Remove image</button>}{error&&<p role="alert">{error}</p>}</div>
}
export function Personal({d,set,email}:{d:Form;set:(f:Partial<Form>)=>void;email:string}){
 return <>
  <Field label="Business email · Verified" value={email} locked/>
  <Field label="Full name" value={d.name} required onChange={name=>set({name})}/>
  <Field label="Job title" value={d.position} required onChange={position=>set({position})}/>
  <Field label="Phone (optional)" value={d.phone} type="tel" max={40} onChange={phone=>set({phone})}/>
  <ImageField title="Profile photo (optional)" value={d.photo} change={photo=>set({photo})}/>
 </>
}
export function Company({d,set}:{d:Form;set:(f:Partial<Form>)=>void}){
 return <>
  <ImageField title="Company logo" value={d.logo} change={logo=>set({logo})}/>
  <Field label="Company name" value={d.company} max={120} required onChange={company=>set({company})}/>
  <Field label="Industry" value={d.industry} required onChange={industry=>set({industry})}/>
  <Field label="Country" value={d.country} required onChange={country=>set({country})}/>
 </>
}
