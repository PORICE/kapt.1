export interface ColorToken {
  name: string;
  cssVar: string;
  hex: string;
  allocation: '60% Canvas' | '30% Surface & Ink' | '10% Accent' | 'Semantic & Data';
  usage: string;
  contrastNote: string;
}

export const KAPT_COLOR_TOKENS: ColorToken[] = [
  {
    name: 'App Canvas',
    cssVar: '--kapt-canvas',
    hex: '#F6F7F9',
    allocation: '60% Canvas',
    usage: 'Primary viewport backdrop behind all cards and workspaces.',
    contrastNote: 'Cool neutral (<3% saturation); pairs with #FFFFFF surface cards.',
  },
  {
    name: 'Elevated Surface',
    cssVar: '--kapt-surface',
    hex: '#FFFFFF',
    allocation: '30% Surface & Ink',
    usage: 'Single-elevation dashboard cards, modal sheets, and toolbar controls.',
    contrastNote: '7% luminance delta over canvas; bounded by 1px hairline border.',
  },
  {
    name: 'Control Muted',
    cssVar: '--kapt-surface-muted',
    hex: '#F2F4F7',
    allocation: '30% Surface & Ink',
    usage: 'Segmented control tracks, secondary icon buttons, and table headers.',
    contrastNote: 'Subtle recessed surface for interactive grouping.',
  },
  {
    name: 'Hairline Border',
    cssVar: '--kapt-border',
    hex: '#E5E7EB',
    allocation: '30% Surface & Ink',
    usage: 'Card perimeter strokes, divider lines, and form input outlines.',
    contrastNote: '1px solid stroke replacing heavy drop shadows.',
  },
  {
    name: 'Ink Primary',
    cssVar: '--kapt-ink-primary',
    hex: '#111315',
    allocation: '30% Surface & Ink',
    usage: 'Headings, hero KPI figures, active nav tabs, and primary buttons.',
    contrastNote: '18.62:1 contrast ratio on #FFFFFF (AAA).',
  },
  {
    name: 'Ink Secondary',
    cssVar: '--kapt-ink-secondary',
    hex: '#525866',
    allocation: '30% Surface & Ink',
    usage: 'Body prose, nav link labels, table cells, and category names.',
    contrastNote: '7.1:1 contrast ratio on #FFFFFF (AAA).',
  },
  {
    name: 'Ink Muted',
    cssVar: '--kapt-ink-muted',
    hex: '#5B6270',
    allocation: '30% Surface & Ink',
    usage: 'Axis scales, metadata separators, form labels, and secondary helper captions.',
    contrastNote: '6.1:1 on white and 5.6:1 on #F2F4F7; safe for 12–13px text.',
  },
  {
    name: 'Brand Amber',
    cssVar: '--kapt-amber',
    hex: '#E5851A',
    allocation: '10% Accent',
    usage: 'KAPT brand mark, highlight focal points, and warm insight beams.',
    contrastNote: 'Pair dark text (#111315) on amber or deep #B45309 for white text (5.02:1).',
  },
  {
    name: 'Cobalt Analytic',
    cssVar: '--kapt-cobalt',
    hex: '#2563EB',
    allocation: 'Semantic & Data',
    usage: 'Funnel stage bars, customer activity matrices, and active selections.',
    contrastNote: '5.1:1 contrast ratio on #FFFFFF (AA).',
  },
  {
    name: 'Emerald Growth',
    cssVar: '--kapt-emerald',
    hex: '#16A34A',
    allocation: 'Semantic & Data',
    usage: 'Paid licences, confirmed orders, positive deltas, and peak activity.',
    contrastNote: 'Always paired with explicit label or icon; never color-only.',
  },
  {
    name: 'Rose Engagement',
    cssVar: '--kapt-rose',
    hex: '#DB2777',
    allocation: 'Semantic & Data',
    usage: 'Retention/readiness trendlines, secondary revenue breakdowns.',
    contrastNote: '4.60:1 contrast ratio on #FFFFFF (AA).',
  },
  {
    name: 'Danger Overdue',
    cssVar: '--kapt-danger',
    hex: '#DC2626',
    allocation: 'Semantic & Data',
    usage: 'Overdue licence deadlines, cancelled events, damaged inventory.',
    contrastNote: '4.83:1 contrast ratio on #FFFFFF (AA).',
  },
];

export interface TypographyScaleItem {
  role: string;
  fontFamily: string;
  size: string;
  lineHeight: string;
  weight: string;
  tracking: string;
  sample: string;
  usage: string;
}

export const KAPT_TYPOGRAPHY_SCALE: TypographyScaleItem[] = [
  {
    role: 'Hero KPI Figure',
    fontFamily: 'Plus Jakarta Sans · Tabular',
    size: '36px / 2.25rem',
    lineHeight: '1.1',
    weight: '600 SemiBold',
    tracking: '-0.03em',
    sample: '$550,000',
    usage: 'Primary financial totals, licence counts, and readiness percentages.',
  },
  {
    role: 'Page Title',
    fontFamily: 'Plus Jakarta Sans',
    size: '28px / 1.75rem',
    lineHeight: '1.2',
    weight: '600 SemiBold',
    tracking: '-0.025em',
    sample: 'Exhibition overview',
    usage: 'Top-level workspace headings across Organiser, Exhibitor, Partner, and Admin.',
  },
  {
    role: 'Card Heading',
    fontFamily: 'Plus Jakarta Sans',
    size: '16px / 1rem',
    lineHeight: '1.4',
    weight: '600 SemiBold',
    tracking: '-0.015em',
    sample: 'Exhibitor activation funnel',
    usage: 'Bento surface headers and modal titles.',
  },
  {
    role: 'Body & Table Row',
    fontFamily: 'DM Sans',
    size: '14px / 0.875rem',
    lineHeight: '1.5',
    weight: '400 Regular',
    tracking: '0em',
    sample: 'International Aviation Expo · Nairobi, Kenya',
    usage: 'Primary copy, list rows, form inputs, and navigation links.',
  },
  {
    role: 'Control & Label',
    fontFamily: 'DM Sans',
    size: '13px / 0.8125rem',
    lineHeight: '1.35',
    weight: '500 Medium',
    tracking: '0em',
    sample: 'Request stand quotation',
    usage: 'Button labels, segmented tabs, date range selectors, and column headers.',
  },
  {
    role: 'Tabular Code & IDs',
    fontFamily: 'JetBrains Mono',
    size: '12px / 0.75rem',
    lineHeight: '1.4',
    weight: '500 Medium',
    tracking: '0em',
    sample: 'INV-2026-0418 · $4,000.00',
    usage: 'Invoice numbers, stand dimensions, batch IDs, and aligned financial ledgers.',
  },
];

export const KAPT_RADIUS_SYSTEM = [
  {
    token: 'radius-card',
    value: '20px',
    tailwind: 'rounded-[20px]',
    usage: 'Primary Bento surface cards and modal containers.',
  },
  {
    token: 'radius-panel',
    value: '14px',
    tailwind: 'rounded-[14px]',
    usage: 'Nested inner callout blocks (20px outer - 6px or 24px - 10px spacing math).',
  },
  {
    token: 'radius-control',
    value: '10px',
    tailwind: 'rounded-[10px]',
    usage: 'Buttons, active nav items, date pickers, and text inputs.',
  },
  {
    token: 'radius-bar',
    value: '6px',
    tailwind: 'rounded-[6px]',
    usage: 'Hatched progress bars, chart column caps, and compact icon buttons.',
  },
];

export interface KaptRoleSpec {
  id: 'public' | 'exhibitor' | 'organiser' | 'partner' | 'visitor' | 'admin';
  label: string;
  accountModel: string;
  commercialModel: string;
  primaryNav: string[];
  coreObjective: string;
}

export const KAPT_ROLES: KaptRoleSpec[] = [
  {
    id: 'public',
    label: 'Public Discovery',
    accountModel: 'Open web access',
    commercialModel: 'Discovery & onboarding funnel',
    primaryNav: ['Exhibitions', 'For Organisers', 'For Partners', 'KAPT Exclusives'],
    coreObjective: 'Find an exhibition in one search and enter the guided role onboarding.',
  },
  {
    id: 'exhibitor',
    label: 'Exhibitor Workspace',
    accountModel: 'Event-based (+5 days post-show)',
    commercialModel: '$100 per exhibition (80% KAPT / 20% Organiser)',
    primaryNav: ['Overview', 'Checklist', 'Budget', 'Exclusives', 'Stand builders', 'Service directory', 'Connect', 'Leads', 'Reports', 'Team', 'Documents'],
    coreObjective: 'Manage checklist readiness, $25k budget, rentals, RFQs, appointments, and ROI.',
  },
  {
    id: 'organiser',
    label: 'Organiser Dashboard',
    accountModel: 'Permanent account',
    commercialModel: 'Free workspace · $20/licence share',
    primaryNav: ['Overview', 'Exhibitions', 'Invitations', 'Licences', 'Analytics', 'Branding', 'Announcements'],
    coreObjective: 'Invite exhibitors in bulk, manage batches of 50 licences, and view aggregate engagement.',
  },
  {
    id: 'partner',
    label: 'Partner (Stand Builders)',
    accountModel: 'Permanent verified account',
    commercialModel: '10% commission on confirmed contracts',
    primaryNav: ['Overview', 'Stand briefs', 'Stand quotations', 'Service quote requests', 'Projects', 'Commissions', 'Profile'],
    coreObjective: 'Respond to exhibitor briefs, submit quotations, and reconcile 10% KAPT commissions.',
  },
  {
    id: 'visitor',
    label: 'Visitor Experience',
    accountModel: 'Zero-registration temporary session',
    commercialModel: 'Free frictionless mobile web',
    primaryNav: ['Stand QR Connect', 'Book Appointment'],
    coreObjective: 'Scan QR or book meeting slots in one tap without installing an app.',
  },
  {
    id: 'admin',
    label: 'Super Admin & Exclusives',
    accountModel: 'Internal RBAC staff account',
    commercialModel: 'Direct rental revenue + platform ops',
    primaryNav: ['Overview', 'Exhibitions', 'Accounts', 'Marketplace', 'Licences', 'Exclusives', 'Commissions', 'Emails', 'Support', 'Launch', 'Audit'],
    coreObjective: 'Manage KAPT Exclusives inventory, verify partners/organisers, and reconcile invoices.',
  },
];

