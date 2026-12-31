import { CalendarDays } from 'lucide-react'
import {useAuth} from '../../firebase/authContext'
import {dashboardDesign} from '../rollout'
import type { ReactNode } from 'react'

export const pagePurpose = {
  admin: {
    overview: 'Review commercial activity and operations that need attention.',
    tenant: 'Edit the tenant brand, colours, contact details and asset links.',
    exhibitions: 'Review event publication and organiser partnerships.',
    requests: 'Review staff sign-ins and email each decision to the requester.',
    accounts: 'Check account details and decide verification requests.',
    marketplace: 'Manage service listings and track provider responses.',
    billing: 'Review licence allocations, invoices and payment deadlines.',
    exclusives: 'Manage rental stock, deliveries and returns.',
    commissions: 'Reconcile stand project commissions and outstanding balances.',
    communications: 'Inspect recorded emails and preview their contents.',
    support: 'Prioritise tickets and respond to customers.',
    launch: 'Check payment deadlines and prepare events for closure.',
    audit: 'Trace who changed a record and when.',
  },
  organiser: {
    overview: 'Track exhibitor activation and licence usage.',
    exhibitions: 'Manage events and choose the exhibition to work on.',
    invitations: 'Invite companies individually or by CSV and track activation.',
    licences: 'Order licence batches and review outstanding invoices.',
    analytics: 'Compare stand engagement and visitor activity.',
    branding: 'Preview how your exhibition will look to exhibitors.',
    announcements: 'Share deadlines and updates with your exhibitors.',
  },
  exhibitor: {
    overview: 'Track leads, follow up with visitors and prepare your stand.',
    tasks: 'Track preparation deadlines and mark tasks complete.',
    budget: 'Compare your commitments and expenses with your spending limit.',
    orders: 'Track rentals, service requests, and stand-build orders in one place.',
    exclusives: 'Rent equipment or request quotes for services and experiences.',
    builders: 'Share a brief, compare quotes and track your build.',
    leads: 'Capture leads, manage meeting times, and share your stand QR code.',
    reports: 'Review results and download exhibition reports.',
    team: 'Manage the people working on your stand.',
    documents: 'Track stand drawings, shipping documents and approvals.',
    announcements: 'Read organiser deadlines, venue updates, and announcement history.',
  },
  partner: {
    overview: 'Review new opportunities, open quotations and active projects.',
    enquiries: 'Review requirements and quote for stand construction.',
    quotations: 'Track submitted offers and exhibitor decisions.',
    service_quotes: 'Review service enquiries and send price estimates.',
    projects: 'Track awarded builds and milestone approvals.',
    commissions: 'Review project commissions and payment status.',
    profile: 'Update your company details, service areas and portfolio.',
    announcements: 'Track organiser schedule announcements and venue updates.',
  },
}

type Props = {
  title: string
  purpose: string
  context?: ReactNode
  selection?: string
  children?: ReactNode
  showPurpose?: boolean
  showMeta?: boolean
  stage?: 'before'|'live'|'reporting'|'expired'
}

export function DashboardHeader({title, stage, purpose, context, selection, children, showPurpose = true, showMeta = true}: Props) {
  const {user}=useAuth()
  const firstName=user?.displayName?.trim().split(/\s+/)[0]
  const overview=dashboardDesign==='current' && Object.values(pagePurpose).some(p=>p.overview===purpose)
  const hour=new Date().getHours()
  const greeting=stage==='live'?"You're live":stage==='reporting'?"That's a wrap":stage==='expired'?'Exhibition archive':
    hour<12?'Good morning':hour<18?'Good afternoon':'Good evening'
  const showTopMeta = showMeta && Boolean(selection || context)
  return (
    <div className="flex flex-wrap items-center justify-between gap-4" data-dashboard-header="">
      <div className="min-w-0 flex-[1_1_20rem] space-y-1">
        {showTopMeta && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {selection && (
              <span data-selection="" className="inline-flex max-w-full items-center gap-2 rounded-full bg-card px-3 py-1 text-foreground">
                <CalendarDays size={16} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{selection}</span>
              </span>
            )}
            {context && <span className="min-w-0 [overflow-wrap:anywhere]">{context}</span>}
          </div>
        )}
        <h1 className="font-display text-3xl font-semibold tracking-[-0.025em] text-foreground">{overview && firstName?greeting+', '+firstName:title}</h1>
        {showPurpose && <p data-purpose="" className="text-sm text-muted-foreground">{purpose}</p>}
      </div>
      {children && <div className="flex max-w-full flex-wrap items-center justify-end gap-2 ms-auto" data-header-actions="">{children}</div>}
    </div>
  )
}
