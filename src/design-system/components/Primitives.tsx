import React from 'react';
import { Check, AlertTriangle, Clock, XCircle, ChevronDown } from 'lucide-react';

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
  padding = 'p-6',
}: {
  children: React.ReactNode;
  className?: string;
  padding?: string;
}) {
  return (
    <div
      className={`bg-white rounded-[20px] border border-[#E5E7EB]/85 shadow-[0_1px_2px_rgba(17,19,21,0.03)] ${padding} ${className}`}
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
    <div className="flex items-start justify-between gap-4 mb-5">
      <div>
        <h3 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#111315]">
          {title}
        </h3>
        {subtitle && (
          <p className="text-[13px] text-[#525866] mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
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
}: {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent';
  size?: 'sm' | 'md';
  onClick?: () => void;
  type?: 'button' | 'submit';
  className?: string;
  disabled?: boolean;
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-9 px-3.5 text-[13px]'
      : 'h-10 px-5 text-[13px]';

  const variantClass =
    variant === 'primary'
      ? 'bg-[#111315] text-white hover:bg-[#26292E] shadow-[0_1px_2px_rgba(17,19,21,0.12)]'
      : variant === 'accent'
      ? 'bg-[#C96A09] text-white hover:bg-[#B45309] shadow-[0_1px_2px_rgba(201,106,9,0.2)]'
      : variant === 'secondary'
      ? 'bg-white text-[#111315] border border-[#E5E7EB] hover:bg-[#F6F7F9]'
      : 'bg-transparent text-[#525866] hover:text-[#111315] hover:bg-[#F2F4F7]';

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-offset-2 ${sizeClass} ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="tablist"
      className="inline-flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-[12px] border border-[#E5E7EB]/60"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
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
        className={`h-9 ${icon ? 'pl-8' : 'pl-3'} pr-8 bg-white border border-[#E5E7EB] rounded-[10px] text-[13px] font-medium text-[#111315] appearance-none cursor-pointer hover:bg-[#F9FAFB] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]`}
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
      color: 'text-[#15803D]',
      icon: <Check className="w-3.5 h-3.5 shrink-0" />,
    },
    warning: {
      color: 'text-[#B45309]',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
    danger: {
      color: 'text-[#DC2626]',
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    },
    info: {
      color: 'text-[#1D4ED8]',
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    },
    neutral: {
      color: 'text-[#525866]',
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
    },
  };

  const { color, icon } = config[tone];

  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap ${color}`}>
      {icon}
      <span>{label}</span>
    </span>
  );
}
