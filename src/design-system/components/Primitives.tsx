import React from 'react';
import { Info, Check, AlertTriangle, Clock, XCircle, ChevronDown, Loader2, RefreshCw } from 'lucide-react';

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
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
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
      <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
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
          className="hidden md:flex items-center gap-1"
        >
          {navItems.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                  isActive
                    ? 'bg-[#111315] text-white'
                    : 'text-[#525866] hover:text-[#111315] hover:bg-[#F2F4F7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Button variant="primary" size="sm" onClick={onPrimaryAction}>
            {primaryActionLabel}
          </Button>
        </div>
      </div>
    </header>
  );
}

export function SurfaceCard({
  children,
  className = '',
  padding = 'p-4 sm:p-6',
}: {
  children: React.ReactNode;
  className?: string;
  padding?: string;
}) {
  return (
    <div
      className={`kapt-card bg-white rounded-[16px] sm:rounded-[20px] border border-[#E5E7EB]/85 shadow-[0_1px_2px_rgba(17,19,21,0.04)] ${padding} ${className}`}
    >
      {children}
    </div>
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
    <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
      <div>
        <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        {subtitle && (
          <p className="text-[13px] text-[#525866] mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="min-w-0 max-w-full">{action}</div>}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  onClick,
  type = 'button',
  className = '',
  disabled = false,
  ...rest
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> & {
  children: React.ReactNode;
  variant?: 'primary' | 'danger' | 'secondary' | 'ghost' | 'accent';
  size?: 'sm' | 'md';
  onClick?: () => void;
  type?: 'button' | 'submit';
  className?: string;
  disabled?: boolean;
}) {
  // 44px minimum height keeps every button a comfortable touch target (P1-15).
  // `sm` keeps the compact horizontal padding used in dense toolbars and tables.
  const sizeClass =
    size === 'sm'
      ? 'min-h-11 min-w-11 px-3.5 text-sm'
      : 'min-h-11 min-w-11 px-5 text-sm';

  const variantClass =
    variant === 'danger'
      ? 'border border-[#B42318] bg-white text-[#B42318] hover:bg-[#FEE4E2]'
      : variant === 'primary'
      ? 'bg-[#111315] text-white hover:bg-[#26292E] shadow-[0_1px_2px_rgba(17,19,21,0.12)]'
      : variant === 'accent'
      ? 'bg-[#B45309] text-white hover:bg-[#92400E] shadow-[0_1px_2px_rgba(201,106,9,0.2)]'
      : variant === 'secondary'
      ? 'bg-white text-[#111315] border border-[#E5E7EB] hover:bg-[#F6F7F9]'
      : 'bg-transparent text-[#525866] hover:text-[#111315] hover:bg-[#F2F4F7]';

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] font-medium max-w-full whitespace-normal transition-colors duration-150 cursor-pointer disabled:bg-[#F2F4F7] disabled:text-[#525866] disabled:shadow-none disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-offset-2 ${sizeClass} ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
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
  const buttonsRef = React.useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = options.length - 1;
    let nextIndex = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = index === lastIndex ? 0 : index + 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = index === 0 ? lastIndex : index - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = lastIndex;
    }
    if (nextIndex >= 0) {
      event.preventDefault();
      onChange(options[nextIndex].value);
      buttonsRef.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-[12px] border border-[#E5E7EB]/60 ${className}`}
    >
      {options.map((opt, index) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(node) => {
              buttonsRef.current[index] = node;
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`inline-flex min-h-11 items-center px-3.5 rounded-[8px] text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
              active
                ? 'bg-white text-[#111315] shadow-[0_1px_2px_rgba(17,19,21,0.06)]'
                : 'text-[#525866] hover:text-[#111315]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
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
  return (
    <div className="relative inline-flex items-center">
      {icon && (
        <span className="pointer-events-none absolute left-3 text-[#525866]">
          {icon}
        </span>
      )}
      <select
        aria-label={label ?? 'Filter option'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-11 ${icon ? 'pl-8' : 'pl-3'} pr-8 bg-white border border-[#E5E7EB] rounded-[10px] text-[13px] font-medium text-[#111315] appearance-none cursor-pointer hover:bg-[#F9FAFB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]`}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none w-3.5 h-3.5 text-[#525866] absolute right-2.5" />
    </div>
  );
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
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium rounded-lg px-2 py-1 max-w-full break-words ${color}`}>
      {icon}
      <span>{label}</span>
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
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-[#525866]"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-[#DC2626]">
            *
          </span>
        )}
      </label>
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
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[10px] bg-[#ECEEF2] ${className}`}
    />
  );
}

export function LoadingState({
  label = 'Loading…',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-2 py-10 text-[13px] text-[#525866] ${className}`}
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      <span>{label}</span>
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
      className={`flex flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#E5E7EB] bg-[#F9FAFB] px-6 py-10 text-center ${className}`}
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
    <div
      role="alert"
      className={`flex flex-col items-center justify-center gap-2 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-6 py-10 text-center ${className}`}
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
    </div>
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
  const ref = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={ariaLabel ?? title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`kapt-drawer fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none rounded-none border-0 border-l border-[#E5E7EB] bg-white p-0 backdrop:bg-black/35 ${widthClass}`}
    >
      {open && children}
    </dialog>
  );
}
