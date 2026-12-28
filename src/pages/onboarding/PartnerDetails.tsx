import {Building2,Images,ShieldCheck,MapPin} from 'lucide-react'
import {Field,ImageField} from './ExhibitorCards'
import {labels,type Business,type Props} from './partnerFlow'
import {getTenantProfile} from '../../tenant/tenantProfile'
export function Identity({d,ctx,index,set,email}:Props&{email:string}){
 if(index===0)return <article className="ex-card">
   <small>Partner workspace</small><h2>{d.organisationName||`Your business on ${getTenantProfile().name}`}</h2>
   <p><Building2/>Choose the services you offer</p><p><Images/>Show examples of your work</p><p><ShieldCheck/>Review verification requirements</p>
 </article>
 if(index===1)return <>
  <Field label="Verified email" value={email} locked/>
  <Field label="Full name" value={d.displayName} locked={ctx.returning&&!!ctx.known.displayName} onChange={displayName=>set({displayName})}/>
  <Field label="Phone" type="tel" max={40} value={d.phone} onChange={phone=>set({phone})}/>
  <Field label="Position" value={d.position} onChange={position=>set({position})}/>
  <ImageField title="Profile photo (optional)" value={d.photo} change={photo=>set({photo})}/>
 </>
 return <>
  <Field label="Organisation name" value={d.organisationName} max={120} locked={ctx.locked} onChange={organisationName=>set({organisationName})}/>
  <ImageField title="Company logo (optional)" value={d.logo} change={logo=>set({logo})}/>
  <div className="org-pair"><Field label="Country" value={d.country} onChange={country=>set({country})}/><Field label="City" value={d.city} onChange={city=>set({city})}/></div>
  <Field label="Website (optional)" value={d.website} max={200} onChange={website=>set({website})}/>
  <label>Business description<textarea maxLength={400} value={d.about} onChange={e=>set({about:e.target.value})}/></label>
  <Field label="Registration number (if required)" value={d.registration} max={100} onChange={registration=>set({registration})}/>
  <p>Contact · {email} · {d.phone}</p>
 </>
}
export function PartnerPreview({d}:{d:Business}){
 return <div className="org-preview">
   <div className="org-art" style={{background:'var(--blue)'}}>
    {d.work.length?<img src={d.work[0].src} alt={d.work[0].caption||'Portfolio cover'}/>:<svg viewBox="0 0 480 206" aria-hidden>
      <defs><linearGradient id="partner-fold" x2=".2" y2="1"><stop stopColor="white"/><stop offset="1" stopColor="white" stopOpacity=".04"/></linearGradient></defs>
      {Array.from({length:10},(_,i)=><path key={i} transform={'translate('+(i*38-80)+' '+(48-i*8)+')'} fill="url(#partner-fold)" d="M0 230V114l120-76 120 76v116L120 156Z"/>)}
    </svg>}
    <b>{d.logo?<img src={d.logo} alt="Company logo"/>:<Building2/>}</b>
   </div>
   <section><small>{d.categories.map(k=>labels[k]).join(' · ')||'Partner profile'}</small>
   <h2>{d.organisationName||'Your business'}</h2>
   <p><MapPin/>{d.coverage||[d.city,d.country].filter(Boolean).join(', ')||'Service area'}</p>
   <p>{d.work[0]?.caption||d.about||d.displayName}</p>
   <footer>Private preview</footer></section>
 </div>
}
