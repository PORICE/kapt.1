import { GlassInput } from '../../../vendor/liquid-glass/glass-input'
import { useGlass } from '@/design-system/Glass'
import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const glass = useGlass()
  // Keep browser-specific pickers, embedded fields and uncontrolled values native.
  if (glass && typeof props.value === 'string' && !props.size && !props.role &&
      !className?.match(/transparent|hidden|absolute|pl-|pr-/) &&
      ['text','search','email','url','tel','password'].includes(type ?? 'text')) {
    const {size, value, defaultValue, ...field} = props
    return <GlassInput {...field} data-slot="input" type={type} value={value as string}
      size="lg" clearable={false} shake={false}
      className={cn('w-full min-w-0 border border-border focus-within:border-primary has-[:invalid]:border-danger',className)}
      inputClassName="text-sm text-foreground" />
  }
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-xl border border-border bg-card px-4 py-2 text-sm text-foreground transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-subtle focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-2 aria-invalid:ring-danger/20",
        className
      )}
      {...props}
    />
  )
}

export { Input }
