import {useState} from 'react'
import {ArrowUp,ArrowDown,ArrowUpDown,ChevronLeft,ChevronRight,Download,Search,Users,Clock,Check} from 'lucide-react'

const portraits=Object.values(import.meta.glob<string>('../assets/images/avatar_*.jpg',{eager:true,query:'?url',import:'default'}))
const statuses=['Confirmed','Pending','Declined']
const records=['Acacia Studio','Lakeview Textiles','Mara Foods','Delta Solar','Nairobi Design Collective','Jua Energy','Rift Ceramics','Nuru Logistics','Tana Crafts','Savanna Technology'].map((company,i)=>({
 company,photo:portraits[i%portraits.length],stand:(i%2?'B':'A')+(10+i),status:statuses[i%3],email:'team'+(i+1)+'@example.com'
}))
type Column='company'|'stand'|'status'
export function TablesLab(){
 const [query,search]=useState('')
 const [filter,choose]=useState('')
 const [stand,display]=useState(true)
 const [column,sort]=useState<Column>('company')
 const [asc,direction]=useState(true)
 const [page,go]=useState(0)
 const [selected,select]=useState<string[]>([])
 const [detail,open]=useState('')
 const rows=records.filter(r=>(!filter||r.status===filter)&&(r.company+' '+r.stand).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>a[column].localeCompare(b[column])*(asc?1:-1))
 const visible=rows.slice(page*4,page*4+4)
 const count=visible.filter(r=>selected.includes(r.stand)).length
 function reset(){go(0);select([]);open('')}
 function toggle(ids:string[],on:boolean){select(on?[...new Set([...selected,...ids])]:selected.filter(id=>!ids.includes(id)))}
 function download(){
  const list=rows.filter(r=>!selected.length||selected.includes(r.stand))
  const csv=['Company,Stand,Status',...list.map(r=>[r.company,r.stand,r.status].join(','))].join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
  a.download='sample-invitations.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 function header(k:Column,label:string){
  const Icon=column!==k?ArrowUpDown:asc?ArrowUp:ArrowDown
  return <th scope="col" aria-sort={column===k?asc?'ascending':'descending':'none'}><button onClick={()=>{sort(k);direction(k===column?!asc:true);go(0)}}>{label}<Icon size={16}/></button></th>
 }
 return <div className="worklab"><div className="between snapshot">
 <div className="slices">{statuses.map(n=><div key={n} style={{flex:records.filter(r=>r.status===n).length}}>{n}<span>{records.filter(r=>r.status===n).length*100/records.length}%</span></div>)}</div>
 <div className="between totals">{[Users,Check,Clock].map((Icon,i)=><div key={i}><div className="row"><Icon size={22}/><span>{i?records.filter(r=>r.status===statuses[i-1]).length:records.length}</span></div>{['Invitations',...statuses][i]}</div>)}</div>
 </div>
 <div className="between wrap table-tools"><div className="row wrap">{['',...statuses].map(s=><button key={s} className={s===filter?'dark':''} aria-pressed={s===filter} onClick={()=>{choose(s);reset()}}>{s||'All'}</button>)}</div>
 <div className="row wrap"><label className="row"><Search size={16}/><input type="search" aria-label="Find invitations" placeholder="Find company or stand" value={query} onChange={e=>{search(e.target.value);reset()}}/>
 </label>
 <button className="dark" disabled={!rows.length} onClick={download}><Download size={16}/>Export {selected.length?selected.length+' selected':'CSV'}</button>
 </div></div>
 <div className="sheet demo-records"><div className="between wrap">
 <h2>Exhibitor invitations</h2>
 <label className="row"><input type="checkbox" checked={stand} onChange={()=>display(!stand)}/>Show stand</label>
 </div>
 <div className="between wrap"><p role="status">{rows.length} sample records · {selected.length} selected</p>{!!selected.length&&<button onClick={()=>select([])}>Clear selection</button>}</div>
 <div className="record-scroll" tabIndex={0} role="region" aria-label="Invitation records">
 <table aria-label="Sample invitations"><thead><tr><th scope="col"><input type="checkbox" aria-label="Select this page" disabled={!visible.length} checked={!!count&&count===visible.length} ref={el=>{if(el)el.indeterminate=!!count&&count<visible.length}} onChange={e=>toggle(visible.map(r=>r.stand),e.target.checked)}/></th>
 {header('company','Company')}{stand&&header('stand','Stand')}{header('status','Status')}<th scope="col">Details</th></tr></thead>
 <tbody>{visible.map(r=>{
 const active=selected.includes(r.stand)
 const expanded=detail===r.stand
 return <tr key={r.stand} className={active?'marked':''}>
 <td><input aria-label={'Select '+r.company} type="checkbox" checked={active} onChange={()=>toggle([r.stand],!active)}/></td>
 <td><div className="row"><img src={r.photo} alt=""/>{r.company}</div>{expanded&&<p>{r.email} · Hall {r.stand[0]} · {r.stand}</p>}</td>
 {stand&&<td>{r.stand}</td>}<td><span className={'signal '+(r.status==='Confirmed'?'ok':r.status==='Pending'?'wait':'bad')}>{r.status}</span></td>
 <td><button aria-expanded={expanded} aria-label={'Details for '+r.company} onClick={()=>open(expanded?'':r.stand)}>{expanded?'Close':'View'}</button></td></tr>
 })}</tbody></table></div>
 {!rows.length?<div className="between wrap"><p>No invitations match these filters.</p><button onClick={()=>{reset();choose('');search('')}}>Clear filters</button></div>:
 <div className="between"><p>Page {page+1} of {Math.ceil(rows.length/4)}</p><div className="row"><button className="round" aria-label="Previous page" disabled={!page} onClick={()=>go(page-1)}><ChevronLeft/></button><button className="round" aria-label="Next page" disabled={(page+1)*4>=rows.length} onClick={()=>go(page+1)}><ChevronRight/></button></div></div>}
 </div></div>
}
