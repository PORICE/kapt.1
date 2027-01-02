import { useStaffInbox, type StaffRole, type InboxOptions } from './StaffInbox'
import { SidebarBadge } from './ui/SidebarBadge'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react'
import { useAuth } from '../firebase/authContext'
import { getTenantProfile } from '../tenant/tenantProfile'
import { localRole, salesRole } from '../localCare'
import { KaptLogo } from '../design-system/components/Primitives'
import { GlassRail } from '../design-system/GlassRail'
import { ChromeGlass } from '../design-system/Glass'
import { Button } from './ui/button'
import {StaffProfile, SupportMenu} from './DashboardUtilities'
import {WorkspacePills} from './WorkspacePills'
import {ComparisonPages} from './ComparisonPages'
import {dashboardDesign} from '../design-system/rollout'
import DotSpotlightBackground from './ui/dot-spotlight-background'
import { RolePicker, switchWorkspace } from './RolePicker'
import { navigateWithUnsavedCheck } from './useUnsavedNavigation'

const Slots = createContext<{ role: StaffRole; rail: HTMLElement | null; bar: HTMLElement | null; compact: boolean }>({
  role: 'sales',
  rail: null,
  bar: null,
  compact: true,
})

// The page owns its allowed destinations and the active selection.
export function StaffNavigation({
  pages,
  current,
  go,
  icon,
  inbox,
  ticketViews,
  shortcuts = pages.slice(0, 5),
}: {
  pages: string[]
  current: string
  go: (name: string) => void
  icon: (name: string) => LucideIcon
  inbox?: InboxOptions
  ticketViews?: string[]
  shortcuts?: string[]
}) {
  const { rail, bar, compact, role } = useContext(Slots)
  const {user} = useAuth()
  const destinations=ticketViews?.length
    ? ['Overview','Tickets',...pages.filter(p=>p!=='Overview'&&!ticketViews.includes(p))]
    : pages
  const {counts, urgent, controls} = useStaffInbox({uid:user?.uid || '',role,pages,current,go,...inbox})
  return (
    <>
      <ComparisonPages items={pages.map(label=>({label,active:current===label,onClick:()=>go(label)}))}/>
      {bar && createPortal(controls, bar)}
      {rail &&
        createPortal(
          <GlassRail
            current={current}
            className="flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto overscroll-contain p-2 [scrollbar-width:thin]"
          >
            {pages.map((name) => {
              const Icon = icon(name)
              return (
                <Button
                  key={name}
                  variant="plain"
                  size="custom"
                  aria-label={name}
                  aria-description={counts[name] ? counts[name] + ' unread' : undefined}
                  title={compact ? name : undefined}
                  aria-current={current === name ? 'page' : undefined}
                  onClick={() => go(name)}
                  className={
                    'relative flex min-h-9 w-full basis-11 items-center gap-2 rounded-full px-3 text-left text-sm ' +
                    (compact ? 'justify-center' : 'justify-start')
                  }
                >
                  <span className="relative inline-flex shrink-0">
                    <Icon size={20} aria-hidden />
                    {compact && <SidebarBadge compact count={counts[name] || 0} urgent={urgent.has(name)} />}
                  </span>
                  {!compact && name}
                  {!compact && <SidebarBadge count={counts[name] || 0} urgent={urgent.has(name)} />}
                </Button>
              )
            })}
          </GlassRail>,
          rail,
        )}
      {bar &&
        createPortal(
          dashboardDesign==='current' ?
          <WorkspacePills counts={ticketViews?{...counts,Tickets:ticketViews.reduce((n,key)=>n+(counts[key]||0),0)}:counts}
          preferred={ticketViews?['Overview','Tickets','Exhibitions','Knowledge base','Team']:shortcuts}
          items={destinations.map(name=>({
            id:name,label:name,active:name==='Tickets'&&ticketViews?ticketViews.includes(current):current===name,
            onClick:()=>go(name==='Tickets'&&ticketViews?(ticketViews.includes('All tickets')?'All tickets':'My tickets'):name)
          }))}/> : <nav
            aria-label="Workspace shortcuts"
            className="workspace-pills relative hidden md:flex overflow-x-auto [scrollbar-width:none]"
          >
            {shortcuts
              .filter((name) => pages.includes(name))
              .map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-label={'Go to ' + name}
                  aria-current={current === name ? 'page' : undefined}
                  onClick={() => go(name)}
                >
                  {name}
                </button>
              ))}
          </nav>,
          bar,
        )}
    </>
  )
}

export function StaffShell({
  role,
  children,
  preview,
  standalone = false,
}: {
  role: 'sales' | 'care'
  children: ReactNode
  preview?: ReactNode
  standalone?: boolean
}) {
  const { authReady, isSuperAdmin, user } = useAuth()
  const tenant = getTenantProfile()
  const [rail, setRail] = useState<HTMLElement | null>(null)
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem('kapt.sidebarCollapsed') !== 'false'
    } catch {
      return true
    }
  })
  const canSwitch = !standalone && (isSuperAdmin || !!localRole || !!salesRole)
  const pick = (value: string) => {
    if (value !== role) navigateWithUnsavedCheck(() => switchWorkspace(value))
  }
  const toggle = compact ? 'Expand sidebar' : 'Collapse sidebar'
  const Toggle = compact ? PanelLeftOpen : PanelLeftClose
  const home = new URL(location.href)
  home.searchParams.delete('salesLocal')
  home.searchParams.delete('careLocal')
  home.hash = 'top'
  return (
    <div
      data-session={authReady ? 'ready' : 'pending'}
      data-page={role}
      data-design={dashboardDesign}
      className={
        'kapt-shell min-h-screen bg-background text-foreground flex flex-col ' +
        (standalone || dashboardDesign==='current' ? '' : compact ? 'dock-compact' : 'dock-expanded')
      }
    >
      {dashboardDesign === 'classic' && <DotSpotlightBackground fixed />}
      {!standalone && dashboardDesign==='classic' && (
        <aside
          ref={setRail}
          className="kapt-dock fixed inset-y-4 left-4 z-40 hidden w-(--dock-width) flex-col rounded-full bg-card py-2 text-foreground md:flex"
        >
          {canSwitch && (
            <div className="rail-head flex px-2" data-glass-host="">
              <ChromeGlass />
              <RolePicker compact={compact} value={role} onChange={pick} />
            </div>
          )}
          <div className="rail-foot order-last flex flex-col px-2">
            <Button
              variant="plain"
              size="custom"
              className="flex min-h-11 items-center justify-center gap-2 rounded-full text-xs"
              aria-label={toggle}
              title={toggle}
              onClick={() => {
                setCompact(!compact)
                try {
                  localStorage.setItem('kapt.sidebarCollapsed', String(!compact))
                } catch {}
              }}
            >
              <Toggle size={18} />
              {!compact && toggle}
            </Button>
          </div>
        </aside>
      )}
      <header className="kapt-topbar z-30 w-full">
        <div
          ref={setBar}
          className="mx-auto flex min-h-16 max-w-[1380px] items-center justify-between gap-2 px-4 sm:px-8 [&>.workspace-pills]:order-1"
        >
          <a href={home.href} title={'Back to ' + tenant.name} aria-label={'Back to ' + tenant.name}>
            <KaptLogo />
          </a>
          {canSwitch && (
            <div className="flex md:hidden">
              <RolePicker value={role} mobile onChange={pick} />
            </div>
          )}
          <div hidden={dashboardDesign==="current"} className={dashboardDesign==="classic"?"order-2 ml-auto hidden shrink-0 items-center gap-2 px-4 text-sm lg:flex":"hidden"}>
            {role === 'care' ? 'Customer Care' : 'Sales Dashboard'}
          </div>
            {!standalone && dashboardDesign==='current' && <>
              <div className="order-2"><SupportMenu role={role}/></div>
              <StaffProfile name={user?.displayName || user?.email || tenant.name} role={role} switchTo={canSwitch?pick:undefined}/>
            </>}
        </div>
      </header>
      <main
        id="kapt-main"
        className="mx-auto w-full max-w-[1380px] space-y-4 px-4 pt-4 pb-[calc(var(--spacing-8)*4)] sm:px-8"
      >
        {preview}
        <Slots.Provider value={{ role, rail, bar, compact }}>{children}</Slots.Provider>
      </main>
    </div>
  )
}
