import {CalendarDays,MapPin,Building2,LockKeyhole} from 'lucide-react'
import {formatDate} from '../../utils/format'
import type {Plan,Step} from './organiserFlow'
export default function OrganiserPreview({d,id}:{d:Plan;id:Step}){
 const personal=['start','contact','organisation'].includes(id)
 const title=personal?d.organisationName||'Your organisation':d.name||'Your exhibition'
 const logo=personal?d.logo:d.mark||d.logo
 return <div className="org-preview">
  <div className="org-art" style={{background:d.color}}>
   {d.cover&&!personal?<img src={d.cover} alt=""/>:<svg viewBox="0 0 480 206" aria-hidden="true">
     <defs><linearGradient id="o-glass" x2=".25" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#fff" stopOpacity=".1"/></linearGradient></defs>
     <circle cx="362" cy="98" r="70" fill="white" opacity=".18"/>
     <path d="M0 178L480 106V206H0" fill="white" opacity=".14"/>
     {Array.from({length:8},(_,i)=><g key={i} transform={'translate('+ (50+i*40)+' '+(i*-6)+')'}>
       <path d="M0 202V107L63 71L126 107V202H113V116L63 88L13 116V202Z" fill="url(#o-glass)"/>
       <path d="M0 107L63 71L126 107" stroke="white" strokeWidth="2" fill="none"/>
     </g>)}
   </svg>}
   <b>{logo?<img src={logo} alt=""/>:<Building2/>}</b>
  </div>
  <section>
    <small>{personal?'Organisation profile':d.organisationName}</small>
    <h2>{title}</h2>
    {personal?<><p>{[d.displayName,d.position].filter(Boolean).join(' · ')||'Organiser workspace'}</p><p>{d.about||d.country}</p></>:<>
     <p><CalendarDays/>{d.startDate?formatDate(d.startDate):'Show dates'} {d.endDate&&' – '+formatDate(d.endDate)}</p>
     <p><MapPin/>{[d.venue,d.city,d.location].filter(Boolean).join(' · ')||'Venue'}</p>
     {id==='timeline'?<p>{[d.opening,d.closing].filter(Boolean).join(' – ')}</p>:id==='news'?<p>{d.announcement}</p>:id==='invite'?<p>{d.subject} {d.invitation}</p>:<p>{d.welcome||d.description}</p>}
    </>}
    <footer><LockKeyhole size={16}/> Private preview</footer>
  </section>
 </div>
}
