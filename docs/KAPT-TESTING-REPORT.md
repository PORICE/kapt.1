# KAPT TESTING-REPORT

Acceptance targets only. No passes implied.

MANDATORY TESTING

Before considering implementation complete, verify the following scenarios.

| Test | Expected result |
|---|---|
| Open developer mode | One-click access |
| Switch developer role | Correct dashboard appears |
| Switch Prepare to Live | Navigation and cards update |
| Switch Live to Results | Reporting experience appears |
| Preview Companion | Single-screen mobile experience |
| Exit developer mode | Original session restored |
| Simulate payment | No genuine transaction |
| Purchase one module | $40 |
| Purchase two modules | $80 |
| Purchase three together | $100 |
| Purchase during exhibition | Prepare unavailable |
| Generate 300 authorized keys | 300 unique keys |
| Exceed license inventory | Generation rejected |
| Redeem license | Correct workspace activated |
| Redeem key twice | Unauthorized reuse prevented |
| Activate on mobile | Companion opens |
| Connect companion | Device synchronizes |
| Disconnect companion | Access revoked |
| Visitor opens phone | Complete visitor experience |
| Salesperson opens phone | Mobile sales interface |
| Sale worth $100 | $10 commission |
| Sale worth $40 | $4 commission |
| Exhibition opens | Appropriate Live transition |
| Exhibition ends | Appropriate Results transition |
| Live-only customer | Basic lead retrieval available |
| Download everything | Complete authorized archive |
| Finish downloads early | Paid access remains valid |
| Results expires | Workspace closes |
| Switch exhibitions | Data remains isolated |
| Unauthorized route | Backend rejects access |
| Missing information | Meaningful empty state |
| Slow network | Appropriate loading feedback |
| Failed export | Retry available |
| Existing customer migration | Existing valid access preserved |

Test across desktop browsers, common laptop screen sizes, iPhone Safari, Android Chrome and supported tablets.

Capture visual evidence for important screens and record the results.

---

Baseline 5e9578e · localhost Vite, Chrome 1440×960 fresh context, emulator exhibitor quick login to visible main h1 6015 ms. One sample includes sign-in and dev compilation. Evidence build/kapt-before.png. Not a production benchmark.

Dev dialog opens and closes with Escape and restores URL and focus. Second and third fresh-context runs 3097 and 2915 ms after Vite warmed. Not evidence of production speedup. Tested role frame entry, not individual workflows.

Desktop screenshot build/kapt-dev.png shows both legacy and simulated information. Split these views to avoid ambiguity. Device presets verify CSS widths only.

DS2 refactor · node tests/kapt-studio.mjs passed including Escape from dashboard with expanded Hot metric. Node strip-types platform assertions, TypeScript, UI standards and Vite build passed. Vite still warns about native config compatibility and large chunks.

1024×900 reduced motion Chrome · original design-system-2 overview retained 20/16/50/14. Motion demo switched to Year. Active role foreground white and background #2f2f2f. Keyboard focus stayed inside dialog and Escape closed it. Screenshots build/kapt-tablet.png, build/kapt-simulator.png, build/kapt-phone.png.

node tests/kapt-keys.mjs and node tests/kapt-inventory.mjs passed. Local Firestore on 8188. Temporary 301-unit allocation cleaned up after verification. Server-side service tested directly, no client endpoint or email test.

Inventory checks passed against private test records. Deliberately undercounting by one blocked further generation. Suspended allocation rejected. No actual payment, billing or customer change.

DS2 Overview chart and folds now shared across the gallery and role simulator. Chart values partition the synthetic summary total. New screenshot build/kapt-tablet.png. No new frontend components.

Release remains blocked. Existing production flows have not migrated to the new module model. Verify individual account authorisation, schedule authority, signed delivery, payments, redemption, companion and session boundaries before any deployment. No physical device coverage yet.

Context audit: project membership used exhibitionName as a fallback even when a project belonged to a different brief. Two events with matching titles could mix records. Workspace and organiser selections use useSelection and are stored by account.

Isolated duplicate event and workspace QA-22 added to the local emulator and removed after test. Used a separate Chrome context. Switch control only appears with multiple workspaces. No client access changes.

Both appointment queries now constrain workspace before the 60-row cap. The 60 appointments per workspace, 100 leads and 30 team member caps remain a reporting limitation.

Local Chrome on localhost:3000 · 2026-12-31 · tests/kapt-workspace.mjs passed workspace switching, reload, 51-task readiness, Live team and meeting, capture dialog, stand QR, reporting follow-up and totals at 1440 and 820, Performance and Downloads, invalid and zero profit. Temporary emulator fixtures removed. No publication, remote delivery or real purchases. UI standards, platform assertions, TypeScript, Vite build and studio checks passed. Vite reports large bundles and future native config compatibility warnings.

2026-12-31 · 36.01 · Local click to heading, one sample during build: Stand briefs 370 ms, Rental orders 179 ms, Committed 402 ms, Tasks 267 ms. Heading only, no backend latency claim. Evidence from tests/kapt-workspace.mjs under build/kapt-{prepare,live,results-1440,results-820}.png on localhost:3000.

2026-12-31 · Organiser Chrome 1440 and 820 · 61 temporary workspaces and engagement records. 1 ready, target 80. QR 183 to 184 live, switched event isolated change to 185, results 122 stand visits, 61 appointments. Private leads list denied. Synthetic fixtures removed. No production tests.

2026-12-31 · Partner Chrome 1440 and 820 · 41 synthetic projects and invoices, active installation, open issued, overdue and disputed commissions, 38 paid. Project stage update changed the primary shortcut to settlements. No real finance actions. Files build/kapt-partner-{before,after}-{1440,820}.png.

2026-12-31 · Staff emulator · 1440 and 820 Chrome queue search and detail return, scoped escalations, Overdue after explicit preview re-login. Plain refresh asked for staff login. Admin Governance search, Escape, focus restoration and audit. Isolated tests/kapt-escalation.mjs and tests/staff-rules.mjs passed. No external emails. Screens build/kapt-{agent,manager,admin}-{before,after}-{1440,820}.png and build/kapt-admin-governance.png.

2026-12-31 · DS2 exhibitor Overview More · localhost Chrome, 40 requestAnimationFrame intervals per width/mode, one sample per condition. Normal/reduced at 1440: 53/80 ms before, 54/68 ms after. 820: 44/60 ms before, 48/60 ms after. Two visible blur layers before, zero after. No general speedup inferred. One frame above 34 ms on reduced desktop both runs. Reports in build/kapt-profile-before.json and build/kapt-profile-after.json.

2026-12-31 · 12.01 · node tests/kapt-activation.mjs against local Firestore emulator passed paste normalization, invalid and reserved codes, account matching, closed statuses, suspended allocation and archived exhibition. Read-only validation left the license record unchanged. node tests/kapt-inventory.mjs and node tests/kapt-keys.mjs still pass.

2026-12-31 · 12.02 · node tests/kapt-activation.mjs passed a two-account race for one code: one activation, one account entitlement and replay rejection. A same-account race also granted one entitlement. No raw key appeared in the stored license or entitlement. Cleanup removed all temporary emulator records.

2026-12-31 · 12.03 · node tests/kapt-activation.mjs passed a second package extending one account entitlement from Prepare+Live to Prepare+Live+Results with both fingerprints and allocations linked. A duplicate module code was refused and stayed generated. node tests/kapt-inventory.mjs still passes. Temporary emulator fixtures removed.

2026-12-31 · 20.01 · node tests/kapt-distribution.mjs against the local Firestore emulator passed owner-only individual assignment, name and email trimming, optional stand number, duplicate exhibitor refusal across case and spacing, invalid input guards and matching inventory counts. Stored records held no raw key. node tests/kapt-activation.mjs and node tests/kapt-inventory.mjs still pass. Temporary records removed.

2026-12-31 · 20.02 · node tests/kapt-distribution.mjs passed CSV header mapping, BOM and quoted comma fields, a wrong-field-count row, duplicate exhibitor rows, invalid fields, partial success with valid rows assigned, inventory exhaustion and per-row error report. No raw key appeared in the report. node tests/kapt-activation.mjs and node tests/kapt-inventory.mjs still pass. Temporary records removed.

2026-12-31 · 20.03 · node tests/kapt-distribution.mjs passed owner-only invitation queueing for an assigned license, exhibition, stand and module text, re-invite counting, rejection of unassigned, revoked, foreign and unverified requests, and no raw key in the invitation or queued mail. Nothing was sent externally. node tests/kapt-activation.mjs, node tests/kapt-inventory.mjs and node tests/kapt-keys.mjs still pass. Temporary records removed.

2026-12-31 · 09.03 · node tests/kapt-pricing.mjs against the local Firestore emulator passed all seven package totals, commission, saving, duplicate and empty module rejection, invalid prices, unverified user rejection, frozen snapshot on a retry with changed prices, request owner and payload guard, and archived exhibition rejection. node tests/kapt-activation.mjs, node tests/kapt-distribution.mjs and node tests/kapt-inventory.mjs still pass. Temporary records removed.

2027-01-01 · 02.02 · Chrome passed ten catalogue routes, the public sample stand, unavailable stand and DS2 Leads. Other entries source mapped only.

2027-01-01 · 02.03 · Chrome verified reload and browser Back at 1440/820, detail return after reload and rejection of a mismatched scope. Search text stays out of URLs. Baseline and updated captures under build/kapt-links-{before,after}-{1440,820}.png.

2027-01-01 · 33.01 · UI standards, TypeScript, build and Chrome localhost at 1440/820 passed. Seven CSVs checked including 101 contacts, 61 meetings, 51 expenses, formula neutralisation and empty inventory. Archive and version tracking separate.

2027-01-01 · 08.03 · node --import tsx tests/kapt-schedule.mjs against the local Firestore emulator passed schedule instants from exhibition dates and IANA zone, DST changes, parity with the shared client schedule and access rules, server clock resolution from the stored entitlement, missing, suspended and Live-only states, postponement, an audited override and fail-closed rejection of blank dates, bad zones, invalid ranges, unauthorised or incomplete overrides and unverified users. Temporary records removed.

2027-01-01 · 24.01 · node tests/kapt-sales.mjs against the local Firestore emulator passed admin-only reconciliation against frozen snapshots, invalid method, reference and commission rejection, exact $4/$8/$10 salesperson commission with separate provider commission and platform revenue, duplicate request and reused reference guards, credit ledger entries and archived exhibition rejection. Temporary records removed.

2027-01-01 · 24.02 · node tests/kapt-sales.mjs passed refund and dispute reversals, idempotent retry, second reversal rejection, debit ledger entries, snapshot and payment states, and entitlement suspension when the last paid package is reversed. Temporary records removed.

2027-01-01 · 33.02 · node --import tsx tests/kapt-archive.mjs passed stable archive signatures, manifest fields and omission lists. node tests/kapt-downloads.mjs passed in Chrome against the local emulator: the downloaded ZIP contained the organised folders and manifest version archive-2026-1. TypeScript passed.

2027-01-01 · 33.03 · node --import tsx tests/kapt-archive.mjs passed fresh-version states. Chrome showed Archive up to date after download, Updated version available after a new lead, and Archive up to date after the lead was removed. Temporary records removed.

2027-01-01 · 37.01, 37.02 · node tests/kapt-authorization.mjs passed. Local Firestore rules denied read, create, update and delete by a verified client on 18 private and module-model paths. Internal license, schedule and payment services rejected unverified users, missing references, non-owners and non-admins. node tests/kapt-activation.mjs, tests/kapt-distribution.mjs, tests/kapt-inventory.mjs, tests/kapt-keys.mjs, tests/staff-rules.mjs and tests/customer-care-rules.mjs passed. No live rules or functions were deployed.

2027-01-01 · 34.01 · node tests/kapt-closure.mjs against the local Firestore emulator passed reminder stage boundaries and content, one-time queueing, retries, owner-only and idempotent download completion, suppression of the 7-day and 24-hour download reminders, a closure notice after expiry, skip of Live-only and suspended accounts, and fail-closed invalid exhibition dates. Temporary records removed.

2027-01-01 · 34.02 · node tests/kapt-closure.mjs passed the workspace guard: licensed workspace allowed, expired workspace refused after resultsEnd, suspended, unlicensed and unverified requests rejected, unknown and unowned modules rejected. Temporary records removed.

2027-01-01 · 31.02 · node tests/kapt-scope.mjs against the local Firestore emulator passed baseline run, personalised opening and wrap notices, Live-only review and expiry notices, one notice per change, allowed event fields, suspended account skip and fail-closed invalid schedule. Temporary records removed.

2027-01-01 · 21.01 · node tests/kapt-partner.mjs in Chrome passed project and invoice counts, filtered destinations, Live Active projects priority, Results Review settlements after completion, and Prepare Review briefs with Prepare phase context when an upcoming brief was added. TypeScript and node tests/ui-standards.mjs passed. Temporary records removed.

2027-01-01 · 14.01 · node tests/kapt-workspace.mjs in Chrome passed workspace routes, stand briefs and tasks shortcuts, then verified the Documents stand timeline and contract showed Fabrication, Preview Partner, $5,000, accepted scope and brief dimensions. TypeScript, build and node tests/ui-standards.mjs passed. Temporary records removed.

2027-01-01 · 14.02 · node tests/kapt-workspace.mjs in Chrome passed the Budget purchases and invoices card with rental order KEX-QA-1001, stand contract, QA invoice document and rental invoice. Two identical synced order expenses displayed once and produced $1,700 committed and $1,300 paid with one duplicate-cost notice. TypeScript, build and node tests/ui-standards.mjs passed. Temporary records removed.

2027-01-01 · 18.02 · node tests/kapt-organiser.mjs in Chrome logged a Critical live incident, showed 1 open, resolved it and showed 0 open, then confirmed another exhibition did not show it. Local rules denied client access to exhibitionIncidents/inc-1 from a foreign account in tests/kapt-authorization.mjs. TypeScript, build and node tests/ui-standards.mjs passed. Temporary records removed.

2027-01-01 · 18.02 · node tests/kapt-incident-rules.mjs passed against an isolated local emulator project. It denied incident creation for an exhibition owned by another organiser and for a missing exhibition, allowed one resolve for an owned exhibition, and denied repeat resolve and reopen. TypeScript and build passed.

2027-01-01 · 16.01 · node tests/kapt-workspace.mjs in Chrome passed the Results summary card at 1440 and 820. It showed one dated follow-up outstanding, conversion rate Not tracked, $0 cost per lead, realised ROI Not calculated, download progress Not downloaded and 5 days left in the reporting window. The Budget duplicate synced expense fixture used a shared rentalOrder referenceId and still counted once. node tests/kapt-organiser.mjs, TypeScript, build and node tests/ui-standards.mjs passed. Temporary records removed.

2027-01-01 · 07.02 · node tests/kapt-dashboard-states.mjs in Chrome passed loading skeletons with no focusable controls, content after release, error panels with Retry, and retry recovery for exhibitor, organiser and partner overviews. It used the local workspace fixture and made no live calls. TypeScript, build and node tests/ui-standards.mjs passed.

2027-01-01 · 36.01 · node tests/kapt-transitions.mjs in Chrome measured cached transitions without a concurrent build using an in-page click and animation-frame loop after the overview data was warm. Exhibitor: Stand briefs 139.2 ms, Rental orders 39.1 ms, Budget 50.9 ms, Checklist 35.0 ms. Organiser: Invitations 61.2 ms, Licences 29.6 ms, Managed exhibitions 43.8 ms. Partner: Briefs 62.4 ms, Projects 26.5 ms, Quotations 26.1 ms, Commissions 15.7 ms. All 11 transitions were under the 200 ms target. The test uses the local workspace fixture and excludes auth, backend latency and production networks.

2027-01-01 · 36.02 · Removed 8 unused packages from package.json and both lockfiles. Restored react-is after the build showed recharts imports it directly. TypeScript, node tests/ui-standards.mjs, the Vite production build, tests/kapt-workspace.mjs, tests/kapt-organiser.mjs, tests/kapt-partner.mjs and tests/kapt-dashboard-states.mjs passed. The App chunk stayed at 867.65 kB (267.27 kB gzip) and the RoleWorkspacePage chunk stayed at 592 kB, so runtime bundle size did not change.

2027-01-01 · 13.01 · node tests/kapt-identity.mjs passed in Chrome using the local Auth and Firestore emulators. An unverified account with an existing exhibitor profile and workspace was held on the verification screen during direct dashboard navigation. Clicking verification before confirming the link showed an error. Resend created a fresh VERIFY_EMAIL code. After confirmation, the account opened the exhibitor workspace and read its profile. node tests/setup-foundation.mjs also passed registration, verification, draft resume, password recovery email and fresh sign-in. Production email delivery was not tested.

2027-01-01 · 13.02 · node tests/kapt-session.mjs passed in Chrome using the local Auth and Firestore emulators. A signed-in exhibitor returned to the dashboard after reload. After clearing saved storage, the reset link created a PASSWORD_RESET code, the emulator password reset completed, the old password was rejected and the new password restored the dashboard. Auth loading now finishes after profile or auth restore errors. Production email delivery and live token expiry were not tested.

2027-01-02 · 30.01 · UI standards, tsc, build, exhibitor-setup, exhibitor-public, partner-setup and organiser-setup passed locally in Chrome against emulators. Covers resume, consent, review, activation and public access requests.

2027-01-02 · 30.02 · UI standards, tsc, build and Chrome keyboard checks passed for seven roles at 1440 and 820 and visitor at 390. Checked Enter, Space, Escape, focus return and replay.

2027-01-02 · 22.02 · Chrome 390, 820, 1440 passed. Verified QR lead consent and purpose, separate stands, appointment and lead creation, reload, wrong key rejection, rescheduled lock and cancellation with booking access removal. QR check-in is not event attendance.

2027-01-02 · 22.01 · UI standards, tsc, build and Chrome 390/820/1440 passed using 51 temporary stands. Verified saved state across reload, removal, empty recovery and meeting filtering without creating leads.
