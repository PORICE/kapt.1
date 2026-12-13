import * as React from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { Spinner } from './spinner'

export const buttonVariants = cva(
  'inline-flex shrink-0 max-w-full items-center justify-center gap-2 rounded-lg text-sm font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 transition-colors duration-150 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none [&_svg]:shrink-0',
  { variants: {
    variant: {
      default: 'bg-primary text-primary-foreground shadow-xs hover:bg-[#26292E]',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-border',
      outline: 'border border-border bg-card text-foreground hover:bg-secondary',
      ghost: 'text-muted-foreground hover:bg-secondary hover:text-foreground',
      destructive: 'bg-destructive text-white hover:bg-[#912018]',
      link: 'text-[#1D4ED8] underline-offset-4 hover:underline',
      accent: 'bg-[#B45309] text-white hover:bg-[#92400E]',
      danger: 'border border-destructive bg-card text-destructive hover:bg-[#FEE4E2]',
      plain: '',
    },
    size: {
      default: 'min-h-11 min-w-11 px-4 py-2',
      sm: 'min-h-11 min-w-11 px-3 py-2 text-[13px]',
      lg: 'min-h-12 px-4 py-2 text-[15px]',
      icon: 'size-11',
      'icon-sm': 'size-11',
      'icon-xs': 'size-11',
      'icon-lg': 'size-12',
      xs: 'min-h-11 px-2',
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
  const control = (
    <Comp data-slot="button" type={asChild ? undefined : type ?? 'button'}
      disabled={disabled || loading} aria-busy={loading || undefined}
      className={variant === 'plain' ? className : cn(buttonVariants({ variant, size }), className)} {...props}>
      {loading && !asChild ? <><Spinner className="size-4" aria-hidden />{children}</> : children}
    </Comp>
  )
  if (size !== 'icon' || !props['aria-label'] || asChild) return control
  return <Tooltip><TooltipTrigger asChild>{control}</TooltipTrigger>
    <TooltipContent>{props['aria-label']}</TooltipContent>
  </Tooltip>
}
