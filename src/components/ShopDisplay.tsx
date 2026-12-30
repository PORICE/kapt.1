import {useRef,type ReactNode} from 'react'
import {ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react'
import '../preview/design-system-2.css'
import '../preview/exclusives-lab.css'

export function ShopShelf({title,all,bundles,expand,children}:{
 title:string;all:boolean;bundles:boolean;expand:()=>void;children:ReactNode
}){
 const rail=useRef<HTMLDivElement>(null)
 return <section>
  <div className="between"><h2>{title}</h2>
   {!all&&<div className="row"><button onClick={expand}>View all <ArrowUpRight size={16}/></button>
    {[-1,1].map(dir=><button key={dir} className="round" aria-label={(dir<0?'Previous ':'Next ')+title} onClick={()=>rail.current?.scrollBy({left:dir*rail.current.clientWidth*.8})}>{dir<0?<ChevronLeft size={18}/>:<ChevronRight size={18}/>}</button>)}</div>}
  </div>
  <div className={'shop-grid '+(all?'expanded':'')+(bundles?' bundles':'')} ref={rail}>{children}</div>
 </section>
}

export function ShopCard({heart,href,open,cover,badge,info,title,price,action,offer}:{
 heart:ReactNode;href:string;open:()=>void;cover:ReactNode;badge?:string;info:string;title:string;price:ReactNode;action:string;offer?:string
}){
 return <article className="shop-card">{heart}
  <a href={href} data-offer={offer} onClick={e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    if(offer)e.preventDefault()
    open()
  }}>
   <div className="shop-cover">{cover}{badge&&<span>{badge}</span>}</div>
   <div className="shop-caption"><small>{info}</small><h3>{title}</h3>
    <div className="between wrap"><span>{price}</span><span className="row">{action}<ArrowUpRight size={15}/></span></div>
   </div>
  </a>
 </article>
}

export function ShopMedia({photos,heart,photo,show}:{
 photos:ReactNode[];heart:ReactNode;photo:number;show:(i:number)=>void
}){
 const index=photo<photos.length?photo:0
 return <div className="shop-media">
  <div className="shop-photo">{photos[index]}{heart}
   {photos.length>1&&<div className="row">
    <button aria-label="Previous photo" className="round" onClick={()=>show((index+photos.length-1)%photos.length)}><ChevronLeft/></button>
    <span>{index+1} / {photos.length}</span>
    <button aria-label="Next photo" className="round" onClick={()=>show((index+1)%photos.length)}><ChevronRight/></button>
   </div>}
  </div>
  {photos.length>1&&<div className="shop-thumbs">{photos.map((picture,i)=><button key={i} aria-label={'Photo '+(i+1)} aria-pressed={i===index} onClick={()=>show(i)}>{picture}</button>)}</div>}
 </div>
}
