import {rememberEntry} from './workspaceEntry'
import {type ReactNode} from 'react'
import {ArrowRight} from 'lucide-react'
import {SetupConsent} from './SetupConsent'
import type {LegalDocument} from '../../content/legalDocuments'
import {formatDate,formatMoney} from '../../utils/format'
import {licenceQuote,minusOneDay} from '../../firebase/phase2Service'
import {SummaryCard} from './steps'
import {Shell} from './Shell'
import {getTenantProfile} from '../../tenant/tenantProfile'
import {rows,type Plan} from './organiserFlow'

export function Billing({d}:{d:Plan}){
 const q=licenceQuote(1)
 return <>
  <article className="ex-card">
   <small>Exhibitor licences · One batch</small>
   <h2>{formatMoney(q.grossAmount)} · {q.licenceQuantity} licences</h2>
   <p>{getTenantProfile().name} payable {formatMoney(q.kaptShareAmount)} · Your share {formatMoney(q.organiserShareAmount)}</p>
   <footer>Settlement due by {formatDate(minusOneDay(d.startDate))} if ordered.</footer>
  </article>
  <p>Request batches separately in Licences. Each allocated invitation uses a licence. Estimates do not reserve any.</p>
  <p>Account and exhibition verification remain separate. Review your invoice and activation status before launch.</p>
 </>
}
export function Review({d,open,docs,consent,accept,busy}:{d:Plan;open:(i:number)=>void;docs:LegalDocument[];consent:boolean;accept:(b:boolean)=>void;busy:boolean}){

 const cards=[
  ['Contact',d.displayName,d.position,d.relationship,d.phone],
  ['Organisation',d.organisationName,d.country,d.website],
  ['Exhibition',d.name,d.venue,d.city,d.location,d.startDate+' – '+d.endDate],
  ['Estimates',d.exhibitors&&d.exhibitors+' exhibitors',d.visitors&&d.visitors+' visitors',d.halls&&d.halls+' halls',d.countries&&d.countries+' countries',d.format],
  ['Schedule',d.installation,d.opening,d.closing,d.dismantling,d.exhibitorDeadline,d.contractorDeadline],
  ['Branding',d.welcome,d.subject,d.cover&&'Cover',d.mark&&'Logo'],
  ['Invitations',d.contacts&&rows(d.contacts).length+' prepared',d.invitation],
  ['Partners',...d.services,d.accreditation],
  ['Announcement',...d.audiences,d.announcement]
 ]
 return <>
  {cards.map(([title,...values],i)=><SummaryCard key={title} title={title} rows={[{label:i<3?'Required':'Optional',value:values.filter(Boolean).join(' · ')||'Not provided'}]} onEdit={busy?undefined:()=>open(i+1)}/>)}
  <p>Licences · No new charges</p>
  <SetupConsent {...{docs,consent,accept}}/>
 </>
}
export function Arrival({d,result,preview,home,firstUid}:{firstUid?:string;d:Plan;result:{id:string;status:string};preview:ReactNode;home:string}){
 const base=home+'&organiserEvent='+encodeURIComponent(result.id)+'#organiser/'
 const tasks=[
  ['Exhibition details',result.status,'exhibitions'],
  ['Schedule',d.opening&&d.closing?'Hours saved':'Review dates','exhibitions'],
  ['Manuals','Plan materials','exhibitions'],
  ['Exhibitor invites',d.contacts?rows(d.contacts).length+' prepared':'Review','invitations'],
  ['Partners',d.services.length?'Interests saved':'Plan services','exhibitions'],
  ['First announcement',d.announcement?'Draft saved':'Prepare','announcements'],
  ['Billing','View licences','licences'],
  ['Launch preparation','Review requirements','overview']
 ]
 return <Shell title="Your exhibition. Your command centre." hint={d.name+' · '+result.status} role="organiser" preview={preview}>
  <div className="ob-stack">
   <div className="org-tasks">{tasks.map(([title,value,route])=><a key={title} href={base+route}>{title}<small>{value}</small><ArrowRight size={16}/></a>)}</div>
   <a className="ex-launch" onClick={firstUid?rememberEntry(firstUid,'organiser',d.name):undefined} href={base+'overview'}>Open workspace <ArrowRight/></a>
  </div>
 </Shell>
}
