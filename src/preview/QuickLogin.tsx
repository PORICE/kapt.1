import {DropdownMenu as Menu} from 'radix-ui'
import {BriefcaseBusiness, Building2, Headphones, KeyRound, MapPin, ShieldCheck, Store, UserRoundCog, Users, Wallet} from 'lucide-react'

const roles=[
  ['Super Admin',ShieldCheck,'careLocal=admin','admin/overview'],
  ['Organiser',Building2,'careLocal=organiser','organiser/overview'],
  ['Exhibitor',Store,'careLocal=customer','exhibitor/overview'],
  ['Partner',BriefcaseBusiness,'careLocal=partner','partner/overview'],
  ['Visitor',MapPin,'salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&stand=A14&mode=qr',''],
  ['Sales agent',Wallet,'salesLocal=seller','sales/home'],
  ['Sales lead',Users,'salesLocal=lead','sales/team'],
  ['Customer Care agent',Headphones,'careLocal=agent','care/overview'],
  ['Customer Care manager',UserRoundCog,'careLocal=manager','care/overview'],
] as const

export default function QuickLogin(){
  return <Menu.Root modal={false}>
    <Menu.Trigger className="fixed bottom-4 right-4 z-[1000] inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-lg focus-visible:ring-2 focus-visible:ring-primary">
      <KeyRound size={16}/> Quick login
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Content side="top" align="end" sideOffset={8} collisionPadding={12}
        className="z-[1001] max-h-[var(--radix-dropdown-menu-content-available-height)] w-64 max-w-[90vw] overflow-y-auto rounded-2xl border border-border bg-card p-2 text-foreground shadow-xl">
        <Menu.Label className="px-3 py-2 text-xs font-medium text-muted-foreground">Development · Local test data only</Menu.Label>
        {roles.map(([label,Icon,query,hash])=>
          <Menu.Item key={label} asChild>
            <a className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm outline-none data-[highlighted]:bg-muted"
              href={'/?'+query+(hash?'&quickLogin=1#'+hash:'')}>
              <Icon size={17} aria-hidden/>{label}
            </a>
          </Menu.Item>
        )}
        <Menu.Separator className="my-1 h-px bg-border"/>
        <Menu.Item asChild><a className="flex min-h-11 items-center rounded-xl px-3 text-sm outline-none data-[highlighted]:bg-muted" href="/">Exit preview</a></Menu.Item>
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>
}
