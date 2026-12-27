import { SERVICE_CATEGORIES,type ServiceCategory } from '../../firebase/marketplaceService'
import { Interests } from './ExhibitorSpace'
import { Field } from './ExhibitorCards'
import type {Member} from './exhibitorFlow'
export function Services({available,value,change}:{available:string[];value:string[];change:(v:string[])=>void}){
 const options=available.map(id=>SERVICE_CATEGORIES[id as ServiceCategory]).filter(Boolean)
 return options.length?<Interests items={options} selected={value} change={change}/>:<p>No services are currently listed. You can check Exclusives later.</p>
}
export function Team({members,change}:{members:Member[];change:(v:Member[])=>void}){
 const patch=(at:number,part:Partial<Member>)=>change(members.map((m,i)=>i===at?{...m,...part}:m))
 return <>
   {members.map((member,i)=><div key={i} className="ex-card">
     <small>Teammate {i+1} · Draft</small>
     <Field label="Name" value={member.name} required onChange={name=>patch(i,{name})}/>
     <Field label="Email" value={member.email} type="email" max={120} required onChange={email=>patch(i,{email})}/>
     <label>Role<select value={member.role} onChange={e=>patch(i,{role:e.target.value})}>
       {['Stand staff','Lead capture','Meetings'].map(r=><option key={r}>{r}</option>)}
     </select></label>
     <button type="button" onClick={()=>change(members.filter((_,j)=>i!==j))}>Remove teammate</button>
   </div>)}
   {members.length<20&&<button type="button" className="ob-secondary" onClick={()=>change([...members,{name:'',email:'',role:'Stand staff'}])}>+ Add teammate</button>}
 </>
}
