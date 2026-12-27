import {Check,Plus} from 'lucide-react'
import {Field,ImageField} from './ExhibitorCards'
import {Interests} from './ExhibitorSpace'
import {labels,builds,supplies,services,type Props} from './partnerFlow'

export function Work({index,d,set}:Props){
 if(index===3)return <div className="partner-options">{Object.entries(labels).map(([key,label])=>{
   const selected=d.categories.includes(key)
   return <button type="button" key={key} aria-pressed={selected} onClick={()=>set({categories:selected?d.categories.filter(k=>k!==key):[...d.categories,key]})}>
    {label}{selected?<Check/>:<Plus/>}
   </button>
 })}</div>
 const options=[...builds(d)?['Installation','Dismantling']:[],...supplies(d)?['Rental','Delivery','Product installation','Collection']:[]]
 const focus=services(d)
 return <>
   <Field label="Service area" value={d.coverage} max={200} onChange={coverage=>set({coverage})}/>
   {builds(d)&&<>
     <Field label="Design and build scope" value={d.scope} max={180} onChange={scope=>set({scope})}/>
     <Field label="Materials (optional)" value={d.materials} max={180} onChange={materials=>set({materials})}/>
     <Field label="Technical capabilities" value={d.technical} max={180} onChange={technical=>set({technical})}/>
   </>}
   {supplies(d)&&<Field label="Products you supply" max={180} value={d.products} onChange={products=>set({products})}/>}
   {options.length>0&&<Interests items={options} selected={d.options} change={options=>set({options})}/>}
   {focus.length>0&&<label>Services offered · {focus.map(k=>labels[k]).join(', ')}
     <textarea maxLength={240} value={d.details} onChange={e=>set({details:e.target.value})}/>
   </label>}
 </>
}

export function Portfolio({d,set}:Props){
 function move(from:number,to:number){
   const work=d.work.slice()
   work.splice(to,0,...work.splice(from,1))
   set({work})
 }
 return <>
  {d.work.map(({src,caption},i)=><article className="ex-card" key={i}>
    <small>{i===0?'Cover image':'Example '+(i+1)}</small>
    <img className="h-32 rounded-xl object-cover w-full" alt={caption||'Work example'} src={src}/>
    <Field label={'Caption '+(i+1)} max={150} value={caption} onChange={text=>set({work:d.work.map((item,j)=>i===j?{...item,caption:text}:item)})}/>
    <div className="ex-tools">
      {i>0&&<button type="button" onClick={()=>move(i,0)}>Make cover</button>}
      {i>1&&<button type="button" onClick={()=>move(i,i-1)}>Move up</button>}
      {i<d.work.length-1&&<button type="button" onClick={()=>move(i,i+1)}>Move down</button>}
      <button type="button" onClick={()=>set({work:d.work.filter((_,j)=>j!==i)})}>Remove</button>
    </div>
  </article>)}
  {d.work.length<4&&<ImageField key={d.work.length} title="Add photo, render or case study" value="" change={src=>set({work:[...d.work,{src,caption:''}]})}/>}
 </>
}
