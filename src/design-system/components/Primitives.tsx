import { GlassTabs } from "../../../vendor/liquid-glass/glass-tabs"
import { useGlass } from "../Glass"
import { Indicator } from '@/components/motion/Indicator'
import { Button as UiButton } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Alert } from '@/components/ui/alert'
import { Skeleton as Placeholder } from '@/components/ui/skeleton'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { GlassSelect } from '../../../vendor/liquid-glass/glass-select'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty } from '@/components/ui/command'
import { FieldLabel } from '@/components/ui/field';
import { m as motion } from 'motion/react';
import { useMotionPreference } from '@/components/motion/useMotionPreference';
import {
  CARD_EASE,
  cardEntranceVariants,
  reducedCardVariants,
  useInStaggerGroup,
} from '@/components/motion/CardReveal';
import { timing } from '@/components/motion/timing';
import React from 'react';
import { Check, AlertTriangle, ChevronDown, RefreshCw } from 'lucide-react';

const MotionCard = motion.create(Card);

export function KaptLogo({
  variant = 'default',
  size = 'md',
}: {
  variant?: 'default' | 'partners' | 'admin';
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  const textSize = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
      <span
        className={`${iconSize} inline-flex items-center justify-center kapt-mark rounded-full`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 20" fill="none" className="w-[58%] h-[58%]">
          <path
            d="M4.5 4.5V15.5M4.5 10L11.5 4.5M7.5 8.5L14.5 15.5"
            stroke="var(--ds-white)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className={`font-display font-semibold tracking-[-0.035em] text-foreground ${textSize}`}>
        kapt.
      </span>
      {variant !== 'default' && (
        <span className="text-sm font-medium text-muted-foreground tracking-normal">
          {variant}
        </span>
      )}
    </span>
  );
}

interface TopBarNavItem {
  id: string;
  label: string;
}

export function KaptTopBar({
  brandVariant = 'default',
  navItems,
  activeId,
  onSelect,
  primaryActionLabel,
  onPrimaryAction,
}: {
  brandVariant?: 'default' | 'partners' | 'admin';
  navItems: TopBarNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
}) {
  return (
    <header className="w-full bg-card/95 backdrop-blur-md border-b border-border/80 sticky top-0 z-30">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelect(navItems[0]?.id ?? '');
          }}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        >
          <KaptLogo variant={brandVariant} />
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-2"
        >
          {navItems.map((item) => {
            const isActive = item.id === activeId;
            return (
              <UiButton variant="plain" size="custom"
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                }`}
              >
                {item.label}
              </UiButton>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="primary" size="sm" onClick={onPrimaryAction}>
            {primaryActionLabel}
          </Button>
        </div>
      </div>
    </header>
  );
}

export function SurfaceCard({
  ref, style,
  children,
  className = '',
  padding = 'kapt-pad',
  animateEntrance = true,
}: {
  children: React.ReactNode;
  className?: string;
  padding?: string;
  ref?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
  animateEntrance?: boolean;
}) {
  const reduce = useMotionPreference();
  const inStagger = useInStaggerGroup();
  const classes = `kapt-card block gap-0 overflow-visible ring-0 bg-card rounded-2xl border-0 shadow-none ${padding} ${className}`;

  if (!animateEntrance) {
    return (
      <Card ref={ref} style={style} className={classes}>
        {children}
      </Card>
    );
  }

  if (inStagger) {
    return (
      <MotionCard
        ref={ref}
        style={style}
        variants={reduce ? reducedCardVariants : cardEntranceVariants}
        className={classes}
      >
        {children}
      </MotionCard>
    );
  }

  return (
    <MotionCard
      ref={ref}
      style={style}
      initial={reduce ? false : 'hidden'}
      animate="visible"
      variants={reduce ? reducedCardVariants : cardEntranceVariants}
      className={classes}
    >
      {children}
    </MotionCard>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="kapt-heading flex flex-wrap items-center justify-between">
      <div>
        <h3 className="font-display text-xl font-medium tracking-[-0.015em] text-foreground">
          {title}
        </h3>
        {subtitle && (
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
        )}
      </div>
      {action && <div className="min-w-0 max-w-full">{action}</div>}
    </div>
  );
}

import { Button as ActionButton } from '@/components/ui/button'

// Both call sites use the same primary action.
type ButtonProps = Omit<React.ComponentProps<typeof ActionButton>, 'variant'> & {
  variant?: React.ComponentProps<typeof ActionButton>['variant'] | 'primary'
}
export function Button({ variant, ...props }: ButtonProps) {
  return <ActionButton variant={variant === 'primary' ? 'default' : variant} {...props} />
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'View options',
  className = '',
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  const group = React.useId()
  const glass = useGlass()
  if (glass && options.length <= 4 && options.reduce((sum, option) => sum + option.label.length, 0) <= 24) {
    return <GlassTabs options={options} value={value} aria-label={ariaLabel} onValueChange={onChange}
      size="lg" highlightClassName="bg-primary" className={`kapt-tabs max-w-full overflow-x-auto ${className}`} />
  }
  return (
    <ToggleGroup type="single" value={value} aria-label={ariaLabel} spacing={2}
      onValueChange={next => { if (next) onChange(next as T) }}
      className={`max-w-full flex-wrap rounded-full border border-border bg-muted p-1 ${className}`}>
      {options.map(opt => (
        <ToggleGroupItem key={opt.value} value={opt.value}
          className="h-auto min-h-11 whitespace-normal rounded-lg px-4 text-sm font-medium text-muted-foreground hover:text-foreground relative isolate data-[state=on]:bg-transparent data-[state=on]:text-inverse">
          {value === opt.value && <Indicator group={group} className="bg-primary" />}
          {opt.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function ToolbarDropdown({
  icon,
  label,
  options,
  value,
  onChange,
}: {
  icon?: React.ReactNode;
  label?: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = React.useState(false)
  const name = label ?? 'Filter option'
  const trigger = 'inline-flex min-h-11 max-w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring'
  const choices = Array.from(new Set(options.filter(Boolean)))
  const glass = useGlass()
  if (glass && !icon && choices.length > 0 && choices.length <= 8 && !name.toLowerCase().includes('country')) {
    return <GlassSelect label={name} options={choices.map(label => ({value:label,label}))} value={value}
      onValueChange={next => { if (next !== null) onChange(next) }} className="max-w-full" />
  }
  if (choices.length > 8 || name.toLowerCase().includes('country')) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <UiButton variant="plain" size="custom" type="button" aria-label={`${name}: ${value}`} className={trigger}>
            {icon}<span className="truncate">{value}</span><ChevronDown size={16} aria-hidden />
          </UiButton>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(90vw,320px)] rounded-xl p-1">
          <Command label={name}>
            <CommandInput placeholder={name} aria-label={name} />
            <CommandList className="max-h-[min(320px,50dvh)]">
              <CommandEmpty>No matches</CommandEmpty>
              {choices.map(option => <CommandItem key={option} value={option} className="min-h-11"
                onSelect={() => { onChange(option); setOpen(false) }}>
                {option}{option === value && <Check className="ml-auto size-4" aria-hidden />}
              </CommandItem>)}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    )
  }
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={name} className={trigger}>{icon}<SelectValue /></SelectTrigger>
      <SelectContent position="popper" className="max-h-[min(320px,60dvh)]">
        {choices.map(option => <SelectItem key={option} value={option} className="min-h-11">{option}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

export type SemanticTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

export function SemanticStatus({
  tone,
  label,
}: {
  tone: SemanticTone;
  label: React.ReactNode;
}) {
  const color = {
    success: 'text-success', warning: 'text-warning', danger: 'text-danger',
    info: 'text-brand', neutral: 'text-muted-foreground',
  }[tone];

  return (
    <span className="kapt-status inline-flex max-w-full items-center gap-2 align-middle">
      <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full bg-current ${color}`} />
      <span className="min-w-0 whitespace-normal break-words text-foreground">{label}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Forms                                                              */
/* ------------------------------------------------------------------ */

/** Props to spread on the control inside a <Field>. */
export function fieldControlProps(
  id: string,
  options: { hint?: string; error?: string } = {}
) {
  const describedBy = [
    options.hint && !options.error ? `${id}-hint` : null,
    options.error ? `${id}-error` : null,
  ].filter(Boolean);
  return {
    'aria-describedby': describedBy.length ? describedBy.join(' ') : undefined,
    'aria-invalid': options.error ? true : undefined,
  } as const;
}

export function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
  className = '',
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <FieldLabel
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-foreground"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger">
            *
          </span>
        )}
      </FieldLabel>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1 text-sm font-medium text-danger"
        >
          {error}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Async states                                                       */
/* ------------------------------------------------------------------ */

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <Placeholder
      aria-hidden="true"
      className={`kapt-skeleton rounded-lg ${className}`}
    />
  );
}

export function LoadingState({
  label = 'Loading…',
  className = '',
  rows = 3,
}: {
  label?: string;
  className?: string;
  rows?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`py-4 divide-y divide-secondary ${className}`}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-3">
          <div className="space-y-2 flex-1 min-w-0">
            <Skeleton className={`h-4 ${i % 2 === 0 ? 'w-48' : 'w-36'} max-w-full`} />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-4 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div data-empty-state="" className={`flex flex-wrap items-center gap-4 py-2 text-left ${className}`}>
      {icon && <div className="shrink-0 text-muted-foreground [&_svg]:size-5">{icon}</div>}
      <div className="min-w-0 flex-[1_1_14rem]">
        <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
        {description && (
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {action && <div className="flex max-w-full flex-wrap gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this section. Please try again.',
  onRetry,
  className = '',
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Alert
      role="alert"
      className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-danger-soft bg-danger-soft px-6 py-8 text-center ${className}`}
    >
      <AlertTriangle className="h-5 w-5 text-danger" aria-hidden="true" />
      <h3 className="font-display text-xl font-medium text-foreground">{title}</h3>
      <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Try again
        </Button>
      )}
    </Alert>
  );
}


/* ------------------------------------------------------------------ */
/* Drawer                                                             */
/* ------------------------------------------------------------------ */

export function Drawer({
  open,
  onClose,
  title,
  children,
  ariaLabel,
  widthClass = 'w-[min(94vw,480px)]',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  ariaLabel?: string;
  widthClass?: string;
}) {
  const opener = React.useRef<HTMLElement | null>(null)
  return (
    <Sheet open={open} onOpenChange={next => { if (!next) onClose() }}>
      <SheetContent showCloseButton={false} aria-describedby={undefined}
        className={`kapt-drawer block h-dvh overflow-y-auto bg-card p-0 max-sm:w-full ${widthClass}`}
        onOpenAutoFocus={() => { opener.current = document.activeElement as HTMLElement }}
        onCloseAutoFocus={event => {
          if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus() }
        }}>
        <SheetTitle className="sr-only">{ariaLabel ?? title ?? 'Details'}</SheetTitle>
        {children}
      </SheetContent>
    </Sheet>
  )
}
