import './FoundationsLab.css'
import './FormsLab.css'
import './TablesLab.css'
import './FeedbackLab.css'
import {useState} from 'react'
import {MotionExample} from './MotionExamples'
import {ExclusivesLab} from './ExclusivesLab'
import {LeadsLab} from './LeadsLab'
import {FeedbackLab} from './FeedbackLab'
import {TablesLab} from './TablesLab'
import {FormsLab} from './FormsLab'
import {FoundationsLab} from './FoundationsLab'
import {Check, Download, Users, Calendar, Search, Bell, Settings, ArrowUpRight} from 'lucide-react'

const colors = {
 'Sunshine':'#FFDB61','Charcoal':'#2F2F2F','Primary text':'#171716','Secondary text':'#62625E',
 'Cool mist':'#E3E5E7','Warm light':'#FFEDAA','Ivory':'#FFF3C7','Canvas base':'#F9F5DF',
 'Outer backdrop':'#A6ADB8','White':'#FFFFFF','Confirmed':'#E2F5DF','Pending':'#ECECEC',
 'Panel fill':'#FFFFFFA6','Canvas gradient':'var(--wash)'
}
const type = {
 'Typeface':['Urbanist Variable',32,450],
 'Page heading':['Welcome in, Ayesha',48,450],
 'Metric':['203',64,300],
 'Card number':['02:35',36,350],
 'Card title':['Exhibitor activity',22,500],
 'Body':['The exhibition opens in April.',15,500],
 'Caption':['Hall A · Stand C14',13,500]
} as const
const choices:Record<string,Record<string,string>> = {
 Foundations:{
   "Solid work cards": "Opaque white surfaces keep records legible over the gradient.",
   "Night palette": "Charcoal canvas, raised graphite cards and light text.",
   "Blue action": "Blue #1756CB for primary actions, independent of yellow selection.",
   "Charcoal action": "Charcoal #2F2F2F for primary actions on light surfaces.",
   "Data typography": "System sans for dense rows and tabular figures beside Urbanist.",
   "Status colours": "Labelled success, waiting, overdue, rejected and informational states.",
 ...colors,
 ...Object.fromEntries(Object.entries(type).map(([k,[,size,w]])=>[k,k==='Typeface'?'Urbanist · geometric sans':size+'px desktop sample · weight '+w])),
 'Spacing':'4, 8, 12, 16, 24 and 32px',
 'Corners':'22–36px cards · 14px inner blocks · full pill controls',
 'Shadow':'0 40px 60px −32px · #14172188 on the frame only',
 'Outline icons':'Lucide · 16–22px · 1.5 stroke',
 'Buttons':'Charcoal primary · soft white secondary · yellow selection',
 'Keyboard focus':'2px offset · 3px amber outline',
 'Navigation':'One continuous capsule with a charcoal current tab',
 'Brand treatment':'Outlined capsule around the KAPT wordmark'
 },
 Forms:{
   "Contact fields": "Name and email with persistent labels.",
   "Company lookup": "Type to find an exhibitor or enter a new company.",
   "Hall selector": "Choose a location from a short list.",
   "Event date": "Native calendar with date entry.",
   "Currency entry": "USD with a two-decimal review total.",
   "Invitation type": "One choice from a labelled radio group.",
   "Reminder checkbox": "Optional reminder with a clickable label.",
   "File picker": "Preview a PDF name and reject oversized or unsupported files.",
   "Invitation notes": "Optional multiline message with a character count.",
   "Inline validation": "Submit empty to focus the first error. Correct fields in place.",
   "Draft recovery": "Save a temporary snapshot, edit fields and restore before leaving Forms.",
   "Review step": "Check details and go back without losing input.",
 },
 Tables:{
   "Invitation records": "Compact rows with stand numbers and labelled statuses.",
   "Record search": "Search by company or stand number.",
   "Status filtering": "Narrow records without losing sort order.",
   "Sortable headers": "Reverse the sort direction on each column.",
   "Column visibility": "Hide or restore the stand column.",
   "Page selection": "Select a page or individual records across pages. Changing filters clears the selection.",
   "Bulk export": "Download selected or filtered demo records as CSV.",
   "Record detail": "Expand details inline without leaving the list.",
   "Pagination": "Four rows per page with previous and next controls.",
   "No matching records": "Clear filters to recover from an empty result.",
 },
 Feedback:{
   "Loading placeholder": "Reserve the record area while data loads.",
   "First use": "Explain the first action when there are no invitations.",
   "Offline view": "Keep the saved copy visible while offline.",
   "Partial failure": "Preserve usable records when delivery status is unavailable.",
   "Error recovery": "Show a support reference and a retry button.",
   "Access denied": "Explain which role can grant access.",
   "Unsaved changes": "Cancel or discard a sample edit in a focused dialog.",
   "Success toast": "Confirm a local save for three seconds.",
   "Remove confirmation": "Name the affected item before removing a draft.",
   "Undo removal": "Restore the draft without affecting any real invitations.",
 },
 Exclusives:{
  'Package cards':'Wide setup photos, savings and event price.',
  'Product cards':'Compact photography, specifications and action pills.',
  'Collection shelves':'Scroll sideways or choose View all to expand a group.',
  'Saved listings':'Use the heart and filter your saved items.',
  'Product gallery':'Switch photos using thumbnails or arrows.',
  'Package contents':'See each included rental and add recommended extras.',
  'Rental detail':'Change quantity and check the event total.',
  'Service profile':'Choose requirements for a hire or enquiry.',
  'Experience profile':'Browse itinerary photos and select group options.',
  'Preview bag':'Review rentals and quote requests separately from the rental total.'
 },
 Leads:{
  'Lead management dialog':'Open a card, edit contact details and save or cancel.',
  'Lead rating':'Move between Cold, Warm and Hot using the dialog.',
  'Lead priority':'Choose VIP, Decision Maker, Key Account or Urgent.',
  'Lead value':'Edit the estimated amount and check the board total.',
  'Sales team picker':'Search the sample sales team, assign a member or choose Unassigned.',
  'Follow-up planning':'Assign an owner, choose a date and record notes.',
  'Kanban columns':'Review the three lanes and their live counts.',
  'Lead cards':'Portrait, company, interest, value, date and owner.',
  'Kanban drag tilt':'Drag by the grip. The card leans with speed and straightens when you pause.',
  'Drag between ratings':'Drag a card by its handle or change rating in the dialog.',
  'Lead filters':'Search contacts and companies or show VIP leads only.',
  'Lead capture':'Add a sample contact directly into any lane.'
 },
 Motion:{
 'Toggle squash':'Switch reminders on and off. Try changing direction mid-slide.',
 'Hold to delete':'Hold for 1.5 seconds with a pointer, Space or Enter. Only this sample clears.',
 'Gliding tab':'Jump from Day to Year and watch the indicator stretch.',
 'Menu from the button':'Open the three dots, then click outside or press Escape.',
 'Skeleton handoff':'Replay the portrait reveal or test a failed load and retry.',
 'Button to progress':'Load a local reference image. Try unknown size or a failed transfer.',
 'Search unroll':'Expand search. Press Escape or leave the empty field to close.',
 'Drag tilt':'Drag the stand card or use arrow keys. Release to return.',
 'Elastic pull':'Pull down from the top of the list or hold Space.',
 'Liquid heart':'Save a favourite, then reload to check its saved state.'
 },
 Overview:{
 'Dashboard layout':'Four equal columns · 4px gutters · two rows · tall right rail',
 'Visual hierarchy':'Greeting, then summary, then interactive detail',
 'Segmented summary':'Labelled solid, striped and outlined sections',
 'Summary counters':'Large light numerals with small outline icons and captions',
 'Profile':'Full-bleed portrait with shaded caption and outlined action',
 'Weekly chart':'Slim rounded bars · yellow selection and value bubble',
 'Timer':'Tick marks · yellow arc · circular playback controls',
 'Preparation':'Compact three-part status strip above tasks',
 'Task stack':'Offset layers · charcoal checklist · yellow completion marks',
 'Accordion':'Dashed rules, chevrons and inline details',
 'Weekly agenda':'Dotted guides · contrasting events · overlapping portraits'
 },
 Navigation:{
 'Overflow menu':'Fit whole labels in one row. More counts the remaining destinations.',
 'Active page':'Keep the current page visible by replacing the last shortcut.',
 'Page finder':'Search all role destinations and clear empty results.',
 'Menu groups':'Group related pages and mark shortcuts already in the bar.',
 'Tablet navigation':'Keep the active page visible beside More and the account controls within reach.',
 'Support shortcut':'KAPT software help, access guidance and a sample issue field.',
 'Notification bell':'Show unread counts up to 99+, then the exact total inside.',
 'Inbox states':'Empty, unread and read history with a mark-all-read action.',
 'Profile menu':'Portrait, role, account details and available settings.',
 'Role switcher':'Switch preview menus from Profile. Visitor opens only the details form.'
 },
 Directory:{
 'Filter pills':'Single active role with a charcoal fill',
 'Search':'Rounded field with a leading magnifier',
 'People table':'Open rows with round avatars and lightweight headings',
 'Selected row':'Edge-to-edge yellow capsule',
 'Status badges':'Pastel fills with text and a matching dot'
 },
 Schedule:{
 'Team selector':'Vertical portrait list with slim segmented progress bars',
 'Document chips':'Pastel blue and peach file labels',
 'Month view':'Rounded day cells with hatched weekends and gold selection',
 'Profile details':'Overlapping portrait and dotted leaders between keys and values'
 },
 Insights:{
 'Location map':'KAPT adaptation · selectable hall zones with yellow count markers',
 'Trend comparison':'Smooth yellow line with a dashed comparison and selectable month',
 'Allocation gauge':'Two-tone semicircle with a centred value',
 'Activity list':'Dark surface with avatars and aligned event labels'
 }
}
const items = Object.entries(choices).flatMap(([section,entries])=>Object.entries(entries).map(([name,detail])=>({section,name,detail})))
const key='kapt.design-system-2.review.v1'
type Vote={status:'Approved'|'Revise'|'Pending',note:string}
type Votes=Record<string,Vote>
function read():Votes{
 try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}
}
export function useReview(){
 const [votes,set]=useState(read)
 const [failed,warn]=useState(false)
 function update(name:string,vote:Vote){
  const next={...votes,[name]:vote}
  set(next)
  try{localStorage.setItem(key,JSON.stringify(next));warn(false)}catch{warn(true)}
 }
 const approved=items.filter(v=>votes[v.name]?.status==='Approved').length
 function download(){
  const data=items.map(v=>({...v,...(votes[v.name]??{status:'Pending',note:''})}))
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url
  a.download='KAPT-design-system-2-review.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return {votes,update,failed,download,count:approved+' / '+items.length}
}

function Sample({name}:{name:string}){
 if(name in colors)return <div className="swatch" style={{background:colors[name as keyof typeof colors]}}/>
 if(name in type){
  const [text,size,weight]=type[name as keyof typeof type]
  return <div className="specimen" style={{fontSize:size,fontWeight:weight}}>{text}</div>
 }
 switch(name){
  case 'Spacing':return <div className="row">{[4,8,12,16,24,32].map(n=><span key={n} style={{width:n,height:n,background:'var(--ink)'}}/>)}</div>
  case 'Corners':return <div className="row">{[14,28,99].map(n=><span key={n} className="gold" style={{borderRadius:n,width:84,height:60}}/>)}</div>
  case 'Shadow':return <div className="swatch" style={{boxShadow:'0 40px 60px -32px #14172188',background:'white'}}/>
  case 'Outline icons':return <div className="row">{[Users,Calendar,Search,Bell,Settings,ArrowUpRight].map((Icon,i)=><Icon key={i} size={16+i}/>)}</div>
  case 'Brand treatment':return <div><span className="brand">kapt.</span></div>
  case 'Keyboard focus':return <div><span className="chip" style={{outline:'3px solid #855200',outlineOffset:2}}>Focused</span></div>
  case 'Navigation':
  case 'Buttons':return <div className="row"><span className="chip dark">Overview</span><span className="chip">Team</span>{name==='Buttons'&&<span className="chip gold">Selected</span>}</div>
  default:return null
 }
}

export function Decisions({page,review}:{page:string,review:ReturnType<typeof useReview>}){
 const [scope,setScope]=useState('All')
 const {votes,update,failed,download,count}=review
 const all=page==='Review'
 return <section className="decisions">
 {page==='Exclusives'&&<ExclusivesLab/>}
 {page==='Leads'&&<LeadsLab/>}
 {page==='Feedback'&&<FeedbackLab/>}
 {page==='Tables'&&<TablesLab/>}
 {page==='Forms'&&<FormsLab/>}
 {page==='Foundations'&&<FoundationsLab/>}
 <div className="between wrap"><h2>{all?count+' approved':'Review '+page.toLowerCase()}</h2>
 <button onClick={download}><Download size={16}/>Export decisions</button></div>
 <p>{failed?'Storage unavailable. Export before leaving.':'Saved in this browser only. Approvals do not change the live app.'}</p>
 {all&&<div className="row wrap">{['All','Pending','Approved','Revise'].map(s=><button key={s} aria-pressed={scope===s} className={scope===s?'dark':''} onClick={()=>setScope(s)}>{s}</button>)}</div>}
 {Object.keys(choices).filter(s=>all||s===page).map(section=>{
 const list=items.filter(v=>v.section===section&&(!all||scope==='All'||(votes[v.name]?.status??'Pending')===scope))
 return !list.length?null:<div key={section}>{all&&<h2>{section}</h2>}<div className="gallery">{list.map(({name,detail})=>{
 const vote=votes[name]??{status:'Pending',note:''}
 return <article key={name} className="panel choice" aria-label={name}>
 {section==='Motion'&&!all&&<MotionExample name={name}/>}
 {section==='Foundations'&&<Sample name={name}/>}
 <div><h2>{name}</h2><p>{detail==='var(--wash)'?'Cool mist to warm light and ivory':detail}</p></div>
 <div className="row">{(['Approved','Revise'] as const).map(status=>{
 const active=vote.status===status
 return <button key={status} aria-pressed={active} className={active?'gold':''} onClick={()=>update(name,{...vote,status:active?'Pending':status})}>{active&&<Check size={16}/>}{status==='Approved'?(active?'Approved':'Approve'):'Revise'}</button>})}</div>
 {(vote.status==='Revise'||vote.note)&&<textarea aria-label={'Notes for '+name} placeholder="What should change?" value={vote.note} onChange={e=>update(name,{...vote,note:e.target.value})}/>}
 </article>})}</div></div>})}
 {all&&scope!=='All'&&!items.some(v=>(votes[v.name]?.status??'Pending')===scope)&&<p>No decisions in this view.</p>}
 </section>
}
