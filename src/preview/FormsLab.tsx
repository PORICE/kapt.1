import {useRef,useState} from 'react'
import {ArrowRight, Check, FileText, Mail, ChevronDown} from 'lucide-react'

const initial={name:'',email:'',company:'',hall:'',date:'',amount:'',kind:'Exhibitor',remind:false,notes:''}
type Entry=typeof initial
type Field=keyof Entry
function errors(v:Entry){
 const result:Partial<Record<Field,string>>={}
 if(!v.name.trim())result.name='Enter a contact name.'
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()))result.email='Enter an email like name@example.com.'
 if(!v.company.trim())result.company='Enter a company.'
 if(!v.hall)result.hall='Choose a hall.'
 if(!v.date)result.date='Choose a date.'
 if(!/^\d{1,9}(\.\d{1,2})?$/.test(v.amount.trim()))result.amount='Enter a positive amount or zero with up to two decimals.'
 return result
}
export function FormsLab(){
 const [v,set]=useState(initial)
 const [saved,save]=useState<Entry>()
 const [message,say]=useState('')
 const [check,validate]=useState(false)
 const [preview,show]=useState(false)
 const [file,pick]=useState('')
 const [problem,fail]=useState('')
 const input=useRef<HTMLInputElement>(null)
 const issues=check?errors(v):{}
 function field(k:Field){
  return {name:k,value:String(v[k]),'aria-invalid':!!issues[k],'aria-describedby':issues[k]?'issue-'+k:undefined,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>set({...v,[k]:e.target.value})}
 }
 function error(k:Field){return issues[k]&&<small id={'issue-'+k}>{issues[k]}</small>}
 return <div className="worklab">
 <div className="between wrap"><div className="slices"><div style={{flex:1}}>Details<span>01</span></div><div style={{flex:1}}>Review<span>{preview?'Ready':'02'}</span></div></div><p>Preview only · Nothing is sent</p></div>
 <form className="form-demo" noValidate onSubmit={e=>{
  e.preventDefault()
  validate(true)
  const first=Object.keys(errors(v))[0]
  if(first||problem){
   say('Check the highlighted fields.')
   if(problem)e.currentTarget.querySelector("details")?.setAttribute("open","")
   const target=e.currentTarget.elements.namedItem(first||'attachment') as HTMLElement
   requestAnimationFrame(()=>target.focus())
  }else{show(true);say('Review your invitation.');requestAnimationFrame(()=>document.getElementById('edit-demo')?.focus())}
 }}>
 <div className="sheet" hidden={preview}>
 <div className="between wrap"><h2>Invite an exhibitor</h2><Mail size={20}/></div>
 <div className="twin">
 <label>Contact name<input {...field('name')} required placeholder="Amina K."/>{error('name')}</label>
 <label>Email<input {...field('email')} required type="email" placeholder="amina@example.com"/>{error('email')}</label>
 <label>Company<input {...field('company')} required list="demo-companies" placeholder="Search or enter a company"/><datalist id="demo-companies">{['Nairobi Design Collective','Acacia Studio','Lakeview Textiles'].map(n=><option key={n}>{n}</option>)}</datalist>{error('company')}</label>
 <label>Hall<select {...field('hall')} required><option value="">Select a hall</option><option>Hall A</option><option>Hall B</option></select>{error('hall')}</label>
 <label>Arrival date<input type="date" required {...field('date')}/>{error('date')}</label>
 <label>Stand fee · USD<input inputMode="decimal" required {...field('amount')} placeholder="0.00"/>{error('amount')}</label>
 </div>
 <fieldset><legend>Invitation type</legend><div className="row wrap">{['Exhibitor','Co-exhibitor'].map(k=><label className="row" key={k}><input type="radio" name="kind" checked={v.kind===k} onChange={()=>set({...v,kind:k})}/>{k}</label>)}</div></fieldset>
 <label className="row"><input type="checkbox" checked={v.remind} onChange={()=>set({...v,remind:!v.remind})}/>Include a reminder</label>
 <details className="extra-fields"><summary className="between">Message & attachment <ChevronDown size={18}/></summary>
 <label>Message · optional ({v.notes.length}/240)<textarea rows={2} maxLength={240} {...field('notes')}/></label>
 <label>Attachment · optional PDF up to 5 MB<input ref={input} name="attachment" type="file" accept=".pdf" aria-invalid={!!problem} aria-describedby={problem?'pdf-error':undefined} onChange={e=>{
 const f=e.target.files?.[0]
 fail(f&&(!/\.pdf$/i.test(f.name)||f.size>5000000)?'Choose a PDF up to 5 MB.':'')
 pick(f?.name||'')
 }}/>{problem&&<small id="pdf-error">{problem}</small>}</label>
 {file&&<button type="button" onClick={()=>{if(input.current)input.current.value='';pick('');fail('')}}>Remove attachment</button>}
 </details>
 </div>
 <div className="sheet guest-pass">
 <div className="between"><span className="brand">kapt.</span><span className="chip gold">{v.kind}</span></div>
 <h2>{preview?'02 · Review':'Invitation summary'}</h2>
 <strong>{v.company||'Company pending'}</strong>
 <p>{[v.name,v.email,v.hall,v.date].filter(Boolean).join(' · ')||'Contact and arrival details will appear here.'}</p>
 <div className="figure">{errors(v).amount?'—':Number(v.amount).toLocaleString('en-US',{style:'currency',currency:'USD'})}</div>
 <p>{v.remind?'Reminder on':'No reminder'}</p>
 {v.notes&&<p>{v.notes}</p>}{file&&!problem&&<span className="row"><FileText size={16}/>{file}</span>}
 {preview?<button id="edit-demo" type="button" className="gold" onClick={()=>{show(false);say('');requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.form-demo input')?.focus())}}>Edit details</button>:<>
 <button type="submit" className="ink">Review invitation <ArrowRight size={16}/></button>
 <div className="row wrap"><button type="button" onClick={()=>{save(v);say('Draft saved for this preview.')}}>Save draft</button>
 <button type="button" disabled={!saved} onClick={()=>{if(saved)set(saved);validate(false);say('Fields restored.')}}>Restore</button></div>
 <p>Draft lasts until you leave Forms. Attachments are excluded.</p></>}
 <span role="status" className="row">{preview&&<Check size={16}/>}{message}</span>
 </div></form></div>
}
