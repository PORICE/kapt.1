# KAPT development tracker

[Master brief](KAPT-MASTER-IMPLEMENTATION.md) · [Tests](KAPT-TESTING-REPORT.md) · [Changes](KAPT-CHANGELOG.md)

## 2.2 Tracker statuses

Every task must have one of the following statuses.

| Status | Meaning |
|---|---|
| ⚪ Pending | Implementation has not started |
| 🔵 In Progress | Currently being implemented |
| 🟣 Testing | Implementation completed and awaiting verification |
| 🟢 Completed | Implemented and successfully verified |
| 🟠 Blocked | A genuine dependency prevents completion |
| 🔴 Failed | Testing identified an unresolved problem |
| ⚫ Deferred | Intentionally postponed with a documented reason |

## 2.3 Master implementation tracker

Create the following initial tracker and expand each phase into smaller individual tasks.

| ID | Development phase | Initial status |
|---|---|---|
| 01 | Existing platform audit | 🟢 Completed |
| 02 | Page mapping and consolidation | 🟢 Completed |
| 03 | Shared architecture | 🔵 In Progress |
| 04 | Developer mode and dashboard simulator | 🔵 In Progress |
| 05 | Global design system | 🔵 In Progress |
| 06 | Liquid Glass optimization | 🟢 Completed |
| 07 | Card-based component system | 🟢 Completed |
| 08 | Exhibition lifecycle engine | 🟢 Completed |
| 09 | Pricing and billing restructure | 🟢 Completed |
| 10 | License generation service | 🔵 In Progress |
| 11 | License inventory management | 🟢 Completed |
| 12 | License activation | 🟢 Completed |
| 13 | Account and authentication improvements | 🟢 Completed |
| 14 | Exhibitor Prepare dashboard | 🟢 Completed |
| 15 | Exhibitor Live dashboard | 🟢 Completed |
| 16 | Exhibitor Results dashboard | 🔵 In Progress |
| 17 | Organizer Prepare dashboard | 🟢 Completed |
| 18 | Organizer Live dashboard | 🔵 In Progress |
| 19 | Organizer Results dashboard | 🟢 Completed |
| 20 | Organizer license distribution | 🟢 Completed |
| 21 | Partner dashboards | 🟢 Completed |
| 22 | Visitor experience | 🟢 Completed |
| 23 | Salesperson dashboard | ⚪ Pending |
| 24 | Sales and commission management | 🔵 In Progress |
| 25 | Customer Care dashboard | 🟢 Completed |
| 26 | Super Admin dashboard | 🟢 Completed |
| 27 | Desktop and mobile separation | ⚪ Pending |
| 28 | Mobile Companion | ⚪ Pending |
| 29 | Companion device pairing | ⚪ Pending |
| 30 | Role-specific onboarding | 🟢 Completed |
| 31 | Intelligent greetings and notifications | 🟢 Completed |
| 32 | Reports and analytics | 🟢 Completed |
| 33 | Download and export centre | 🟢 Completed |
| 34 | Workspace closure and archiving | 🟢 Completed |
| 35 | Multiple exhibition management | 🟢 Completed |
| 36 | Performance optimization | 🟢 Completed |
| 37 | Security and permission verification | 🟢 Completed |
| 38 | Data migration and compatibility | ⚪ Pending |
| 39 | End-to-end testing | ⚪ Pending |
| 40 | Final visual and functional audit | ⚪ Pending |


## Work items

Scope and acceptance include the corresponding master section. A dash means no evidence or change recorded yet. Commit pending until committed.

### 01 Existing platform audit · §3

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 01.01 | Architecture and legacy constraints | Shared | — | 🟢 Completed | KAPT-MASTER-IMPLEMENTATION.md | — | Architecture and legacy constraints per §3 | Inspected entry, role checks, services, rules, UI and pricing at 5e9578e | — | 2026-12-31 | — |
| 01.02 | Route inventory | Shared | — | 🟢 Completed | KAPT-PAGE-MAPPING.md | — | Route inventory per §3 | Matched all four App navigation arrays and sales and care page registries | — | 2026-12-31 | — |
| 01.03 | Browser performance baseline | Shared | — | 🟢 Completed | KAPT-TESTING-REPORT.md | — | Browser performance baseline per §3 | Fresh desktop Chrome main heading 6015 ms | — | 2026-12-31 | — |

### 02 Page mapping and consolidation · §3

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 02.01 | Map dashboard destinations | Shared | 01 | 🟢 Completed | KAPT-PAGE-MAPPING.md | — | Map dashboard destinations per §3 | Compared source destinations with §12–14 parents | — | 2026-12-31 | — |
| 02.02 | Map public and nested paths | Shared | 01 | 🟢 Completed | KAPT-PAGE-MAPPING.md, tests/kapt-routes.mjs | — | Map public and nested paths per §3 | Chrome passed ten catalogue routes, the public sample stand, unavailable stand and DS2 Leads. Other entries source mapped only. | — | 2027-01-01 | — |
| 02.03 | Preserve deep links and filters | Shared | 01 | 🟢 Completed | ExclusivesStore.tsx, PublicCalendarPage.tsx, tests/kapt-routes.mjs | — | Preserve deep links and filters per §3 | Chrome verified reload and browser Back at 1440/820, detail return after reload and rejection of a mismatched scope. Search text stays out of URLs. Baseline and updated captures under build/kapt-links-{before,after}-{1440,820}.png. | — | 2027-01-01 | — |

### 03 Shared architecture · §21

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 03.01 | Define role and phase configuration | Shared | 01 | 🟢 Completed | src/platform/config.ts | — | Define role and phase configuration per §21 | Checked 21 role and phase menus for duplicates and counts, Live excludes Marketplace | — | 2026-12-31 | — |
| 03.02 | Resolve exhibition context | Shared | 01 | 🟢 Completed | src/platform/context.ts, ExhibitorPlanWorkspace.tsx | — | Resolve exhibition context per §21 | Matched rentals and briefs by owner, event and workspace. Unit cases exclude wrong account, same-name events and projects missing a linked brief. | — | 2026-12-31 | — |
| 03.03 | Bind server permissions | Shared | 01 | ⚪ Pending | — | — | Bind server permissions per §21 | — | — | — | — |

### 04 Developer mode and dashboard simulator · §4

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 04.01 | Gate Dev and tracker on loopback | Shared | 01 | 🟢 Completed | scripts/developer-tools.ts, vite.config.ts | — | Gate Dev and tracker on loopback per §4 | GET and foreign origin denied, same-origin local developer process returned tracker | — | 2026-12-31 | — |
| 04.02 | Open panel and restore session | Shared | 01 | 🟢 Completed | src/main.tsx, src/preview/QuickLogin.tsx, design-system-2.css | — | Open panel and restore session per §4 | Opened Dev and tracker, Escape restored URL and keyboard focus | — | 2026-12-31 | — |
| 04.03 | Switch demo dashboards | Shared | 01 | 🟢 Completed | src/preview/QuickLogin.tsx | — | Switch demo dashboards per §4 | Chrome selected nine emulator entries including staff subroles. Sales agent showed test shell, actions not exercised. | — | 2026-12-31 | — |
| 04.04 | Simulate dates and access | Shared | 01 | 🟢 Completed | src/preview/scenario.ts, QuickLogin.tsx | — | Simulate dates and access per §4 | Switched Prepare, Live and Results, selected 12 licence presets, verified review-only and changed event. Simulation only. | — | 2026-12-31 | — |
| 04.05 | Preview device widths | Shared | 01 | 🟢 Completed | QuickLogin.tsx, scenario.ts | — | Preview device widths per §4 | Chrome verified frame innerWidth 1440, 1280, 820, 390 and 375. Viewport presets only, no device emulation. | — | 2026-12-31 | — |
| 04.06 | Data and recovery presets | Shared | 01 | 🟢 Completed | src/preview/QuickLogin.tsx, design-system-2.css, scenario.ts | — | Data and recovery presets per §4 | Chrome verified empty recovery, error retry, delayed data and team breakdown. Screenshots build/kapt-simulator.png and kapt-phone.png. | — | 2026-12-31 | — |
| 04.07 | Replay and reset | Shared | 01 | 🟣 Testing | QuickLogin.tsx, tests/kapt-studio.mjs | — | Replay and reset per §4 | Reset, notification preview, reload and Escape from frame passed | Replays currently show guidance rather than running full onboarding and launch | — | — |
| 04.08 | Bind hosted developer access to individual accounts | Shared | 13 | ⚪ Pending | — | — | Reject unlisted users even on a shared workstation | — | Local gate only verifies the Vite process account and loopback request | — | — |

### 05 Global design system · §5

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 05.01 | Define surface tokens | Shared | 01 | 🟢 Completed | QuickLogin.tsx, MotionExamples.tsx, SystemExamples.tsx, design-system-2.css | — | Define surface tokens per §5 | Reused DS2 lead dialog, form fields, Snapshot, Glide and styles. TypeScript, build, UI and Chrome checks passed | — | 2026-12-31 | — |
| 05.02 | Check focus and contrast | Shared | 01 | 🟣 Testing | QuickLogin.tsx, MotionExamples.tsx | — | Check focus and contrast per §5 | 1024 Chrome reduced motion, original Snapshot values, Glide Year, Tab and Escape passed. Active role white on #2f2f2f. | Remaining dashboard surfaces need contrast checks | — | — |

### 06 Liquid Glass optimization · §23

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 06.01 | Budget blur layers | Shared | 05 | 🟢 Completed | shortcuts.css, tests/kapt-motion.mjs | — | Budget blur layers per §23 | DS2 top bar blur budget zero. Computed visible blur layers in exhibitor Overview with More open dropped from 2 to 0 at 1440 and 820 in both motion modes. | — | 2026-12-31 | — |
| 06.02 | Profile animation | Shared | 05 | 🟢 Completed | tests/kapt-motion.mjs | — | Profile animation per §23 | Measured Chrome keyboard menu opening, idle animation and 40-frame samples. After: 54/68 ms desktop and 48/60 ms tablet normal/reduced. 57–60 fps, no idle animations. Local snapshots only. | — | 2026-12-31 | — |

### 07 Card-based component system · §5

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 07.01 | Share dashboard cards | Shared | 05 | 🟢 Completed | QuickLogin.tsx, SystemExamples.tsx, design-system-2.css | — | Reuse DS2 Overview activity and folds with role data, no new component | Snapshot metrics update the shared DS2 Overview chart. Chrome verified switching and checked original DS2 examples at 1024px. | — | 2026-12-31 | — |
| 07.02 | Cover loading and error states | Shared | 05 | 🟢 Completed | tests/kapt-dashboard-states.mjs, tests/workspace-fixture.mjs | — | Cover loading and error states per §5 | node tests/kapt-dashboard-states.mjs in Chrome passed loading skeletons with no focusable controls, then content, error panels and keyboard Retry recovery for exhibitor, organiser and partner overviews. Existing WorkspaceSkeleton and LoadFailure states were verified without new UI components. | Browser test uses the local workspace fixture, not live services. Admin tables and secondary list states remain covered where existing suite routes are current | 2027-01-01 | — |

### 08 Exhibition lifecycle engine · §7

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 08.01 | Calculate calendar boundaries | Shared | 03 | 🟢 Completed | src/platform/access.ts | — | Calculate calendar boundaries per §7 | Passed leap month end, DST shift, invalid range, short and long events | — | 2026-12-31 | — |
| 08.02 | Resolve live review and closure | Shared | 03 | 🟢 Completed | src/platform/access.ts | — | Resolve live review and closure per §7 | Boundary tests passed for Live capture, review overlap, suspension and expiry | — | 2026-12-31 | — |
| 08.03 | Integrate authoritative schedule | Shared | 03 | 🟢 Completed | care/schedule-service.mjs, tests/kapt-schedule.mjs | exhibitionScheduleOverrides (emulator only) | Integrate authoritative schedule per §7 | node --import tsx tests/kapt-schedule.mjs passed. Official dates convert to instants in the exhibition IANA zone and match the shared client schedule. Server clock resolves account access from the stored entitlement. Short events get the seven-day Live review minimum, Live-only gets Review then expiry, suspended and missing licenses grant nothing. Postponement, extension and audited overrides apply. Blank dates, bad zones, invalid ranges, unauthorised or incomplete overrides and unverified users are rejected. | Internal service only. Client callable stays closed until delivery recovery and payment reconciliation | 2027-01-01 | — |

### 09 Pricing and billing restructure · §8

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 09.01 | Quote packages and commission | Shared | 08 | 🟢 Completed | src/platform/access.ts | — | Quote packages and commission per §8 | All seven package quotes, commission, savings and duplicate validation passed | — | 2026-12-31 | — |
| 09.02 | Exclude owned and past modules | Shared | 08 | 🟢 Completed | src/platform/access.ts | — | Exclude owned and past modules per §8 | Offer dates exclude owned modules, closed capture and expired Results | — | 2026-12-31 | — |
| 09.03 | Persist price snapshots | Shared | 08 | 🟢 Completed | care/license-service.mjs, tests/kapt-pricing.mjs | priceSnapshots (emulator only) | Persist price snapshots per §8 | node tests/kapt-pricing.mjs passed. Official table: $40, $80 and $100 with 10% commission and $20 saving on three modules. Stored snapshot stays fixed on retry after price changes. Other accounts or payloads reusing a request id are refused. Archived exhibitions reject new quotes. | Payment confirmation and entitlement bounds not yet attached to the snapshot | 2026-12-31 | — |

### 10 License generation service · §9

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 10.01 | Generate and format keys | Shared | 09 | 🟢 Completed | care/license-keys.mjs, tests/kapt-keys.mjs | — | Generate and format keys per §9 | 300 unique keys passed grouping, alphabet, paste normalization and reserved sample rejection | — | 2026-12-31 | — |
| 10.02 | Enforce backend issuance uniqueness | Shared | 09 | 🟢 Completed | care/license-service.mjs, tests/kapt-inventory.mjs | moduleAllocations, issuances, moduleLicenses (emulator only) | Enforce backend issuance uniqueness per §9 | Emulator created 300 distinct records. Rejected replay, wrong organiser and overissue. Two requests racing on last unit produced one issuance. | — | 2026-12-31 | — |
| 10.03 | Secure delivery | Shared | 09 | 🟠 Blocked | care/license-service.mjs | — | Secure delivery per §9 | No public endpoint | Secure delivery and recovery require a configured private delivery channel. No raw keys in database or logs. | — | — |

### 11 License inventory management · §10

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 11.01 | Reconcile allocations | Shared | 10 | 🟢 Completed | care/license-service.mjs | — | Reconcile allocations per §10 | Verified purchased, assigned, activated, suspended, unassigned and remaining counts. Denied wrong owner and counter drift. | — | 2026-12-31 | — |
| 11.02 | Prevent concurrent overissue | Shared | 10 | 🟢 Completed | care/license-service.mjs, tests/kapt-inventory.mjs | — | Prevent concurrent overissue per §10 | Transaction count matched generation and last-unit race passed. Suspended and drifted allocations rejected. | — | 2026-12-31 | — |

### 12 License activation · §11

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 12.01 | Validate pasted code | Shared | 11 | 🟢 Completed | care/license-service.mjs, tests/kapt-activation.mjs | — | Validate pasted code per §11 | node tests/kapt-activation.mjs passed. Pasted codes normalize (case, spaces, hyphens) and validate without consuming the license. Invalid, reserved, unknown, unverified, wrong-account, suspended, revoked, refunded, expired, archived and already activated cases rejected. | Read-only service. Client callable stays closed until delivery recovery and authoritative schedule checks | 2026-12-31 | — |
| 12.02 | Redeem atomically | Shared | 11 | 🟢 Completed | care/license-service.mjs, tests/kapt-activation.mjs | accountEntitlements, moduleLicenses (emulator only) | Redeem atomically per §11 | node tests/kapt-activation.mjs passed. Two accounts racing the same code produced one activation and one entitlement. Replay rejected. License and account entitlement linked without storing the raw key. | Client callable stays closed until delivery recovery and authoritative schedule checks | 2026-12-31 | — |
| 12.03 | Extend existing account | Shared | 11 | 🟢 Completed | care/license-service.mjs, tests/kapt-activation.mjs | accountEntitlements, moduleLicenses (emulator only) | Extend existing account per §11 | node tests/kapt-activation.mjs passed. A second package for the same account and exhibition added only new modules to the same entitlement. Both codes linked. A duplicate module was refused and its code stayed unused. | Client callable stays closed until delivery recovery and authoritative schedule checks | 2026-12-31 | — |

### 13 Account and authentication improvements · §11

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 13.01 | Verify identity | Shared | 03 | 🟢 Completed | App.tsx, tests/kapt-identity.mjs | — | Verify identity per §11 | node tests/kapt-identity.mjs passed in Chrome with a real local unverified account and workspace. Direct dashboard navigation was blocked, verification without the email link was rejected, resend created a fresh verification link, and after confirmation the account opened the exhibitor dashboard and could read its profile. Existing registration, verification, password recovery and sign-in coverage in tests/setup-foundation.mjs also passed. | Local emulator only. Production email delivery is not tested. | 2027-01-01 | — |
| 13.02 | Recover session | Shared | 03 | 🟢 Completed | authContext.tsx, tests/kapt-session.mjs | — | Recover session per §11 | node tests/kapt-session.mjs passed in Chrome. A signed-in exhibitor returned to the dashboard after reload. Clearing the saved session, requesting a reset link, confirming a new password, rejecting the old password and signing in with the new password restored dashboard access. Auth state now finishes loading after a profile read error or auth restore error, preventing a stuck loading state. | Local emulator only. Production email delivery and live token expiry were not tested. | 2027-01-01 | — |

### 14 Exhibitor Prepare dashboard · §12

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 14.01 | Combine stand tools | Exhibitor Prepare dashboard | 07,08,12 | 🟢 Completed | ExhibitorPlanWorkspace.tsx, tests/kapt-workspace.mjs | — | Combine stand tools per §12 | node tests/kapt-workspace.mjs in Chrome confirmed the selected workspace routes, then Documents showed the stand timeline with brief, contract, build stage, exhibition dates and contract scope without leaving the workspace. | — | 2027-01-01 | — |
| 14.02 | Integrate procurement and finances | Exhibitor Prepare dashboard | 07,08,12 | 🟢 Completed | ExhibitorPlanWorkspace.tsx, phase2Service.ts, phase3Service.ts, firestore.rules, tests/kapt-workspace.mjs | — | Integrate procurement and finances per §12 | node tests/kapt-workspace.mjs in Chrome confirmed orders and budget shortcuts keep the selected workspace. Budget showed purchases, stand contract, invoice document and rental invoice, with one duplicate synced expense counted once in totals using a stable rentalOrder referenceId instead of the title. | Older synced expenses without referenceId fall back to their own expense id, so legacy title duplicates are not merged | 2027-01-01 | — |
| 14.03 | Show readiness | Exhibitor Prepare dashboard | 07,08,12 | 🟢 Completed | phase2Service.ts, ExhibitorPlanWorkspace.tsx, tests/kapt-workspace.mjs | — | Show readiness per §12 | Local Chrome verified 50 done out of 51 yields 98%, including the last open task. Switching workspaces isolates later checklist updates. | — | 2026-12-31 | — |

### 15 Exhibitor Live dashboard · §12

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 15.01 | Surface capture and QR | Exhibitor Live dashboard | 07,08,12 | 🟢 Completed | ExhibitorPlanWorkspace.tsx, WorkspaceLeads.tsx, LeadsLab.tsx | — | Surface capture and QR per §12 | Chrome opened Add lead directly from the live overview, cancelled with Escape and opened QR and meetings. Verified QR image in Connect, no scan or lead submitted. | — | 2026-12-31 | — |
| 15.02 | Show team and meetings | Exhibitor Live dashboard | 07,08,12 | 🟢 Completed | ExhibitorPlanWorkspace.tsx, phase4Service.ts, tests/kapt-workspace.mjs | — | Show team and meetings per §12 | Chrome emulator test passed with a scheduled meeting, agenda and team member in the selected workspace. Workspace filtering precedes the appointment limit. | — | 2026-12-31 | — |

### 16 Exhibitor Results dashboard · §12

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 16.01 | Summarise results | Exhibitor Results dashboard | 07,08,12 | 🟢 Completed | WorkspaceOverview.tsx, ExhibitorPlanWorkspace.tsx, tests/kapt-workspace.mjs | — | Summarise results per §12 | Chrome 1440 and 820 verified qualified leads, meetings held, pipeline and dated follow-ups plus a Results summary card with follow-ups outstanding, conversion rate, exhibition expenditure, cost per lead, estimated opportunities, realised ROI, download progress and remaining access. Only dated leads are counted, no completion inferred. | Leads have no conversion status and no realised revenue is recorded, so those cards show Not tracked and Not calculated instead of guessed figures | 2027-01-01 | — |
| 16.02 | Link reports and exports | Exhibitor Results dashboard | 07,08,12 | 🟢 Completed | ExhibitorReportsPanel.tsx, ExhibitorPlanWorkspace.tsx, tests/kapt-workspace.mjs | — | Link reports and exports per §12 | Chrome emulator test opened Downloads then Performance from Results on tablet. No files sent. | — | 2026-12-31 | — |

### 17 Organizer Prepare dashboard · §13

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 17.01 | Consolidate exhibitors and licences | Organizer Prepare dashboard | 07,08 | 🟢 Completed | OrganiserOperationsPanel.tsx, phase2Service.ts, tests/kapt-organiser.mjs | — | Consolidate exhibitors and licences per §13 | Invitations and Licences opened from Prepare. Organiser and event scoped summaries, uncapped licence and invite subscriptions. | — | 2026-12-31 | — |
| 17.02 | Show event readiness | Organizer Prepare dashboard | 07,08 | 🟢 Completed | OrganiserOperationsPanel.tsx, tests/kapt-organiser.mjs | — | Show event readiness per §13 | Prepare showed one fully ready workspace versus a target of 80 and a venue countdown in the fixture. | — | 2026-12-31 | — |

### 18 Organizer Live dashboard · §13

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 18.01 | Show attendance | Organizer Live dashboard | 07,08 | 🔵 In Progress | phase4Service.ts, OrganiserOperationsPanel.tsx | — | Show attendance per §13 | Live engagement subscription scoped to selected organiser and event. Stand visits unique per stand only. | No event-wide attendance source. Scans do not prove attendance. | — | — |
| 18.02 | Surface incidents | Organizer Live dashboard | 07,08 | 🟢 Completed | OrganiserOperationsPanel.tsx, phase4Service.ts, firestore.rules, tests/kapt-organiser.mjs, tests/kapt-authorization.mjs, tests/kapt-incident-rules.mjs | exhibitionIncidents | Surface incidents per §13 | node tests/kapt-organiser.mjs in Chrome logged a Critical incident from the Live overview, showed it as 1 open, resolved it with confirmation, and kept it out of another exhibition. node tests/kapt-incident-rules.mjs passed create denial for a foreign or missing exhibition, one owned resolve and denial of repeat resolve and reopen. Foreign client access stayed denied. | Organiser-owned log only; Customer Care incidents are not exposed because no authenticated organiser callable exists | 2027-01-01 | — |

### 19 Organizer Results dashboard · §13

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 19.01 | Aggregate participation | Organizer Results dashboard | 07,08 | 🟢 Completed | OrganiserOperationsPanel.tsx, phase4Service.ts, tests/kapt-organiser.mjs | — | Aggregate participation per §13 | Chrome 1440 and 820 verified 61 stand summaries, 122 per-stand visits, 185 scans and Analytics. Switched event excluded later updates. | — | 2026-12-31 | — |
| 19.02 | Protect exhibitor details | Organizer Results dashboard | 07,08 | 🟢 Completed | OrganiserOperationsPanel.tsx, tests/kapt-organiser.mjs | — | Protect exhibitor details per §13 | Chrome emulator organiser read authorised stand totals and Analytics, but a direct private lead list request was denied by Firestore. No rules changed. | — | 2026-12-31 | — |

### 20 Organizer license distribution · §10

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 20.01 | Assign individual keys | Organizer license distribution | 11 | 🟢 Completed | care/license-service.mjs, tests/kapt-distribution.mjs | moduleLicenses, moduleAssignments (emulator only) | Assign individual keys per §10 | node tests/kapt-distribution.mjs passed. Owner-only assignment of a generated key with name, email and optional stand. Duplicate exhibitor email refused in any case or spacing. Inventory counts matched. | Client callable stays closed until delivery recovery | 2026-12-31 | — |
| 20.02 | Validate bulk imports | Organizer license distribution | 11 | 🟢 Completed | care/license-service.mjs, tests/kapt-distribution.mjs | moduleLicenses, moduleAssignments (emulator only) | Validate bulk imports per §10 | node tests/kapt-distribution.mjs passed. CSV header mapping, quoted fields, wrong field counts, duplicate exhibitor rows, invalid rows, inventory exhaustion and per-row error report. Valid rows were assigned without restarting the import. | Excel upload and client callable stay closed until delivery recovery | 2026-12-31 | — |
| 20.03 | Send authorised invitations | Organizer license distribution | 11 | 🟢 Completed | care/license-service.mjs, tests/kapt-distribution.mjs | moduleLicenses, licenseInvitations, licenseMail (emulator only) | Send authorised invitations per §10 | node tests/kapt-distribution.mjs passed. Allocation owner queues an invitation for an assigned license with exhibition, stand, modules and invite count. Re-invite queues again. Foreign accounts, unverified users and non-assigned licenses rejected. No raw key in invitation or mail queue. | External delivery and recovery remain blocked by 10.03 delivery channel. Queue only, no mail sent | 2026-12-31 | — |

### 21 Partner dashboards · §14

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 21.01 | Adapt partner priorities | Partner dashboards | 07 | 🟢 Completed | PartnerDashboardPanel.tsx, phase3Service.ts, useSyncedNotifications.ts, firestore.rules, tests/kapt-partner.mjs | projects, commissions (optional exhibitionId) | Adapt partner priorities per §14 | node tests/kapt-partner.mjs passed. Chrome verified the primary action stayed Active projects for a Live installation, moved to Review settlements after completion, then to Review briefs with Prepare phase context for an upcoming brief. Phase context shows in the header. | Legacy projects and commissions without exhibitionId fall back to a unique exhibition-name match; ambiguous names are ignored. | 2027-01-01 | — |
| 21.02 | Track orders and settlements | Partner dashboards | 07 | 🟢 Completed | PartnerDashboardPanel.tsx, phase3Service.ts, tests/kapt-partner.mjs | — | Track orders and settlements per §14 | 41 projects previously showed 30 and missed the active installation. Chrome proved 40 completed, 1 active, 3 open and 38 paid invoices. Filtered destinations and project completion passed. | — | 2026-12-31 | — |

### 22 Visitor experience · §14

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 22.01 | Review mobile directory | Visitor experience | 03 | 🟢 Completed | PublicCalendarPage.tsx, phase4Service.ts, tests/kapt-directory.mjs | — | Review mobile directory per §14 | UI standards, tsc, build and Chrome 390/820/1440 passed using 51 temporary stands. Verified saved state across reload, removal, empty recovery and meeting filtering without creating leads. | Directory review only. No public category or floor plan data. Larger events load all active profiles. | 2027-01-02 | — |
| 22.02 | Verify meetings and check-in | Visitor experience | 03 | 🟢 Completed | tests/visitor-flow.mjs | — | Verify meetings and check-in per §14 | Chrome 390, 820, 1440 passed. Verified QR lead consent and purpose, separate stands, appointment and lead creation, reload, wrong key rejection, rescheduled lock and cancellation with booking access removal. QR check-in is not event attendance. | — | 2027-01-02 | — |

### 23 Salesperson dashboard · §14

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 23.01 | Build mobile sale | Salesperson dashboard | 09 | ⚪ Pending | — | — | Build mobile sale per §14 | — | — | — | — |
| 23.02 | Verify customer access | Salesperson dashboard | 09 | ⚪ Pending | — | — | Verify customer access per §14 | — | — | — | — |

### 24 Sales and commission management · §15

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 24.01 | Reconcile payments | Sales and commission management | 09 | 🔵 In Progress | care/payment-service.mjs, tests/kapt-sales.mjs | modulePayments, moduleLedger (emulator only) | Reconcile payments per §15 | node tests/kapt-sales.mjs passed. An authorised admin confirms payment against a frozen snapshot with method and reference. Wrong method, blank reference, negative or excessive commission, archived exhibition and non-admin requests are rejected. Retry with the same request returns the stored payment; another request on the same snapshot or a reused reference is refused. The $40, $80 and $100 packages record $4, $8 and $10 salesperson commission, separate provider commission and platform revenue, plus one credit ledger entry. | Reopened: internal service only. No authenticated callable and no dashboard wiring yet. No payment provider is called. Keep open until wired into the sales and commission dashboard | 2027-01-01 | — |
| 24.02 | Handle commission reversals | Sales and commission management | 09 | 🔵 In Progress | care/payment-service.mjs, tests/kapt-sales.mjs | modulePayments, moduleLedger, accountEntitlements, priceSnapshots (emulator only) | Handle commission reversals per §15 | node tests/kapt-sales.mjs passed. Admin refund and dispute reversals mark the payment and snapshot, reverse salesperson and provider commission with a separate debit ledger entry, and keep the request idempotent. A second reversal, invalid kind, blank reason, non-admin request and unpaid payment are rejected. The active entitlement is suspended when no other paid package remains for the account and exhibition. | Reopened: internal service only. No authenticated callable and no dashboard wiring yet. Reverse of an already paid commission is not implemented. Keep open until wired into the sales and commission dashboard | 2027-01-01 | — |

### 25 Customer Care dashboard · §14

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 25.01 | Group queues | Customer Care dashboard | 03 | 🟢 Completed | CustomerCare.tsx, StaffShell.tsx, tests/kapt-staff.mjs | — | Group queues per §14 | DS2 Tickets combines queues for agents and managers. Chrome preserved search on conversation return and restored Overdue after a fresh preview login. Plain reload reaches the staff sign-in gate. | — | 2026-12-31 | — |
| 25.02 | Verify manager escalation | Customer Care dashboard | 03 | 🟢 Completed | tests/kapt-escalation.mjs, tests/kapt-staff.mjs | — | Verify manager escalation per §14 | Isolated backend escalation created one scoped manager alert and one audit event on retry, left assignment and status intact and queued no mail. Agent and manager UI filtered by scope. | — | 2026-12-31 | — |

### 26 Super Admin dashboard · §14

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 26.01 | Group operational pages | Super Admin dashboard | 03 | 🟢 Completed | App.tsx, WorkspacePills.tsx, SuperAdminPage.tsx | — | Group operational pages per §14 | DS2 More groups existing shortcuts. Chrome verified Governance search, keyboard dismissal, focus return and Audit route. Separate pending events and account totals. | — | 2026-12-31 | — |
| 26.02 | Verify governance | Super Admin dashboard | 03 | 🟢 Completed | tests/staff-rules.mjs, tests/kapt-staff.mjs | — | Verify governance per §14 | Local rules denied grants from a prior login, expired or missing grants, direct grant writes and private mail. Active admin session passed. Audit route opened without changes. | — | 2026-12-31 | — |

### 27 Desktop and mobile separation · §16

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 27.01 | Route device experiences | Shared | 03 | ⚪ Pending | — | — | Route device experiences per §16 | — | — | — | — |
| 27.02 | Split bundles | Shared | 03 | ⚪ Pending | — | — | Split bundles per §16 | — | — | — | — |

### 28 Mobile Companion · §17

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 28.01 | Prepare overview | Shared | 27 | ⚪ Pending | — | — | Prepare overview per §17 | — | — | — | — |
| 28.02 | Live capture | Shared | 27 | ⚪ Pending | — | — | Live capture per §17 | — | — | — | — |
| 28.03 | Results review | Shared | 27 | ⚪ Pending | — | — | Results review per §17 | — | — | — | — |
| 28.04 | Staff summaries | Shared | 27 | ⚪ Pending | — | — | Staff summaries per §17 | — | — | — | — |

### 29 Companion device pairing · §18

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 29.01 | Issue short pairing challenge | Shared | 13 | ⚪ Pending | — | — | Issue short pairing challenge per §18 | — | — | — | — |
| 29.02 | Approve and revoke restricted session | Shared | 13 | ⚪ Pending | — | — | Approve and revoke restricted session per §18 | — | — | — | — |

### 30 Role-specific onboarding · §11

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 30.01 | Remove optional friction | Shared | 13 | 🟢 Completed | src/pages/onboarding, care/exhibitor.mjs, care/partner.mjs, setup tests | — | Remove optional friction per §11 | UI standards, tsc, build, exhibitor-setup, exhibitor-public, partner-setup and organiser-setup passed locally in Chrome against emulators. Covers resume, consent, review, activation and public access requests. | — | 2027-01-02 | — |
| 30.02 | Provide replayable guidance | Shared | 13 | 🟢 Completed | DashboardUtilities.tsx, StaffShell.tsx, App.tsx, Stand.tsx, tests/kapt-guidance.mjs | — | Provide replayable guidance per §11 | UI standards, tsc, build and Chrome keyboard checks passed for seven roles at 1440 and 820 and visitor at 390. Checked Enter, Space, Escape, focus return and replay. | — | 2027-01-02 | — |

### 31 Intelligent greetings and notifications · §20

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 31.01 | Personalise greeting | Shared | 08 | 🟢 Completed | DashboardHeader.tsx, ExhibitorPlanWorkspace.tsx | — | Personalise greeting per §20 | Chrome asserted live and reporting greetings using the signed-in preview name. Other shared overview headers use device local time. | — | 2026-12-31 | — |
| 31.02 | Scope transition notices | Shared | 08 | 🟢 Completed | care/scope-service.mjs, care/entitlement-scan.mjs, tests/kapt-scope.mjs | notificationEvents, workspaceScopeNotices (emulator only) | Scope transition notices per §20 | node tests/kapt-scope.mjs passed. First run stores a baseline without notices. Scope changes queue one personalised event for exhibition open, close, review end and expiry, with allowed event fields, exhibitor overview destination and no repeat at the same clock. Suspended entitlements and invalid schedules queue nothing. | Internal service only. The scheduled job is not exported or deployed. Notices are queued in Firestore only, no email or push delivery | 2027-01-01 | — |

### 32 Reports and analytics · §19

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 32.01 | Check ROI inputs | Shared | 16 | 🟢 Completed | roi.ts, ExhibitorReportsPanel.tsx, phase5Service.ts | — | Check ROI inputs per §19 | Unit checks and Chrome form passed. Invalid exponent rejected and zero profit with no spend requests expenditure. Print generation not exercised. | — | 2026-12-31 | — |
| 32.02 | Separate opportunity and revenue | Shared | 16 | 🟢 Completed | roi.ts, phase5Service.ts, ExhibitorPlanWorkspace.tsx | — | Separate opportunity and revenue per §19 | Unit checks passed for estimates, profit and spend. Chrome showed estimated pipeline separately from paid and committed costs. | — | 2026-12-31 | — |

### 33 Download and export centre · §19

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 33.01 | List available downloads | Shared | 32 | 🟢 Completed | ExhibitorReportsPanel.tsx, phase2/4/5Service.ts, tests/kapt-downloads.mjs | — | List available downloads per §19 | UI standards, TypeScript, build and Chrome localhost at 1440/820 passed. Seven CSVs checked including 101 contacts, 61 meetings, 51 expenses, formula neutralisation and empty inventory. Archive and version tracking separate. | — | 2027-01-01 | — |
| 33.02 | Generate archive | Shared | 32 | 🟢 Completed | phase5Service.ts, src/platform/archive.ts, ExhibitorReportsPanel.tsx, tests/kapt-archive.mjs, tests/kapt-downloads.mjs | — | Generate archive per §19 | node --import tsx tests/kapt-archive.mjs passed signature, manifest and omission rules. Chrome checked the downloaded ZIP includes 01_Leads, 02_Meetings, 03_Reports, 04_Finances and 07_Stand_Documents files plus manifest with version archive-2026-1. | Export runs on demand in the browser, not as a background worker. Invoices and contracts are omitted because this workspace export has no such records | 2027-01-01 | — |
| 33.03 | Track fresh versions | Shared | 32 | 🟢 Completed | src/platform/archive.ts, ExhibitorReportsPanel.tsx, tests/kapt-archive.mjs, tests/kapt-downloads.mjs | — | Track fresh versions per §19 | Unit checks passed matching and changed signatures. Chrome showed Archive up to date after the ZIP download, Updated version available after a new lead arrived, then Archive up to date after the lead was removed. | Version record is per workspace in browser storage only, not synced across devices | 2027-01-01 | — |

### 34 Workspace closure and archiving · §19

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 34.01 | Schedule reminders | Shared | 33 | 🟢 Completed | care/closure-service.mjs, care/entitlement-scan.mjs, tests/kapt-closure.mjs | notificationEvents, workspaceClosureReminders, downloadRecords (emulator only) | Schedule reminders per §19 | node tests/kapt-closure.mjs passed closure reminders at results welcome, 14-day, 7-day, 3-day, 24-hour and expiry stages. Each stage queues one notification event with title, description, reports destination and exhibition fields. Owner-only download completion suppresses the 7-day and 24-hour download reminders; closure notice still queues. Suspended, Live-only and invalid-schedule entitlements queue nothing. | Internal service only. The scheduled job is not exported or deployed. Notifications are queued in Firestore only, no email or push delivery | 2027-01-01 | — |
| 34.02 | Restrict expired workspace | Shared | 33 | 🟢 Completed | care/schedule-service.mjs, tests/kapt-closure.mjs | accountEntitlements (emulator only) | Restrict expired workspace per §19 | node tests/kapt-closure.mjs passed. requireWorkspaceAccess allows a licensed workspace in its valid period, rejects a workspace after resultsEnd with Workspace expired, rejects suspended, unlicensed and unverified requests and enforces module ownership. Existing client lifecycle already locks expired workspace edits in read-only mode. | Internal guard is not yet called by existing mutation callables. No production deployment | 2027-01-01 | — |

### 35 Multiple exhibition management · §22

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 35.01 | Switch active event | Shared | 03 | 🟢 Completed | ExhibitorPlanWorkspace.tsx, tests/kapt-workspace.mjs | — | Switch active event per §22 | Chrome changed between two owner workspaces with identical event names, preserved selection on reload, returned to the original. | — | 2026-12-31 | — |
| 35.02 | Isolate subscriptions | Shared | 03 | 🟢 Completed | ExhibitorPlanWorkspace.tsx, tests/kapt-workspace.mjs | — | Isolate subscriptions per §22 | New lead updated only the selected workspace. Switching back and removing that lead did not affect the current overview. Guarded in-flight refreshes from overwriting newer stream results. | — | 2026-12-31 | — |

### 36 Performance optimization · §23

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 36.01 | Measure cached transitions | Shared | 03 | 🟢 Completed | tests/kapt-transitions.mjs, tests/workspace-fixture.mjs | — | Measure cached transitions per §23 | node tests/kapt-transitions.mjs in Chrome measured in-page click to ready target without a concurrent build. Exhibitor: builders 139.2 ms, orders 39.1 ms, budget 50.9 ms, checklist 35.0 ms. Organiser: Invitations 61.2 ms, Licences 29.6 ms, Managed exhibitions 43.8 ms. Partner: Briefs 62.4 ms, Projects 26.5 ms, Quotations 26.1 ms, Commissions 15.7 ms. All 11 cached transitions were under the 200 ms target. | Local workspace fixture only. Excludes auth, backend latency and production networks. Single pass, not a sustained performance guarantee | 2027-01-01 | — |
| 36.02 | Trim unused modules | Shared | 03 | 🟢 Completed | package.json, package-lock.json, bun.lock | — | Trim unused modules per §23 | Removed 8 unused packages from package.json and both lockfiles: @google/genai, @hookform/resolvers, dotenv, express, @types/express, react-hook-form, zod and autoprefixer. TypeScript, UI standards, production build and the exhibitor, organiser, partner and dashboard-state browser tests passed. | Kept react-is because recharts imports it directly; the build fails without it. Built app and dashboard chunk sizes stayed unchanged because the removed packages were not bundled. | 2027-01-01 | — |

### 37 Security and permission verification · §21

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 37.01 | Verify server authorisation | Shared | 03 | 🟢 Completed | tests/kapt-authorization.mjs | — | Verify server authorisation per §21 | node tests/kapt-authorization.mjs passed. Client rules from firestore.rules denied read, create, update and delete on 18 private and module-model paths. Internal services rejected unverified users, missing references, non-owners and non-admins. Existing activation, distribution, inventory, key, staff-rule and care-rule tests also passed. | Verification only, no production deployment. Existing callable functions were not re-deployed | 2027-01-01 | — |
| 37.02 | Test negative access | Shared | 03 | 🟢 Completed | tests/kapt-authorization.mjs | — | Test negative access per §21 | node tests/kapt-authorization.mjs passed negative access for moduleAllocations, issuances, moduleLicenses, moduleAssignments, licenseInvitations, licenseMail, accountEntitlements, priceSnapshots, modulePayments, moduleLedger, exhibitionScheduleOverrides, staff, care and admin paths. Server negative calls rejected unverified accounts, foreign owners and non-admins. | Local emulator rules only. Live security rules were not changed or deployed | 2027-01-01 | — |

### 38 Data migration and compatibility · §21

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 38.01 | Preserve prior contracts | Shared | 37 | ⚪ Pending | — | — | Preserve prior contracts per §21 | — | — | — | — |
| 38.02 | Rehearse rollback | Shared | 37 | ⚪ Pending | — | — | Rehearse rollback per §21 | — | — | — | — |

### 39 End-to-end testing · §24

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 39.01 | Run workflow suite | Shared | 37 | ⚪ Pending | — | — | Run workflow suite per §24 | — | — | — | — |
| 39.02 | Collect browser evidence | Shared | 37 | ⚪ Pending | — | — | Collect browser evidence per §24 | — | — | — | — |

### 40 Final visual and functional audit · §25

| ID | Task | Dashboard | Depends | Status | Files | DB | Acceptance | Tests | Issues | Date | Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 40.01 | Compare visuals | Shared | 39 | ⚪ Pending | — | — | Compare visuals per §25 | — | — | — | — |
| 40.02 | Assess release readiness | Shared | 39 | ⚪ Pending | — | — | Assess release readiness per §25 | — | — | — | — |
