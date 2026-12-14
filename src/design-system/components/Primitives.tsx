import { Indicator } from '@/components/motion/Indicator'
import { Button as UiButton } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Skeleton as Placeholder } from '@/components/ui/skeleton'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty } from '@/components/ui/command'
import { FieldLabel } from '@/components/ui/field';
import React from 'react';
import { Info, Check, AlertTriangle, Clock, XCircle, ChevronDown, RefreshCw } from 'lucide-react';

export function KaptLogo({
  variant = 'default',
  size = 'md',
}: {
  variant?: 'default' | 'partners' | 'admin';
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'sm' ? 'h-6 w-6 rounded-[7px]' : size === 'lg' ? 'h-9 w-9 rounded-[10px]' : 'h-7 w-7 rounded-[8px]';
  const textSize = size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[24px]' : 'text-[20px]';

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
      <span
        className={`${iconSize} inline-flex items-center justify-center bg-gradient-to-br from-[#F59E0B] via-[#E5851A] to-[#C96A09] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 20 20" fill="none" className="w-[58%] h-[58%]">
          <path
            d="M4.5 4.5V15.5M4.5 10L11.5 4.5M7.5 8.5L14.5 15.5"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className={`font-display font-bold tracking-[-0.035em] text-[#111315] ${textSize}`}>
        kapt.
      </span>
      {variant !== 'default' && (
        <span className="text-[13px] font-medium text-[#525866] tracking-normal">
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
    <header className="w-full bg-white/95 backdrop-blur-md border-b border-[#E5E7EB]/80 sticky top-0 z-30">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelect(navItems[0]?.id ?? '');
          }}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] rounded-lg"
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
                className={`px-4 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                  isActive
                    ? 'bg-[#111315] text-white'
                    : 'text-[#525866] hover:text-[#111315] hover:bg-[#F2F4F7]'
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
  padding = 'p-4 sm:p-6',
}: {
  children: React.ReactNode;
  className?: string;
  padding?: string;
  ref?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
}) {
  return (
    <Card ref={ref} style={style}
      className={`kapt-card block gap-0 overflow-visible ring-0 bg-card rounded-[16px] sm:rounded-[20px] border border-[#E5E7EB]/85 shadow-[0_1px_2px_rgba(17,19,21,0.04)] ${padding} ${className}`}
    >
      {children}
    </Card>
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
    <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
      <div>
        <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        {subtitle && (
          <p className="text-[13px] text-[#525866] mt-1">{subtitle}</p>
        )}
      </div>
      {action && <div className="min-w-0 max-w-full">{action}</div>}
    </div>
  );
}

import { Button as ActionButton } from '@/components/ui/button'

// Legacy colours map to the new variants while existing screens migrate.
type ButtonProps = Omit<React.ComponentProps<typeof ActionButton>, 'variant'> & {
  variant?: React.ComponentProps<typeof ActionButton>['variant'] | 'primary'
}
export function Button({ variant, ...props }: ButtonProps) {
  return <ActionButton variant={variant === 'primary' ? 'default' : variant === 'secondary' ? 'outline' : variant} {...props} />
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
  return (
    <ToggleGroup type="single" value={value} aria-label={ariaLabel} spacing={2}
      onValueChange={next => { if (next) onChange(next as T) }}
      className={`max-w-full flex-wrap rounded-xl border border-border bg-muted p-1 ${className}`}>
      {options.map(opt => (
        <ToggleGroupItem key={opt.value} value={opt.value}
          className="h-auto min-h-11 whitespace-normal rounded-lg px-4 text-[13px] font-medium text-muted-foreground hover:text-foreground relative isolate data-[state=on]:bg-transparent data-[state=on]:text-foreground">
          {value === opt.value && <Indicator group={group} className="bg-card shadow-xs" />}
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
  label: string;
}) {
  const config: Record<SemanticTone, { color: string; icon: React.ReactNode }> = {
    success: {
      color: 'bg-[#DCFCE7] text-[#166534]',
      icon: <Check className="w-3.5 h-3.5 shrink-0" />,
    },
    warning: {
      color: 'bg-[#FEF3C7] text-[#92400E]',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    danger: {
      color: 'bg-[#FEE4E2] text-[#B42318]',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    info: {
      color: 'bg-[#DBEAFE] text-[#1D4ED8]',
      icon: <Info className="w-3.5 h-3.5 shrink-0" />,
    },
    neutral: {
      color: 'bg-[#F2F4F7] text-[#525866]',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
  };

  const { color, icon } = config[tone];

  return (
    <Badge variant="outline" className={`h-auto max-w-full gap-2 whitespace-normal break-words rounded-lg border-transparent px-2 py-1 text-[13px] ${color}`}>{icon}<span>{label}</span></Badge>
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
    options.hint ? `${id}-hint` : null,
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
        className="mb-2 block text-sm font-medium text-[#525866]"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-[#DC2626]">
            *
          </span>
        )}
      </FieldLabel>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-[13px] text-[#525866]">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1 text-[13px] font-medium text-[#DC2626]"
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
      className={`kapt-skeleton rounded-[10px] ${className}`}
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
      className={`py-4 divide-y divide-[#F2F4F7] ${className}`}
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
    <div
      className={`flex flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#E5E7EB] bg-[#F9FAFB] px-6 py-8 text-center ${className}`}
    >
      {icon && <div className="text-[#525866]">{icon}</div>}
      <h3 className="font-display text-[16px] font-semibold text-[#111315]">{title}</h3>
      {description && (
        <p className="max-w-md text-[13px] leading-relaxed text-[#525866]">{description}</p>
      )}
      {action && <div className="pt-2">{action}</div>}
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
      className={`flex flex-col items-center justify-center gap-2 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-6 py-8 text-center ${className}`}
    >
      <AlertTriangle className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
      <h3 className="font-display text-[16px] font-semibold text-[#111315]">{title}</h3>
      <p className="max-w-md text-[13px] leading-relaxed text-[#525866]">{description}</p>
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
