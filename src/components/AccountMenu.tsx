import {dashboardDesign, useDashboardNight} from '../design-system/rollout'
import { Button as UiButton } from '@/components/ui/button'
import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuItem, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu'
import React from 'react';
import { getTenantProfile } from '../tenant/tenantProfile';
import {
  BookOpen,
  ChevronDown,
  Database,
  LayoutDashboard,
  LogOut,
  Check,
  FlaskConical,
} from 'lucide-react';

interface AccountMenuProps {
  compact?: boolean;
  dashboard?: boolean;
  onReviewTerms?: () => void;
  name: string;
  email?: string;
  photoUrl?: string;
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
  compact, dashboard, onReviewTerms,
  name,
  email,
  photoUrl,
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
  onOpenDashboard,
  onOpenDesignSystem,
  onSignOut,
}: AccountMenuProps) {
  const [more, setMore] = React.useState(false)
  const [night, setNight] = useDashboardNight(!!dashboard)
  const item = 'min-h-11 cursor-pointer gap-2 rounded-lg px-4 text-sm focus:bg-secondary focus:text-foreground'
  return (
    <DropdownMenu onOpenChange={open => { if (!open) setMore(false) }}>
      <DropdownMenuTrigger asChild>
        <UiButton variant="plain" size="custom" type="button" aria-label={`Account menu for ${name || email || 'your account'}`}
          className={`relative flex min-h-11 items-center gap-2 rounded-full border border-border bg-card hover:bg-secondary focus-visible:ring-2 ${compact ? "w-11 justify-center" : "pl-1 pr-2"}`}>
          <Avatar className="size-8">
            {photoUrl && <AvatarImage src={photoUrl} alt="" referrerPolicy="no-referrer" />}
            <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">{initials(name, email)}</AvatarFallback>
            <AvatarBadge aria-hidden="true" className="ring-card" style={{ backgroundColor: '#22c55e' }} />
          </Avatar>
          {onReviewTerms && <span aria-hidden className="absolute right-0 top-0 size-2.5 rounded-full bg-orange ring-2 ring-card" />}
          {!compact && <span className="hidden max-w-[120px] truncate text-xs font-medium sm:block">{name || email}</span>}
          {!compact && <ChevronDown aria-hidden size={16} />}
        </UiButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Account" align="end" sideOffset={8}
        className="max-h-[min(80dvh,var(--radix-dropdown-menu-content-available-height))] w-[min(92vw,288px)] overflow-y-auto rounded-2xl border border-border p-2 shadow-xl">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-3 px-4 py-2 [overflow-wrap:anywhere]">
            <Avatar size="lg">
              {photoUrl && <AvatarImage src={photoUrl} alt="" referrerPolicy="no-referrer" />}
              <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">{initials(name, email)}</AvatarFallback>
              <AvatarBadge aria-hidden="true" className="ring-card" style={{ backgroundColor: '#22c55e' }} />
            </Avatar>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-foreground">{name || `${getTenantProfile().name} account`}</p>
              {email && <p className="text-xs font-normal text-muted-foreground">{email}</p>}
              <p className="text-xs font-normal text-muted-foreground">{roleLabel}{organisationName && ' · ' + organisationName}</p>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className={item} onSelect={onOpenDashboard}><LayoutDashboard />My dashboard</DropdownMenuItem>
        {dashboard && dashboardDesign === 'current' &&
          <DropdownMenuCheckboxItem className="min-h-11" checked={night} onCheckedChange={setNight}>Night mode</DropdownMenuCheckboxItem>}
        {onReviewTerms && <DropdownMenuItem className={item} onSelect={onReviewTerms}><BookOpen />Review terms & privacy</DropdownMenuItem>}
        <DropdownMenuItem className={item} aria-expanded={more} onSelect={event => {
          event.preventDefault()
          setMore(value => !value)
        }}>
          <ChevronDown />{more ? 'Show less' : 'More'}
        </DropdownMenuItem>
        {more && <>
          <DropdownMenuItem className={item} onSelect={onOpenDesignSystem}><BookOpen />Design system reference</DropdownMenuItem>
          {isSuperAdmin && <>
            <DropdownMenuSeparator />
            {(!dashboard || dashboardDesign==='current') && <DropdownMenuGroup className={dashboard?'':'md:hidden'}>
              <DropdownMenuLabel>Switch role view</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={demoRoleValue} onValueChange={onRoleChange}>
                {roleOptions.map(opt => <DropdownMenuRadioItem key={opt.id} value={opt.id} className="min-h-11">{opt.label}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>}
            <DropdownMenuCheckboxItem className="min-h-11" checked={demoMode} onCheckedChange={onToggleDemoMode}>
              <FlaskConical />Demo mode
            </DropdownMenuCheckboxItem>
            {demoMode && <>
              <DropdownMenuItem className={item} disabled={seeding} onSelect={event => { event.preventDefault(); onSeedDemo() }}>
                {seedDone ? <Check /> : <Database />}{seedDone ? 'Demo data seeded' : seeding ? 'Seeding demo data…' : 'Seed demo data'}
              </DropdownMenuItem>
              <p className="px-4 pb-2 text-xs text-muted-foreground">Demo mode shows sample records. It never affects production data.</p>
            </>}
          </>}
        </>}
        <DropdownMenuSeparator />
        <DropdownMenuItem className={item} onSelect={onSignOut}><LogOut />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
