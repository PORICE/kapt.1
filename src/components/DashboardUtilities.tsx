import '../design-system/shortcuts.css'
import {useState} from 'react'
import {Popover} from 'radix-ui'
import {useDashboardNight} from '../design-system/rollout'
import {CircleHelp, UserRound} from 'lucide-react'
import {getTenantProfile} from '../tenant/tenantProfile'
import {ROLE_SWITCHER_OPTIONS} from './RolePicker'

const guides = {
  organiser: [
    ['Exhibitions', 'Create an event or choose the one you manage. Check dates and venue before inviting anyone.'],
    ['Licences', 'Check the available balance and purchase any extra licences you need.'],
    ['Invitations', 'Match each exhibitor to a stand and verify their email before sending access.'],
  ],
  exhibitor: [
    ['Prepare', 'Confirm the stand, review your checklist and set a budget before ordering from Exclusives.'],
    ['Live', 'Test your stand QR code. Capture contacts in Leads and check meeting times in Connect.'],
    ['Results', 'Assign follow-ups in Leads. Open Reports to review performance and download your records.'],
  ],
  partner: [
    ['Profile', 'Check the services and locations on your profile.'],
    ['Enquiries', 'Confirm dates, quantities and availability before sending a quote.'],
  ],
  sales: [
    ['Register a sale', 'Check the exhibition, product and buyer email before recording payment.'],
    ['Activation', 'Verify the sale status and customer access before closing the handover.'],
  ],
  care: [
    ['Triage', 'Check the ticket queue for urgent KAPT access or software issues.'],
    ['Follow through', 'Review the conversation, assign an owner and escalate unresolved issues.'],
  ],
  super_admin: [
    ['Overview', 'Start with pending verifications and support escalations.'],
    ['Access', 'Confirm identities and requested roles before approving access.'],
    ['Oversight', 'Check payment exceptions and review the audit log before making corrections.'],
  ],
  visitor: [
    ['Explore', 'Choose an exhibition and find the stand you want in the directory.'],
    ['Connect', 'Open the stand to share your details or book a meeting when available.'],
  ],
}

export function SupportMenu({openTickets,admin=false,role}:{openTickets?:()=>void;admin?:boolean;role:keyof typeof guides}){
  const [expanded,setExpanded]=useState(false)
  const tenant=getTenantProfile()
  return <Popover.Root onOpenChange={()=>setExpanded(false)}>
    <Popover.Trigger className="ds2-utility" aria-label="Software support"><CircleHelp size={19}/></Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="ds2-destinations" align="end" sideOffset={8} collisionPadding={12} aria-label="Software support">
        <h2>{tenant.name} support</h2>
        <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
          Getting started <span aria-hidden>{expanded?'−':'+'}</span>
        </button>
        {expanded && guides[role].map(([title,body])=>
          <p key={title}><span><strong>{title}</strong><br/>{body}</span></p>
        )}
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
