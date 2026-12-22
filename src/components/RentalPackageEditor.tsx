import {useRef, useState} from 'react'
import {Minus, Plus, RotateCcw} from 'lucide-react'
import {ExclusivesArt} from './ExclusivesArt'
import {Button} from '../design-system/components/Primitives'
import type {ExclusivesProduct, RentalPackageSpec} from '../firebase/phase3Service'
import {formatMoney, formatPercent, formatPlural} from '../utils/format'

type Entry = {product: ExclusivesProduct; quantity: number}

export function PackagePhoto({pkg, className}:{pkg:RentalPackageSpec; className?: string}) {
  return <img src={'/assets/packages/'+pkg.id+'.jpg'} width={1774} height={887}
    className={className ?? "aspect-[2/1] w-full rounded-xl object-cover"} alt=""/>
}

export function RentalPackageEditor({pkg, products, stock, initial, preview, replacing, onApply}: {
  pkg: RentalPackageSpec
  products: ExclusivesProduct[]
  stock: Map<string,number>
  initial?: Entry[]
  preview: boolean
  replacing: boolean
  onApply: (entries: Entry[], standard: boolean) => void
}) {
  const summary = useRef<HTMLHeadingElement>(null)
  const itemHeading = useRef<HTMLHeadingElement>(null)
  const included = products.filter(p=>pkg.productIds.includes(p.id))
  const extras = products.filter(p=>!pkg.productIds.includes(p.id))
  const defaultQuantities = Object.fromEntries(included.map(p=>[p.id,stock.get(p.id) ? 1 : 0]))
  const [qty,setQty] = useState<Record<string,number>>(()=>initial
    ? Object.fromEntries(initial.map(({product,quantity})=>[product.id,quantity]))
    : defaultQuantities)
  const canReset = products.some(p=>(qty[p.id] || 0) !== (defaultQuantities[p.id] || 0))
  const entries = products.map(product=>({product,quantity:qty[product.id] || 0})).filter(e=>e.quantity>0)
  const count = entries.reduce((sum,e)=>sum+e.quantity,0)
  const standard = count===pkg.productIds.length && pkg.productIds.every(id=>qty[id]===1)
  const raw = entries.reduce((sum,e)=>sum+e.product.rentalPrice*e.quantity,0)
  const discount = standard ? Math.round(raw*pkg.bundleDiscountPct/100) : 0
  const subtotal = raw-discount
  const overStock = entries.find(e=>e.quantity>(stock.get(e.product.id) ?? 0))
  const restriction = count === 0 ? 'Choose at least one item to add the package.'
    : count > 20 ? 'Reduce the package to 20 items or fewer.'
    : overStock ? `Reduce ${overStock.product.name} to ${stock.get(overStock.product.id) ?? 0} to match available stock.`
    : ''
  const incomplete = pkg.productIds.some(id=>!stock.get(id))

  function row(product: ExclusivesProduct) {
    const available = stock.get(product.id)??0
    const value = qty[product.id] || 0
    function change(delta:number) {
      setQty(prev=>({...prev,[product.id]:Math.max(0,Math.min(available,value+delta))}))
    }
    return <div key={product.id} className="flex flex-wrap items-center justify-between gap-4 kapt-card bg-card p-4">
      <div className="w-full sm:w-40"><ExclusivesArt product={product} title={product.name} category={product.category}/></div>
      <div className="min-w-0 flex-1 basis-40">
        <div className="text-sm font-medium">{product.name}</div>
        <div className="text-sm text-muted-foreground">{formatMoney(product.rentalPrice)} each · {available ? available+' available':'Unavailable'}</div>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="icon" aria-label={'Decrease '+product.name} disabled={!value} onClick={()=>change(-1)}><Minus size={16}/></Button>
        <span className="w-6 text-center tabular-nums">{value}</span>
        <Button variant="secondary" size="icon" aria-label={'Increase '+product.name} disabled={value>=available || count>=20} onClick={()=>change(1)}><Plus size={16}/></Button>
      </div>
    </div>
  }

  return <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">Customize {pkg.name}</h2>
        <Button variant="outline" size="sm" onClick={()=>summary.current?.focus()}>Review package summary</Button>
      </div>
      <figure className="space-y-2">
        <PackagePhoto pkg={pkg}/>
        <figcaption className="text-sm text-muted-foreground">AI-generated example of the standard setup · {pkg.subtitle}</figcaption>
      </figure>
      {preview && <p className="rounded-xl bg-secondary p-4 text-sm">Demo inventory · Preview only. No order will be placed.</p>}
      <div className="flex items-center justify-between gap-2">
        <h3 ref={itemHeading} tabIndex={-1} className="rounded-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring">Package items</h3>
        <Button variant="ghost" size="sm" aria-label="Reset package quantities" disabled={!canReset} onClick={()=>{
          itemHeading.current?.focus()
          setQty(defaultQuantities)
        }}><RotateCcw size={16} aria-hidden="true"/>Reset</Button>
      </div>
      <p className="text-sm text-muted-foreground">Set a quantity to zero to remove an item. The {formatPercent(pkg.bundleDiscountPct)} discount applies only to the original package.</p>
      {incomplete && <p role="status">Some package items are unavailable. Choose from the available equipment below.</p>}
      <div className="space-y-2">{included.map(row)}</div>
      {!!extras.length && <div className="space-y-2"><h3 className="font-semibold">Recommended equipment</h3>{extras.map(row)}</div>}
    </div>
    <aside className="space-y-4 kapt-card bg-card kapt-pad lg:sticky lg:top-6">
        <h3 ref={summary} tabIndex={-1} className="rounded-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring">Package summary</h3>
        <div aria-live="polite" className="space-y-2 text-sm">
          <div className="flex justify-between"><span>{formatPlural(count,'item')} · Rental subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
          {standard ? <p className="text-success">Package savings of {formatMoney(discount)} included</p>
            : count > 0 && <p className="text-muted-foreground">Custom package · standard package discount does not apply.</p>}
          <div className="flex justify-between"><span>Refundable deposit</span><span>{formatMoney(Math.round(subtotal*.2))}</span></div>
          {count===20 && <p>20-item limit reached.</p>}
        </div>
        {replacing && <p className="text-sm">Applying replaces the items currently in your cart.</p>}
        {restriction && <p id="rental-package-restriction" role="status" className="text-sm text-muted-foreground">{restriction}</p>}
        <Button disabled={Boolean(restriction)} aria-describedby={restriction ? 'rental-package-restriction' : undefined}
          className="w-full" onClick={()=>onApply(entries,standard)}>
          {replacing ? 'Replace cart' : 'Add to cart'} · {formatMoney(subtotal+Math.round(subtotal*.2))}
        </Button>
    </aside>
  </section>
}
