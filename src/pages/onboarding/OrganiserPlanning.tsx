import {inputs} from './OrganiserDetails'
import {rows,type Props,type Step} from './organiserFlow'
import {Interests} from './ExhibitorSpace'
import {SERVICE_CATEGORIES} from '../../firebase/marketplaceService'
import {useState} from 'react'
export function Planning(props:Props&{id:Step}){
 const {d,set,id}=props
 const {field,text,upload,select}=inputs(props)
 const [error,fail]=useState('')
 if(id==='scale')return <>
    <div className="org-pair">{field('exhibitors','Exhibitors',5,'text',false,!!d.existing&&!!props.ctx.events.find(e=>e.existing===d.existing)?.exhibitors)}{field('visitors','Visitors',9)}
    {field('halls','Halls',5)}{field('countries','Countries',3)}</div>
    {select('format','Event format',['In person','Hybrid','Online'])}
 </>

 if(id==='timeline')return <div className="ob-stack org-line">
   {field('contractorDeadline','Contractor deadline',10,'date')}
   {field('exhibitorDeadline','Exhibitor deadline',10,'date')}
   {field('installation','Installation starts',16,'datetime-local')}
   <strong>{d.startDate} – {d.endDate}</strong>
   <div className="org-pair">{field('opening','Doors open',5,'time')}{field('closing','Doors close',5,'time')}</div>
   {field('dismantling','Dismantling starts',16,'datetime-local')}
 </div>
 if(id==='branding')return <>
   {upload('mark','Exhibition logo')}
   {upload('cover','Cover image')}
   <fieldset><legend>Event colour</legend><div className="ex-choices">
    {Object.entries({'#2455EE':'Blue','#014D3E':'Green','#17305C':'Navy','#6835AE':'Violet'}).map(([color,label])=>
      <button key={color} type="button" aria-pressed={d.color===color} onClick={()=>set({color})}><i style={{background:color}}/>{label}</button>)}
   </div></fieldset>
   {text('welcome','Welcome message',240)}
   {field('subject','Invitation heading',140)}
 </>

 if(id==='invite')return <>
   <p>One row per exhibitor, up to 25. Use company, contact name, email and optional stand. Avoid commas inside values.</p>
   {text('contacts','Exhibitors (CSV)',12000)}
   <label>Import CSV<input type="file" accept=".csv,text/csv" onChange={async e=>{
     const file=e.target.files?.[0]
     if(!file)return
     try{
       if(file.size>48000)throw Error()
       const lines=(await file.text()).trim().replace(/^company[^,\n]*,contact[^,\n]*,(?:contact ?)?email[^\n]*\n/i,'')
       const contacts=[d.contacts,lines].filter(Boolean).join('\n')
       if(contacts.length>12000)throw Error()
       set({contacts});fail('')
     }catch{fail('Choose a smaller CSV or paste the rows above.')}
   }}/></label>
   {error&&<p role="alert">{error}</p>}
   <article className="ex-card"><small>{rows(d.contacts).length} prepared · Unsent</small>
     <p>Access is restricted to the invited email. Confirm records in Invitations, then copy each private link.</p></article>
   {text('invitation','Invitation email draft',800)}
 </>
 if(id==='ecosystem')return <>
   <Interests items={Object.values(SERVICE_CATEGORIES)} selected={d.services} change={services=>set({services})}/>
   {select('participation','Partner participation',['By invitation','Applications for review'])}
   {text('accreditation','Accreditation requirements',240)}
 </>
 return <>
   <Interests items={['Exhibitors','Partners','Contractors','Visitors']} selected={d.audiences} change={audiences=>set({audiences})}/>
   {text('announcement','First announcement',800)}
   <article className="ex-card"><small>{d.audiences.join(' · ')||'No audience selected'} · Private draft</small><p>{d.announcement||'Your message will appear here.'}</p></article>
 </>
}
