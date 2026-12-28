# Design System 2 implementation plan

**Approved and in progress** · All 133 decisions in the [review gallery](http://localhost:3000/design-system-2#review), including liquid hearts on Exclusives cards and profiles. This file records owner approval independently of personal browser notes. See the evidence log for implementation and verification status.

## Local rollout in progress

[Desktop comparison](http://localhost:3000/rollout.html?width=1440) · [Landscape tablet](http://localhost:3000/rollout.html?width=1024) · [Portrait tablet](http://localhost:3000/rollout.html?width=768). Use the role selector, then open the same destination in each frame. Both panes use the same local emulator records. Changes to data in either pane affect both. Before uses the original presentation.

### Local milestones

The current layout supersedes the earlier rail pilot. Desktop and tablet use top shortcuts and More. The comparison opens on Exhibitor. Select another role in the toolbar. Use the same comparison tab to avoid competing sign-ins.

- [x] Shared the Overview grid with the gallery. At 1440 the Exhibitor board measured four 319 × 317 cards across, a 638px tall stack and a 643px wide week. At 1024 and 768 the columns measured 454px and 334px respectively, with 288px rows and a 580px stack.
- [x] Verified the board rendered for Super Admin, Organiser, Exhibitor, Partner, Sales agent, Sales lead, Care agent and Care manager. Header and main width checks passed at all three sizes. The separate Sales administration overview and service-only partner variants still need populated checks.
- [x] Added per-pane loading feedback and direct links. Local staff comparisons now initialise emulator auth before waiting for seed readiness and share one per-role browser tab session. Rechecked both Super Admin panes after the earlier sign-in conflict. A separate login can still replace a staff session.

These checks describe the local build. The per-decision list below requires every applicable screen to pass.

- [x] Added live Classic and Current panes with a shared role and viewport picker. Use one comparison tab and switch widths there. Restart preview restores the local session if another tab displaces it.
- [x] Measured main and header overflow on eight dashboard landing views at 1440, 1024 and 768 pixels. No horizontal overflow observed in these checks.
- [x] Opened the 13 Super Admin destinations at each width. Checked headings and main width. Searched for Audit in More on tablet and confirmed the active shortcut stayed visible.
- [x] Checked Super Admin role options, Escape dismissal and software support. Switched on Night mode, reloaded, verified the checked preference and restored light mode with Space.
- [x] Saved the Essential package from its card, checked Saved and the detail heart, cleared with Space, then confirmed Saved was empty.
- [x] Checked initial welcome, exhibitor, organiser, partner and visitor stand layouts at the three widths without submitting details.
- [ ] Verify populated records, including lead moves and assignment. Local Exhibitor Leads & QR displayed the Connect meetings and availability error. Service and rental listing data was absent.
- [ ] Finish individual page comparisons, remaining motion examples, theme contrast, keyboard and reduced-motion checks, visitor phone details, performance measurements and safe removal of superseded styles. Browser captures returned blank frames intermittently. Use the live panes for comparison.

### Navigation baseline

The following are source inventories, not claims of runtime coverage. For each dashboard append the listed page id to the prefix. Capture the heading, active destination, actions, empty states and permission differences before signing off each route.

| Owner | Prefix | Pages |
|---|---|---|
| Super Admin | #admin/ | overview, tenant, exhibitions, accounts, requests, marketplace, billing, exclusives, commissions, communications, support, launch, audit |
| Organiser | #organiser/ | overview, exhibitions, invitations, licences, analytics, branding, announcements |
| Exhibitor | #exhibitor/ | overview, tasks, budget, orders, exclusives, builders, leads, reports, team, documents, announcements |
| Partner | #partner/ | overview, enquiries, quotations, service_quotes, projects, commissions, announcements, profile |
| Sales agent | #sales/ | home, clients, register, earnings, profile |
| Sales lead | #sales/ | team |
| Sales administration | #sales/ | sales-overview, sales-agents, exhibitions-and-maps, sales-teams, direct-exhibitors, exhibition-assignments, transactions, cash-reconciliation, commissions, payout-requests, sales-targets, sales-leaderboard, discounts-and-promotions, sales-reports, sales-settings |
| Care agent | #care/ | overview, my-tickets, live-inbox, ticket-queue, priority, pending, escalations, resolved, exhibitions, knowledge-base, saved-replies, team, performance, notifications, settings |
| Care manager | #care/ | Agent set excluding ticket-queue, plus all-tickets, live-queue, satisfaction, incidents |
| Care administration | #care/ | overview, team, all-tickets, live-queue, departments, escalations, shifts, performance, satisfaction, knowledge-base, saved-replies, incidents, automation, settings, activity-logs, notifications |
| Customer | #care/ | my-tickets, new-request, knowledge-base, notifications |
| Public and entry | / | Discovery, public calendar, stand by ws query, /onboarding with setup or invite, consent, staff access, #sales/activate with token. Keep private links out of evidence. |

## Delivery order

Each row depends on the shared components it uses. Release one screen at a time behind a reversible presentation switch. Keep existing URLs, access checks, data, calculations and actions. Never import preview records or simulated requests into live flows.

| Order | Work | Acceptance check |
|---|---|---|
| 01 | Inventory routes from App.tsx, Launch.tsx and role navigation. Capture baseline screenshots and action lists with local fixtures. | Each route has an owner, direct link, permitted roles and desktop and tablet baseline. Record existing failures separately. |
| 02 | Extract scoped variables from preview/design-system-2.css into the shared theme. Load Urbanist, define data typography, light and night palettes, spacing, radii and focus. | Compare with Foundations. Opaque work cards, soft inputs and legible figures. Support both approved action variants. Use charcoal by default and blue for existing blue primary actions. |
| 03 | Build the shared shell with AccountMenu, RolePicker and NotificationCenter. Preserve direct sidebar access and add the responsive shortcut capsule. | Long menus fit via anchored More, active destination stays visible. Support, inbox and profile open below triggers. Check Escape, focus return, unread counts and permitted roles. |
| 04 | Port Forms, Tables and Feedback into components/ui, FilterToolbar, RecordList and Skeletons. Integrate Motion examples with each relevant control. | Verify invalid input, drafts, retry, loading, empty, denied, pagination and CSV scope. Test rapid reversal and reduced motion. Keep destructive safeguards. |
| 05 | Build Overview, Directory, Schedule and Insights layouts with real data adapters. | Totals match source records. Charts retain accessible values and date filters. Empty lists never show sample records. |
| 06 | Super Admin pilot in SuperAdminPage. Cover operations, approvals, access requests, finance, exports and configuration. | Test the longest navigation, role gates, table actions and audit history with isolated accounts. |
| 07 | Organiser workspace and OrganiserOperationsPanel. Cover event setup, invitations, partners, billing and analytics. | Switch events, resume a draft and confirm filters, counts and permissions stay scoped. |
| 08 | Exhibitor workspace, preparation, budget, team, documents, meetings, reports and announcements. Then Leads and Exclusives. | Compare financial states. Verify lead assignment, drag and keyboard moves, reload and failed-save recovery. Check galleries, package totals, favourites, bag and enquiry separation. Document missing storage contracts before enabling new writes. |
| 09 | PartnerDashboardPanel and partner routes. | Check permitted enquiries, service and fulfilment actions for each partner type. |
| 10 | Sales agent and lead, then Customer Care agent and manager. Reuse shell and inbox. | Verify staff gates, assignment scope, unread history and management restrictions independently for each role. |
| 11 | Onboarding, consent, sign-in, visitor details, public calendar and remaining public routes. | Verify validation, private draft recovery, deep links and return paths. Test visitor details on phones. Dashboards target desktop and tablet only. |
| 12 | Compare route inventory with delivery evidence. Remove obsolete styling only after checking remaining consumers. | No missing links or controls. Test fallback to previous appearance without changing data. Schedule deployment separately. |

## Tracking rules

After each implementation update its checkbox and append the route, before and after captures, test result and commit to the evidence log. Mark partial coverage explicitly. A checkbox means the change passed on every applicable screen. Approval alone never checks a box.

Use localhost:3000 with isolated data. Compare 1440×900, 1024×768 and 768×1024, plus 390×844 for visitor details. Check light and dark, keyboard order, focus, contrast, reduced motion, overflow, loading and error recovery. Compare cold and warm transitions with the baseline. Run type checks, build, node tests/ui-standards.mjs and browser checks. Record backend effects separately from visible UI. No real messages, approvals, purchases or publishing during tests.

## Approved implementation checklist

### [Foundations](http://localhost:3000/design-system-2#foundations)

- [ ] DS2-001 · Solid work cards
- [ ] DS2-002 · Night palette
- [ ] DS2-003 · Blue action
- [ ] DS2-004 · Charcoal action
- [ ] DS2-005 · Data typography
- [ ] DS2-006 · Status colours
- [ ] DS2-007 · Spacing
- [ ] DS2-008 · Corners
- [ ] DS2-009 · Shadow
- [ ] DS2-010 · Outline icons
- [ ] DS2-011 · Buttons
- [ ] DS2-012 · Keyboard focus
- [ ] DS2-013 · Navigation
- [ ] DS2-014 · Brand treatment
- [ ] DS2-015 · Sunshine
- [ ] DS2-016 · Charcoal
- [ ] DS2-017 · Primary text
- [ ] DS2-018 · Secondary text
- [ ] DS2-019 · Cool mist
- [ ] DS2-020 · Warm light
- [ ] DS2-021 · Ivory
- [ ] DS2-022 · Canvas base
- [ ] DS2-023 · Outer backdrop
- [ ] DS2-024 · White
- [ ] DS2-025 · Confirmed
- [ ] DS2-026 · Pending
- [ ] DS2-027 · Panel fill
- [ ] DS2-028 · Canvas gradient
- [ ] DS2-029 · Typeface
- [ ] DS2-030 · Page heading
- [ ] DS2-031 · Metric
- [ ] DS2-032 · Card number
- [ ] DS2-033 · Card title
- [ ] DS2-034 · Body
- [ ] DS2-035 · Caption

### [Forms](http://localhost:3000/design-system-2#forms)

- [ ] DS2-036 · Contact fields
- [ ] DS2-037 · Company lookup
- [ ] DS2-038 · Hall selector
- [ ] DS2-039 · Event date
- [ ] DS2-040 · Currency entry
- [ ] DS2-041 · Invitation type
- [ ] DS2-042 · Reminder checkbox
- [ ] DS2-043 · File picker
- [ ] DS2-044 · Invitation notes
- [ ] DS2-045 · Inline validation
- [ ] DS2-046 · Draft recovery
- [ ] DS2-047 · Review step

### [Tables](http://localhost:3000/design-system-2#tables)

- [ ] DS2-048 · Invitation records
- [ ] DS2-049 · Record search
- [ ] DS2-050 · Status filtering
- [ ] DS2-051 · Sortable headers
- [ ] DS2-052 · Column visibility
- [ ] DS2-053 · Page selection
- [ ] DS2-054 · Bulk export
- [ ] DS2-055 · Record detail
- [ ] DS2-056 · Pagination
- [ ] DS2-057 · No matching records

### [Feedback](http://localhost:3000/design-system-2#feedback)

- [ ] DS2-058 · Loading placeholder
- [ ] DS2-059 · First use
- [ ] DS2-060 · Offline view
- [ ] DS2-061 · Partial failure
- [ ] DS2-062 · Error recovery
- [ ] DS2-063 · Access denied
- [ ] DS2-064 · Unsaved changes
- [ ] DS2-065 · Success toast
- [ ] DS2-066 · Remove confirmation
- [ ] DS2-067 · Undo removal

### [Exclusives](http://localhost:3000/design-system-2#exclusives)

- [ ] DS2-068 · Package cards
- [ ] DS2-069 · Product cards
- [ ] DS2-070 · Collection shelves
- [ ] DS2-071 · Saved listings
- [ ] DS2-072 · Product gallery
- [ ] DS2-073 · Package contents
- [ ] DS2-074 · Rental detail
- [ ] DS2-075 · Service profile
- [ ] DS2-076 · Experience profile
- [ ] DS2-077 · Preview bag

### [Leads](http://localhost:3000/design-system-2#leads)

- [ ] DS2-078 · Lead management dialog
- [ ] DS2-079 · Lead rating
- [ ] DS2-080 · Lead priority
- [ ] DS2-081 · Lead value
- [ ] DS2-082 · Sales team picker
- [ ] DS2-083 · Follow-up planning
- [ ] DS2-084 · Kanban columns
- [ ] DS2-085 · Lead cards
- [ ] DS2-086 · Kanban drag tilt
- [ ] DS2-087 · Drag between ratings
- [ ] DS2-088 · Lead filters
- [ ] DS2-089 · Lead capture

### [Motion](http://localhost:3000/design-system-2#motion)

- [ ] DS2-090 · Toggle squash
- [ ] DS2-091 · Hold to delete
- [ ] DS2-092 · Gliding tab
- [ ] DS2-093 · Menu from the button
- [ ] DS2-094 · Skeleton handoff
- [ ] DS2-095 · Button to progress
- [ ] DS2-096 · Search unroll
- [ ] DS2-097 · Drag tilt
- [ ] DS2-098 · Elastic pull
- [ ] DS2-099 · Liquid heart

### [Overview](http://localhost:3000/design-system-2#overview)

- [ ] DS2-100 · Dashboard layout
- [ ] DS2-101 · Visual hierarchy
- [ ] DS2-102 · Segmented summary
- [ ] DS2-103 · Summary counters
- [ ] DS2-104 · Profile
- [ ] DS2-105 · Weekly chart
- [ ] DS2-106 · Timer
- [ ] DS2-107 · Preparation
- [ ] DS2-108 · Task stack
- [ ] DS2-109 · Accordion
- [ ] DS2-110 · Weekly agenda

### [Navigation](http://localhost:3000/design-system-2#navigation)

- [ ] DS2-111 · Overflow menu
- [ ] DS2-112 · Active page
- [ ] DS2-113 · Page finder
- [ ] DS2-114 · Menu groups
- [ ] DS2-115 · Tablet navigation
- [ ] DS2-116 · Support shortcut
- [ ] DS2-117 · Notification bell
- [ ] DS2-118 · Inbox states
- [ ] DS2-119 · Profile menu
- [ ] DS2-120 · Role switcher

### [Directory](http://localhost:3000/design-system-2#directory)

- [ ] DS2-121 · Filter pills
- [ ] DS2-122 · Search
- [ ] DS2-123 · People table
- [ ] DS2-124 · Selected row
- [ ] DS2-125 · Status badges

### [Schedule](http://localhost:3000/design-system-2#schedule)

- [ ] DS2-126 · Team selector
- [ ] DS2-127 · Document chips
- [ ] DS2-128 · Month view
- [ ] DS2-129 · Profile details

### [Insights](http://localhost:3000/design-system-2#insights)

- [ ] DS2-130 · Location map
- [ ] DS2-131 · Trend comparison
- [ ] DS2-132 · Allocation gauge
- [ ] DS2-133 · Activity list

## Evidence log

22 · Adjusted portrait snapshot wrapping, kept support compact and added a personalised overview greeting. TypeScript, Vite build, UI standards and whitespace checks passed. Vite still warns about large chunks. Local working tree only.

21 · Replaced generic shortcuts on the Exhibitor board with live preparation progress, open and completed tasks, dates and the existing guarded task handler. Checked the empty list and opening and closing Exhibitor details. No task writes tested.

20 · Care agent and manager use current filtered tickets for the shared board and retain the live queue, presence and route-specific actions.

19 · Added Sales agent, team lead and sales administration boards. Kept team performance scoped to the supplied agent list and retained sales filters.

18 · Partner board maps to quotations, briefs and project stages. Existing service-only gates stay intact.

17 · Exhibitor puts Leads in the activity slot and upcoming tasks on the week. Details retains budget, milestones and alerts.

16 · Organiser uses invitation activity, licence counts and exhibition dates. Details retains compliance actions and analytics.

15 · Super Admin uses account activity and the exhibition calendar. The original operations, commercial charts and notices are under Super Admin details.

14 · Built the shared Overview with the reference board, snapshot, photo or initials, seven-day activity, session timer, stacked panel, expandable sections and week view. Reused the preview CSS and extracted its timer. Real sessions start at zero.

13 · Removed desktop and tablet rails from Current. Kept the classic comparison, transferred unread counts to shortcut labels and More, and retained staff role switching in Profile.

12a · Adjusted the night palette for yellow unread counts and white utility hover states. Super Admin retained the dark scheme after refresh and returned to light via keyboard. TypeScript, Vite build and UI standards passed. The build reported a chunk-size warning. Local working tree only.

12 · Added the graphite night palette and a browser-local Night mode preference in account and staff profiles. The classic pane stays independent.

08b · Local inventory exposed the previous contradictory empty message above rental packages. Counted visible packages when deciding the empty state, included package titles in search and connected the same favourite control to each package and its customisation page.

11 · Applied shared entry surfaces to onboarding, visitor contact, consent tabs, staff sign-in and discovery. Protected the two design reference pages. No credentials, submissions, document versions or account checks changed. Added a restart control for local comparison sessions displaced by another login.

10 · Sales Manager now uses a primary heading and staff dashboards share the measured shortcuts. Customer Care exposes its existing queue actions as metric tiles, preserving the agent and manager filters. All eight dashboard shells measured without horizontal main or header overflow in the initial three-width check.

09 · Partner quotation activity and featured summary use shared gutters and charcoal treatment. Scoped the changes to the partner overview. Role and service-specific empty states remain to verify.

08a · Moved the approved liquid heart into components/motion. Live service and rental cards share saved state with their product pages and a Saved filter. IDs stay in browser storage scoped to user and workspace. No cloud sync or new purchasing operations.

08 · Exhibitor metrics and Cold, Warm and Hot pipeline surfaces adapted. Tablet lanes keep readable controls with local horizontal scrolling. No change to CRM stage updates or edit permissions. Live drag behaviour still to verify.

07 · Organiser overview applies yellow selection to the live funnel, groups the stage detail and tightens dashboard gutters. Shell overflow checks passed at three widths before the funnel adjustment. Full invitation and licence workflows pending.

06 · Super Admin overview pilot uses a compact legal notice, grouped metrics and adaptive operations grid. Each existing queue action and count still comes from SuperAdminPage. No production actions tested.

05 · Added shared tile and chart emphasis, high-contrast readouts on dark charts and a calendar treatment with hatched weekends and a labelled current date. Data series, chart tables and calendar actions are unchanged.

04d · Reused the switch's existing drag spring for the mid-travel stretch. The current dashboard has a green checked track and a round thumb at rest. Reduced motion uses the direct position.

04c · Updated dashboard loading placeholders and recoverable load failures. Retry actions and support reference IDs stay intact. Error and offline simulation still pending.

04b · Applied the table spacing, sticky opaque header, hover and yellow selected state to shared record tables. Sorting, filters, selection scope and export handlers remain with each existing page.

04a · Shared dashboard controls now use the softer field tint, visible focus, labelled status colours and the approved blue primary action. Kept native picker, checked, error and disabled semantics. Form-by-form review remains open.

03a · Added anchored software support and staff profiles, exposed the existing admin role choices in Account → More, and kept the live notification centre with its existing read and preference logic. Staff role choices use the same canSwitch guard as the rail.

03 · Both dashboard headers now measure permitted destinations, pin the active one and place overflow in an anchored searchable More menu. Kept direct rail access. Adjusted initial main focus to avoid scrolling past the header.

02 · Applied the approved canvas, opaque cards, outline wordmark, type and keyboard focus to the shared dashboard shells. The classic query keeps the previous presentation available. Night palette and route-specific typography checks are outstanding.

01 · Added the live emulator comparison and mapped the dashboard destinations in App, StaffShell, Sales and CustomerCare. Super Admin modules loaded in the browser. Per-route screenshots and action checks remain open.

| ID | Route and role | Before / after | Checks and gaps | Commit |
|---|---|---|---|---|
| Baseline | Design System 2 preview | Reference gallery | All 133 approved. Production rollout pending. | See Git history |
