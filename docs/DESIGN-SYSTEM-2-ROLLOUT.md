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
- [x] Repaired local Exhibitor Leads & QR initialization. Checked both panels and search retention at all three widths.
- [x] Verified populated lead moves and assignment in the local emulator. See evidence 61.
- [x] Verify populated service and rental listings (local demo inventory).
- [ ] Finish individual page comparisons, remaining motion examples, theme contrast, keyboard and reduced-motion checks, visitor phone details, performance measurements and safe removal of superseded styles. Browser captures returned blank frames intermittently. Use the live panes for comparison.

[Compare individual pages on localhost](#secondary-page-comparisons)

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

- [x] DS2-068 · Package cards
- [x] DS2-069 · Product cards
- [x] DS2-070 · Collection shelves
- [x] DS2-071 · Saved listings
- [x] DS2-072 · Product gallery
- [x] DS2-073 · Package contents
- [x] DS2-074 · Rental detail
- [x] DS2-075 · Service profile
- [x] DS2-076 · Experience profile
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

120 · Budget save failures keep the draft open and show a short recovery message without account diagnostics. Emulator checks reproduced L1212 on a temporary incomplete copy, verified repair, persisted a valid limit and rejected an excessive limit.

119 · Customer Care startup now checks the preview workspace on both fresh and existing emulators.

118 · Local workspace seed fills missing stand, access source, readiness and timestamps without overwriting existing edits or changing rules.

117 · Verified Performance, ROI and Downloads at 1440, 1024 and 768 on localhost with no document overflow. Gross profit shortcut focused the input. Set chart table toggles to charcoal on mist for readability.

116 · Report checks use the shared 16px content gap.

115 · Removed the redundant Reports introduction from the current workspace header.

114 · Reports groups four performance measures above the charts, moves costs to ROI and keeps full-report actions with downloads. Tablet metrics wrap in pairs.

113 · Exhibitor Reports separates Performance, ROI and Downloads. Report checks keep overdue counts visible and link directly to gross profit. All sections remain mounted for printing.

112 · Budget layout and editors checked at 1440, 1024 and 768 with no saves. Browser-only expense fixtures showed $7,000 committed, $2,000 paid, $5,000 outstanding and $18,000 available. A $27,000 commitment showed $2,000 over the $25,000 limit.

111 · Connected live workspace totals and the existing limit editor. Removed duplicate expense actions, retained read-only restrictions, exports and spending warnings.

110 · Budget tiles now resize from a three-column desktop layout to a full-width balance above the two figures on portrait tablets.

109 · Added budget balance, commitment and payment tiles with an accessible category table. A zero limit displays as unset and overages show the excess.

108 · Orders passed 1440, 1024 and 768 width checks for empty history and browser-only fixtures with a delivered rental, submitted brief and audit entry. Verified the three destination hashes. No receipt, escalation or order was submitted.

107 · Matched Orders to the Requests & orders photo cards. Populated records lead the layout on smaller screens.

106 · Stand briefs now show their status before quotes arrive. Kept receipt confirmation, escalation, delivery filters and recent activity.

105 · Replaced zero totals and empty audit panels with rental and stand-build entry cards. Each switches to live records independently.

104 · Exhibitor Orders places service requests and refresh beside the heading in the current design.

103 · Adjusted photo framing, added the Requests & orders comparison and navigation checks for available browse links.

102 · Added side-by-side photo cards on desktop and tablet. When records exist, the empty category becomes a compact link below them.

101 · Exclusives activity now distinguishes a genuinely empty history from pending, failed or deep-linked records. Requests and rentals link to their own collections.

100 · Local layout pass on 75 secondary pages (225 measurements). Both panes navigated. Current headings, iframe width, header and main width passed at 1440, 1024 and 768. Six public/setup entry views and two owner gates checked separately. Classic is the comparison theme, not an archived commit.

Follow-up · Reduced motion checks passed for comparison paging, opening Add expense, Register, Care Performance and Team, clearing searches in Exhibitions, Knowledge base and My tickets, night Profile and Support menus, Escape focus return, and visitor stand entry at 390 × 844. No form submitted. Later refinements to Care, Sales and portal colours received targeted checks only.

Run `node tests/rollout-secondary.mjs` after the build. Evidence is local in `build/rollout-check/checks.json` and representative paired PNGs alongside it. Changes remain uncommitted. Per-decision boxes stay open until all applicable states are covered.

99 · Added staff night menu, Escape focus return and visitor phone entry coverage.

98 · Shared the night palette between workspace and portal surfaces. More, Support and staff Profile dropdowns inherit the same theme.

97 · Added a browser check for comparison paging, expense form fit, registration, Care records and filtered empty states under reduced motion.

96 · Added previous/next controls and a position counter to the local comparison. Open links follow the active dashboard destination.

95 · Sales client rows and administration filter groups now have visible press and focus states, responsive filters and readable labels.

94 · Identified client records and the administration exhibition selector for shared Sales styles.

93 · Applied the DS2 directory and metric tile treatment to Care staff, shifts, performance and exhibition records.

92 · Added explicit styling hooks to staff, reporting and event rows while retaining scoped data.

91 · Care now distinguishes no search results from an empty inbox, exhibition list or resource library. Clear search keeps the current view and filters.

90 · Reduced-motion mode removes transition delays in workspace controls, entry screens and transient overlays.

89 · Aligned staff login, access requests and legal consent controls. Owner verification and acceptance checks are unchanged.

88 · Public calendar and visitor stand details now use date chips, soft cards and clearly selected time slots. Preserved exhibition branding and visitor phone layouts.

87 · Onboarding for exhibitors, organisers and partners now uses DS2 role cards, keyboard selection and progress tracks.

86 · Customer support and Care administration forms use consistently spaced labels, wider details inputs, and clear inline feedback.

85 · Care queue and conversation rows now use adaptive subject, status and SLA columns with a compact stacked tablet layout for narrow panes. Search and filter labels retain keyboard focus.

84 · Sales agent registration and lead performance now share progress pills, proportional metrics and expanded team rows. Included shared sales administration forms.

83 · Partner briefs, quotes, projects and profile use responsive field groups, numeric totals and readable upload and description rows.

82 · Exhibitor task, budget, team and document editors now adapt to card width. The expense status hint stays with its field.

81 · Scoped work-page styling by the authenticated role. Organiser, Exhibitor and Partner share the workspace route.

80 · Organiser event, branding and announcement editors use soft upload areas and bounded fields. Matched invitation summary contrast and keyboard states.

79 · Super Admin account, audit and operational pages now use compact disclosure rows, readable record details and a responsive action area.

78 · Updated filter trays, active counts, sort headers and selected records. Kept horizontal scrolling inside wide tables.

77 · Aligned secondary-page headings, context chips, pill actions and multiline fields across the four workspace roles and staff pages.

76 · Connected the secondary stylesheet through the shared presentation entry. Classic and the gallery remain independent.

75 · Defined opaque DS2 menus, dialog and sheet surfaces, form fields and focus styles for workspace portals including night mode.

74 · Chrome localhost checks passed at 1440, 1024 and 768 px for populated catalogue, package, rental, service and experience pages without horizontal page overflow. Checked photo switches, package $874 → $1,530 with lounge extra, quantity, View all return, saved, search, two-item bag, quote review and gallery bag. Checked Classic/current comparison links at 1024. TypeScript, build, UI standards and diff check passed. Existing checkout and request history retained. No submission or payment tested.

73 · Extended checks to experience galleries, package pricing before and after extras, and return from View all.

72 · Added local browser regression coverage for the catalogue, all three product types, favourites, bag, and reference gallery.

71 · Matched service option rows, price and review action to the reference. Corrected thumbnail corners and spacing in tablet review.

70 · Added direct before/after comparisons for the catalogue, a package, rental and service at all rollout widths.

69 · Service details now open directly to selectable requirements. Retained draft, cancel and review before send.

68 · Scoped gallery spacing, search and product controls to the current workspace.

67 · Connected shared shelves, saved items and product galleries to Exhibitor inventory, bag and enquiry routes.

66 · The live package editor now uses the gallery’s photo rail and two-column product sheet. Included items select photos, extras update totals, and individual adjustments, stock limits, deposit and replacement notices remain available.

65 · Equipment quantity now flows into the existing cart in one update, capped by stock and the twenty-item limit. Standard cart and package pricing rules remain in force.

64 · The gallery now renders the same ShopCard, ShopShelf and ShopMedia as the app. Its preview-only bag remains separate.

63 · Added shared shelves, listing cards and product media with the exact Design System 2 stylesheet. Captured the previous local catalogue, equipment, service and Essential package layouts at all three widths.

62 · Enabled the existing demo photos, equipment and service listings in the reserved localhost exhibitor workspace. Real inventory remains preferred. Demo orders and quote requests use the existing preview safeguards.

61 · Verified the populated board at 1440, 1024 and 768 using Chrome and demo-kapt-local. Dragged Ayesha Khan from Cold to Hot, changed Alex Kim to Maya Patel by keyboard, verified both fields in Firestore and on reload, then restored both. Confirmed VIP, search, QR tools, six cards and two per stage in the live comparisons. Desktop pointer at tablet widths, no physical touchscreen test. TypeScript, UI standards, whitespace and build passed with Vite warnings.

60 · Aligned live value validation with the workspace limit, retained drafts when switching back from tools, and made successful saves return to the board hint after three seconds.

59 · Updated tests/rollout-leads.mjs to check populated handle dragging, keyboard team selection, persisted records, reload, restoration, filters and access to the QR panel.

58 · Matched demo lane distribution, relative follow-up dates, decision maker and owner labels to the gallery. The opt-in seed skips records already present.

57 · Exhibitor Leads opens directly on the three reference lanes. The header opens the previous list, QR, meetings, CSV, filters and analytics. Classic and archived workspaces retain their existing view.

56 · Scoped the gallery layout to the existing dashboard canvas. Added a compact tools control for tablets and dark-mode surface overrides.

55 · Connected the reference cards to workspace records, with live totals, real assignees, private demo portraits and initials for other contacts. Drag changes only the rating. Duplicate emails and write failures keep the editor open.

54 · The live editor can update contact name, company and email with the existing audited transaction. It preserves untouched fields and the existing workspace rules.

53 · Shared the gallery board, tilt handles and Manage lead dialog with a controlled workspace mode. Live saves wait for confirmation and retain the draft on failure. Gallery edits stay in memory.

52 · Lead qualification now searches active workspace members and the current actor. Existing owner names are retained until edited. Assignment uses the existing name field and Save qualification action, with no access grant.

51 · Extracted the searchable owner control for use in the gallery and live board. Escape dismisses search and restores focus to the trigger.

50 · Added opt-in demo fixtures with six fictional contacts and three team members. Run node scripts/preview-leads.mjs after local startup. Existing records are skipped.

49 · Repaired only the missing organiserUid on the running demo workspace. Fresh booking profile creation and subsequent loads succeeded. At 1440, 1024 and 768 the Classic and Current panes rendered booking content. Current passed search retention, Enter/Space navigation, column counts and main overflow checks. Reload passed. UI standards, TypeScript, whitespace checks and build passed with existing Vite warnings. No meetings or leads submitted. The screenshots in build/rollout-check use leads-before-, pipeline- and meetings- followed by the width.

48 · Tightened spacing between lead search and the pipeline. Extended keyboard checks to enter a search, switch panels and confirm the query is retained.

47 · Added tests/rollout-leads.mjs. It explicitly waits for booking content even when the panel is hidden, checks keyboard switching and reopens the comparison after reload.

46 · Connect uses two metric columns on tablet, four on desktop and wrapping queue hints. Its QR and meetings sheets stack until both columns fit.

45 · Current opens on the lead pipeline. QR & meetings keeps both views mounted with a scheduled count and a connection warning. Classic retains its stacked panels.

44 · Reproduced Exhibitor Leads & QR at 1440, 1024 and 768. Retry repeated the undefined organiserUid error on booking profile creation. The local workspace seed now uses the same organiser as its exhibition. No live records or access rules changed.

43 · [Page comparisons](#secondary-page-comparisons) cover 75 destinations × 3 widths. Both themes and selected destinations were checked. All 225 Current layouts had a heading, no dock and zero header and main overflow. The Leads error is recorded separately. The public calendar, visitor stand, welcome, three setup entry points and two owner gates fit all three widths. TypeScript, UI standards, Vite build and whitespace checks passed. Vite reported large chunks.

42 · The access indicator now waits for a real staff sign-in control. Initial access checks no longer get reported as blocked pages.

41 · The customer preview was still rendering Classic in both panes. Enabled the shared canvas on standalone support and Sales activation screens while keeping staff-only controls hidden. The comparison test now checks the actual presentation on both sides.

40 · Added tests/rollout-entry.mjs to check the public directory, visitor stand, setup screens and staff gates. The test leaves private form fields untouched.

39 · The comparison toolbar identifies staff sign-in screens and resumes page detection once access is granted. No changes to permissions or verification.

38 · Added public calendar comparisons, solid exhibition cards, sunshine date markers and responsive headings for the directory and event detail.

37 · Added Sales and Care administration options to the local viewer. They use existing emulator sign-in and role permissions. Grouped Sales administration filters and aligned date and selection controls.

36 · Customer support now has a wrapping pill menu, tinted request fields and shared conversation styles. Added a localhost customer comparison using the existing four customer destinations.

35 · Extended the comparison check to wait for module-specific loading states in both panes and accept multiple role filters.

34 · Added tests/rollout-pages.mjs for both comparison panes and three viewport widths. The first Partner captures showed placeholders, so the test now waits for workspace loading to finish before measuring.

33 · Corrected the Sales registration progress fallback after the build identified an unclosed expression.

32 · Comparison links now select a permitted role, page and viewport. Changing the toolbar updates the local link and restarting restores the selected destination. The two panes must finish loading before page selection.

31 · Customer Care queues use compact ticket rows with a distinct state label and a wrapping date toolbar. Added thread bubble styling and grouped knowledge, policy and team controls without changing ticket actions.

30 · Sales registration uses three visible steps with aria-current. Sales metric cards and team performance rows match the new scale. Removed the duplicate administration selector in Current while keeping all permitted destinations in the header.

29 · Partner work pages group quotation inputs, align commission figures and use a two-column business profile on desktop with full-width notes. Existing service access checks stay in place.

28 · Exhibitor pages use the catalogue and product surfaces, lead lanes, roomier checklist and budget forms and grouped work lists. Retained the new Exclusives heading and the existing form validation.

27 · Organiser → Invitations: the exhibitor invitation form now has persistent labels, a company datalist lookup, a native hall selector, a native event date, a USD fee with a two-decimal review total, Exhibitor/Co-exhibitor radios, an optional reminder, and a collapsible optional message (live n/240 counter) with a PDF picker limited to 5 MB that rejects other files, previews the name and can be removed. Inline validation lists every problem, focuses the first invalid control and reveals the attachment section when the picker is invalid. The new optional fields are stored with the invitation and mirrored in firestore.rules; drafts cover the new fields but not the attachment name. The dark summary card stays gated to the current dashboard design. Type check, Vite build, UI standards and tests/invitation-fields.mjs passed at 1440, 768 and 390 with no horizontal overflow. Pilot coverage on Organiser invitations only; the remaining forms stay open, so the checkboxes are not ticked.

26 · Organiser invitations now show a live company, contact, event and stand summary beside the form or below it in narrow cards. Existing validation, CSV and submission handlers retained. Six secondary Organiser pages passed the initial width check.

25 · Super Admin secondary pages use the directory header, padded table edges, grouped review details and a wrapping inventory form. The 12 secondary pages opened in both panes. Current main width fit at 768, 1024 and 1440 before these refinements. No administrative writes made.

24 · Applied the shared work-page layout to secondary modules, with compact sheets, status counts, keyboard-preserving filter controls, tinted fields, table selection and shorter empty states. Overview and Classic use their existing styles.

23 · Added a shared Page control to the local comparison. It uses the intersection of the two active navigation lists, invokes the existing destinations, and stays out of production and visitor flows.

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


## Secondary page comparisons

Use the arrows to step through shared destinations. Protected links below require owner sign-in. A checked layout does not verify backend behaviour, contrast, all data variants, consent, private onboarding or post-login steps.

Use one localhost tab. Select Role, Page and Screen to compare Classic and Current. The comparison uses the same local application code and data in both panes. It is not an archive of an earlier commit.

Run `node tests/rollout-pages.mjs` and `node tests/rollout-entry.mjs` with the local emulators running. The first test measures Current after each page selection. The second checks the entry views. These are layout checks only. Populated variants, writes, detailed workflows, Sales activation links and private post-login steps still need review. Sales and Care administration stopped at owner verification. No code was submitted.

| Role or entry | Page | Desktop | Landscape | Portrait | Result |
|---|---|---|---|---|---|
| Partner | Stand briefs | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner&page=Stand%20briefs) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner&page=Stand%20briefs) | [768](http://localhost:3000/rollout.html?width=768&role=Partner&page=Stand%20briefs) | Layout checked |
| Partner | Stand quotations | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner&page=Stand%20quotations) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner&page=Stand%20quotations) | [768](http://localhost:3000/rollout.html?width=768&role=Partner&page=Stand%20quotations) | Layout checked |
| Partner | Service quote requests | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner&page=Service%20quote%20requests) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner&page=Service%20quote%20requests) | [768](http://localhost:3000/rollout.html?width=768&role=Partner&page=Service%20quote%20requests) | Layout checked |
| Partner | Projects | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner&page=Projects) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner&page=Projects) | [768](http://localhost:3000/rollout.html?width=768&role=Partner&page=Projects) | Layout checked |
| Partner | Commissions | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner&page=Commissions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner&page=Commissions) | [768](http://localhost:3000/rollout.html?width=768&role=Partner&page=Commissions) | Layout checked |
| Partner | Announcements | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner&page=Announcements) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner&page=Announcements) | [768](http://localhost:3000/rollout.html?width=768&role=Partner&page=Announcements) | Layout checked |
| Partner | Profile | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner&page=Profile) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner&page=Profile) | [768](http://localhost:3000/rollout.html?width=768&role=Partner&page=Profile) | Layout checked |
| Sales agent | Clients | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20agent&page=Clients) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20agent&page=Clients) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20agent&page=Clients) | Layout checked |
| Sales agent | Register | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20agent&page=Register) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20agent&page=Register) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20agent&page=Register) | Layout checked |
| Sales agent | Earnings | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20agent&page=Earnings) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20agent&page=Earnings) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20agent&page=Earnings) | Layout checked |
| Sales agent | Profile | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20agent&page=Profile) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20agent&page=Profile) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20agent&page=Profile) | Layout checked |
| Sales lead | Team performance | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20lead&page=Team%20performance) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20lead&page=Team%20performance) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20lead&page=Team%20performance) | Layout checked |
| Care agent | My tickets | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=My%20tickets) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=My%20tickets) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=My%20tickets) | Layout checked |
| Care agent | Live inbox | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Live%20inbox) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Live%20inbox) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Live%20inbox) | Layout checked |
| Care agent | Ticket queue | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Ticket%20queue) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Ticket%20queue) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Ticket%20queue) | Layout checked |
| Care agent | Priority | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Priority) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Priority) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Priority) | Layout checked |
| Care agent | Pending | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Pending) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Pending) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Pending) | Layout checked |
| Care agent | Escalations | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Escalations) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Escalations) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Escalations) | Layout checked |
| Care agent | Resolved | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Resolved) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Resolved) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Resolved) | Layout checked |
| Care agent | Exhibitions | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Exhibitions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Exhibitions) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Exhibitions) | Layout checked |
| Care agent | Knowledge base | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Knowledge%20base) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Knowledge%20base) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Knowledge%20base) | Layout checked |
| Care agent | Saved replies | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Saved%20replies) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Saved%20replies) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Saved%20replies) | Layout checked |
| Care agent | Team | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Team) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Team) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Team) | Layout checked |
| Care agent | Performance | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Performance) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Performance) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Performance) | Layout checked |
| Care agent | Notifications | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Notifications) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Notifications) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Notifications) | Layout checked |
| Care agent | Settings | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20agent&page=Settings) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20agent&page=Settings) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20agent&page=Settings) | Layout checked |
| Care manager | My tickets | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=My%20tickets) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=My%20tickets) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=My%20tickets) | Layout checked |
| Care manager | Live inbox | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Live%20inbox) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Live%20inbox) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Live%20inbox) | Layout checked |
| Care manager | Priority | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Priority) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Priority) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Priority) | Layout checked |
| Care manager | Pending | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Pending) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Pending) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Pending) | Layout checked |
| Care manager | Escalations | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Escalations) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Escalations) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Escalations) | Layout checked |
| Care manager | Resolved | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Resolved) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Resolved) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Resolved) | Layout checked |
| Care manager | Exhibitions | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Exhibitions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Exhibitions) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Exhibitions) | Layout checked |
| Care manager | Knowledge base | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Knowledge%20base) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Knowledge%20base) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Knowledge%20base) | Layout checked |
| Care manager | Saved replies | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Saved%20replies) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Saved%20replies) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Saved%20replies) | Layout checked |
| Care manager | Team | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Team) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Team) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Team) | Layout checked |
| Care manager | Performance | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Performance) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Performance) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Performance) | Layout checked |
| Care manager | Notifications | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Notifications) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Notifications) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Notifications) | Layout checked |
| Care manager | Settings | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Settings) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Settings) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Settings) | Layout checked |
| Care manager | All tickets | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=All%20tickets) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=All%20tickets) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=All%20tickets) | Layout checked |
| Care manager | Live queue | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Live%20queue) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Live%20queue) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Live%20queue) | Layout checked |
| Care manager | Satisfaction | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Satisfaction) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Satisfaction) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Satisfaction) | Layout checked |
| Care manager | Incidents | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20manager&page=Incidents) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20manager&page=Incidents) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20manager&page=Incidents) | Layout checked |
| Super Admin | Tenant | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Tenant) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Tenant) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Tenant) | Layout checked |
| Super Admin | Exhibitions | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Exhibitions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Exhibitions) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Exhibitions) | Layout checked |
| Super Admin | Accounts | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Accounts) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Accounts) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Accounts) | Layout checked |
| Super Admin | Requests | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Requests) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Requests) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Requests) | Layout checked |
| Super Admin | Marketplace | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Marketplace) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Marketplace) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Marketplace) | Layout checked |
| Super Admin | Licences | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Licences) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Licences) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Licences) | Layout checked |
| Super Admin | Exclusives | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Exclusives) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Exclusives) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Exclusives) | Layout checked |
| Super Admin | Commissions | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Commissions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Commissions) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Commissions) | Layout checked |
| Super Admin | Emails | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Emails) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Emails) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Emails) | Layout checked |
| Super Admin | Support | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Support) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Support) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Support) | Layout checked |
| Super Admin | Launch | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Launch) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Launch) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Launch) | Layout checked |
| Super Admin | Audit | [1440](http://localhost:3000/rollout.html?width=1440&role=Super%20Admin&page=Audit) | [1024](http://localhost:3000/rollout.html?width=1024&role=Super%20Admin&page=Audit) | [768](http://localhost:3000/rollout.html?width=768&role=Super%20Admin&page=Audit) | Layout checked |
| Organiser | Exhibitions | [1440](http://localhost:3000/rollout.html?width=1440&role=Organiser&page=Exhibitions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Organiser&page=Exhibitions) | [768](http://localhost:3000/rollout.html?width=768&role=Organiser&page=Exhibitions) | Layout checked |
| Organiser | Invitations | [1440](http://localhost:3000/rollout.html?width=1440&role=Organiser&page=Invitations) | [1024](http://localhost:3000/rollout.html?width=1024&role=Organiser&page=Invitations) | [768](http://localhost:3000/rollout.html?width=768&role=Organiser&page=Invitations) | Layout checked |
| Organiser | Licences | [1440](http://localhost:3000/rollout.html?width=1440&role=Organiser&page=Licences) | [1024](http://localhost:3000/rollout.html?width=1024&role=Organiser&page=Licences) | [768](http://localhost:3000/rollout.html?width=768&role=Organiser&page=Licences) | Layout checked |
| Organiser | Analytics | [1440](http://localhost:3000/rollout.html?width=1440&role=Organiser&page=Analytics) | [1024](http://localhost:3000/rollout.html?width=1024&role=Organiser&page=Analytics) | [768](http://localhost:3000/rollout.html?width=768&role=Organiser&page=Analytics) | Layout checked |
| Organiser | Branding | [1440](http://localhost:3000/rollout.html?width=1440&role=Organiser&page=Branding) | [1024](http://localhost:3000/rollout.html?width=1024&role=Organiser&page=Branding) | [768](http://localhost:3000/rollout.html?width=768&role=Organiser&page=Branding) | Layout checked |
| Organiser | Announcements | [1440](http://localhost:3000/rollout.html?width=1440&role=Organiser&page=Announcements) | [1024](http://localhost:3000/rollout.html?width=1024&role=Organiser&page=Announcements) | [768](http://localhost:3000/rollout.html?width=768&role=Organiser&page=Announcements) | Layout checked |
| Exhibitor | Checklist | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Checklist) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Checklist) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Checklist) | Layout checked |
| Exhibitor | Budget | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Budget) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Budget) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Budget) | Layout checked |
| Exhibitor | Orders | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Orders) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Orders) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Orders) | Layout checked |
| Exhibitor | Exclusives | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Exclusives) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Exclusives) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Exclusives) | Layout checked |
| Exhibitor | Stand builders | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Stand%20builders) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Stand%20builders) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Stand%20builders) | Layout checked |
| Exhibitor | Leads | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Leads) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Leads) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Leads) | Populated board, moves, assignment, reload and QR verified |
| Exhibitor | Reports | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Reports) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Reports) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Reports) | Layout checked |
| Exhibitor | Team | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Team) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Team) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Team) | Layout checked |
| Exhibitor | Documents | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Documents) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Documents) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Documents) | Layout checked |
| Exhibitor | Announcements | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor&page=Announcements) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor&page=Announcements) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor&page=Announcements) | Layout checked |
| Customer support | My tickets | [1440](http://localhost:3000/rollout.html?width=1440&role=Customer%20support&page=My%20tickets) | [1024](http://localhost:3000/rollout.html?width=1024&role=Customer%20support&page=My%20tickets) | [768](http://localhost:3000/rollout.html?width=768&role=Customer%20support&page=My%20tickets) | Layout checked |
| Customer support | New request | [1440](http://localhost:3000/rollout.html?width=1440&role=Customer%20support&page=New%20request) | [1024](http://localhost:3000/rollout.html?width=1024&role=Customer%20support&page=New%20request) | [768](http://localhost:3000/rollout.html?width=768&role=Customer%20support&page=New%20request) | Layout checked |
| Customer support | Knowledge base | [1440](http://localhost:3000/rollout.html?width=1440&role=Customer%20support&page=Knowledge%20base) | [1024](http://localhost:3000/rollout.html?width=1024&role=Customer%20support&page=Knowledge%20base) | [768](http://localhost:3000/rollout.html?width=768&role=Customer%20support&page=Knowledge%20base) | Layout checked |
| Customer support | Notifications | [1440](http://localhost:3000/rollout.html?width=1440&role=Customer%20support&page=Notifications) | [1024](http://localhost:3000/rollout.html?width=1024&role=Customer%20support&page=Notifications) | [768](http://localhost:3000/rollout.html?width=768&role=Customer%20support&page=Notifications) | Layout checked |
| Public calendar | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Public%20calendar) | [1024](http://localhost:3000/rollout.html?width=1024&role=Public%20calendar) | [768](http://localhost:3000/rollout.html?width=768&role=Public%20calendar) | Initial view |
| Visitor stand | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Visitor%20stand) | [1024](http://localhost:3000/rollout.html?width=1024&role=Visitor%20stand) | [768](http://localhost:3000/rollout.html?width=768&role=Visitor%20stand) | Initial view |
| Onboarding | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Onboarding) | [1024](http://localhost:3000/rollout.html?width=1024&role=Onboarding) | [768](http://localhost:3000/rollout.html?width=768&role=Onboarding) | Initial view |
| Exhibitor setup | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Exhibitor%20setup) | [1024](http://localhost:3000/rollout.html?width=1024&role=Exhibitor%20setup) | [768](http://localhost:3000/rollout.html?width=768&role=Exhibitor%20setup) | Sign-in only |
| Organiser setup | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Organiser%20setup) | [1024](http://localhost:3000/rollout.html?width=1024&role=Organiser%20setup) | [768](http://localhost:3000/rollout.html?width=768&role=Organiser%20setup) | Sign-in only |
| Partner setup | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Partner%20setup) | [1024](http://localhost:3000/rollout.html?width=1024&role=Partner%20setup) | [768](http://localhost:3000/rollout.html?width=768&role=Partner%20setup) | Sign-in only |
| Sales administration | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration) | Owner code required |
| Care administration | Entry | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration) | Owner code required |
| Sales administration | Sales overview | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Sales%20overview) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Sales%20overview) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Sales%20overview) | Owner verification required |
| Sales administration | Sales agents | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Sales%20agents) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Sales%20agents) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Sales%20agents) | Owner verification required |
| Sales administration | Exhibitions & maps | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Exhibitions%20%26%20maps) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Exhibitions%20%26%20maps) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Exhibitions%20%26%20maps) | Owner verification required |
| Sales administration | Sales teams | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Sales%20teams) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Sales%20teams) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Sales%20teams) | Owner verification required |
| Sales administration | Direct exhibitors | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Direct%20exhibitors) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Direct%20exhibitors) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Direct%20exhibitors) | Owner verification required |
| Sales administration | Exhibition assignments | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Exhibition%20assignments) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Exhibition%20assignments) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Exhibition%20assignments) | Owner verification required |
| Sales administration | Transactions | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Transactions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Transactions) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Transactions) | Owner verification required |
| Sales administration | Cash reconciliation | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Cash%20reconciliation) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Cash%20reconciliation) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Cash%20reconciliation) | Owner verification required |
| Sales administration | Commissions | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Commissions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Commissions) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Commissions) | Owner verification required |
| Sales administration | Payout requests | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Payout%20requests) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Payout%20requests) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Payout%20requests) | Owner verification required |
| Sales administration | Sales targets | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Sales%20targets) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Sales%20targets) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Sales%20targets) | Owner verification required |
| Sales administration | Sales leaderboard | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Sales%20leaderboard) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Sales%20leaderboard) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Sales%20leaderboard) | Owner verification required |
| Sales administration | Discounts & promotions | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Discounts%20%26%20promotions) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Discounts%20%26%20promotions) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Discounts%20%26%20promotions) | Owner verification required |
| Sales administration | Sales reports | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Sales%20reports) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Sales%20reports) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Sales%20reports) | Owner verification required |
| Sales administration | Sales settings | [1440](http://localhost:3000/rollout.html?width=1440&role=Sales%20administration&page=Sales%20settings) | [1024](http://localhost:3000/rollout.html?width=1024&role=Sales%20administration&page=Sales%20settings) | [768](http://localhost:3000/rollout.html?width=768&role=Sales%20administration&page=Sales%20settings) | Owner verification required |
| Care administration | Overview | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Overview) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Overview) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Overview) | Owner verification required |
| Care administration | Team | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Team) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Team) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Team) | Owner verification required |
| Care administration | All tickets | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=All%20tickets) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=All%20tickets) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=All%20tickets) | Owner verification required |
| Care administration | Live queue | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Live%20queue) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Live%20queue) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Live%20queue) | Owner verification required |
| Care administration | Departments | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Departments) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Departments) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Departments) | Owner verification required |
| Care administration | Escalations | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Escalations) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Escalations) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Escalations) | Owner verification required |
| Care administration | Shifts | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Shifts) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Shifts) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Shifts) | Owner verification required |
| Care administration | Performance | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Performance) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Performance) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Performance) | Owner verification required |
| Care administration | Satisfaction | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Satisfaction) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Satisfaction) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Satisfaction) | Owner verification required |
| Care administration | Knowledge base | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Knowledge%20base) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Knowledge%20base) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Knowledge%20base) | Owner verification required |
| Care administration | Saved replies | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Saved%20replies) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Saved%20replies) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Saved%20replies) | Owner verification required |
| Care administration | Incidents | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Incidents) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Incidents) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Incidents) | Owner verification required |
| Care administration | Automation | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Automation) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Automation) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Automation) | Owner verification required |
| Care administration | Settings | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Settings) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Settings) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Settings) | Owner verification required |
| Care administration | Activity logs | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Activity%20logs) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Activity%20logs) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Activity%20logs) | Owner verification required |
| Care administration | Notifications | [1440](http://localhost:3000/rollout.html?width=1440&role=Care%20administration&page=Notifications) | [1024](http://localhost:3000/rollout.html?width=1024&role=Care%20administration&page=Notifications) | [768](http://localhost:3000/rollout.html?width=768&role=Care%20administration&page=Notifications) | Owner verification required |
