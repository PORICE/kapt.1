import { FilterToolbar } from '@/components/FilterToolbar'
import {ShopSection} from './ShopSection'
import {useEffect, useRef, useState, type ReactNode} from 'react'
import {ArrowLeft, ArrowUpRight, CalendarDays, ClipboardList, MapPin, Package, Search, ShoppingBag, Sparkles} from 'lucide-react'
import {CountUp} from './motion/CountUp'
import {Button} from './ui/button'
import {Skeleton} from './ui/skeleton'
import {Input} from './ui/input'
import {ServiceCover, ServiceGallery} from './ServiceGallery'
import {ExclusivesArt} from './ExclusivesArt'
import {formatMoney, formatPlural} from '../utils/format'
import {SERVICE_CATEGORIES, type ServiceListing} from '../firebase/marketplaceService'
import type {ExclusivesProduct} from '../firebase/phase3Service'
import {SurfaceCard} from '../design-system/components/Primitives'

export interface Rentals {
  products: ExclusivesProduct[]
  loading: boolean
  loadError: string
  retry: () => void
  dates: string
  remaining: (product: ExclusivesProduct) => number
  add: (product: ExclusivesProduct) => void
  count: number
  cart: ReactNode
  orders: ReactNode
  packageEditor: (id:string) => ReactNode
  bundles: () => ReactNode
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
function groupOf(item: Item) {
  if (item.product) return 'rentals'
  if (item.category==='experiences') return 'experiences'
  if (['accommodation','transport','car_rentals','travel'].includes(item.category)) return 'travel'
  return 'services'
}

export function ExclusivesStore({services,rentals,serviceStatus,editor,history,notice,busy,onLeave}:{
  services: ServiceListing[]
  rentals?: Rentals
  serviceStatus?: ReactNode
  editor: (listing:ServiceListing,action:string) => ReactNode
  history: ReactNode
  notice: ReactNode
  busy: boolean
  onLeave: () => void
}) {
  const [page,setPage] = useState(readPage)
  const [filter,setFilter] = useState('All')
  const [search,setSearch] = useState('')
  const [category,setCategory] = useState('')
  const [sort,setSort] = useState('Recommended')
  const anchor = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const last = useRef('')
  const [origin,setOrigin] = useState('')
  useEffect(()=>{
    const sync = () => setPage(readPage())
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  useEffect(()=>{
    if(page || last.current) {
      const previous = Array.from(anchor.current?.querySelectorAll<HTMLElement>('[data-offer],[data-section]') || [])
        .find(el=>(el.dataset.offer || el.dataset.section)===last.current)
      if(last.current.startsWith('category/') && /^(service|rent)\//.test(page)) setOrigin(last.current)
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
  const showRentalStatus = ['All', 'Rentals'].includes(filter) && (!category || !serviceCategory)
  const resultsUnresolved = Boolean((showServiceStatus && serviceStatus) || (showRentalStatus && rentalStatus))
  const hasFilters = Boolean(search.trim() || category || filter !== 'All')

    const card = (i:Item) => <button type="button" key={i.key} data-offer={i.key} onClick={()=>go(i.key)}
          className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex aspect-[4/3] w-full items-center overflow-hidden bg-secondary/40">
            {i.listing ? <ServiceCover listing={i.listing}/> : <ExclusivesArt category={i.category} title={i.title} product={i.product}/>}
          </span>
          <span className="flex w-full flex-1 flex-col gap-2 p-4">
            <span className="flex items-center justify-between gap-2">
              <span className="inline-flex rounded-full bg-secondary px-2 py-1 text-xs font-medium text-muted-foreground">{labels[i.category] || i.category}</span>
              <span className="text-xs text-subtle">{i.product ? 'Rental' : 'Service'}</span>
            </span>
            <span className="space-y-2">
              <span className="block font-display text-base font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{i.title}</span>
              <span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">{i.subtitle}</span>
            </span>
            <span className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-border/60 pt-3">
              <span className="space-y-2">
                <span className="block text-xs text-subtle">{i.product ? 'Per event' : 'Pricing'}</span>
                <span className="block text-sm font-semibold text-foreground">{price(i)}</span>
              </span>
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full bg-secondary px-3 py-2 text-sm font-medium text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                {i.product && !remaining(i) ? 'Unavailable' : action(i)} <ArrowUpRight size={15} aria-hidden="true"/>
              </span>
            </span>
          </span>
        </button>
  const back = item ? origin : ''
  return <div ref={anchor} tabIndex={-1} className="space-y-6 outline-none">
    {!page ? (
      <SurfaceCard className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Exhibitor marketplace</p>
            <h2 className="font-display text-2xl font-semibold text-foreground">Exclusives</h2>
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
          {shortcuts.map(name=><Button variant={filter===name&&!category?'default':'outline'} key={name}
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
    {!page && <div className="kapt-tiles kapt-metrics grid gap-4">
      <SurfaceCard className="kapt-featured" padding="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">Services & experiences</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
          <CountUp>{services.length}</CountUp>
        </div>
        <div className="mt-1 text-sm text-subtle">Available to enquire or hire</div>
      </SurfaceCard>

      <SurfaceCard padding="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">Equipment rentals</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
            <Package className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
          <CountUp>{rentals?.products.length ?? 0}</CountUp>
        </div>
        <div className="mt-1 text-sm text-subtle">{rentals?.dates ? `For ${rentals.dates}` : 'Exhibition dates pending'}</div>
      </SurfaceCard>

      <SurfaceCard padding="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">Cart</span>
          <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${(rentals?.count ?? 0) > 0 ? 'bg-brand/10 text-brand' : 'bg-secondary text-muted-foreground'}`}>
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
          <CountUp>{rentals?.count ?? 0}</CountUp>
        </div>
        <div className="mt-1 text-sm text-subtle">{(rentals?.count ?? 0) > 0 ? 'Ready to review and confirm' : 'No items added yet'}</div>
      </SurfaceCard>

      <SurfaceCard padding="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">Showing now</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
            <Search className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 font-display text-3xl font-semibold tabular-nums text-foreground">
          <CountUp>{matches.length}</CountUp>
        </div>
        <div className="mt-1 text-sm text-subtle">{hasFilters ? 'Matching current filters' : 'Listings across all categories'}</div>
      </SurfaceCard>
    </div>}
    {page==='activity' ? <>{history}{rentals?.orders}</> :
     page==='cart' && rentals ? <div className="mx-auto max-w-2xl">{rentals.cart}</div> :
     page.startsWith('package/') && rentals ? rentals.packageEditor(page.slice(8)) :
     page==='packages' && rentals ? <section className="space-y-4">
       <div className="space-y-2">
         <h2 className="font-display text-2xl font-semibold text-foreground">Rental packages</h2>
         {rentals.dates && <p className="text-sm text-muted-foreground">Delivery to your stand · {rentals.dates}</p>}
       </div>
       {rentalStatus}
       <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rentals.bundles()}</div>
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
     page ? item ? <article className="grid overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-2">
       {item.listing ? <ServiceGallery key={item.key} listing={item.listing}/> :
         <div className="flex items-center bg-secondary/40"><ExclusivesArt category={item.category} title={item.title} product={item.product}/></div>}
       <div className="min-w-0 space-y-4 p-4 sm:p-6 [overflow-wrap:anywhere]">
         <div className="space-y-2">
           <span className="inline-flex rounded-full bg-secondary px-2 py-1 text-xs font-medium text-muted-foreground">{labels[item.category] || item.category}</span>
           <h2 className="font-display text-2xl font-semibold text-foreground">{item.title}</h2>
           <p className="flex items-center gap-2 text-sm text-muted-foreground">{item.listing && <MapPin size={16} aria-hidden="true"/>}{item.subtitle}</p>
           {rentals?.dates && <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays size={16} aria-hidden="true"/>{rentals.dates}</p>}
         </div>
         <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{item.description}</p>
         <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2">
           <p className="text-xs text-subtle">{item.product ? 'Rental price' : 'Pricing'}</p>
           <p className="font-display text-2xl font-semibold text-foreground">{price(item)}</p>
         </div>
         {item.product && rentals && <>
           <p className="text-sm text-muted-foreground">{item.product.deliveryNotes}</p>
           <p className="text-sm text-muted-foreground">{rentals.dates ? remaining(item)+' available to add' : 'Exhibition dates unavailable'}</p>
           {rentals.count>=20 && <p role="status" className="text-sm text-warning">Your cart has reached the 20-item limit.</p>}
           <Button disabled={!remaining(item) || loading || rentals.count>=20} onClick={()=>{rentals.add(item.product!);go('cart')}}><ShoppingBag size={16} aria-hidden="true"/>Rent</Button>
         </>}
         {item.listing && editor(item.listing,action(item))}
       </div>
     </article> : <div role="status" className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">{(page.startsWith('rent/') ? rentalStatus : serviceStatus) ?? 'This listing is no longer available.'}</div> :
    <>
      <SurfaceCard className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-foreground">Browse listings</h3>
            <p className="text-sm text-muted-foreground">Filter by type, category, or price to find what your stand needs.</p>
          </div>
          <span className="text-sm text-muted-foreground" aria-live="polite">{!resultsUnresolved && formatPlural(matches.length,'listing')}</span>
        </div>
        <FilterToolbar
          active={[filter !== 'All' && filter, category && (labels[category] || category), sort !== 'Recommended' && (sort === 'Name' ? 'A-Z' : 'Lowest price')]}
          reset={clear}
          primary={<span className="text-sm text-muted-foreground">Use the shortcuts above, then refine here.</span>}>
            {['All','Rentals','Services'].includes(filter) && (
              <>
                <select id="service-category-filter" className={selectStyle+" !border-border"} aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)}>
                  <option value="">{filter==='Rentals'?'All equipment types':filter==='Services'?'All service types':'All sub-categories'}</option>
                  {filter!=='Rentals' && Object.keys(SERVICE_CATEGORIES)
                    .filter(key => filter==='Services' || !['accommodation','transport','staffing','experiences'].includes(key))
                    .map(key=><option key={key} value={key}>{labels[key]}</option>)}
                  {filter!=='Services' && categories.map(key=><option key={key}>{key}</option>)}
                </select>
              </>
            )}
            <select className={selectStyle+" !border-border"} aria-label="Sort listings" value={sort} onChange={e=>setSort(e.target.value)}>
              <option>Recommended</option><option value="Name">Name A-Z</option><option value="Price">Rental price low to high</option>
            </select>
        </FilterToolbar>
      </SurfaceCard>
      {showServiceStatus && serviceStatus}
      {showRentalStatus && rentalStatus}
      {!matches.length && !resultsUnresolved && <section className="space-y-2 rounded-2xl border border-border bg-card kapt-pad text-center">
        <h2 className="font-semibold text-foreground">{hasFilters ? 'No matching listings' : 'No listings available yet'}</h2>
        <p className="text-sm text-muted-foreground">
          {hasFilters ? 'Clear your search and categories to browse all listings.' : 'Published services, experiences and available rentals will appear here.'}
        </p>
        {hasFilters && <Button variant="outline" onClick={clear}>Clear filters</Button>}
      </section>}
      <div className="space-y-6">
        {rentals && !category && !search.trim() && ['All','Rentals'].includes(filter) &&
          <ShopSection title="Rental packages" path="packages" wide>
            {rentals.bundles()}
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
