import {Popover} from 'radix-ui'
import {useDashboardNight} from '../design-system/rollout'
import {CircleHelp, UserRound} from 'lucide-react'
import {getTenantProfile} from '../tenant/tenantProfile'
import {ROLE_SWITCHER_OPTIONS} from './RolePicker'

export function SupportMenu({openTickets,admin=false}:{openTickets?:()=>void;admin?:boolean}){
  const tenant=getTenantProfile()
  return <Popover.Root>
    <Popover.Trigger className="ds2-utility" aria-label="Software support"><CircleHelp size={19}/></Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="ds2-destinations" align="end" sideOffset={8} collisionPadding={12} aria-label="Software support">
        <h2>{tenant.name} support</h2>
        <p>For sign-in, account or software issues, include the page and what went wrong. Leave out passwords and payment details.</p>
        {openTickets && <Popover.Close onClick={openTickets}>{admin?'Open support queue':'My support requests'}</Popover.Close>}
        <a href={'mailto:'+tenant.supportEmail}>Email {tenant.supportEmail}</a>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
}

export function StaffProfile({name,role,switchTo}:{name:string;role:string;switchTo?:(id:string)=>void}){
  const [night,setNight] = useDashboardNight()
  return <Popover.Root>
    <Popover.Trigger className="ds2-utility order-4" aria-label={'Profile for '+name}><UserRound size={19}/></Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="ds2-destinations" align="end" sideOffset={8} collisionPadding={12} aria-label="Staff profile">
        <h2>{name}</h2><p>{role==='care'?'Customer Care':'Sales'}</p>
        <button type="button" aria-pressed={night} onClick={()=>setNight(!night)}>Night mode · {night?'On':'Off'}</button>
        {switchTo && <><h2>Switch role view</h2>
          {ROLE_SWITCHER_OPTIONS.map(option=><Popover.Close key={option.id} onClick={()=>switchTo(option.id)}>{option.label}</Popover.Close>)}
        </>}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
}
