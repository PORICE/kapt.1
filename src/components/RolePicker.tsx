import type { DemoRole } from '../firebase/authContext'
import { DropdownMenu as RoleMenu } from 'radix-ui'
import { useMotionPreference } from './motion/useMotionPreference'
import { Check as RoleCheck, ChevronsUpDown, UserRoundCog } from 'lucide-react'
import { localCareEnabled } from '../localCare'

export function switchWorkspace(value: string) {
  const url = new URL(location.href)
  url.searchParams.delete('salesLocal')
  url.searchParams.delete('careLocal')
  if (value === 'sales' || value === 'care') {
    if (localCareEnabled)
      url.searchParams.set(
        value === 'sales' ? 'salesLocal' : 'careLocal',
        value === 'sales' ? 'seller' : 'agent',
      )
    url.hash = value === 'sales' ? 'sales/home' : 'care/overview'
  } else url.hash = 'switch/' + value
  // Reload when changing Firebase projects so the new page gets the right auth context.
  location.assign(url.href)
}

export const ROLE_SWITCHER_OPTIONS: { id: DemoRole | 'design-system' | 'sales' | 'care'; label: string }[] = [
  { id: 'super_admin', label: 'Super Admin' },
  { id: 'organiser', label: 'Organiser demo' },
  { id: 'exhibitor', label: 'Exhibitor demo' },
  { id: 'partner', label: 'Partner demo' },
  { id: 'sales', label: 'Sales Dashboard' },
  { id: 'care', label: 'Customer Care' },
  { id: 'visitor', label: 'Visitor' },
  { id: 'default', label: 'My account' },
  { id: 'design-system', label: 'Design system reference' },
]

export function RolePicker({
  value,
  onChange,
  compact = false,
  mobile = false,
}: {
  value: string
  onChange: (value: string) => void
  compact?: boolean
  mobile?: boolean
}) {
  const reduced = useMotionPreference()
  const label = ROLE_SWITCHER_OPTIONS.find((option) => option.id === value)?.label
  const control = compact ? (
    <UserRoundCog size={20} aria-hidden />
  ) : (
    <>
      <UserRoundCog size={20} aria-hidden />
      <span className="truncate">{label}</span>
      <ChevronsUpDown size={16} aria-hidden />
    </>
  )
  // Native dialog drawers live above body portals. Keep their OS picker accessible.
  if (mobile || reduced)
    return (
      <label className="kapt-role" title={label}>
        {control}
        <select
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label="Switch role view"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {ROLE_SWITCHER_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    )
  // Paint the choices immediately, independently of the glass renderer.
  return (
    <RoleMenu.Root>
      <RoleMenu.Trigger asChild>
        <button type="button" className="kapt-role" aria-label="Switch role view" title={label}>
          {control}
        </button>
      </RoleMenu.Trigger>
      <RoleMenu.Portal>
        <RoleMenu.Content
          aria-label="Role views"
          side="right"
          align="start"
          sideOffset={12}
          collisionPadding={12}
          className="kapt-role-list"
        >
          <RoleMenu.RadioGroup value={value} onValueChange={onChange}>
            {ROLE_SWITCHER_OPTIONS.map((option) => (
              <RoleMenu.RadioItem key={option.id} value={option.id}>
                {option.label}
                <RoleMenu.ItemIndicator>
                  <RoleCheck size={16} aria-hidden />
                </RoleMenu.ItemIndicator>
              </RoleMenu.RadioItem>
            ))}
          </RoleMenu.RadioGroup>
        </RoleMenu.Content>
      </RoleMenu.Portal>
    </RoleMenu.Root>
  )
}
