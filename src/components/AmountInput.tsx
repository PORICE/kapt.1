import type {ComponentProps} from 'react'
import {Input} from './ui/input'

// Keep a native numeric control for form submission, constraints and mobile keyboards.
// The display layer never changes the input value or intercepts pointer events.
export function AmountInput({currency='USD',className,value,...props}:ComponentProps<'input'> & {currency?:string}) {
  const number=Number(value)
  const formatted=value!=='' && value!=null && Number.isFinite(number)
    ? number.toLocaleString('en-US',{maximumFractionDigits: 20}) : ''
  return <span data-grouped={formatted ? "" : undefined} className="kapt-amount relative block min-w-0 w-full">
    <Input {...props} value={value} type="number" inputMode="decimal" className={className}/>
    {formatted && <span aria-hidden="true" className="kapt-amount-display pointer-events-none absolute inset-y-0 left-4 right-16 hidden items-center text-sm tabular-nums">
      <span className="truncate">{formatted}</span>
    </span>}
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground">{currency.toUpperCase()}</span>
  </span>
}
