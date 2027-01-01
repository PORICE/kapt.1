import { FilterToolbar } from '@/components/FilterToolbar'
import {LiquidHeart} from './motion/LiquidHeart'
import {dashboardDesign} from '../design-system/rollout'
import {ShopSection} from './ShopSection'
import {useEffect, useRef, useState, type ReactNode} from 'react'
import {ArrowLeft, ArrowUpRight, CalendarDays, ClipboardList, MapPin, Package, Search, ShoppingBag, Sparkles} from 'lucide-react'
import {CountUp} from './motion/CountUp'
import {Button} from './ui/button'
import {Skeleton} from './ui/skeleton'
import {Input} from './ui/input'
import {ShopCard,ShopMedia,ShopShelf} from './ShopDisplay'
import {PackagePhoto} from './RentalPackageEditor'
import {Heart,Minus,Plus} from 'lucide-react'
import './workspace-shop.css'
import {ServiceCover, ServiceGallery, serviceProfile} from './ServiceGallery'
import {ExclusivesArt} from './ExclusivesArt'
import {CurrencyConverterBar} from './CurrencyConverterBar'
import {useCurrencyConverter} from '../utils/currencyConverter'
import {formatMoney, formatPlural} from '../utils/format'
import {SERVICE_CATEGORIES, type ServiceListing} from '../firebase/marketplaceService'
import type {ExclusivesProduct,RentalPackageSpec} from '../firebase/phase3Service'
import {SurfaceCard} from '../design-system/components/Primitives'

export interface Rentals {
  products: ExclusivesProduct[]
  loading: boolean
  loadError: string
  retry: () => void
  dates: string
  remaining: (product: ExclusivesProduct) => number
  add: (product: ExclusivesProduct, quantity?:number) => void
  preview:boolean
  stock:Map<string,number>
  count: number
  cart: ReactNode
  ordersEmpty: boolean
  orders: ReactNode
  packageEditor: (id:string, favourite?:ReactNode) => ReactNode
  packages: RentalPackageSpec[]
  bundle: (pkg:RentalPackageSpec) => ReactNode
}

const labels: Record<string,string> = {
  ...SERVICE_CATEGORIES, accommodation:'Hotels', transport:'Transport', staffing:'Exhibition hostesses & staff',
  experiences:'Experiences', logistics:'Logistics', exhibition_services:'Other services',
}
const shortcuts = ['All','Rentals','Services','Experiences','Exhibition hostesses','Hotels','Transport']
const base = '#exhibitor/exclusives'
function readPage() {
  const hash = location.hash
  if (hash.startsWith(base + '/activity/')) return 'activity'
  return hash.startsWith(base+'/') ? hash.slice(base.length+1) : ''
}
type Item = {key:string; title:string; category:string; description:string; subtitle:string; product?:ExclusivesProduct; listing?:ServiceListing}

const collections = [
  {slug:'services',title:'Exhibition services'},
  {slug:'travel',title:'Hotels & transport'},
  {slug:'experiences',title:'Experiences'},
  {slug:'rentals',title:'Equipment rentals'},
]
// Store only navigation context. Shared links and new tabs start unfiltered.
function readBrowseContext(scope:string) {
  const state=history.state?.kaptCatalogue
  if(state?.scope!==scope || state.hash!==location.hash)return
  const sections=['All','Saved','packages',...collections.map(c=>c.slug)]
  if(!sections.includes(state.section)||typeof state.search!=='string')return
  const origin=state.origin==='packages'||collections.some(c=>'category/'+c.slug===state.origin)?state.origin:''
  return {section:String(state.section),search:state.search as string,origin:String(origin)}
}

function groupOf(item: Item) {
  if (item.product) return 'rentals'
  if (item.category==='experiences') return 'experiences'
  if (['accommodation','transport','car_rentals','travel'].includes(item.category)) return 'travel'
  return 'services'
}

function StoreDetail({item,rentals,heart,editor,action,openBag,converted}:{
  item:Item;rentals?:Rentals;heart:ReactNode;editor:ReactNode;action:string;openBag:()=>void;converted:(n:number)=>string|null|undefined
}){
  const [photo,show]=useState(0)
  const [count,setCount]=useState(1)
  const {product,listing}=item
  const pictures=listing?serviceProfile(listing).photos.map(name=><img key={name} src={'/assets/services/'+name+'.jpg'} alt={item.title}/>):
    [<ExclusivesArt key={item.key} category={item.category} title={item.title} product={product}/>]
  const limit=product&&rentals?Math.max(0,Math.min(20-rentals.count,rentals.remaining(product))):0
  const quantity=Math.min(count,limit)
  const total=(product?.rentalPrice??0)*(quantity||1)
  return <div className="shop-detail">
    <ShopMedia photos={pictures} heart={heart} photo={photo} show={show}/>
    <div className="shop-info">
      <div className="between wrap"><small>{product?.dimensions||labels[item.category]||item.category}</small>
        <small>{listing?.location||rentals?.dates}</small></div>
      <h2>{item.title}</h2><p>{item.description}</p>
      {product&&rentals&&<>
        <div className="between">Quantity<div className="row">
          <button className="round" aria-label="Decrease quantity" disabled={quantity<=1} onClick={()=>setCount(quantity-1)}><Minus size={16}/></button>
          {quantity}
          <button className="round" aria-label="Increase quantity" disabled={quantity>=limit} onClick={()=>setCount(quantity+1)}><Plus size={16}/></button>
        </div></div>
        <div className="between wrap"><strong>{formatMoney(total)} / event</strong>
          <button className="dark" disabled={!quantity||rentals.loading||!!rentals.loadError} onClick={()=>{rentals.add(product,quantity);openBag()}}>Add to bag</button>
        </div>
        {converted(total)&&<small>{converted(total)}</small>}
        <small role="status">{rentals.preview?'Demo inventory · ':''}{!rentals.dates?'Dates unavailable':rentals.count>=20?'Bag limit reached (20 items)':!limit?'Unavailable':limit+' available to add'} · {product.deliveryNotes}</small>
      </>}
      {listing&&<div className="shop-request" aria-label={action}>{editor}</div>}
    </div>
  </div>
}

function ActivityLink({rental=false}:{rental?:boolean}) {
  const Icon=rental?Package:ClipboardList
  return <a className="activity-link" href={base+'/category/'+(rental?'rentals':'services')}>
    <img src={rental?'/assets/packages/pkg-business.jpg':'/assets/services/hosts.jpg'} alt="" />
    <div className="activity-copy">
      <h2><Icon size={20} aria-hidden/>{rental?'Rental orders':'Quote requests'}</h2>
      <p>{rental?'No rentals yet. Track deliveries and confirm receipt here.':'No requests yet. Ask a provider for a quote to see their reply here.'}</p>
      <span>{rental?'Browse equipment':'Browse services'}<ArrowUpRight size={17} aria-hidden/></span>
    </div>
  </a>
}

export function ExclusivesStore({scope,services,rentals,serviceStatus,editor,history,emptyRequests,notice,busy,onLeave}:{
  scope:string
  services: ServiceListing[]
  rentals?: Rentals
  serviceStatus?: ReactNode
  editor: (listing:ServiceListing,action:string) => ReactNode
  emptyRequests: boolean
  history: ReactNode
  notice: ReactNode
  busy: boolean
  onLeave: () => void
}) {
  const [page,setPage] = useState(readPage)
  const [requestDetail,setRequestDetail]=useState(()=>location.hash.startsWith(base+'/activity/'))
  const current=dashboardDesign==='current'
  const storageKey='kapt.exclusives.saved.'+scope
  const [saved,setSaved]=useState<string[]>(()=>{
    try {
      const data=JSON.parse(localStorage.getItem(storageKey) || '[]')
      if(Array.isArray(data))return data.filter(id=>typeof id==='string')
    }catch{/* Private browsing may disable local storage. */}
    return []
  })
  const [temporary,setTemporary]=useState(false)
  function favourite(i:Pick<Item,'key'|'title'>){
    return <LiquidHeart key={i.key} label={'Save '+i.title} size={20} saved={saved.includes(i.key)}
      className={current?"round favourite":"listing-heart"} onChange={liked=>{
        const next=liked?[...saved,i.key]:saved.filter(id=>id!==i.key)
        setSaved(next)
        try{localStorage.setItem(storageKey,JSON.stringify(next));setTemporary(false)}
        catch{setTemporary(true)}
      }}/>
  }
  const [initial]=useState(()=>current?readBrowseContext(scope):undefined)
  const [section,setSection]=useState(initial?.section??'All')
  const [filter,setFilter] = useState(initial?.section==='Saved'?'Saved':'All')
  const [search,setSearch] = useState(initial?.search??'')
  const [category,setCategory] = useState('')
  const [sort,setSort] = useState('Recommended')
  const {formatConverted} = useCurrencyConverter()
  const anchor = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const last = useRef('')
  const [origin,setOrigin] = useState(initial?.origin??'')
  useEffect(()=>{
    if(!current)return
    function restore(){
      const context=readBrowseContext(scope)
      if(!context)return
      setSection(context.section)
      setFilter(context.section==='Saved'?'Saved':'All')
      setSearch(context.search)
      setOrigin(context.origin)
    }
    window.addEventListener('popstate',restore)
    return ()=>window.removeEventListener('popstate',restore)
  },[scope,current])
  useEffect(()=>{
    if(!current||page!==readPage()||!(location.hash===base||location.hash.startsWith(base+'/')||location.hash==='#exhibitor/services'))return
    try{
      window.history.replaceState({...window.history.state,kaptCatalogue:{scope,hash:location.hash,section,search,origin}},'')
    }catch{/* Keep the in-memory filters if history storage is unavailable. */}
  },[current,scope,page,section,search,origin])
  useEffect(()=>{
    const sync = () => {
      setPage(readPage())
      setRequestDetail(location.hash.startsWith(base+'/activity/'))
    }
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  useEffect(()=>{
    if(page || last.current) {
      const previous = Array.from(anchor.current?.querySelectorAll<HTMLElement>('[data-offer],[data-section]') || [])
        .find(el=>(el.dataset.offer || el.dataset.section)===last.current)
      if(last.current.startsWith('category/') && /^(service|rent)\//.test(page)) setOrigin(last.current)
      else if(current && last.current==='packages' && page.startsWith('package/')) setOrigin('packages')
      if(!page) setOrigin('')
      if(previous) previous.focus()
      else if (!location.hash.startsWith(base + '/activity/')) {anchor.current?.focus({preventScroll:true}); anchor.current?.closest('main')?.scrollTo(0,0); window.scrollTo(0,0)}
    }
    last.current=page
  },[page])
  function go(next=''){
    if(busy) return
    onLeave()
    window.location.hash=next ? base+'/'+next : base
    setPage(next)
  }
  const items: Item[] = [
    ...services.map(listing=>({key:'service/'+encodeURIComponent(listing.id),title:listing.title,category:listing.category,
      description:listing.description,subtitle:listing.providerName+' · '+listing.location,listing})),
    ...(rentals?.products || []).map(product=>({key:'rent/'+encodeURIComponent(product.id),title:product.name,category:product.category,
      description:product.description,subtitle:product.dimensions,product})),
  ]
  const categories = [...new Set(items.filter(i=>i.product).map(i=>i.category))]
  const collection = collections.find(section=>'category/'+section.slug===page)
  const matches = items.filter(i=>{
    if(collection) return groupOf(i)===collection.slug
    if(filter==='Saved' && !saved.includes(i.key))return false
    if(category && i.category!==category) return false
    if(filter==='Rentals' && !i.product) return false
    if(filter==='Services' && (!i.listing || i.category==='experiences')) return false
    if(filter==='Exhibition hostesses' && i.category!=='staffing') return false
    if(filter==='Hotels' && i.category!=='accommodation') return false
    if(filter==='Transport' && !['transport','car_rentals'].includes(i.category)) return false
    if(filter==='Experiences' && i.category!=='experiences') return false
    const text=[i.title,i.subtitle,i.description,i.category,labels[i.category],i.product?'rentals':SERVICE_CATEGORIES[i.listing!.category]].join(' ').toLowerCase()
    return search.toLowerCase().trim().split(/\s+/).every(word=>text.includes(word))
  })
  if(sort==='Name') matches.sort((a,b)=>a.title.localeCompare(b.title))
  if(sort==='Price') matches.sort((a,b)=>(a.product?.rentalPrice??Infinity)-(b.product?.rentalPrice??Infinity))
  const item = items.find(i=>i.key===page)
  const loading = rentals?.loading
  const price = (i:Item) => i.product ? formatMoney(i.product.rentalPrice)+' / event' : 'Price on request'
  const action = (i:Item) => i.product ? 'Rent' : ['staffing','transport','car_rentals'].includes(i.category)?'Hire':'Enquire'
  const remaining = (i:Item) => i.product ? rentals!.remaining(i.product) : 0
  const clear = () => {
    setSearch('')
    setCategory('')
    setFilter('All')
    setSort('Recommended')
    searchInput.current?.focus()
  }
  const selectStyle = 'min-h-11 max-w-full rounded-xl border border-border bg-card px-4 text-sm cursor-pointer'
  const rentalStatus = rentals?.loadError ? <div role="alert">Rentals unavailable. <Button variant="link" onClick={rentals.retry}>Retry rentals</Button></div>
    : loading ? (
        <div role="status" aria-label="Checking rental availability…" className="py-1">
          <span className="sr-only">Checking rental availability…</span>
          <Skeleton className="h-5 w-48" />
        </div>
      ) : null
  const serviceCategory = Object.keys(SERVICE_CATEGORIES).includes(category)
  const showServiceStatus = filter !== 'Rentals' && (!category || serviceCategory)
  const showRentalStatus = ['All', 'Rentals','Saved'].includes(filter) && (!category || !serviceCategory)
  const resultsUnresolved = Boolean((showServiceStatus && serviceStatus) || (showRentalStatus && rentalStatus))
  const hasFilters = Boolean(search.trim() || category || filter !== 'All')
  const packageItem=(pkg:RentalPackageSpec)=>({key:'package/'+pkg.id,title:pkg.name})
  const packageDetail=rentals?.packages.find(pkg=>packageItem(pkg).key===page)
  const packages=(rentals?.packages||[]).filter(pkg=>{
    if(page==='packages')return true
    if(category || !['All','Rentals','Saved'].includes(filter))return false
    if(filter==='Saved' && !saved.includes(packageItem(pkg).key))return false
    return !search.trim() || (current && (pkg.name+' '+pkg.subtitle).toLowerCase().includes(search.trim().toLowerCase()))
  })
  function packageCards(r:Rentals){
    return packages.map(pkg=>current
      ? <article className="listing-card listing-package" key={pkg.id}>{r.bundle(pkg)}{favourite(packageItem(pkg))}</article>
      : r.bundle(pkg))
  }

  const card = (i:Item) => {
    const listing = <button type="button" key={i.key} data-offer={i.key} onClick={()=>go(i.key)}
          className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm transition-shadow duration-100 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="relative flex aspect-[4/3] w-full items-center overflow-hidden bg-secondary/40">
            <span className="absolute inset-0">{i.listing ? <ServiceCover listing={i.listing}/> : <ExclusivesArt category={i.category} title={i.title} product={i.product}/>}</span>
            <span className="absolute left-3 top-3 inline-flex rounded-full bg-card/92 px-3 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur">{labels[i.category] || i.category}</span>
            {i.product && !remaining(i) && <span className="absolute right-3 top-3 inline-flex rounded-full bg-card/92 px-3 py-1 text-xs font-semibold text-muted-foreground shadow-sm backdrop-blur">Unavailable</span>}
          </span>
          <span className="flex w-full flex-1 flex-col gap-4 p-4">
            <span className="space-y-2">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-subtle">{i.product ? 'Rental equipment' : 'Service / experience'}</span>
              <span className="block font-display text-base font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{i.title}</span>
              <span className="block text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{i.subtitle}</span>
            </span>
            <span className="mt-auto flex items-end justify-between gap-4 border-t border-border/60 pt-3">
              <span className="min-w-0">
                <span className="block text-xs text-subtle">{i.product ? 'Per event' : 'Pricing'}</span>
                <span className="block text-sm font-semibold text-foreground">{price(i)}</span>
                {i.product && formatConverted(i.product.rentalPrice, 'USD') && (
                  <span className="block text-xs text-muted-foreground tabular-nums">{formatConverted(i.product.rentalPrice, 'USD')}</span>
                )}
              </span>
              <span className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full bg-secondary px-3 py-2 text-sm font-medium text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                {i.product && !remaining(i) ? 'View' : action(i)} <ArrowUpRight size={15} aria-hidden="true"/>
              </span>
            </span>
          </span>
        </button>
    return current?<article key={i.key} className="listing-card">{listing}{favourite(i)}</article>:listing
  }
  const back = item || packageDetail ? origin : ''
  if(current && page==='activity'){
    const noQuotes=emptyRequests && !requestDetail
    const noOrders=rentals?.ordersEmpty
    const empty=noQuotes && (!rentals||noOrders)
    return <div ref={anchor} tabIndex={-1} className="shop-activity outline-none">
      <header>
        <button type="button" disabled={busy} onClick={()=>go()}><ArrowLeft size={16}/>Exclusives</button>
        {rentals&&<button type="button" className="activity-bag" disabled={busy} onClick={()=>go('cart')}><ShoppingBag size={17}/>Bag ({rentals.count})</button>}
      </header>
      <h1>Requests &amp; orders</h1>
      {notice}
      <div className={empty?'activity-grid':'activity-stack'}>
        {!noQuotes && history}
        {!noOrders && rentals?.orders}
        {noQuotes && <ActivityLink/>}
        {noOrders && <ActivityLink rental/>}
      </div>
      {!empty&&<details className="shop-currency"><summary>Currency converter</summary><CurrencyConverterBar contextLabel="Service & rental pricing"/></details>}
    </div>
  }
  if(current){
    const groups=[{slug:'packages',title:'Rental packages'},...collections.slice(3),...collections.slice(0,3)]
    const selected=page==='packages'?'packages':collection?.slug??section
    const home=!page||!!collection||page==='packages'
    const showAll=selected==='All'||selected==='Saved'
    const expanded=!!search.trim()||selected!=='All'
    const shelves=groups.map(({title,slug})=>{
      if(!showAll&&selected!==slug)return null
      const bundles=slug==='packages'
      const cards=bundles&&rentals?packages.map(pkg=>{
        const offer=packageItem(pkg)
        const parts=pkg.productIds.map(id=>rentals.products.find(p=>p.id===id))
        const raw=parts.reduce((sum,p)=>sum+(p?.rentalPrice||0),0)
        const complete=parts.every(p=>p&&rentals.stock.get(p.id))
        return <ShopCard key={offer.key} offer={offer.key} href={base+'/'+offer.key} open={()=>go(offer.key)}
          heart={favourite(offer)} cover={<PackagePhoto pkg={pkg}/>} badge={'Save '+pkg.bundleDiscountPct+'%'}
          info={parts.length+' items included'} title={pkg.name}
          price={loading?'Checking stock…':complete?formatMoney(raw-Math.round(raw*pkg.bundleDiscountPct/100))+' / event':'Limited availability'} action="Customize"/>
      }):matches.filter(i=>groupOf(i)===slug).map(i=>
        <ShopCard key={i.key} offer={i.key} href={base+'/'+i.key} open={()=>go(i.key)} heart={favourite(i)}
          cover={i.listing?<ServiceCover listing={i.listing}/>:<ExclusivesArt category={i.category} title={i.title} product={i.product}/>}
          badge={i.product&&!remaining(i)?'Unavailable':undefined} info={i.product?.dimensions||labels[i.category]||i.category}
          title={i.title} price={price(i)} action={i.product&&!remaining(i)?'View':action(i)}/>)
      return cards.length?<ShopShelf key={slug+selected} title={title} bundles={bundles} all={expanded}
        expand={()=>go(bundles?'packages':'category/'+slug)}>{cards}</ShopShelf>:null
    })
    const choose=(slug:string)=>{
      if(page)go()
      setSection(slug);setFilter(slug==='Saved'?'Saved':'All');setCategory('')
    }
    const browse=home&&!page
    return <div ref={anchor} tabIndex={-1} className="outline-none">
      <div className="ds2 workspace-shop">
        <h1>Exclusives</h1>
        <div className="shop-lab">
          <div className="between wrap">
            {browse?<label className="row"><Search size={16}/><input ref={searchInput} type="search" aria-label="Search Exclusives" placeholder="Search Exclusives" value={search} onChange={e=>setSearch(e.target.value)}/></label>:
              <button className="row shop-back" disabled={busy} onClick={()=>go(back)}><ArrowLeft size={16}/>Back to Exclusives</button>}
            <div className="row wrap">
              <button className="shop-history" disabled={busy} onClick={()=>go('activity')}>My requests &amp; orders</button>
              {rentals&&<button className="row shop-bag" disabled={busy} onClick={()=>go('cart')}><ShoppingBag size={17}/>Bag ({rentals.count})</button>}
            </div>
          </div>
          {temporary&&<small role="status">Saved listings are temporary while browser storage is unavailable.</small>}
          {notice}
          {home?<><div className="row wrap">{[{slug:'All',title:'All'},...groups,{slug:'Saved',title:'Saved'}].map(({slug,title})=>
            <button key={slug} className={selected===slug?'dark':''} aria-pressed={selected===slug} onClick={()=>choose(slug)}>{slug==='Saved'&&<Heart size={16}/>}{title}</button>)}</div>
            {(showAll||['rentals','packages'].includes(selected))&&rentalStatus}
            {(showAll||!['rentals','packages'].includes(selected))&&serviceStatus}
            {!shelves.some(Boolean)&&!loading&&<div className="between panel">{selected==='Saved'&&!saved.length?'Tap a heart to save a listing.':'No matching listings.'}<button onClick={()=>{choose('All');clear()}}>Show everything</button></div>}
            {shelves}
          </>:page==='cart'?null:
            packageDetail&&rentals?rentals.packageEditor(packageDetail.id,favourite(packageItem(packageDetail))):
            item?<StoreDetail key={item.key} item={item} rentals={rentals} heart={favourite(item)} action={action(item)}
              converted={amount=>formatConverted(amount,'USD')} openBag={()=>go('cart')}
              editor={item.listing?editor(item.listing,action(item)):null}/>:
            <p role="status">{(page.startsWith('service/')?serviceStatus:rentalStatus)??'This listing is no longer available.'}</p>}
        </div>
      </div>
      {page==='cart'&&rentals?<div className="mx-auto max-w-2xl">{rentals.cart}</div>:null}
      <details className="shop-currency"><summary>Currency converter</summary><CurrencyConverterBar contextLabel="Service & rental pricing"/></details>
    </div>
  }

  return <div ref={anchor} tabIndex={-1} className="space-y-6 outline-none">
    {current && page && <h1 className="sr-only">Exclusives · {item?.title ?? (page==='cart'?'Cart':page==='activity'?'My requests & orders':page.startsWith('package')?'Rental packages':collection?.title ?? 'Catalogue')}</h1>}
    {temporary && <p role="status">Favourites are temporary because browser storage is unavailable.</p>}
    {!page ? (
      <SurfaceCard className="store-intro space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Exhibitor marketplace</p>
            {current?<h1>Exclusives</h1>:<h2 className="font-display text-2xl font-semibold text-foreground">Exclusives</h2>}
            <p className="max-w-2xl text-sm text-muted-foreground">Find services, experiences, and rental equipment for your stand in one place.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={()=>go('activity')}><ClipboardList size={16} aria-hidden="true"/>My requests & orders</Button>
            {rentals && <Button disabled={busy} onClick={()=>go('cart')}><ShoppingBag size={16} aria-hidden="true"/>Cart ({rentals.count})</Button>}
          </div>
        </div>

        <label className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background px-4 py-2">
          <Search size={18} className="shrink-0 text-muted-foreground" aria-hidden="true"/>
          <Input ref={searchInput} type="search" aria-label="Search Exclusives" placeholder="Search services, experiences and rentals" className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0" value={search} onChange={e=>setSearch(e.target.value)}/>
        </label>

        <div className="kapt-filter-rail items-center" aria-label="Browse Exclusives" role="group">
          {(current?[...shortcuts,'Saved']:shortcuts).map(name=><Button variant={filter===name&&!category?'default':'outline'} key={name}
            aria-pressed={filter===name&&!category} className="rounded-full" onClick={()=>{setFilter(name);setCategory('')}}>{name}</Button>)}
        </div>
      </SurfaceCard>
    ) : (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" disabled={busy} onClick={()=>go(back)}><ArrowLeft size={16} aria-hidden="true"/>Back to {back ? collections.find(section=>back.endsWith('/'+section.slug))?.title : "Exclusives"}</Button>
        <div className="flex flex-wrap gap-2">
          <Button variant={page==='activity'?'default':'outline'} disabled={busy} onClick={()=>go('activity')}><ClipboardList size={16} aria-hidden="true"/>My requests & orders</Button>
          {rentals && <Button disabled={busy} onClick={()=>go('cart')}><ShoppingBag size={16} aria-hidden="true"/>Cart ({rentals.count})</Button>}
        </div>
      </div>
    )}
    {notice}
    <CurrencyConverterBar contextLabel="Service & rental pricing" />
    {page==='activity' ? <>{history}{rentals?.orders}</> :
     page==='cart' && rentals ? <div className="mx-auto max-w-2xl">{rentals.cart}</div> :
     page.startsWith('package/') && rentals ?
       rentals.packageEditor(page.slice(8),current && packageDetail && favourite(packageItem(packageDetail))) :
     page==='packages' && rentals ? <section className="space-y-4">
       <div className="space-y-2">
         <h2 className="font-display text-2xl font-semibold text-foreground">Rental packages</h2>
         {rentals.dates && <p className="text-sm text-muted-foreground">Delivery to your stand · {rentals.dates}</p>}
       </div>
       {rentalStatus}
       <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{packageCards(rentals)}</div>
     </section> :
     collection ? <section className="space-y-4">
       <div className="space-y-2">
         <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Collection</p>
         <h2 className="font-display text-2xl font-semibold text-foreground">{collection.title}</h2>
       </div>
       {collection.slug==='rentals' ? rentalStatus : serviceStatus}
       {!matches.length && !(collection.slug==='rentals'?rentalStatus:serviceStatus) && <p className="text-sm text-muted-foreground">No listings in this category yet.</p>}
       <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
         {matches.map(card)}
       </div>
     </section> :
     page ? item ? <article className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] items-start">
       <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
         <div className="bg-secondary/30">
           {item.listing ? <ServiceGallery key={item.key} listing={item.listing}/> :
             <div className="flex min-h-[320px] items-center bg-secondary/40"><ExclusivesArt category={item.category} title={item.title} product={item.product}/></div>}
         </div>
         <div className="border-t border-border bg-background/40 p-4 sm:p-4">
           <p className="text-xs font-semibold uppercase tracking-wide text-subtle">About this {item.product ? 'rental' : 'service'}</p>
           <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{item.description}</p>
         </div>
       </div>

       <div className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm [overflow-wrap:anywhere]">
         <div className="space-y-2">
           <div className="flex flex-wrap items-center gap-2">
             <span className="inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground">{labels[item.category] || item.category}</span>
             {current && favourite(item)}
             <span className="inline-flex rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">{item.product ? 'Rental equipment' : 'Service listing'}</span>
           </div>
           <div className="space-y-2">
             <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">{item.title}</h2>
             <p className="flex items-center gap-2 text-sm text-muted-foreground">{item.listing && <MapPin size={16} aria-hidden="true" className="shrink-0"/>}<span>{item.subtitle}</span></p>
             {rentals?.dates && <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays size={16} aria-hidden="true" className="shrink-0"/><span>{rentals.dates}</span></p>}
           </div>
         </div>

         <div className="grid gap-4 sm:grid-cols-2">
           <div className="rounded-xl border border-border bg-background/60 p-4">
             <p className="text-xs font-medium text-subtle">{item.product ? 'Rental price' : 'Pricing'}</p>
             <p className="mt-1 font-display text-2xl font-semibold text-foreground">{price(item)}</p>
             {item.product && formatConverted(item.product.rentalPrice, 'USD') && (
               <p className="mt-1 text-sm font-medium text-muted-foreground tabular-nums">{formatConverted(item.product.rentalPrice, 'USD')} / event</p>
             )}
             <p className="mt-1 text-xs text-muted-foreground">{item.product ? 'Per exhibition event' : 'Quoted by provider'}</p>
           </div>
           <div className="rounded-xl border border-border bg-background/60 p-4">
             <p className="text-xs font-medium text-subtle">{item.product ? 'Availability' : 'Next step'}</p>
             <p className="mt-1 text-sm font-semibold text-foreground">{item.product ? (rentals?.dates ? `${remaining(item)} available to add` : 'Dates unavailable') : action(item)}</p>
             <p className="mt-1 text-xs text-muted-foreground">{item.product ? 'Based on your exhibition dates' : 'Send your details and the provider will follow up'}</p>
           </div>
         </div>

         {item.product && rentals && <>
           <div className="rounded-xl border border-border bg-secondary/20 p-4 space-y-2">
             <p className="text-xs font-semibold uppercase tracking-wide text-subtle">Delivery / notes</p>
             <p className="text-sm text-muted-foreground">{item.product.deliveryNotes}</p>
           </div>
           {rentals.count>=20 && <p role="status" className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-sm text-warning">Your cart has reached the 20-item limit.</p>}
           <div className="flex flex-wrap items-center gap-4 pt-1">
             <Button size="lg" disabled={!remaining(item) || loading || rentals.count>=20} onClick={()=>{rentals.add(item.product!);go('cart')}}><ShoppingBag size={16} aria-hidden="true"/>Rent this item</Button>
             <p className="text-xs text-muted-foreground">You can review quantities in your cart before confirming.</p>
           </div>
         </>}

         {item.listing && <div className="rounded-xl border border-border bg-background/40 p-4 sm:p-4">
           <div className="mb-4 space-y-2">
             <p className="text-xs font-semibold uppercase tracking-wide text-subtle">Request this service</p>
             <p className="text-sm text-muted-foreground">Share your stand details and the provider will contact you.</p>
           </div>
           {editor(item.listing,action(item))}
         </div>}
       </div>
     </article> : <div role="status" className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">{(page.startsWith('rent/') ? rentalStatus : serviceStatus) ?? 'This listing is no longer available.'}</div> :
    <>
      {showServiceStatus && serviceStatus}
      {showRentalStatus && rentalStatus}
      {!matches.length && !(current && packages.length) && !resultsUnresolved && <section className="space-y-2 rounded-2xl border border-border bg-card kapt-pad text-center">
        <h2 className="font-semibold text-foreground">{filter==='Saved'&&!saved.length?'No saved listings yet':hasFilters ? 'No matching listings' : 'No listings available yet'}</h2>
        <p className="text-sm text-muted-foreground">
          {filter==='Saved'&&!saved.length?'Tap a heart to save a listing on this device.':hasFilters ? 'Clear your search and categories to browse all listings.' : 'Published services, experiences and available rentals will appear here.'}
        </p>
        {hasFilters && <Button variant="outline" onClick={clear}>Clear filters</Button>}
      </section>}
      <div className="space-y-6">
        {rentals && packages.length>0 &&
          <ShopSection title="Rental packages" path="packages" wide>
            {packageCards(rentals)}
          </ShopSection>}
        {collections.map(({slug,title})=>{
          const entries = matches.filter(i=>groupOf(i)===slug)
          return entries.length ? <ShopSection key={slug} path={'category/'+slug} title={title}>
            {entries.map(card)}
          </ShopSection> : null
        })}
      </div>
    </>}
  </div>
}
