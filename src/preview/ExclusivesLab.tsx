import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowUpRight,Check,ChevronLeft,ChevronRight,Heart,Minus,Plus,Search,ShoppingBag,X} from 'lucide-react'
import {collections,products,type Product} from './exclusiveSamples'
import {LiquidHeart} from '../components/motion/LiquidHeart'
import './exclusives-lab.css'

const money=(n:number)=>'$'+n.toLocaleString('en-US')
const link=(id:string)=>'#exclusives/'+id
const route=()=>location.hash.split('/')[1]||''
type Line={product:Product;summary:string;total?:number}

function Shelf({title,list,all,render,expand}:{title:string;list:Product[];all:boolean;render:(p:Product)=>React.ReactNode;expand:()=>void}){
 const rail=useRef<HTMLDivElement>(null)
 return <section>
 <div className="between"><h2>{title}</h2>
 {!all&&<div className="row"><button onClick={expand}>View all <ArrowUpRight size={16}/></button>
 {[-1,1].map(dir=><button key={dir} className="round" aria-label={(dir<0?'Previous ':'Next ')+title} onClick={()=>rail.current?.scrollBy({left:dir*rail.current.clientWidth*.8})}>{dir<0?<ChevronLeft size={18}/>:<ChevronRight size={18}/>}</button>)}</div>}
 </div>
 <div className={'shop-grid '+(all?'expanded':'')+(list[0].group===0?' bundles':'')} ref={rail}>{list.map(render)}</div>
 </section>
}

function Profile({p,add,heart}:{p:Product;add:(l:Line)=>void;heart:React.ReactNode}){
 const [photo,show]=useState(0)
 const [count,quantity]=useState(1)
 const [selected,choose]=useState<string[]>([])
 const [extras,change]=useState<string[]>([])
 const [sent,confirm]=useState(false)
 const extraProducts=products.filter(item=>extras.includes(item.id))
 const total=p.price?(p.price+extraProducts.reduce((sum,item)=>sum+item.price!,0))*count:undefined
 function update(){confirm(false)}
 return <div className="shop-detail">
 <div className="shop-media">
 <div className="shop-photo"><img src={p.photos[photo]} alt={p.parts?.[photo-1]?.title||p.title}/>{heart}
 {p.photos.length>1&&<div className="row"><button aria-label="Previous photo" className="round" onClick={()=>show((photo+p.photos.length-1)%p.photos.length)}><ChevronLeft/></button><span>{photo+1} / {p.photos.length}</span><button aria-label="Next photo" className="round" onClick={()=>show((photo+1)%p.photos.length)}><ChevronRight/></button></div>}
 </div>
 {p.photos.length>1&&<div className="shop-thumbs">{p.photos.map((src,i)=><button key={src} aria-label={'Photo '+(i+1)} aria-pressed={i===photo} onClick={()=>show(i)}><img src={src} alt=""/></button>)}</div>}
 </div>
 <div className="shop-info">
 <div className="between"><small>{p.info}</small><small>Nairobi</small></div>
 <h2>{p.title}</h2><p>{p.description}</p>
 {p.parts&&<><h3>Included in your package</h3>
 {p.parts.map((item,i)=><button className="part" key={item.id} onClick={()=>show(i+1)}><img src={item.photos[0]} alt=""/>{item.title}<ArrowUpRight size={16}/></button>)}
 <h3>Recommended extras</h3>
 {products.filter(item=>item.group===1&&!p.parts?.includes(item)).map(item=><label className="part" key={item.id}><img src={item.photos[0]} alt=""/>{item.title} · +{money(item.price!)}<input type="checkbox" checked={extras.includes(item.id)} onChange={e=>{change(e.target.checked?[...extras,item.id]:extras.filter(id=>id!==item.id));update()}}/></label>)}</>}
 {p.options?<fieldset><legend>What do you need?</legend>{p.options.map(o=><label className="part" key={o}>{o}<input type="checkbox" checked={selected.includes(o)} onChange={e=>{choose(e.target.checked?[...selected,o]:selected.filter(v=>v!==o));update()}}/></label>)}</fieldset>:
 <div className="between"><span>Quantity</span><div className="row"><button className="round" disabled={count===1} aria-label="Decrease quantity" onClick={()=>{quantity(count-1);update()}}><Minus size={16}/></button>{count}<button className="round" aria-label="Increase quantity" onClick={()=>{quantity(count+1);update()}}><Plus size={16}/></button></div></div>}
 <div className="between wrap"><strong>{total?money(total)+' / event':'Price on request'}</strong>
 <button className="dark" disabled={sent||!!p.options&&!selected.length} onClick={()=>{add({product:p,total,summary:p.options?selected.join(', '):count+' × '+[p.title,...extraProducts.map(i=>i.title)].join(' + ')});confirm(true)}}>
 {sent?<><Check size={16}/>Added to bag</>:p.options?'Add quote request':'Add to bag'}</button></div>
 <small role="status">{sent?'Saved in your preview bag.':p.options?'Select at least one option. No request will be sent.':'Demo pricing · No order will be placed.'}</small>
 </div></div>
}

export function ExclusivesLab(){
 const [id,open]=useState(route)
 const [category,set]=useState('All')
 const [search,find]=useState('')
 const [saved,save]=useState<string[]>([])
 const [bag,pack]=useState<Line[]>([])
 const scroll=useRef(0)
 useEffect(()=>{
  const sync=()=>{const next=route();open(next);requestAnimationFrame(()=>window.scrollTo(0,next?0:scroll.current))}
  window.addEventListener('hashchange',sync)
  return ()=>window.removeEventListener('hashchange',sync)
 },[])
 const product=products.find(p=>p.id===id)
 function heart(p:Product){
  const liked=saved.includes(p.id)
  return <LiquidHeart key={p.id} className="round favourite" size={20} label={'Save '+p.title}
   saved={liked} onChange={next=>save(current=>next?[...current,p.id]:current.filter(v=>v!==p.id))}/>
 }
 function card(p:Product){
  return <article className="shop-card" key={p.id}>{heart(p)}
  <a href={link(p.id)} onClick={()=>{scroll.current=window.scrollY}}>
  <div className="shop-cover"><img loading="lazy" src={p.photos[0]} alt=""/>{p.discount&&<span>Save {p.discount}%</span>}</div>
  <div className="shop-caption"><small>{p.parts?p.parts.length+' items included':p.info}</small><h3>{p.title}</h3>
  <div className="between wrap"><span>{p.price?money(p.price)+' / event':'Price on request'}</span><span className="row">{p.action}<ArrowUpRight size={15}/></span></div></div>
  </a></article>
 }
 const matches=products.filter(p=>(category==='All'||category===collections[p.group]||category==='Saved'&&saved.includes(p.id))&&[p.title,p.info,p.description].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
 return <div className="shop-lab">
 <div className="between wrap">
 {id?<a className="row" href="#exclusives"><ArrowLeft size={16}/>Back to Exclusives</a>:<label className="row"><Search size={16}/><input type="search" aria-label="Search Exclusives" placeholder="Search Exclusives" value={search} onChange={e=>find(e.target.value)}/></label>}
 <div className="row wrap"><small>Preview only · Resets on refresh</small><a className="row shop-bag" href={link('bag')} onClick={()=>{if(!id)scroll.current=window.scrollY}}><ShoppingBag size={17}/>Bag ({bag.length})</a></div></div>
 {id==='bag'?<div className="shop-info"><h2>Your preview bag</h2>{!bag.length&&<p>Your bag is empty.</p>}
 {bag.map((line,i)=><div className="part" key={i}><img src={line.product.photos[0]} alt=""/><div>{line.product.title}<p>{line.summary}</p></div>{line.total?money(line.total):'Quote'}<button aria-label={'Remove '+line.product.title} className="round" onClick={()=>pack(bag.filter((_,j)=>j!==i))}><X size={16}/></button></div>)}
 <strong>Rental total · {money(bag.reduce((n,v)=>n+(v.total||0),0))}</strong><small>No orders or enquiries are sent.</small></div>:
 product?<Profile key={id} p={product} add={line=>pack([...bag,line])} heart={heart(product)}/>:<>
 <div className="row wrap">{['All',...collections,'Saved'].map(c=><button key={c} className={category===c?'dark':''} aria-pressed={category===c} onClick={()=>set(c)}>{c==='Saved'&&<Heart size={16}/>}{c}</button>)}</div>
 {!matches.length&&<div className="between panel">{category==='Saved'&&!saved.length?'Tap a heart to save a listing.':'No matching listings.'}<button onClick={()=>{set('All');find('')}}>Show everything</button></div>}
 {collections.map((title,i)=>{
 const list=matches.filter(p=>p.group===i)
 return list.length?<Shelf key={title+category} title={title} list={list} all={category!=='All'||!!search} render={card} expand={()=>{set(title);window.scrollTo(0,0)}}/>:null
 })}
 </>}
 </div>
}
