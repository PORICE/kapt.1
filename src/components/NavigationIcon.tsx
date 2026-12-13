import {
  LayoutDashboard, Store, CalendarDays, Users, FileText, Wallet, ListChecks,
  Hammer, ChartColumn, Mail, Briefcase, Package, Contact, Bell, ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

// Solid counterparts keep interior details legible at 20px, including open-line icons.
const solid = new Map<LucideIcon, string>([
  [LayoutDashboard, 'M2 2h9v11H2z M13 2h9v7h-9z M13 11h9v11h-9z M2 15h9v7H2z'],
  [CalendarDays, 'M5 4h2V2h2v2h6V2h2v2h2q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V7q0-3 3-3 M4 9v2h16V9z M7 13h2v2H7z M11 13h2v2h-2z M15 13h2v2h-2z M7 17h2v2H7z M11 17h2v2h-2z'],
  [Mail, 'M4 3h16q3 0 3 3v12q0 3-3 3H4q-3 0-3-3V6q0-3 3-3 M3 6v2l9 6 9-6V6l-9 6z'],
  [Wallet, 'M2 5q0-3 3-3h15v3H5v1.5h15q2 0 2 2V11h-4a3 3 0 0 0 0 6h4v3q0 2-2 2H5q-3 0-3-3z M18 13h5v2h-5a1 1 0 0 1 0-2'],
  [ChartColumn, 'M2 2h2v18h18v2H2z M6 13h4v5H6z M12 4h4v14h-4z M18 8h4v10h-4z'],
  [Briefcase, 'M4 5h3V2h10v3h3q3 0 3 3v11q0 2-3 2H4q-3 0-3-2V8q0-3 3-3 M9 4v1h6V4z M3 11v2h8v2h2v-2h8v-2z'],
  [Bell, 'M2 18v-2q3-2 3-8a7 7 0 0 1 14 0q0 6 3 8v2z M9 20h6a3 3 0 0 1-6 0'],
  [ListChecks, 'M1 7l2-2 2 2 4-5 2 2-6 7z M1 17l2-2 2 2 4-5 2 2-6 7z M13 3h10v3H13z M13 10h10v3H13z M13 17h10v3H13z'],
  [Package, 'M12 1 22 6.5 12 12 2 6.5z M2 9l9 5v9l-9-5z M22 9l-9 5v9l9-5z'],
  [Hammer, 'M8 2h5q5 0 8 6l2 3-5 5-5-5L4 23l-3-3L12 9q0-4-4-7'],
  [Store, 'M6 2h12l5 7q-1 4-5 2-3 2-6 0-3 2-6 0-4 2-5-2z M3 13h18v9h-6v-6H9v6H3z'],
  [Contact, 'M3 4h4V1h2v3h6V1h2v3h4v19H3z M9 11a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M7 21v-2q0-3 5-3t5 3v2z'],
  [Users, 'M4 7a5 5 0 1 0 10 0 5 5 0 1 0-10 0 M1 22v-3q0-5 8-5t8 5v3z M16 3a4 4 0 0 1 0 8q2-4 0-8 M17 14q6 0 6 5v3h-4v-3q0-3-2-5'],
  [FileText, 'M3 1h12l6 6v16H3z M14 3v6h5z M7 12h10v2H7z M7 16h10v2H7z'],
  [ShieldCheck, 'M12 1q4 3 9 4v8q0 6-9 10-9-4-9-10V5q5-1 9-4 M6 12l5 5 7-8-2-2-5 6-3-3z'],
])

export function NavigationIcon({icon: Icon, active}: {icon: LucideIcon; active?: boolean}) {
  const path = active && solid.get(Icon)
  return path ? (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path fillRule="evenodd" d={path} />
    </svg>
  ) : <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
}
