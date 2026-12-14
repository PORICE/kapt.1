import { useState, lazy, Suspense, type ComponentProps } from 'react'
import { CalendarDays } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Input } from './input'
import { Button } from './button'
import { Popover, PopoverTrigger, PopoverContent } from './popover'
import { CalendarPopoverSkeleton } from '@/components/Skeletons'

const Calendar = lazy(() => import('./calendar').then(module => ({default: module.Calendar})))

export function DateField({ value, onValueChange, label, ...props }: Omit<ComponentProps<'input'>,'value'|'onChange'> & {
  label: string
  value: string
  onValueChange: (date: string) => void
}) {
  const [open, setOpen] = useState(false)
  const selected = value ? parseISO(value) : undefined
  return <div className="flex min-w-0 gap-2">
    <Input {...props} type="date" value={value} onChange={event => onValueChange(event.target.value)}
      className="min-w-0 flex-1 bg-card px-2 sm:[&::-webkit-calendar-picker-indicator]:hidden" />
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="hidden sm:flex" aria-label={'Choose ' + label}><CalendarDays /></Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto max-w-[96vw] p-0">
        <Suspense fallback={<CalendarPopoverSkeleton />}>
          <Calendar mode="single" selected={selected} defaultMonth={selected} autoFocus
            onSelect={day => { if(day) { onValueChange(format(day,'yyyy-MM-dd')); setOpen(false) } }} />
        </Suspense>
      </PopoverContent>
    </Popover>
  </div>
}
