# KAPT · Dashboard implementation strategy

**Archived design proposal · reverted · 14 December 2026 · Baseline 4e53b04**

## 01 · Decision

Adopt the reference’s light, data-first dashboard across Super Admin, Organiser, Exhibitor and Partner. Use one layout system with four sets of data, permissions and next steps. Start with an Exhibitor preview using isolated fixtures. Approve the visual direction there before converting the other overviews. Keep existing detail pages functional throughout.

**What the first screen should answer** — Which event or account am I viewing? What changed? What needs my attention? Where can I act? A visitor should still land on the public calendar. A verified service provider works inside Partner.

| Decision for approval | Recommended default | Consequence |
|---|---|---|
| Navigation | Match the white sidebar, blue selected item and slim utility row from the clip | Deliberately supersedes the current floating black dock and earlier removal of the header in the preview only. Keep the current shell available for comparison. |
| Dashboard content | Four distinct KPI slots when justified, asymmetric main area, supporting rail | Never fill a slot with a duplicate, an invented trend or an unauthorised count. |
| Customisation | Add, hide, reorder and reset optional widgets, with local preferences | Separate layouts per user, role, workspace and demo state on this device. Cross-device sync requires a later data review. |
| Assistant | A searchable **Quick actions** widget with real destinations | No model, audio capture, file upload, messaging or automated decisions in this scope. |
| Delivery | Preview behind a disabled-by-default switch, then role-by-role rollout | The first approval authorises implementation in preview. Production release, deployments, new backend services and billing changes remain separate. |

**Boundaries.** Preserve KAPT branding, commercial calculations, status rules, support, legal review, role switching, Google sign-in, deep links, draft recovery and demo isolation. No new booking or payment flow. No removed actions disguised as visual cleanup. The app should use the viewport naturally, without the video’s grey presentation mat or clipped outer frame.

## 02 · Reference evidence

Source reviewed locally — `b0241c0e2b8cadf2838263d07ae205ba.mp4`, 1600 × 1200, 18.5 seconds. The evidence below comes from a full-duration contact sheet and magnified frames at the interaction points. Times are approximate. Pixel values later in this plan are proposed KAPT specifications. The recording cannot establish exact CSS, easing curves, persistence, permissions or backend behaviour.

| Time | Visible detail | KAPT implementation decision |
|---|---|---|
| 00.00–01.00 | Whole desktop, generous rounded frame, white navigation and header, muted canvas, four numbers across the top. The composition shifts within the shot. | Keep the hierarchy. Use normal page scrolling and a stable viewport. |
| 01.00–03.60 | White field, thin blue angular outline builds into a solid mark, black wordmark appears alongside. | Film branding sequence. Keep KAPT’s own identity. Never delay a dashboard visit with a logo animation. |
| 03.60–05.60 | Angled shell enters. The sidebar populates, numbers count, line and filled area reveal, customer segments extend, bars and gauge fill. The four KPI cards are absent here. | Dashboard works with or without the summary strip. Use one coordinated reveal once data is ready. The camera tilt and zoom belong to the film. |
| 05.60–08.20 | Cursor moves over the blue line. A vertical dashed guide follows a point. A white tooltip shows a date, current value with solid blue key and previous value with dashed grey key. | Pointer, touch and keyboard select the same bucket. Show actual dates for both series. Clamp the tooltip to the chart. |
| 08.20–10.10 | Camera travels down the right column. Seven rounded bars, segmented semicircle, compact detail button and glossy blue sphere appear above a pill input. | Preserve the visual rhythm. Keep the table and right rail independently sized. No automatic camera movement. |
| 10.10–12.10 | Input gains a blue outline and caret. The sphere separates into four dots, then four tiles in a 2 × 2 grid. Visible actions include SEO Writer, Sales Insight, Fraud Detection and ADS Insight. Attachment, mic, send and expand icons are visible. | Translate the reveal into four role shortcuts. Search filters allowed commands. Omit unimplemented icons and e-commerce labels. No answer or external action is shown. |
| 12.10–13.40 | Pointer moves to Add widget beside Export. Dashboard dims. A white panel enters from the right with a close control. | Right sheet with a focus trap, dismissal and a clear title. Keep the underlying dashboard stable. |
| 13.40–14.95 | A list settles and scrolls. Each row has a chart miniature in a pale square, title, short description, category chip and blue Select pill. Visible examples include Visitors by Device, Dashboard Overview, Orders Performance and Trend Analysis. | Offer role-appropriate equivalents with real data. Use static examples in previews. Load data only for active widgets. |
| 14.95–15.95 | Dashboard Overview lifts, tilts and follows the pointer out of the panel. A dashed vacancy remains. Other cards begin to close the gap. | Treat the KPI strip as one grouped widget. Offer a dedicated drop target and an equivalent Select button. |
| 15.95–17.25 | The overlay recedes. Space opens above the existing chart. Four white cards appear left to right as figures and percentage chips settle. | Reserve the row once. Let lower cards move together. Show one confirmation. No reload or duplicate inserts. |
| 17.25–18.50 | Return to full view. Chart and table align at left. Peak day, repeat rate and assistant stack at right. The page continues below the visible crop. | Use the final composition as the desktop comparison frame. Ensure all lower content remains reachable. |

**Visible but unproven.** The recording does not show a completed export, a date change, a theme switch, notification contents, a saved reorder after reload, responsive layouts or a real AI response. Behaviours below for those controls are proposals. The sample dates, labels, percentages and currency formatting are illustrative and must never populate KAPT.

## 03 · Existing application and exact scope

Reviewed the four Overview screens in Chrome with the repository’s isolated workspace fixture, then checked the role navigation, dashboard source and shared components. This covers the overview baseline and route inventory. It does not establish production data quality or prove every live workflow.

| Role and local route | Current pieces to preserve | All existing sidebar destinations |
|---|---|---|
| [Super Admin](http://localhost:3000/#admin/overview) | Operations queues, verification, dated commercial volume, all-time mix, dispatch and reconciliation | Overview, Exhibitions, Accounts, Marketplace, Licences, Exclusives, Commissions, Emails, Support, Launch, Audit |
| [Organiser](http://localhost:3000/#organiser/overview) | Exhibition selector, New exhibition, onboarding funnel with stage details, licence share, activations, invitations, shortcuts | Overview, Exhibitions, Invitations, Licences, Analytics, Branding, Announcements |
| [Exhibitor](http://localhost:3000/#exhibitor/overview) | Event and stand context, rental count, stand build, shortcuts, spend breakdown, interactive milestones, vertical Exclusives photo card, ROI and insights | Overview, Checklist, Budget, Exclusives, Stand builders, Connect, Leads, Reports, Team, Documents |
| [Partner](http://localhost:3000/#partner/overview) | Verification state, stand briefs, submitted quotations, active projects, revenue split and service requests | Overview, Stand briefs, Stand quotations, Service quote requests, Projects, Commissions, Profile |

The four overviews share 35 navigation destinations including the four Overview entries. The shared shell affects every destination. This approval covers the shell and four overview bodies. Existing forms, tables, checkout previews and editors on the other 31 destinations receive compatibility checks. Their internal redesign stays outside this pass.

**Public and restricted states.** Visitor is a calendar mode, not a fifth authenticated workspace. Preserve public calendar, invitation, registration, appointment and QR entry points without operator data or a dashboard rail. Preserve onboarding, unverified access, empty workspaces and the design reference route. An admin viewing Partner demo must never gain provider access from the demo selection.

**Findings to resolve before polishing charts**

- Partner currently displays fixed Monday–Sunday counts of 2, 4, 6, 3, 5, 2, 1 in `PartnerDashboardPanel.tsx`. The empty fixture still displays these bars with zero quotes. Replace that series with dated quotations. Show an honest empty state if none qualify.
- The organiser fixture can show a workspace total of one with no dated activations in the plotted months. Separate portfolio totals, selected-event totals and dated cohorts. A zero series has no peak.
- Super Admin already distinguishes commercial volume, invoice shares and recorded notification logs. Keep that language. A log entry cannot establish successful email delivery.
- Exhibitor already consolidated checklist progress and spending. Keep readiness inside Preparation milestones and spending inside Committed expenditure. Do not restore the blue banner, duplicate Checklist or Committed cards, a second readiness slide, Next actions strip, footer or removed page-header controls.
- Partner service requests have their own verified access check and loading path. A partner company badge alone cannot authorise a request count. Keep a safe link to verification when needed.

## 04 · Visual blueprint

At 18.1 seconds the visible app occupies roughly 90% of the film width. Within the app the sidebar takes about 18%. The primary chart takes about 62% of the working area. The rest forms a narrower stack. Use those proportions as a guide at desktop size.

```text
KAPT   [role ▾]   │ Search workspace       ⌘K                 Help   Account ▾
──────────────────┼─────────────────────────────────────────────────────────────
● Overview        │ Event / organisation         Date range  Add widget  Export
  Destinations    │ Overview title
  Count badge     │ [ Metric 1 ]  [ Metric 2 ]  [ Metric 3 ]  [ Metric 4 ]
  ────────────    │
  Group name      │ ┌ Primary trend and comparison ──┐  ┌ Activity by day ────┐
  ├ Destination   │ │ Total       Actual vs previous │  │ Seven bars          │
  └ Destination   │ │ Three-part breakdown           │  ├ Goal or progress ───┤
                  │ └────────────────────────────────┘  │ Ratio + details     │
                  │ ┌ Work queue / recent records ───┐  ├ Quick actions ──────┤
  Support         │ │ Rows with status and action    │  │ Role destinations   │
  Account tools   │ └────────────────────────────────┘  └─────────────────────┘
```

Diagram shows placement families. Each control has one home. Put Help in the footer of the expanded rail and use the utility row only when the rail is unavailable. Account opens from the avatar. Prioritise real event controls over optional analytics tools.

| Element | Reference detail | Proposed KAPT values and behaviour |
|---|---|---|
| Canvas | Cool mist grey, clean white surfaces, quiet edges, no heavy shadows | Scope to dashboard. Canvas #F6F7F9, white #FFFFFF, ink #111315, secondary #525866, muted #5B6270, 1px #E5E7EB edge. Use existing tokens. No dark input fill or orange card trim. |
| Grid | Aligned first row, wider chart, stacked smaller cards, open lower edge | Desktop 240px rail or 72px compact. Content max 1600px, centred, 24px outer padding, 16px gaps, 8px internal groups. Two independent columns 5fr / 3fr with min-width zero. Avoid matching unrelated card heights. |
| Surface | Round white rectangles, pale inset border, shadow mainly on floating elements | Outer 20px radius, inside 12px, pill controls 999px. Standard cards 24px padding, compact 16px. Resting shadow 0 1px 2px rgba(17,19,21,.04). Floating menus 0 8px 24px rgba(17,19,21,.12). |
| Typography | Compact bold titles, large aligned values, small comparison notes | Keep Plus Jakarta Sans for headings and DM Sans for body. Page 24/32 weight 600, card 16/24 weight 600, KPI 28/36 weight 600, hero 36/44 weight 600, body 14/20, notes 12/16, table headers 13/20. Tabular figures. Accessible full value for abbreviations. |
| Accents | Blue actions, green and rose chips, orange third category, restrained gradients | Use #2563EB primary, #1D4ED8 hover, #EFF6FF selected fill. Positive #166534 on #DCFCE7, adverse #9F1239 on #FFE4E6, neutral #525866 on #F2F4F7. Reserve #E5851A for third data series with dark labels. Keep destructive controls distinct. |
| Rail | Small logo, collapse icon, active blue marker, pale active row, fine dividers, indented children with guide rail, small green count | KAPT wordmark and role switcher at top. 3px active marker, 12px row radius, 18–20px Lucide icons with consistent stroke, filled active variant where legible. Count only actionable records. Active child expands its group. Compact mode keeps direct access via named icons. |
| Rail footer | Settings, support, blue-to-ink promo tile with dotted texture, gem and pill button | Preserve Help & Support and account access. Optional contextual tip only with spare height and an actual destination. Hide it before any navigation is displaced. No invented subscription or upgrade offer. |
| Utility row | Fine bottom rule, rounded search with icon and shortcut, circular sun, bell and small avatar | 64px high, search up to 360px, Ctrl/⌘ K calls existing search. One account menu, initials fallback. Only show notification control when a role has a real inbox. Theme toggle waits for a tested second palette. No redundant breadcrumb strip. |
| Page tools | Left title, split calendar and preset pill, outlined Add widget, blue Export with download glyph | 44px targets, 16px icons, 8px separation, focus-visible 2px blue ring offset 2px. Preserve New exhibition for organisers. Fold secondary actions into More when width is limited. |
| Summary strip | Four equal cards, short heading left, blue icon right, value and delta inline, previous figure beneath | One destination per card. Small directional triangle plus readable text. No fake trend on a point-in-time count. Long money values shrink to compact precision with full text on focus. |
| Main chart | Left total and delta, right blue line with soft area, thin dotted previous series, sparse labels and dashed grid | 2px current line, fill 14% to transparent, 1.5px dashed comparison, 4–6 ticks, 160px minimum plot. No spline overshoot. Dashed crosshair and white bounded tooltip. Stack total above plot below 560px card width. |
| Inset breakdown | Small heading, overflow menu, three labelled blocks, tinted vertical rules, coloured bases with subtly fading fill | Shared border, 12px radius. Use proportional lengths only for disjoint amounts sharing a denominator. Provide a text key and values. Neutral Other group for unmapped records. |
| Weekday card | Seven soft-grey rounded columns, highlighted peak in blue gradient, value above and bold weekday below | Start with Sun–Sat like the clip or use the configured week consistently. Use event dates, show equal peaks honestly, avoid fake minimum heights. Each bar exposes exact count. |
| Gauge | Half ring with narrow separated ticks, mint-to-green progress, grey remainder, bold centre value, small target copy and Show details | 40 segments across 180°, centre label from exact ratio, descriptive numerator and denominator. Show a target only when configured. No denominator means an explanatory empty state. Never count a missing status as complete. |
| Records | Subtle column headers, thumbnail square, short ID, ellipsised name, right-aligned values, coloured direction icons and star | Use actual status, date and action columns relevant to the role. 48px minimum rows, subtle separators. Full names via focus or detail. Limit preview to five rows plus View all. Ratings only with a real source. |
| Overflow | Ellipses at upper right of analytical surfaces, expand glyph on action card | Open a named menu for Details, Move and Hide. Put additional choices under More. Hide menus with no actions. Provide chart data tables and restore focus on close. |

### Breakpoints and interaction priorities

- **1440px and wider** — expanded rail, four metrics, 5:3 body. At 1440px expect about 1152px content, four 276px cards and approximately 710px / 426px body columns. Verify against actual scrollbar widths.
- **1024–1439px** — retain user-selected rail state. Collapse automatically on first visit when the expanded rail would leave insufficient space. Four metrics only above 928px available width. Switch to two by two below that. Use two main columns only with at least 880px usable width.
- **768–1023px** — compact rail, expandable labels without pushing content offscreen. Single main flow when narrow. Fold supporting information underneath its related chart. Date and action controls wrap as a group.
- **320–767px** — existing mobile navigation dialog, 16px outer padding and card padding, 16px grid gaps, 8px internal groups. Two metrics when at least 336px is available inside the page, otherwise one. No full-page horizontal scroll. Keep time series readable with fewer ticks and full data table. Use stacked record summaries or a labelled scroll region for genuine tables.
- **Short windows and zoom** — keep primary destinations visible at normal desktop heights. Remove the optional tip and group captions before compressing targets. Prefer a reachable scroll region on exceptionally short screens to clipped controls. Check 200% zoom, large text, virtual keyboard and safe areas.
- **Reading order** — title and scope, urgent status, summary, main analysis, actionable work, contextual tools. Never push urgent verification or acceptance prompts below optional cards. Align keyboard order with visual order and avoid CSS-only reordering.

## 05 · Four role blueprints

### Super Admin · What needs intervention?

- **Summary → destination.** Exhibitions → Exhibitions. Pending account checks → Accounts. Open licence invoices → Licences. Rental dispatch queue → Exclusives. Use current statuses and the same filters as the destination.
- **Primary.** Commercial volume by creation date in UTC. Preserve the existing 3, 6 and 12 month windows. The three-part breakdown shows applicable licence shares, eligible rentals and commissions using the existing accounting selectors. Keep paid, open and disputed invoice amounts clearly separate from volume.
- **Work list.** Operations requiring attention with queue, count, reason and Review. Preserve marketplace moderation, audit history, launch checks and support entry points. No one-click approvals or payment reconciliation from a tile.
- **Rail.** Verification coverage = verified partnerships / eligible exhibitions, explicitly labelled. Show an activity chart only with reliable timestamps. Shortcuts to verification, dispatch, support and audit. Retain recorded email history with its delivery caveat.

### Organiser · Is this exhibition on track?

- **Context.** Keep selected event, New exhibition, and URL selection. A portfolio value must say All exhibitions. Changing events invalidates the previous selection’s panels before new data appears.
- **Summary → destination.** Booth target → Exhibitions. Unassigned licences → Licences. Invitations awaiting action → Invitations. Live workspaces → activation stage detail. Missing capacity is Unknown. Do not present unpaid licences as available.
- **Primary.** Dated workspace activations with previous-period line. Preserve the existing interactive funnel as a companion view including target, licences held, invited, active portals and completed checklists. Direct-access workspaces can bypass invitations. Never assume every stage is a subset of the previous one.
- **Work list.** Recent invitations with company, state, date and View. Keep bulk import, issue, reminder and verification actions on their existing protected screens.
- **Rail.** Invitation weekday volume, readiness gauge = fully ready workspaces / selected-event workspaces, 20% licence share with assigned and available breakdown. Quick links to Invite, Licences, Branding and Announcements.

### Exhibitor · What must my team do before the show?

- **Summary → destination.** Rental orders → Exclusives activity. Stand quotations → Stand builders. Scheduled meetings → Connect. Hot leads → Leads. Use existing counts and hide unavailable metrics. Preserve event name, organisation, stand and access type.
- **Primary.** Committed expenditure with actual budget cap, remaining amount and exhibition space, construction and other costs. Keep its existing budget link. Use a dated lead-capture series as a separate optional widget. Budget snapshots cannot reconstruct historical spending.
- **Work list.** Preparation milestones with the live readiness percentage and progress bar in its header, five tasks, due dates, status, toggles and Open checklist. When empty, retain Load starter checklist. An unsuccessful change restores the prior state and announces the error.
- **Rail.** Preserve the vertical Exclusives photo card, rotating examples, pause control and Browse Exclusives. Keep ROI report with estimated pipeline and access to Reports. Retain Order furniture, Find builder, Connect & QR and Leads CRM. Avoid another summary of the same readiness score.
- **Protection.** A dashboard rearrangement cannot empty a cart, change a quote, complete a task, switch a workspace or discard a draft. Keep the photographic package pages and service galleries intact.

### Partner and verified provider · Which requests need a response?

- **Summary → destination.** Open stand briefs → Stand briefs. Submitted quotations → Stand quotations. Active projects → Projects. Unpaid commissions → Commissions. Keep the platform fee in the commercial breakdown.
- **Primary.** Group distinct quotation IDs by creation date. Show current status groups Submitted or Revised, Accepted and Declined. State that these are current outcomes of the selected creation cohort. Editing a quote does not create another submission.
- **Work list.** Open stand requests with company, exhibition, deadline where present and Review brief. A separate verified-only service queue links to Service quote requests. Keep stand quotations and service requests distinct. Unverified users see a verification explanation and Profile link.
- **Rail.** Dated weekday activity and contract split showing stored builder net and commission. If useful, award rate = accepted / (accepted + declined) for decided quotations only. Disclose sample size. Omit the gauge when no decisions exist. No invented portfolio scores.

## 06 · Interaction contracts

### Add widget and rearrange

1. Open a 448px right sheet, capped at viewport width. Use a scrim at 32% black with 4px blur, 24px padding, sticky heading and close control. Keep panel scrolling separate. Group available items by Overview, Activity, Operations and Insights. Provide search if the list exceeds seven options.
2. Each row has a 96px preview, title, concise purpose, category and Select action. Use neutral illustrative data in thumbnails. Show Added for active widgets. Mark protected core modules as required. Remove inaccessible items from both the list and the underlying registry.
3. Select inserts into the first compatible slot. The four-card summary always occupies the top zone. Wide charts belong in the main column. Compact tools go in the rail. Show legal positions before drop. A grouped summary may be hidden and restored as one unit.
4. Restrict dragging to the handle. Lift with scale 1.02, rotation up to 3°, soft shadow and a dashed placeholder. Use a visual overlay outside clipping containers. The sheet stays modal while browsing. When drag starts, transition explicitly to placement mode, close the modal and show legal targets on the page. Keep focus on the placement controls. Never drag through an inert modal backdrop.
5. Drop commits one change. Cancel, Escape, invalid drop, pointer cancellation or a role change restores the original layout. On cancellation return to the source row if still authorised. After insertion focus the widget title and announce placement. Offer Undo. Mobile users can tap Select, choose position and use Move up or Move down.
6. Reuse the existing keyboard reorder model for a linear list. Space or Enter picks up, arrows move, Home and End jump, Space drops, Escape cancels. Use an explicit zone picker for cross-column moves. Announce position and total through a polite live region.
7. Store only versioned widget IDs, positions and visibility. Separate by account, role, tenant or workspace, and demo mode. Never store commercial data or contact details in layout preferences. Reject duplicate, unknown or forbidden IDs on restore. Reconcile new required items. On storage failure keep a session layout with a clear notice. Reset restores role defaults after confirmation. Hide never deletes records.

### Filters, search and export

- Place the existing command search in one location per breakpoint. Ctrl/⌘ K, arrow navigation, Enter and Escape must work. Suspend it inside another dialog. Clear role-specific results immediately on switch.
- Show a date control only where eligible time series exist. Presets 7, 30 and 90 days plus Custom, with admin month presets preserved. Apply or Cancel changes atomically. Label the reporting timezone. Display a visible scope on every snapshot that ignores the period.
- Define inclusive calendar days in the selected timezone using an exclusive next-day boundary. Compare equal adjacent windows. Do not mix local date-only lead capture days with UTC timestamps. Missing dates contribute to an identified undated count, never an arbitrary month.
- Compute percentage change as (current − previous) / previous × 100 for positive baselines. Previous zero with activity shows New. Both zero shows No change. Missing history shows Comparison unavailable. Use explicit direction and business meaning. More overdue invoices is adverse. A budget increase is neutral unless a goal defines it.
- Export authorised visible dashboard aggregates as UTF-8 CSV with scope, date window, timezone, metric, unit, value and comparison. Include currency codes. Escape separators, quotes, newlines and spreadsheet formula prefixes. Omit private notes, contacts and hidden source records. Existing detailed exports retain their own permission checks. Disable export with a reason when there is no eligible data.
- Selecting a metric opens the corresponding filtered destination or a labelled detail panel. If a destination cannot reproduce the filter, show that subset in a panel with a separate View all link. Back returns to the prior scope, focus and scroll position.

### Quick actions and motion

| Interaction | Proposed behaviour | Reduced motion / alternative |
|---|---|---|
| Initial display | Static shell first. Reveal cards in order with 24ms offsets and 160ms opacity plus 4px travel. Keep one coordinated sequence under 300ms. | Render final values and layout immediately. |
| Numbers and charts | Reuse CountUp. Tween from the displayed value for 200ms. Draw a trend or fill gauge once. Avoid replay on unrelated renders. | Stable text and completed chart. Screen readers receive only the final figure. |
| Hover and focus | 150ms colour and shadow, visible focus ring, no layout shift. Pointer motion never controls access. | Instant styling and keyboard parity. |
| Chart inspection | Crosshair follows nearest real data point. Left and Right move, Home and End jump, Escape clears. Tap pins until dismissed. | Identical data in the existing chart table. |
| Actions reveal | A small blue orb opens four shortcuts on focus or tap. Fade and scale into place within 200ms. Search filters destinations. Enter opens the selected destination. | Show a static grid. No idle loop or implied AI. |
| Sheet and drag | 220ms sheet travel, 160ms dim, retargetable 180–240ms layout movement. Keep drag responsive. Never lock input until motion ends. | Instant placement, Select, position menu and Undo. |
| Existing Exclusives rotation | Keep five-second examples, manual pause, stop in hidden tabs. Avoid competing spotlight animations. | Static image and heading with working Browse action. |

## 07 · Engineering and data plan

**Compatibility.** React 19, Vite 8, Tailwind 4, existing shadcn-style components, Radix, Lucide, Motion 12 and Recharts 3.8 support this direction. No framework migration or package installation is required for the first preview. Evaluate multi-zone drag only after the keyboard and Select flows work. If existing Motion utilities fail collision or auto-scroll tests, propose a measured drag-library addition before installation.

| Area | Reuse or inspect | Proposed change |
|---|---|---|
| Shell | `src/App.tsx`, `src/pages/RoleWorkspacePage.tsx`, `src/components/WorkspaceSearch.tsx` | Keep role routing, auth and current selection in their owners. Extract shared visual shell, utility row and toolbar with a reversible preview switch. |
| Visual primitives | `src/index.css`, `src/design-system/components/Primitives.tsx`, `src/components/ui/chart.tsx` | Scope new tokens to the preview. Compose SurfaceCard, CardHeader, Button and existing menu, date and overlay controls. Avoid global overrides on public pages. |
| Data visualisation | `src/design-system/components/DataViz.tsx`, `src/utils/phase9.ts` | Retain ChartDataTable, funnel stage details and existing aggregation helpers. Add comparison line, weekday bars, ratio gauge and accessible summaries. Share one selector between visual, table and export. |
| Role integrations | `src/pages/SuperAdminPage.tsx`, `src/components/OrganiserOperationsPanel.tsx`, `src/components/ExhibitorPlanWorkspace.tsx`, `src/components/PartnerDashboardPanel.tsx` | Extract pure role-specific view models. Pass the same state and handlers into the preview. Do not mount two live dashboards at once. |
| Existing workflows | `src/components/ExclusivesWidget.tsx`, `src/components/ServiceMarketplacePanel.tsx`, `src/design-system/components/AdminDataTable.tsx` | Preserve photos, quote permissions, status actions and export conventions. No duplicate query per widget. |
| Layout and motion | `src/components/motion/useReorderKeys.ts`, `reorderOrder.ts`, `useMotionPreference.ts` in the same directory | Reuse keyboard handling, immutable ID ordering and live reduced-motion preferences. Add registry, placement reducer and preference migration tests. |

**Proposed module boundary** — `src/components/dashboard/` contains DashboardShell, OverviewGrid, MetricStrip, WidgetFrame, WidgetLibrary, LayoutEditor, QuickActions and role configurations. A registry entry supplies a stable ID, role and permission predicate, title, allowed zones, default order, supported filters, data dependencies, ready and empty renderers, drill-down and export eligibility. The layout reducer owns positions only. Data owners retain all mutations.

**Data acceptance rules**

- Build an inventory for every number with source, record grain, inclusion status, date field, currency, timezone, denominator, access rule and drill-down. Mark unsupported history unavailable. Validate read completeness and pagination before showing totals.
- Use the organiser’s selected-event records, exhibitor workspace ID, authenticated partner UID and existing admin authorisation. A client-side visibility rule cannot grant data access. Do not broaden Firestore rules or add collections during the visual migration.
- Use lead capture day where valid, quotation creation date for quote activity and invitation creation date for invitation activity. Preserve existing role financial logic. Never sum mixed currencies. Keep deposits, estimated pipeline, invoice face value, paid receipts and order volume distinct.
- Data lifecycle covers loading, populated, legitimate zero, blank, denied, partial, stale and failed. Reserve the final card footprint during loading. Show scoped Retry. Discard late responses after switching role or event. Never display a previous tenant’s last good data.
- Render optional heavy charts lazily. Derive widgets from existing reads. Measure requests, transferred JavaScript, first usable render, layout shift and drag responsiveness against the same fixture. Investigate any extra read or more than 10% median slowdown over five equivalent runs.

## 08 · Phased implementation tracker

Rollout stopped. All four dashboards use the original design. Widget editing, new exports and production deployment remain separate. Effort is relative. S is a contained change, M spans components, L involves multiple roles or interaction states. Update this table after each implementation with a commit, before and after capture, test results and remaining risks.

| ID | Delivery | Size | Exit evidence |
|---|---|---|---|
| 00 | Baseline and data audit · Exhibitor captured | M | Matched 1458px and 390px fixture screenshots in KAPT-comparison. Other roles deferred until approval. Record 35 destinations, permissions, current reads and real metric definitions. Confirm dates and empty data. |
| 01 | Exhibitor preview shell · reverted | M | White rail, compact mode, search, keyboard focus, mobile menu, no repeated controls. Turning preview off restores black dock. |
| 02 | Exhibitor visual pilot · reverted | L | One complete overview with real fixture bindings, working milestone toggles, spend, vertical Exclusives and ROI. Compare 1440px and 390px captures before wider adoption. |
| 03 | Analytical components | L | Trend, comparison, precise dates, breakdown, weekday bars, gauge, accessible tables and empty states. Validate calculations independently. |
| 04 | Organiser | M | Change events, inspect stage details, open invitations and licences. No portfolio leakage or false conversion rates. |
| 05 | Partner and provider | M | Real weekday values, distinct quote queues, verification gates, project and commission links. Test unverified and verified fixtures. |
| 06 | Super Admin | L | Commercial totals reconcile to existing records. Queue drill-downs preserve access and side effects. Confirm all 11 destinations. |
| 07 | Widget library | M | Select, hide, restore, reset, storage failure, keyboard placement and account isolation work before pointer dragging. |
| 08 | Direct manipulation | L | Drag across sheet boundary, preview legal placement, cancel, undo and responsive reflow. No inaccessible zones or duplicates. |
| 09 | Quick actions and export | M | All shortcuts open real destinations. Validate period scope and CSV fields independently for each role. |
| 10 | Review and release decision | M | Pass tests below, approve comparisons, document rollback and enable one role at a time. No production change without release approval. |

## 09 · Verification and sign-off

**Visual baseline.** Capture 1600 × 1200 for composition, 1458 × 947 for the working browser, 1440 × 900, 1280 × 720, 1024 × 768, 820 × 900, 390 × 844 and 320 × 900. Compare the dashboard content rectangle independently of the presentation frame. Fix the clock and fixture data. Record reduced-motion stills and normal-motion clips separately.

| Test | Pass condition |
|---|---|
| Shared shell | All 35 destinations reachable expanded, collapsed and mobile. No unexpected horizontal overflow, clipped menus, unreachable profile or stale role badge. Search opens once. |
| Visual quality | Same spacing family throughout, at most three layout gaps per screen, 44px primary targets, no dark search fills, intrusive outlines or duplicated banners. Focus remains visible. |
| Accessibility | Tab, Shift+Tab, Escape, Enter, Space, arrow keys, screen reader and touch work. Verify accessible names, focus return, live announcements, contrast, zoom, chart tables and no colour-only meaning. |
| Numeric fixtures | Five of eight milestones displays 63%. A commitment of 16,000 against 25,000 shows 64%. A change from 80 to 100 shows +25%. Zero baseline, no denominator, missing date, mixed currency and equal peaks all render intentionally. |
| Resilience | Check no records, one record, long names, large figures, offline retry, delayed response, rapid switching, cancelled drag, reload, stale preferences, disabled storage and a newly restricted role. |
| Critical flows | Test a demo quote request and provider response, edit a package, open ROI, toggle and undo a milestone, change organiser event, inspect admin queues, open direct links and navigate Back. Use isolated records. |
| Motion | Interrupt every animation halfway. Check no doubled count, accidental click, lingering overlay, layout jump or excessive motion. Change reduced motion while the page is open. |
| Privacy and rollback | Export contains approved fields only. Sign out and switch roles with a sheet open. Preview off restores the previous UI without deleting records or disturbing user drafts. |

**Repository checks to run after implementation**, from the project root. These are planned checks. The design draft does not constitute a passing application build.

```powershell
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vite/bin/vite.js build
node tests/ui-standards.mjs
node tests/ui-standards-browser.mjs
node tests/shadcn-smoke.mjs
node tests/exclusives-smoke.mjs
node tests/ui-smoke.mjs
node tests/phase9-smoke.mjs
node tests/phase9-services.mjs
```

Add dedicated tests for registry permissions, date boundaries, widget placement, focus restoration, local preference migration, CSV safety and the four role adapters. Preserve the original shell checks while introducing preview-specific expectations. Treat a failed check as an open item until its cause is understood.

## Exhibitor pilot log

- **00 · Baseline** — Four role inventories above. Local comparison uses isolated sample records and the same 25,000 cap, 16,000 committed, five of eight tasks complete and 24 leads. Browser layout checks passed from 320px to 1458px. Existing task and expense reads are capped at 50 and leads at 100. Keep the existing authenticated data owners and show loaded-record scope. Never infer spend history from current balances.
- **Rollback** — Restored all dashboard source and tests to 4e53b04. The white sidebar and redesigned overview are shelved. [Open restored Overview](http://localhost:3000/#exhibitor/overview).

## Current dashboard cleanup · 14 December 2026

The original black sidebar and existing card styles remain in use. The archived redesign above stays shelved.

- **Organiser** — Removed the repeated action strip and revenue carousel. Invoice and incomplete checklist shortcuts now sit with the relevant figures. Activation and invitation charts share the row. The six-month total uses the plotted months.
- **Partner** — Consolidated briefs, quote totals and the KAPT fee into the existing list, activity and revenue cards. Kept projects and actual portfolio details together. Weekday counts use creation dates in UTC. No placeholder ratings or fabricated activity.
- **Super Admin** — Removed Next actions, the duplicate Action queue counter and the recap carousel. Operations retains all queue links and gains notification and audit access. Exhibition and rental/build totals share the top row.
