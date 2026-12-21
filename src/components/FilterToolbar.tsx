import { useId, useRef, useState, type ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Button } from './ui/button'


type Props = {
  children: ReactNode
  primary?: ReactNode
  label?: string
  active: (string | false | undefined)[]
  reset?: () => void
  dense?: boolean
  searched?: boolean
}

// Use the card width so split panes behave like phone layouts too.
export function FilterToolbar({ primary, children, active, reset, dense, searched, label = 'Filters' }: Props) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const applied = active.filter(Boolean)
  return (
    <div className="kapt-filters" data-dense={dense || undefined}>
      <div className="flex flex-wrap items-center gap-2">
        {primary && <div className="kapt-filter-primary min-w-0 flex-1">{primary}</div>}
        <Button ref={trigger} type="button" variant="outline" size="sm"
          className="kapt-filter-trigger" aria-controls={id} aria-expanded={open}
          onClick={() => setOpen(value => !value)}>
          <SlidersHorizontal aria-hidden="true" />{label}
          {applied.length > 0 && <span className="tabular-nums">{applied.length}</span>}
        </Button>
        <div id={id} className="kapt-filter-options min-w-0 flex-wrap items-center gap-2"
          data-open={open} onKeyDown={event => {
            if (event.key === 'Escape' && open && !event.defaultPrevented && trigger.current?.offsetWidth) {
              setOpen(false)
              trigger.current.focus()
            }
          }}>
          {children}
        </div>
        {(applied.length > 0 || searched) && <>
          {applied.length > 0 && <span className="kapt-filter-summary min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {applied.join(' · ')}
          </span>}
          {reset && <Button type="button" size="sm" variant="ghost" onClick={reset}>Reset</Button>}
        </>}
      </div>
    </div>
  )
}
