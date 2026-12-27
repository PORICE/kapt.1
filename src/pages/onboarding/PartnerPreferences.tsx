import {Field,ImageField} from './ExhibitorCards'
import {Interests} from './ExhibitorSpace'
import {builds,type Props} from './partnerFlow'
import {formatDate} from '../../utils/format'
import {standCommissionPercent} from '../../firebase/phase3Service'

export function Preferences({ctx,d,index,set}:Props){
 if(index===6)return <>
   <article className="ex-card"><small>Verification</small><h2>{ctx.state}</h2>
    <p>Only approved partners can access restricted requests. Saving a profile does not grant approval.</p></article>
   {ctx.requirements.length?<>
    <p>Attach a clear JPG, PNG or WebP for each requirement. Files stay in your private draft until you choose to submit. Finishing without submission discards the attachments.</p>
    {ctx.requirements.map(({name,reason})=><article key={name} className="ex-card">
      <strong>{name}</strong><p>{reason}</p>
      {['Not submitted','More information required'].includes(ctx.state)&&<ImageField resolution={1200} title={'Attach '+name} value={d.evidence.find(f=>f.name===name)?.src||''}
        change={src=>set({evidence:[...d.evidence.filter(f=>f.name!==name),...(src?[{name,src}]:[])]})}/>}
    </article>)}
   </>:
     <p>No documents are currently required. You can submit your profile for review on the final screen.</p>}
 </>
 if(index===7)return <>
   {!ctx.events.length&&<article className="ex-card"><strong>No matching exhibitions yet</strong><p>Check back when organisers confirm more events.</p></article>}
   {ctx.events.map(event=>{
     const active=d.interests.includes(event.id)
     return <article className="ex-card" key={event.id}><small>{event.status} · Public exhibition</small>
       <h2>{event.name}</h2><p>{formatDate(event.start)} – {formatDate(event.end)}</p>
       <p>{event.venue} · {event.location}</p>
       <div className="ex-choices"><button type="button" aria-pressed={active} onClick={()=>set({interests:active?d.interests.filter(v=>v!==event.id):[...d.interests,event.id]})}>{active?'Interested ✓':'I’m interested'}</button></div>
     </article>
   })}
 </>
 return <>
   <Field label="Availability" max={140} value={d.availability} onChange={availability=>set({availability})}/>
   <Field label="Billing contact" max={120} value={d.billing} onChange={billing=>set({billing})}/>
   <label>Preferred currency<select value={d.currency} onChange={e=>set({currency:e.target.value})}><option value="">Choose later</option>
     {['USD','KES','EUR','GBP','AED','ZAR'].map(code=><option key={code}>{code}</option>)}</select></label>
   <p>Notification preferences</p>
   <Interests items={['Quote requests','Project updates','Exhibition news']} selected={d.notices} change={notices=>set({notices})}/>
   <p>These preferences are saved to your profile. Payout details are collected separately when needed.</p>
   {builds(d)&&<article className="ex-card"><strong>Stand build commission · {standCommissionPercent}%</strong><p>Applies to accepted stand contracts only.</p></article>}
 </>
}
