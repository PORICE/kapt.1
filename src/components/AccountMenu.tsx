import React from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  Database,
  LayoutDashboard,
  LogOut,
  Check,
  FlaskConical,
} from 'lucide-react';

interface AccountMenuProps {
  name: string;
  email?: string;
  organisationName?: string;
  roleLabel: string;
  isSuperAdmin: boolean;
  demoMode: boolean;
  onToggleDemoMode: () => void;
  roleOptions: { id: string; label: string }[];
  demoRoleValue: string;
  onRoleChange: (value: string) => void;
  onSeedDemo: () => void;
  seeding: boolean;
  seedDone: boolean;
  onOpenCalendar: () => void;
  onOpenDashboard: () => void;
  onOpenDesignSystem: () => void;
  onSignOut: () => void;
}

function initials(name: string, email?: string): string {
  const source = name.trim() || email?.split('@')[0] || 'K';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AccountMenu({
  name,
  email,
  organisationName,
  roleLabel,
  isSuperAdmin,
  demoMode,
  onToggleDemoMode,
  roleOptions,
  demoRoleValue,
  onRoleChange,
  onSeedDemo,
  seeding,
  seedDone,
  onOpenCalendar,
  onOpenDashboard,
  onOpenDesignSystem,
  onSignOut,
}: AccountMenuProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handlePointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        containerRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey);
    window.setTimeout(() => {
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    }, 20);
    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const itemClass =
    'flex min-h-11 w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-[#111315] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-inset cursor-pointer';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name || email || 'your account'}`}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white pl-1 pr-2.5 text-left transition-colors hover:bg-[#F6F7F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-offset-2 cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#111315] text-[12px] font-semibold text-white"
        >
          {initials(name, email)}
        </span>
        <span className="hidden max-w-[120px] truncate text-[12px] font-medium text-[#111315] sm:block">
          {name || email}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#525866] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-full z-50 mt-2 w-[min(92vw,320px)] overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white p-2 shadow-[0_16px_40px_rgba(17,19,21,0.16)]"
        >
          <div className="border-b border-[#F2F4F7] px-3 pb-3 pt-2">
            <p className="break-words text-[14px] font-semibold text-[#111315]">
              {name || 'KAPT account'}
            </p>
            {email && (
              <p className="break-words text-[13px] text-[#525866]">{email}</p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full bg-[#F2F4F7] px-2 py-0.5 text-[12px] font-medium text-[#525866]">
                {roleLabel}
              </span>
              {organisationName && (
                <span className="truncate text-[12px] text-[#525866]">
                  {organisationName}
                </span>
              )}
            </div>
          </div>

          <div className="py-1.5">
            <button role="menuitem" type="button" className={itemClass} onClick={() => { setOpen(false); onOpenCalendar(); }}>
              <CalendarDays className="h-4 w-4 text-[#525866]" aria-hidden="true" />
              Exhibition calendar
            </button>
            <button role="menuitem" type="button" className={itemClass} onClick={() => { setOpen(false); onOpenDashboard(); }}>
              <LayoutDashboard className="h-4 w-4 text-[#525866]" aria-hidden="true" />
              My dashboard
            </button>
            <button role="menuitem" type="button" className={itemClass} onClick={() => { setOpen(false); onOpenDesignSystem(); }}>
              <BookOpen className="h-4 w-4 text-[#525866]" aria-hidden="true" />
              Design system reference
            </button>
          </div>

          {isSuperAdmin && (
            <div className="border-t border-[#F2F4F7] px-1 pb-1 pt-2">
              {/* On narrow screens the role switcher lives here instead of
                  crowding the header; on desktop it stays in the top bar. */}
              <div className="md:hidden mb-1.5 px-1">
                <label
                  htmlFor="account-mobile-role"
                  className="mb-1 block text-[12px] font-medium uppercase tracking-wide text-[#525866]"
                >
                  Switch role view
                </label>
                <select
                  id="account-mobile-role"
                  value={demoRoleValue}
                  onChange={(event) => onRoleChange(event.target.value)}
                  className="min-h-11 w-full rounded-[8px] border border-[#E5E7EB] bg-white px-2 text-[13px] font-medium text-[#111315] focus:outline-none focus:ring-2 focus:ring-[#111315]"
                >
                  {roleOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                role="menuitemcheckbox"
                type="button"
                aria-checked={demoMode}
                onClick={onToggleDemoMode}
                className={`${itemClass} justify-between`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <FlaskConical className="h-4 w-4 text-[#525866]" aria-hidden="true" />
                  Demo mode
                </span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    demoMode ? 'bg-[#111315]' : 'bg-[#D5D9E0]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      demoMode ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              {demoMode && (
                <div className="mx-1 mb-1 mt-1.5 rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={onSeedDemo}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[8px] border border-[#E5E7EB] bg-white text-[12px] font-medium text-[#111315] hover:bg-[#F6F7F9] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
                  >
                    {seedDone ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                        Demo data seeded
                      </>
                    ) : (
                      <>
                        <Database className="h-3.5 w-3.5" aria-hidden="true" />
                        {seeding ? 'Seeding demo data…' : 'Seed demo data'}
                      </>
                    )}
                  </button>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#525866]">
                    Demo mode shows sample records. It never affects production data.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-[#F2F4F7] pt-1.5">
            <button role="menuitem" type="button" className={itemClass} onClick={() => { setOpen(false); onSignOut(); }}>
              <LogOut className="h-4 w-4 text-[#525866]" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

