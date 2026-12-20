import { GlassButton } from '../../../vendor/liquid-glass/glass-button'
import { useGlass } from '../../design-system/Glass'
import * as React from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { Spinner } from './spinner'

export const buttonVariants = cva(
  'inline-flex shrink-0 max-w-full items-center justify-center gap-2 rounded-full whitespace-normal [overflow-wrap:anywhere] text-center text-sm font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 transition-colors duration-150 disabled:cursor-not-allowed disabled:shadow-none [&_svg]:shrink-0',
  { variants: {
    variant: {
      default: 'bg-primary text-primary-foreground hover:bg-primary',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-border',
      outline: 'border border-border bg-card text-foreground hover:bg-secondary',
      ghost: 'text-muted-foreground hover:bg-secondary hover:text-foreground',
      destructive: 'bg-destructive text-destructive-foreground hover:brightness-95',
      link: 'text-brand underline-offset-4 hover:underline',
      accent: 'bg-primary text-primary-foreground hover:brightness-105',
      danger: 'border border-destructive bg-card text-destructive hover:bg-danger-soft',
      plain: '',
    },
    size: {
      default: 'min-h-11 min-w-11 px-4 py-2',
      sm: 'min-h-11 min-w-11 px-3 py-2 text-sm',
      lg: 'min-h-12 px-6 py-2 text-base',
      icon: 'size-11',
      'icon-sm': 'size-11',
      'icon-xs': 'size-11',
      'icon-lg': 'size-12',
      xs: 'min-h-11 min-w-11 px-3',
      custom: '',
    }
  }, defaultVariants: { variant: 'default', size: 'default' } }
)

type Props = React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & {
  asChild?: boolean
  loading?: boolean
}

export function Button({ asChild, className, variant, size, loading, children, disabled, type, ...props }: Props) {
  const Comp = asChild ? Slot.Root : 'button'
  const glass = useGlass(!variant || variant === 'default' || variant === 'accent')
  const primary = !variant || variant === 'default' || variant === 'accent' || variant === 'destructive'
  const native = (
    <Comp data-slot="button" data-variant={variant ?? "default"} type={asChild ? undefined : type ?? 'button'}
      disabled={disabled || loading} aria-busy={loading || undefined}
      className={variant === 'plain' ? className : cn(buttonVariants({ variant, size }), loading && "relative cursor-wait", className)} {...props}>
      {loading && !asChild ? <><span className="opacity-0 min-w-0 inline-flex items-center gap-2">{children}</span><Spinner className="absolute size-4" aria-hidden /></> : children}
    </Comp>
  )
  const control = glass && !asChild && !size?.startsWith('icon') && (primary || variant === 'secondary' || variant === 'outline')
    ? <GlassButton asChild pull={false} material={primary ? 'tinted' : 'clear'}>{native}</GlassButton>
    : native
  if (size !== 'icon' || !props['aria-label'] || asChild) return control
  return <Tooltip><TooltipTrigger asChild>{control}</TooltipTrigger>
    <TooltipContent>{props['aria-label']}</TooltipContent>
  </Tooltip>
}
