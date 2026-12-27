import {Building2,CalendarDays,ShieldCheck} from 'lucide-react'
import {Field,ImageField} from './ExhibitorCards'
import {initial,type Plan,type Props,type Step} from './organiserFlow'

export function inputs({d,set}:Props){
 type Key=Exclude<keyof Plan,'done'|'services'|'audiences'>
 return {
   field:(key:Key,label:string,max=80,type='text',required=false,locked=false)=><Field key={key} label={label} type={type} max={max} value={d[key]} required={required} locked={locked} onChange={s=>set({[key]:s})}/>,
   upload:(key:Key,title:string)=><ImageField title={title} value={d[key]} change={s=>set({[key]:s})}/>,
   text:(key:Key,title:string,max=400)=><label>{title}<textarea rows={3} maxLength={max} value={d[key]} onChange={e=>set({[key]:e.target.value})}/></label>,
   select:(key:Key,title:string,options:string[])=><label>{title}<select value={d[key]} onChange={e=>set({[key]:e.target.value})}>
     <option value="">Choose an option</option>{options.map(s=><option key={s}>{s}</option>)}
   </select></label>
 }
}
export function Identity(props:Props&{id:Step;email:string}){
 const {d,ctx,id,email}=props
 const {field,select,upload,text}=inputs(props)
 if(id==='start')return <article className="ex-card">
   <small>{ctx.locked?'Your organisation':'Organiser workspace'}</small>
   <h2>{d.organisationName||'Plan your exhibition'}</h2>
   <p><Building2/>{ctx.locked?email:'Set up your organisation profile'}</p>
   <p><CalendarDays/>{ctx.events.length?ctx.events.length+' existing exhibitions':'Add your venue and show dates'}</p>
   <p><ShieldCheck/>Review before anything goes live</p>
 </article>
 if(id==='contact')return <>
   <Field label="Verified email" value={email} locked/>
   {field('displayName','Full name',80,'text',true,ctx.returning)}
   {field('phone','Phone',40,'tel',true)}
   {field('position','Job title',80,'text',true)}
   {select('relationship','Authorised relationship',['Owner or director','Authorised employee','Authorised representative'])}
   {upload('photo','Profile photo (optional)')}
 </>
 return <>
   {field('organisationName','Organisation name',120,'text',true,ctx.locked)}
   {upload('logo','Organisation logo (optional)')}
   {field('country','Country',80,'text',true,ctx.locked&&!!ctx.known.country)}
   {field('website','Website (optional)',200,'text',false,ctx.locked&&!!ctx.known.website)}
   {text('about','About the organisation (optional)')}
   {field('address','Office address (optional)',240)}
   {field('registration','Registration number (if required)',120)}
   <p>Contact · {email} · {d.phone}</p>
 </>
}

export function EventDetails(props:Props){
 const {d,ctx,set}=props
 const {field,upload,text}=inputs(props)
 function choose(id:string){
   const selected=ctx.events.find(e=>e.existing===id)
   const blank={...initial,...Object.fromEntries(Object.keys(initial).slice(0,Object.keys(initial).indexOf('existing')).map(k=>[k,d[k as keyof Plan]])),photo:d.photo,logo:d.logo}
   set({...blank,...selected,done:['start','contact','organisation']})
 }
 return <>
   {!!ctx.events.length&&<label>Exhibition<select value={d.existing} onChange={e=>choose(e.target.value)}>
     <option value="">Create a new exhibition</option>
     {ctx.events.map(e=><option key={e.existing} value={e.existing}>{e.name} · {e.startDate}</option>)}
   </select></label>}
   {d.existing?<article className="ex-card"><small>Existing exhibition</small><h2>{d.name}</h2>
     <p>{d.startDate} – {d.endDate}</p><p>{d.venue} · {d.city} · {d.location}</p>
     <p>Manage published details from Exhibitions. You can add a missing estimate to a draft here.</p></article>:<>
     {field('name','Exhibition name',140,'text',true)}
     {field('industry','Category',80,'text',true)}
     {text('description','Event description (optional)',1000)}
     <div className="org-pair">{field('startDate','Opening date',10,'date',true)}{field('endDate','Closing date',10,'date',true)}</div>
     {field('venue','Venue',140,'text',true)}
     <div className="org-pair">{field('city','City',80,'text',true)}{field('location','Event country',80,'text',true)}</div>
     {field('officialWebsite','Event website (optional)',200)}
   </>}
   {upload('mark','Exhibition logo (optional)')}
 </>
}
