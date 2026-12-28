# Design System 2 implementation plan

**Approved for rollout** · All 133 decisions in the [review gallery](http://localhost:3000/design-system-2#review), including liquid hearts on Exclusives cards and profiles. This file records owner approval independently of personal browser notes. Global implementation has not started. New proposals require a separate decision.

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

| ID | Route and role | Before / after | Checks and gaps | Commit |
|---|---|---|---|---|
| Baseline | Design System 2 preview | Reference gallery | All 133 approved. Production rollout pending. | See Git history |
