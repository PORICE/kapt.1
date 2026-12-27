# KAPT improvement tracker

[Availability settings](http://localhost:3000/build/availability-audit/index.html#0/light) · [Connect audit](http://localhost:3000/build/connect-audit/index.html#0/light) · [Lead update audit](http://localhost:3000/build/lead-update-audit/index.html#0/light) · [Lead creation audit](http://localhost:3000/build/lead-creation-audit/index.html#0/light) · [Rental package editor](http://localhost:3000/build/package-editor-standards/index.html#0/light) · [Rental cart and order history](http://localhost:3000/build/rental-cart-standards/index.html#0/light) · [Exclusives search](http://localhost:3000/build/exclusives-search-states/index.html#0/light) · [Public Calendar](http://localhost:3000/build/public-calendar-standards/index.html#0/light) · [Shared record lists](http://localhost:3000/build/record-list-filters/index.html#0/light) · [Super Admin tables](http://localhost:3000/build/admin-table-standards/index.html#0/light) · [Exhibitor Leads](http://localhost:3000/build/lead-list-states/index.html#0/light) · [Provider quote response](http://localhost:3000/build/provider-quote-editor/index.html#0/light) · [Partner quotation](http://localhost:3000/build/partner-quotation/index.html#0/light) · [Support requests](http://localhost:3000/build/support-standards/index.html#0/light) · [Create exhibition](http://localhost:3000/build/exhibition-form/index.html#0/light) · [Create shortcuts and CSV import](http://localhost:3000/build/create-shortcuts/index.html#0/light) · [Organiser confirmations](http://localhost:3000/build/organiser-notices/index.html#1/light) · [Exhibitor forms and checklist](http://localhost:3000/build/checklist-controls/index.html#0/light) · [Builders and Commissions](http://localhost:3000/build/shared-load-empty/index.html#0/light) · [Onboarding help](http://localhost:3000/build/onboarding-help/index.html#1/mobile) · [Invitation statuses](http://localhost:3000/build/invitation-status/index.html#0/light) · [Partner export scope](http://localhost:3000/build/partner-export-scope/index.html#0/light) · [Loading and empty states](http://localhost:3000/build/loading-standards/index.html#0/light) · [Invitation reminders](http://localhost:3000/build/invitation-reminders/index.html#0/mobile) · [Expense actions and audit](http://localhost:3000/build/expense-audit/index.html#0/mobile) · [Stand brief](http://localhost:3000/build/stand-brief-standards/index.html#0/light) · [Role preview audit](http://localhost:3000/build/role-preview-audit/index.html#0/light) · [Onboarding details](http://localhost:3000/build/onboarding-standards/index.html#0/light) · [Dashboard export audit](http://localhost:3000/build/dashboard-export-audit/index.html#0/light) · [Report export audit](http://localhost:3000/build/report-audit/index.html#0/light) · [Checklist audit](http://localhost:3000/build/checklist-audit/index.html#0/light) · [Marketplace audit](http://localhost:3000/build/listing-audit/index.html#0/light) · [Admin verification and Undo](http://localhost:3000/build/admin-undo/index.html#0/light) · [Unsaved notes](http://localhost:3000/build/notes-navigation/index.html#0/mobile) · [Connect appointments](http://localhost:3000/build/connect-standards/index.html#0/mobile) · [Marketplace loading and empty states](http://localhost:3000/build/marketplace-feed/index.html#0/mobile) · [Marketplace forms](http://localhost:3000/build/marketplace-forms/index.html#0/light) · [Quote search, withdrawal and listing shortcut](http://localhost:3000/build/quote-search/index.html#0/mobile) · [Search, access and messages](http://localhost:3000/build/inbox/index.html#0/mobile) · [Checklist, notes and leads](http://localhost:3000/build/checklist/index.html#0/mobile) · [Amounts and forms](http://localhost:3000/build/money/index.html#0/light) · [Forms, search and mobile comparisons](http://localhost:3000/build/standards/index.html#2/light) · [Table comparisons](http://localhost:3000/build/tables/index.html#1/light) · [Before and after](http://localhost:3000/build/shared/index.html#12/light) · [Search and filter on localhost](http://localhost:3000/docs/improvements.html) · [Developer handoff](DEVELOPER-HANDOFF.md) · [Live app](http://localhost:3000/)

1,165 individually tracked changes, behavioural checks and measures. The source is *KAPT Developer Handoff Super Page Instructions*, sections 3–8 and 11–13. The 17 extensions in §13 appear under their existing pages. Proposed additions retain the original numbers and priorities. A proposal may be a tab or drawer within a page.

For the full process and a worked example, see the [improvement implementation guide](IMPLEMENTATION-WORKFLOW.md).

## How to maintain this list

- Keep the ID stable. Append new items within their page without renumbering earlier entries.
- **To check** means current behaviour has not been verified. **Proposed** identifies an addition from §11. Neither label makes a claim about missing functionality.
- When work begins, set that row to **In progress**. Immediately after implementing it, set **Implemented**, record the date and a file or commit, and add the change to the history below.
- Set **Verified** only after checking the result. Record the test or reproduction steps and the outcome. For an existing feature that passes, record **Verified** with “Already present” and the evidence. Use **Blocked** with a specific reason for unresolved work.
- Update this Markdown file directly. The local viewer reads it on refresh. Keep the evidence column free of personal or production data.

## Change history

| Date | ID | Result and evidence |
| --- | --- | --- |
| 2026-12-27 | SH05-07 | Verified. Localhost Sales agent and lead tested at 1280 and 390px, admin at 1280px. Alert opened Clients and retained pending status after archive, reload and restore. |
| 2026-12-27 | SH05-08 | Verified. Localhost agent and manager at 1280 and 390px, admin at 1280px. Ticket assignment reached both staff inboxes. Opening the thread preserved Assigned. See notification-audit.md. |
| 2026-12-27 | SH05-08 | Implemented. CustomerCare and care/index.mjs connect staff ticket signals to the shared inbox without marking tickets resolved. |
| 2026-12-27 | SH05-07 | Implemented. StaffShell and StaffInbox provide Sales with role-limited links, history and preferences. |
| 2026-12-15 | Tracker | Created the inventory from the supplied brief. No application changes in this entry. |
| 2026-12-15 | SH01-01 | Implemented. DashboardHeader.tsx supplies page-specific descriptions for the four dashboards. |
| 2026-12-15 | SH01-02 | Implemented. DashboardHeader.tsx shows the selected event for organisers and adds the stand for exhibitors. No invented selection for platform or partner views. |
| 2026-12-15 | SH01-03 | Implemented. DashboardHeader.tsx positions page actions at the right. Organiser forms and the exhibitor checklist use the shared slot. Record-specific actions stay beside their records. |
| 2026-12-15 | SH01-04 | Implemented. StatusSummary.tsx ranks up to three non-empty exceptions above lists with status data. No strip for empty queues. |
| 2026-12-15 | SH01-05 | Implemented. Selecting a priority starts at page one, clears conflicting filters and selects the matching status. Select it again to reset. |
| 2026-12-15 | SH01-06 | Implemented. Show the total and up to four ranked counts from permitted records. Omit redundant summaries when only one non-actionable status exists. |
| 2026-12-15 | SH01-07 | Implemented. All clears filters. Each count targets its own state and exposes the selection to keyboard and screen reader users. |
| 2026-12-15 | SH01-08 | Implemented. AdminDataTable.tsx and RecordList.tsx keep search first and wrap filters at narrow widths. |
| 2026-12-15 | SH01-10 | Implemented. Click non-interactive cells in AdminDataTable.tsx to open the existing drawer. Keyboard users retain the detail button. The selected record follows live updates. |
| 2026-12-15 | SH01-11 | Implemented. RecordHistory in SuperAdminPage.tsx shows all loaded matching events, newest first, instead of the first eight. |
| 2026-12-15 | SH01-12 | Implemented. Opted in the existing lifecycle, partnership, account and payment controls for the matching admin drawers, retaining their disabled states and handlers. |
| 2026-12-15 | SH01-11 | Implemented. Fetch history by target type and ID on drawer open. The global feed limit of 25 no longer constrains record history. Added retry. |
| 2026-12-15 | SH01-12 | Implemented. Place actions before long history lists and allow controls to wrap on phones. |
| 2026-12-15 | SH01-01 | Verified. DashboardHeader.tsx supplies page-specific descriptions for the four dashboards. All 35 dashboard destinations rendered a heading and purpose. |
| 2026-12-15 | SH01-02 | Verified. DashboardHeader.tsx shows the selected event for organisers and adds the stand for exhibitors. No invented selection for platform or partner views. All 17 event and workspace checks passed. |
| 2026-12-15 | SH01-03 | Verified. DashboardHeader.tsx positions page actions at the right. Organiser forms and the exhibitor checklist use the shared slot. Record-specific actions stay beside their records. Licence and announcement forms toggled correctly. The checklist shortcut opened its destination. |
| 2026-12-15 | SH01-04 | Verified. StatusSummary.tsx ranks up to three non-empty exceptions above lists with status data. No strip for empty queues. Pending verification appeared first in the populated Accounts example. |
| 2026-12-15 | SH01-05 | Verified. Selecting a priority starts at page one, clears conflicting filters and selects the matching status. Select it again to reset. Pending replaced conflicting search text and returned only matching accounts. |
| 2026-12-15 | SH01-06 | Verified. Show the total and up to four ranked counts from permitted records. Omit redundant summaries when only one non-actionable status exists. Three account statuses produced four controls including All. |
| 2026-12-15 | SH01-07 | Verified. All clears filters. Each count targets its own state and exposes the selection to keyboard and screen reader users. Verified narrowed the list and All restored three accounts. |
| 2026-12-15 | SH01-08 | Verified. AdminDataTable.tsx and RecordList.tsx keep search first and wrap filters at narrow widths. Checked desktop and 320px Accounts layouts. |
| 2026-12-15 | SH01-09 | Verified. Already present in AdminDataTable.tsx. Accounts bulk controls stayed hidden until selection and disappeared when filtering hid the selection. |
| 2026-12-15 | SH01-10 | Verified. Click non-interactive cells in AdminDataTable.tsx to open the existing drawer. Keyboard users retain the detail button. The selected record follows live updates. Row and keyboard opening passed. Checkboxes stayed independent and Escape closed the drawer. |
| 2026-12-15 | SH01-11 | Verified. Fetch history by target type and ID on drawer open. The global feed limit of 25 no longer constrains record history. Added retry. Local fixture showed all ten matching entries and excluded unrelated history. Live Firestore untested. |
| 2026-12-15 | SH01-12 | Verified. Place actions before long history lists and allow controls to wrap on phones. Verify opened the confirmation from the drawer. Cancel left the fixture unchanged. |
| 2026-12-15 | SH06-05 | Admin records and drawer passed at 320px. Other table families remain. |
| 2026-12-15 | SH02-01 | Verified. Already present in AdminDataTable.tsx. Accounts headers stayed pinned after scrolling 240px with 25 rows. |
| 2026-12-15 | SH02-02 | Verified. Already present in AdminDataTable.tsx. User and Organisation toggled descending and ascending with aria-sort. |
| 2026-12-15 | SH02-03 | Implemented. AdminDataTable.tsx allows optional fields to be toggled while retaining identification and action controls. |
| 2026-12-15 | SH02-04 | Implemented. AdminDataTable.tsx and index.css reduce cell padding in compact mode while preserving action target sizes. |
| 2026-12-15 | SH02-05 | Implemented. AdminDataTable.tsx named views now restore density and columns alongside filters, search, sorting and page size. |
| 2026-12-15 | SH02-07 | Implemented. AdminDataTable.tsx matches visible data fields immediately, including formatted dates and money. Hidden columns no longer contribute. |
| 2026-12-15 | SH02-08 | Implemented. SuperAdminPage.tsx highlights literal matches in text cells without injecting HTML or changing native select options. |
| 2026-12-15 | SH02-10 | Implemented. AdminDataTable.tsx defaults to 25 and offers 50 and 100. Older ten-row views use 25. |
| 2026-12-15 | SH02-10 | Implemented. RecordList.tsx also offers 25, 50 and 100 on long lists and resets pagination on search, sort or filter changes. |
| 2026-12-15 | SH02-12 | Implemented. AdminDataTable.tsx keeps the whole filtered sort order in CSV and excludes hidden fields via explicit column keys. |
| 2026-12-15 | SH02-10 | Verified. tests/table-standards.mjs · Admin pagination displayed 25, 50 and all 51 rows at the three sizes. RecordList also uses these sizes. |
| 2026-12-15 | SH02-12 | Verified. tests/table-standards.mjs · CSV contained 48 filtered accounts across two pages in descending order, without hidden Role or unrelated accounts. |
| 2026-12-15 | SH02-03 | Verified. tests/table-standards.mjs · Columns hid Role while keeping account names and controls visible. |
| 2026-12-15 | SH02-04 | Verified. tests/table-standards.mjs · Compact switched density and persisted through view restore. |
| 2026-12-15 | SH02-05 | Verified. tests/table-standards.mjs · Team list restored query, descending order, hidden Role and compact rows after reset. |
| 2026-12-15 | SH02-07 | Verified. tests/table-standards.mjs · Searching organiser after hiding Role matched zero of 51 accounts. |
| 2026-12-15 | SH02-08 | Verified. tests/table-standards.mjs · Member 2 was marked in the matching text cells. |
| 2026-12-15 | SH02-09 | Verified. tests/table-standards.mjs · Already present. Accounts announced 11 matches from 51 and zero after an unmatched search. |
| 2026-12-15 | SH02-06 | Needs verification and All records tested in Accounts. |
| 2026-12-15 | SH02-13 | CSV excluded the hidden Role column and unmatched records in local tests. |
| 2026-12-15 | SH02-14 | Fixed portal click propagation in AdminDataTable.tsx. Reject opens its confirmation without the drawer. Cancel passed. |
| 2026-12-15 | SH02-15 | Inline Verify opened and cancelled successfully in Accounts. |
| 2026-12-15 | SH02-06 | Implemented. RecordList.tsx provides single-click views for organiser invitations and invoices, partner quotations and commissions, and each side of service requests. Select again to reset. |
| 2026-12-15 | SH03-08 | Implemented. useDraft.tsx saves immediately on edits in nine draft scopes. Older drafts remain readable. |
| 2026-12-15 | SH03-09 | Implemented. useDraft.tsx stores the time atomically with the draft, displays local time after successful writes and hides it on failure. |
| 2026-12-15 | SH06-05 | Implemented. DataViz.tsx and FunnelComparison.tsx share the mobile table rules. Preview-only design specimens remain unchanged. |
| 2026-12-15 | SH07-01 | Implemented. WorkspaceSearch.tsx opens with / outside editable controls and dialogs. Ctrl or Command K remains available. |
| 2026-12-15 | SH07-08 | Implemented. WorkspaceSearch.tsx displays separate groups for pages, actions and record types. |
| 2026-12-15 | SH07-09 | Implemented. WorkspaceSearch.tsx assigns unique jump letters to visible navigation entries, with a 1.2 second timeout. |
| 2026-12-15 | SH07-11 | Implemented. Press ? or open Keyboard shortcuts from search. An opt-out preserves Ctrl or Command K. |
| 2026-12-15 | SH04-05 | Implemented. LoadFailure.tsx · Names the failed operation in each of eight load paths. |
| 2026-12-15 | SH04-06 | Implemented. LoadFailure.tsx · Clarifies that saved session drafts survive retry. |
| 2026-12-15 | SH04-07 | Implemented. LoadFailure.tsx · Retry uses the original loader and disables repeated activation while busy. |
| 2026-12-15 | SH04-08 | Implemented. LoadFailure.tsx · Displays a short reference and logs only its operation and category locally. |
| 2026-12-15 | SH04-11 | Implemented. App.tsx shows offline status and slow connection hints when the browser provides network quality signals. |
| 2026-12-15 | SH07-13 | Implemented. SupportCenterPanel.tsx previews role, active page, relevant exhibition and browser family. Optional page information excludes URLs and private identifiers. |
| 2026-12-15 | SH02-11 | Implemented. AdminDataTable.tsx renders large desktop pages in measured groups with overscan. Full rendering remains available for keyboard, assistive technology and phones. |
| 2026-12-15 | SH05-06 | Implemented. Super Admin email log and preview display queued, sent, failed and bounced states. Legacy unconfirmed records stay Logged. |
| 2026-12-15 | SH02-06 | Verified. tests/standards-flows.mjs filtered 32 invitations to 27 and restored the full list. Other roles use the same RecordList control. |
| 2026-12-15 | SH02-11 | Verified. KAPT_LARGE table-standards test reached row 100 and exported all 128 matches with fewer than 100 rows mounted. Tab restored full rendering. |
| 2026-12-15 | SH03-08 | Verified. Session draft restored after navigating from Invitations to Overview and back. Writes happen immediately in useDraft.tsx. |
| 2026-12-15 | SH03-09 | Verified. Invitation draft time parsed as a valid timestamp and appeared beside the saved state. |
| 2026-12-15 | SH04-05 | Verified. Connect named the failed meeting and availability load in the offline fixture. |
| 2026-12-15 | SH04-06 | Verified. The retry panel describes saved session drafts. Invitation recovery passed on navigation. |
| 2026-12-15 | SH04-07 | Verified. Connect recovered in place on Retry and showed Upcoming meetings. |
| 2026-12-15 | SH04-08 | Verified. A simulated Connect failure displayed an eight-character reference. Log is local to the browser. |
| 2026-12-15 | SH04-11 | Verified. Offline status appeared on disconnection and cleared on reconnection. Slow hints depend on browser network support. |
| 2026-12-15 | SH05-06 | Verified. Seeded Queued, Sent, Failed and Bounced states rendered. A legacy Delivered log without a receipt stayed Logged. |
| 2026-12-15 | SH06-05 | Verified. At 375px invitations stack without page overflow, and admin records passed at 320px. Other operational tables use the same CSS. |
| 2026-12-15 | SH07-01 | Verified. Slash opened search from Overview and remained ordinary input in the email field. |
| 2026-12-15 | SH07-02 | Verified. Organiser search showed the loaded Design preview exhibition. |
| 2026-12-15 | SH07-03 | Verified. A seeded admin account appeared in Admin search and was absent in the exhibitor session. |
| 2026-12-15 | SH07-05 | Verified. Exhibitor search found Check lighting in the active workspace. |
| 2026-12-15 | SH07-08 | Verified. Search grouped Invitations separately from exhibition records and page navigation. |
| 2026-12-15 | SH07-09 | Verified. G then I returned to Invitations and the previous draft. |
| 2026-12-15 | SH07-11 | Verified. Question mark opened the shortcut guide. Escape closed it. |
| 2026-12-15 | SH07-13 | Verified. Contact support preview included organiser, announcements, Design preview and Chrome. No ticket sent. |
| 2026-12-15 | SH03-01 | In progress. Invitations, leads and support captured as single columns. Additional forms remain. |
| 2026-12-15 | SH03-04 | In progress. Email example and non-negative lead amount messages passed. |
| 2026-12-15 | SH03-05 | In progress. Email validation was absent while typing and appeared on Tab. |
| 2026-12-15 | SH03-06 | In progress. Two invitation errors appeared in a linked summary. Correcting the email cleared its error. |
| 2026-12-15 | SH03-07 | In progress. The first invalid contact and negative lead value each received focus after one submit. |
| 2026-12-15 | SH03-16 | In progress. Manual lead value below zero was blocked on mobile. Broader amount validation remains. |
| 2026-12-15 | SH04-12 | In progress. Simulated notes-only write waited offline and finished after reconnect. Real Firebase and tab closure not tested. |
| 2026-12-15 | SH04-13 | In progress. Simulated checklist batch waited offline and finished after reconnect. Real Firebase and tab closure not tested. |
| 2026-12-15 | SH06-06 | In progress. Connect retry recovered meeting list. Full phone booking remains. |
| 2026-12-15 | SH06-07 | In progress. At 375px a negative manual lead value was blocked and note-only sync passed against a test store. Live capture not tested. |
| 2026-12-15 | SH06-08 | In progress. At 375px the checklist toggle queued and acknowledged with a test store. Remaining phone tasks not yet tested. |
| 2026-12-15 | SH07-04 | In progress. Company names from organiser invitations are searchable. Full exhibitor index not yet verified. |
| 2026-12-15 | SH07-07 | In progress. Admin search opened the second ticket by ID. Requester-side lookup pending. |
| 2026-12-15 | SH07-10 | In progress. N opened announcements and lead capture. Other creation flows still need review. |
| 2026-12-15 | SH07-12 | In progress. Help drawer opened in Organiser. Other role and public entry points need verification. |
| 2026-12-15 | SH03-14 | Implemented. AmountInput.tsx displays USD for equipment, stand quotations, lead values, budgets and ROI. Service quotes use the entered currency. |
| 2026-12-15 | SH03-15 | Implemented. AmountInput.tsx shows grouped numbers on blur while keeping raw values for editing, screen readers and submission. |
| 2026-12-15 | SH03-16 | Implemented. Validated budget drafts no longer change totals on invalid input or cancellation. Expense, stock, rental and quote limits follow existing data bounds. Zero stock is preserved. |
| 2026-12-15 | SH03-14 | Verified. AmountInput displays the currency in eight fields. Checked USD in the budget, expense, ROI and inventory forms with tests/amount-fields.mjs. Service quotes use the entered currency. |
| 2026-12-15 | SH03-15 | Verified. Checked grouped amounts on blur, raw values during editing and submission of 12345.67. ROI retains fractional precision. |
| 2026-12-15 | SH03-16 | Verified. Local browser fixtures rejected negative budget, expense, ROI and stock values. Verified cancellation, isolated budget saves and zero stock submission. |
| 2026-12-15 | SH04-12 | Implemented. Team notes and lead notes now wait for sync without overwriting the budget. Failed saves keep the editor contents. Pending writes require the tab to stay open. |
| 2026-12-15 | SH04-13 | Implemented. Creation, starter tasks, toggles and deletion each commit with readiness in one Firestore batch. Pending writes use the shared sync indicator and block duplicate changes. |
| 2026-12-15 | SH06-08 | Verified. tests/checklist-phone.mjs at 375px covered invalid input, offline add, completion, Undo, named deletion and starter tasks with a test store. |
| 2026-12-15 | SH04-12 | Verified. Phone fixtures verified offline team and lead notes, reconnect, isolated notes writes, failure retention and retry. Keep the tab open until sync finishes. Live Firebase not tested. |
| 2026-12-15 | SH04-13 | Verified. Phone fixtures verified offline add, toggle and deletion through reconnection, plus one atomic starter batch. Keep the tab open for acknowledgement. No live writes. |
| 2026-12-15 | SH06-07 | Implemented. Added mobile autocomplete, record length limits, multi-line notes with a count, duplicate guidance and a save confirmation. |
| 2026-12-15 | SH06-07 | Implemented. A save previously remounted the whole dashboard and selected the first contact. Lead-only refresh now preserves the selected ID and filters. |
| 2026-12-15 | SH06-07 | Verified. tests/lead-phone.mjs at 375px rejected a duplicate on blur, focused the email on submit and saved the corrected contact with the right notes selected. Test data only. |
| 2026-12-15 | SH03-04 | ExhibitorPlanWorkspace.tsx · Checklist title and category now match the storage limits and require a date. Inline feedback and the summary explain how to correct invalid fields. Budget, expenses and equipment forms also use shared validation. |
| 2026-12-15 | SH03-05 | ExhibitorLeadsPanel.tsx · Lead email duplicates now validate on blur or submit. Correction clears the error as the email changes. |
| 2026-12-15 | SH03-06 | ExhibitorLeadsPanel.tsx · Duplicate lead email now appears in the shared error summary with a link to the affected field. |
| 2026-12-15 | SH03-07 | ExhibitorLeadsPanel.tsx · Manual capture returns focus to the existing email and keeps the draft. The shared form also handles negative values. |
| 2026-12-15 | SH03-10 | ExhibitorPlanWorkspace.tsx · Unsaved team notes warn on browser exit. Pending writes use the shared sync guard. Internal navigation still under review. |
| 2026-12-15 | SH04-03 | ExhibitorPlanWorkspace.tsx · Checklist empty state distinguishes a workspace without tasks from a completed checklist and a read-only exhibition. |
| 2026-12-15 | SH04-04 | ExhibitorPlanWorkspace.tsx · Moved Load starter checklist into the empty state as its only action. Hidden for read-only exhibitions. |
| 2026-12-15 | SH05-01 | ExhibitorPlanWorkspace.tsx · Checklist creation, starter tasks, deletion and team notes now show confirmation after acknowledgement. Failures keep the form data. |
| 2026-12-15 | SH05-02 | ExhibitorPlanWorkspace.tsx · Checked phone completion and Undo restored readiness to zero and the task to open. Shared Undo duration is 10 seconds. Admin bulk actions still need browser checks. |
| 2026-12-15 | SH06-09 | Feedback.tsx and index.css · Phone toasts now appear at the top with 44px Undo and expanded dismissal targets. The previous bottom position blocked Save notes in the phone flow. |
| 2026-12-15 | SH05-03 | Implemented. SuperAdminPage.tsx groups messages by recorded exhibition name, counts each group and puts unassigned messages in Platform messages. |
| 2026-12-15 | SH05-04 | Implemented. SuperAdminPage.tsx links search and email rows to the exact notification ID. Preview resolves only from the authorised message list and takes keyboard focus. |
| 2026-12-15 | SH04-09 | Implemented. App.tsx identifies the required role on a mismatched dashboard link and keeps the current role active. |
| 2026-12-15 | SH04-10 | Implemented. Signed-out users can sign in. Members can draft an access request to the existing KAPT support address. Only admins see role previews. |
| 2026-12-15 | SH08-09 | Implemented. App.tsx gates admin mounting on both authenticated admin status and the active admin role. The hash only selects a tab. |
| 2026-12-15 | SH07-12 | Implemented. App.tsx adds public and onboarding help plus Admin support queue access alongside the existing three workspace drawers. |
| 2026-12-15 | SH07-07 | Implemented. RoleWorkspacePage.tsx registers requester-owned ticket IDs for search. SupportCenterPanel.tsx rechecks the caller’s ticket list when opening a thread. |
| 2026-12-15 | SH07-04 | Implemented. Organiser search includes companies and stand numbers from the permitted portfolio. Opening a result selects its exhibition. |
| 2026-12-16 | SH07-06 | Implemented. ServiceMarketplacePanel.tsx adds loaded service requests to search for exhibitors, providers and admins. Each result opens the record by ID. Exhibitor and provider lists apply workspace and account checks. |
| 2026-12-16 | SH03-13 | In progress. Marketplace withdrawal now names the specific service and provider before confirmation. Checklist deletion already names the affected task. Other destructive actions remain under review. |
| 2026-12-16 | SH07-10 | In progress. Marketplace now supports N to start a listing. The shared shortcut ignores hidden, disabled and read-only controls. Remaining create actions still need review. |
| 2026-12-16 | SH07-06 | Verified. tests/quote-search.mjs checks exact service requests and focus in each marketplace view. Non-admin search excludes other accounts and exhibitor search excludes other workspaces. The index covers records loaded in the current dashboard section. |
| 2026-12-16 | SH05-03 | Verified. tests/workspace-discovery.mjs checks both exhibition groups and the Platform messages group for unassigned messages. Legacy logs only carry the exhibition name. |
| 2026-12-16 | SH05-04 | Verified. tests/workspace-discovery.mjs opens two email records by ID and checks browser Back restores the exact preview. |
| 2026-12-16 | SH04-09 | Verified. tests/workspace-discovery.mjs checks the named Super Admin requirement on an exhibitor account and confirms email history does not render. |
| 2026-12-16 | SH04-10 | Verified. tests/workspace-discovery.mjs checks the access-request link from the wrong role and the sign-in action on a signed-out dashboard link. |
| 2026-12-16 | SH08-09 | Verified. tests/workspace-discovery.mjs checks that changing the hash to an admin email route does not mount the admin dashboard on an exhibitor account. |
| 2026-12-16 | SH07-07 | Verified. tests/workspace-discovery.mjs opens the second requester-owned ticket by ID. tests/standards-flows.mjs checks exact ticket navigation in the admin queue. |
| 2026-12-16 | SH07-04 | Verified. tests/workspace-discovery.mjs searches for the permitted exhibitor by company and stand and confirms selection of its exhibition. |
| 2026-12-16 | SH07-12 | In progress. Verified Help & Support entry points for all four dashboard roles and the public calendar in tests/workspace-discovery.mjs. Onboarding still needs a browser check. |
| 2026-12-16 | SH03-01 | In progress. Marketplace listing and provider response editors use one column at every width. Other editors remain under review. |
| 2026-12-16 | SH03-02 | In progress. Marketplace listing and response text controls now use linked labels above their fields. |
| 2026-12-16 | SH03-03 | In progress. Quote currency and terms, plus listing location and description, have guidance linked directly beneath the fields. |
| 2026-12-16 | SH03-04 | In progress. Marketplace quote validation reports a correction for invalid currency codes and identifies missing or short fields. |
| 2026-12-16 | SH03-05 | In progress. Marketplace editors now use shared blur-first validation. |
| 2026-12-16 | SH03-06 | In progress. Marketplace editors show the shared error summary with links to invalid fields. |
| 2026-12-16 | SH03-07 | In progress. Marketplace editors focus the first invalid field after a submit attempt. |
| 2026-12-16 | SH03-11 | In progress. Marketplace listing actions now appear together after the fields with Cancel to the left of Save listing. |
| 2026-12-16 | SH04-01 | In progress. Marketplace quote request skeleton now matches the filters and stacked request cards. |
| 2026-12-16 | SH04-02 | In progress. Confirmed that the labelled skeleton renders with a stalled Firestore subscription in the localhost fixture. |
| 2026-12-16 | SH04-03 | In progress. Marketplace quote lists explain when requests appear for exhibitors, providers and admins. Checklist empty states distinguish no tasks, complete work and read-only mode. |
| 2026-12-16 | SH04-04 | In progress. The exhibitor quote empty state offers a single Browse services action that returns to the catalog. |
| 2026-12-16 | SH03-05 | Verified. Shared validation defers the first currency error until blur or submit in tests/marketplace-forms.mjs. Existing lead duplicate and other form coverage is in tests/standards-flows.mjs and tests/lead-phone.mjs. |
| 2026-12-16 | SH03-06 | Verified. tests/marketplace-forms.mjs checks three linked errors appear on submit and that an error link focuses its field. The same shared summary is used by checklist and lead forms. |
| 2026-12-16 | SH03-07 | Verified. tests/marketplace-forms.mjs checks focus on the first invalid field on both phones and desktop. tests/amount-fields.mjs checks amount forms. |
| 2026-12-16 | SH06-09 | In progress. Checked the provider send action at 375px has a minimum 44px target. Existing amount, checklist and Undo checks also pass. Remaining shared controls still need review. |
| 2026-12-16 | SH03-01 | In progress. Connect booking uses one column on phone and desktop, alongside the Marketplace editors. |
| 2026-12-16 | SH03-02 | In progress. Connect booking has visible linked labels above all seven fields, including the slot pickers. |
| 2026-12-16 | SH03-03 | In progress. Connect shows the venue time zone or an actionable no-slot hint below the meeting time. |
| 2026-12-16 | SH03-11 | In progress. Connect groups Close booking form before Confirm and Marketplace groups Cancel before Save. |
| 2026-12-16 | SH05-01 | In progress. Connect now confirms successful bookings with a toast after Firestore acknowledges the booking. |
| 2026-12-16 | SH07-10 | In progress. N opens Add meeting on Connect and Add listing on Marketplace. |
| 2026-12-16 | SH02-14 | In progress. Connect groups calendar download and appointment cancellation in a labelled More actions menu. |
| 2026-12-16 | SH02-15 | In progress. Connect leaves Check in or Complete directly available for appointments in the corresponding status. |
| 2026-12-16 | SH03-12 | In progress. Connect separates cancellation from check-in and completion in the actions menu. |
| 2026-12-16 | SH03-13 | In progress. Connect cancellation requires confirmation naming the visitor, date and time. Tests also cover named checklist and Marketplace confirmations. |
| 2026-12-16 | SH03-13 | In progress. Connect names the exact meeting in its cancellation dialog. Cancellation and slot release commit together, and a changed appointment must be reviewed again. |
| 2026-12-16 | SH06-06 | Verified. tests/connect-phone.mjs at 375px books an available slot, confirms the calendar update, and exercises keyboard check-in and cancellation with sample data. |
| 2026-12-16 | SH06-02 | In progress. Connect booking, row actions, check-in and completion work with the keyboard. Keyboard audit across remaining components is open. |
| 2026-12-16 | SH06-04 | In progress. Connect shows Scheduled, Checked in, Completed and Cancelled as text. Tests verify status text changes. Marketplace and email history also show textual status labels. |
| 2026-12-16 | SH06-09 | In progress. Connect date, slot and representative selects and the More actions trigger use a minimum 44px target. Phone test measures the row action trigger. |
| 2026-12-16 | SH03-10 | Implemented. Unsaved team notes now prompt before changing tabs, workspace, role or dashboard page. Browser exit uses the native warning. Confirming discard restores the saved note. |
| 2026-12-16 | SH05-02 | Implemented. Bulk account Undo now targets successful writes only, compares the current status before restoring and reports incomplete restores. The shared ten-second action also covers checklist completion. |
| 2026-12-16 | SH08-04 | In progress. Account verification, rejection and Undo write their status change and audit record in one Firestore transaction. |
| 2026-12-16 | SH08-07 | In progress. Account verification audit entries record the signed-in actor, server time, target UID and Accounts page. |
| 2026-12-16 | SH08-08 | In progress. Account verification audit details capture the previous and new verification status using the existing audit schema. |
| 2026-12-16 | SH03-10 | Verified. tests/notes-navigation.mjs checks browser-exit warning, cancelling sidebar and hash navigation, cancelling workspace switching, explicit discard and navigation after saving. This check covers the unsaved team notes editor. |
| 2026-12-16 | SH05-02 | Verified. tests/admin-undo.mjs verifies partial success, restoration of successful writes only and rejection of a stale Undo. tests/checklist-phone.mjs verifies checklist Undo. Both use the shared ten-second toast. |
| 2026-12-16 | SH08-01 | In progress. Creating a Marketplace listing now writes a linked audit entry in the same Firestore transaction. |
| 2026-12-16 | SH08-02 | In progress. Marketplace listing edits record the changed field names and reject stale edits instead of replacing newer data. |
| 2026-12-16 | SH08-04 | In progress. Publishing or hiding a service listing records the visibility transition with the listing change. |
| 2026-12-16 | SH08-07 | In progress. Marketplace entries include the signed-in actor, server timestamp, listing ID and Marketplace source. |
| 2026-12-16 | SH08-08 | In progress. Marketplace entries record before and after category and visibility. Notes, descriptions and free-text values are excluded. |
| 2026-12-16 | SH05-01 | In progress. Marketplace now confirms saves, withdrawals and quote submissions with the shared toast after acknowledgement. Errors remain visible in the page. |
| 2026-12-16 | SH08-10 | In progress. The Marketplace editor checks admin role and lists only verified partners on the client. Existing Firestore rules enforce listing access and provider requirements independently. |
| 2026-12-16 | SH08-01 | In progress. tests/listing-audit.mjs checks listing creation and audit ID. Account creation and other record types remain open. |
| 2026-12-16 | SH08-04 | In progress. tests/listing-audit.mjs checks visibility transitions and rejected transactions. Account status and Undo are also verified locally. |
| 2026-12-16 | SH08-08 | Verified. Account and Marketplace audit tests confirm permitted before-and-after status and category values. Marketplace audit excludes descriptions and other free-text values. |
| 2026-12-16 | SH08-02 | In progress. tests/listing-audit.mjs verifies a stale listing edit is rejected and a visibility update records the fields that changed. Other record types remain open. |
| 2026-12-16 | SH08-01 | In progress. Checklist creation and starter tasks now write one audit entry per task in the same batch as task creation and readiness updates. |
| 2026-12-16 | SH08-03 | In progress. Checklist deletion, readiness and the deletion audit entry commit in one batch. Other record types remain open. |
| 2026-12-16 | SH08-04 | In progress. Checklist completion, reopening and Undo record the status transition with the change. |
| 2026-12-16 | SH08-07 | In progress. Checklist audit entries include the signed-in actor, server time, Checklist source, workspace ID and task ID. Task titles and assignees are excluded. |
| 2026-12-16 | SH08-03 | In progress. tests/checklist-audit.mjs verifies a named deletion, rejected batch rollback and the Admin Audit record. Other deletion flows still need review. |
| 2026-12-16 | SH08-01 | In progress. Checklist phone test confirms task creation and its audit entry commit together. Marketplace listing creation is also covered. |
| 2026-12-16 | SH08-04 | In progress. Checklist Undo now records Complete → Open in the same batch. Account verification and Marketplace visibility have separate checks. |
| 2026-12-16 | SH08-05 | In progress. Exhibitor Reports records export initiation for workspace report CSV, PDF, HTML and ZIP downloads, including current-view export entry points. Other dashboards remain under review. |
| 2026-12-16 | SH08-07 | In progress. Exhibitor report audit entries include the authenticated actor, server timestamp, Reports source and workspace ID. The details capture report type, format and applicable row count without file contents. |
| 2026-12-16 | SH08-05 | In progress. tests/report-audit.mjs verifies Exhibitor Reports CSV, PDF, ZIP and the global export menu, plus successful download with a failed audit write. HTML shares the same audit function. Print dialog and other dashboards remain open. |
| 2026-12-16 | SH08-05 | Implemented. Shared export auditing now covers dashboard-generated files across all roles, including direct organiser reports, Admin financial ledger, search and toolbar exports, Connect calendar invites and Exhibitor Reports print requests. |
| 2026-12-16 | SH08-07 | In progress. Shared export entries record the actor, server timestamp, dashboard and page, format and available row count. Named exhibition and workspace exports link their scope. Table exports without a single target link to the operator. |
| 2026-12-16 | SH02-13 | In progress. Direct organiser CSV and HTML reports now filter supplied engagement records by the selected exhibition before building totals or rows. Other export routes remain under review. |
| 2026-12-16 | SH08-05 | Verified. Local browser checks cover all four dashboard roles, search export, direct organiser CSV and HTML, Admin ledger, Connect ICS, and Exhibitor Reports including print. One entry per action. Print is recorded as a request. Tests use simulated Firebase. |
| 2026-12-16 | SH03-01 | In progress. Onboarding details now use a single column at desktop and mobile widths. |
| 2026-12-16 | SH03-03 | In progress. Onboarding organisation, phone and website guidance sits directly under the associated controls and is linked for assistive technology. |
| 2026-12-16 | SH03-04 | In progress. Onboarding Review lists each correction, focuses the first invalid field and links each summary item to its control. |
| 2026-12-16 | SH06-09 | In progress. Onboarding text controls and the consent label now meet the 44px height target. |
| 2026-12-16 | SH06-02 | In progress. Onboarding errors now provide keyboard-reachable links to fields. Full site keyboard coverage remains open. |
| 2026-12-16 | SH03-03 | In progress. Local onboarding checks verify that visible organisation guidance is linked to its input. Phone and website guidance are linked in the same way. |
| 2026-12-16 | SH03-04 | In progress. tests/onboarding-standards.mjs verifies that three simultaneous errors appear in the summary, Review focuses the organisation field and keyboard activation moves focus to telephone and consent. |
| 2026-12-16 | SH06-09 | In progress. tests/onboarding-standards.mjs confirms a 44px consent label target and no horizontal overflow at 375px. Other control families remain under review. |
| 2026-12-16 | SH03-02 | In progress. Onboarding places linked labels above all account-detail text controls. Contact, organisation, country and consent are now semantically required as well as validated on Review. |
| 2026-12-16 | SH08-06 | Blocked. KAPT currently supports admin role previews on the same signed-in account. Acting as another user is separately proposed under NEW05-15 through NEW05-17. Its audit coverage requires that feature. |
| 2026-12-16 | SH08-07 | In progress. Admin role preview start, role changes and return to My account now record the current actor, server time, source control and previous and next preview modes. The signed-in identity stays the same. |
| 2026-12-16 | SH07-10 | In progress. On Stand builders, N opens the brief editor and focuses dimensions. With the editor already open, N focuses the dimensions field. Existing shortcuts remain available on other pages. |
| 2026-12-16 | SH04-04 | In progress. Stand builders shows one Create stand brief action when the list is empty and the editor is closed. The duplicate action in the empty card was removed. |
| 2026-12-16 | SH03-01 | In progress. Stand brief dimensions and target budget now stack in one column on desktop and mobile. |
| 2026-12-16 | SH03-03 | In progress. A linked dimensions hint explains how to specify the width, depth and stand layout. |
| 2026-12-16 | SH03-11 | In progress. The stand brief Close and Publish actions now share a footer with the primary action on the right. |
| 2026-12-16 | SH08-07 | In progress. Browser checks confirm role preview start, switch and exit record the same actor and target identity, with server time, source control and the two preview modes. |
| 2026-12-16 | SH07-10 | In progress. Browser checks confirm N focuses an open stand brief and reopens a closed brief with its draft intact. Close returns keyboard focus to Create stand brief. |
| 2026-12-16 | SH04-04 | In progress. Browser check confirms Stand builders offers one Create stand brief button when empty and closed. Checklist and Marketplace empty states already have scoped checks. |
| 2026-12-16 | SH02-14 | In progress. Exhibitor Budget places expense removal in the labelled row menu. Existing Connect and Admin Accounts menus also use labelled triggers. |
| 2026-12-16 | SH03-12 | In progress. Expense removal is separated from ordinary Budget controls in a destructive menu item and requires confirmation. |
| 2026-12-16 | SH03-13 | In progress. Budget removal confirmation identifies the exact expense and includes an explicit Keep expense action. |
| 2026-12-16 | SH08-03 | Implemented. Exhibitor expense removal now commits its audit entry and deletion together, completing the user-facing record deletion paths alongside checklist tasks. |
| 2026-12-16 | SH08-01 | In progress. Budget expense creation writes an audit entry in the same batch. It records the actor, workspace and expense ID while excluding titles and amounts. |
| 2026-12-16 | SH05-01 | In progress. Budget now confirms successful additions and removals with toasts and preserves the form or expense row if a write fails. |
| 2026-12-16 | SH08-03 | Verified. Browser tests cover the two user-facing record deletion paths, checklist tasks and Budget expenses. Both require named confirmation and batch the deletion with the audit entry. A rejected batch preserves the record. Calendar slot locks are internal coordination records. |
| 2026-12-16 | SH06-09 | In progress. tests/expense-audit.mjs verifies the Budget row actions button is at least 44px wide and high on a 375px viewport. |
| 2026-12-16 | SH06-02 | In progress. Budget removal supports keyboard menu and dialog activation. The browser test also exercises declining removal and retrying after a failed write. |
| 2026-12-16 | SH02-15 | In progress. The Invitations table keeps Log reminder inline for invitations awaiting acceptance. Activated and revoked rows have no reminder action. |
| 2026-12-16 | SH06-04 | In progress. Invitations now distinguish Awaiting acceptance, Activated and Revoked in text. The number of recorded messages is shown separately. |
| 2026-12-16 | SH05-01 | In progress. The invitation reminder toast appears after acknowledgement and explains that the reminder was recorded in KAPT. |
| 2026-12-16 | SH08-02 | In progress. Invitation reminder count, message and audit entry commit together. The transaction reads current ownership and status before making a change. |
| 2026-12-16 | SH08-11 | In progress. Reminder logging checks the current owner, exhibition, pending status and reminder limit inside the transaction before updating. |
| 2026-12-16 | SH06-04 | In progress. The Organiser Invitations test confirms Awaiting acceptance, Revoked and Activated appear in text and only a pending row exposes its action. |
| 2026-12-16 | SH08-02 | In progress. The Invitations browser test checks successful count and audit updates, rejected transaction rollback, and exclusion of recipient email from the audit entry. |
| 2026-12-16 | SH08-11 | In progress. Verified a now-activated invitation is rejected even when the reminder was offered by a stale row. Broader access coverage remains open. |
| 2026-12-16 | SH06-09 | In progress. The 375px Invitations browser check measures an inline reminder button of at least 44px in height. |
| 2026-12-16 | SH04-01 | In progress. Admin table destinations and Organiser Invitations now load with filter and row placeholders. Partner Projects and briefs show list placeholders, and quotations and commissions use table placeholders. |
| 2026-12-16 | SH04-02 | In progress. Admin record history shows labelled row placeholders when history is pending and there are no cached events. Dashboard loading feedback renders while the read is held. |
| 2026-12-16 | SH04-03 | In progress. Partner Projects explains that a project starts after an exhibitor awards a quote. |
| 2026-12-16 | SH04-04 | In progress. The Partner Projects empty state keeps one Review quotations action that opens the quotation list. |
| 2026-12-16 | SH04-01 | In progress. tests/loading-standards.mjs confirms table-shaped placeholders on Admin Accounts and Organiser Invitations, a list placeholder on Partner Projects, and correct replacement when data arrives. |
| 2026-12-16 | SH04-02 | In progress. Held-read tests verify the three named loading states appear within one second of opening their tabs. |
| 2026-12-16 | SH04-04 | In progress. Partner Projects test confirms one Review quotations action and verifies keyboard activation opens Stand quotations. |
| 2026-12-16 | SH02-13 | In progress. Partner Projects and Commissions reject out-of-scope records for display and export, including export totals. Export controls are unavailable while partner data loads or after a failed load. |
| 2026-12-16 | SH08-11 | In progress. Project stage changes read the current project and recheck partner ownership and the displayed stage inside the Firestore transaction. |
| 2026-12-16 | SH08-04 | In progress. Partner project stages now commit the change together with its audit entry. Each entry records the previous and next stage and excludes company names. |
| 2026-12-16 | SH05-01 | In progress. Partner Projects shows a success toast after the stage update is acknowledged. |
| 2026-12-16 | SH02-13 | In progress. Partner Projects and Commissions test confirms foreign rows and values are absent in CSV. Organiser licence and analytics data and exhibitor appointments now recheck actor ownership when reading the records. |
| 2026-12-16 | SH08-04 | In progress. Partner stage browser checks verified success, rejected transaction rollback and the previous/new stage pair in the audit entry. |
| 2026-12-16 | SH08-11 | In progress. Partner stage changes reject a stale stage and reload the current stage. Read filters now also check actor scope for partner records, organiser records and exhibitor appointments. |
| 2026-12-16 | SH06-04 | In progress. Organiser Overview and Invitations now use the same labels and tones for pending, activated and revoked invitations. Revoked invitations previously appeared as Invited on Overview. |
| 2026-12-16 | SH06-04 | In progress. Browser checks confirmed Awaiting acceptance, Activated and Revoked appear as text in both Organiser views. The reminder regression test also passed. See the invitation status comparison at the top of the tracker. |
| 2026-12-16 | SH07-12 | In progress. Onboarding Help and Support opens from the header. Closing its dialog now restores focus to the header button. The shared public header also uses this handler. |
| 2026-12-16 | SH07-12 | Verified. Browser checks opened Help and Support through the shared entry points for all four dashboards, the public calendar and onboarding. The mobile onboarding test also verifies Escape restores focus to the opener. |
| 2026-12-16 | SH06-03 | In progress. Onboarding Help and Support restores a visible focus indicator after Escape in light, dark and mobile browser checks. The 375px Save limit keyboard check also passed earlier. Other screens remain open. |
| 2026-12-16 | SH04-01 | In progress. Exhibitor Stand builders uses a card-grid skeleton with the same responsive columns as the verified builder list. |
| 2026-12-16 | SH04-02 | In progress. The verified builders directory displays a labelled loading state while the lookup is pending. A failed lookup points to the existing retry instead of displaying an empty directory. |
| 2026-12-16 | SH04-04 | In progress. Partner Commissions now offers one action in its empty state, View stand projects, to check for awarded contracts. |
| 2026-12-16 | SH04-01 | In progress. The Partner Commissions skeleton now uses the same four columns as its table. The verified builders directory also uses a card skeleton with matching responsive columns. |
| 2026-12-16 | SH04-01 | In progress. Verified that a released builders lookup replaces the card grid with builder cards, and that Partner Commissions shows four placeholder columns followed by a four-column table with a sample statement. |
| 2026-12-16 | SH04-02 | In progress. Held-read tests show the builders and Commissions loading states within one second. A rejected builders lookup shows a failure message and Try again restores the verified cards. |
| 2026-12-16 | SH04-04 | In progress. A browser check confirms the empty Partner Commissions view has one View stand projects action and Enter opens Partner Projects. |
| 2026-12-16 | SH02-14 | In progress. Open and completed checklist rows now use a named three-dot menu for Delete task. Completion stays inline. |
| 2026-12-16 | SH03-12 | In progress. Checklist deletion is in a destructive menu item separated from the completion control. |
| 2026-12-16 | SH03-13 | In progress. Checklist delete confirmation uses the selected task title and offers Keep task as the cancel action. |
| 2026-12-16 | SH03-01 | In progress. The Team invitation and Documents forms now stack fields in one column on desktop and mobile. |
| 2026-12-16 | SH06-03 | In progress. The Checklist menu closes and restores focus to its trigger before opening delete confirmation, so cancelling can return keyboard focus to the originating row. |
| 2026-12-16 | SH02-14 | In progress. Checklist audit and phone checks reached the named row action menu and Delete task with keyboard and touch. Task completion remains the inline action. |
| 2026-12-16 | SH03-12 | In progress. Keyboard and phone checks confirm Delete task is reached through a dedicated menu and opens a separate confirmation before writing. |
| 2026-12-16 | SH03-13 | In progress. Checklist audit verified that the dialog names the selected task and Keep task leaves its record intact. Confirmed deletion still writes the expected audit entry. |
| 2026-12-16 | SH03-01 | In progress. Local comparisons confirm the Team invitation and Documents form fields align in one column. The desktop browser check verifies the first two fields now stack in both forms. |
| 2026-12-16 | SH06-03 | In progress. The keyboard checklist audit verifies Keep task returns visible focus to the original three-dot trigger. Earlier checks also cover Onboarding Help and Support and the mobile Budget Save limit button. |
| 2026-12-16 | SH06-09 | In progress. The phone checklist test measured the Delete task menu item at 44px or taller, and the comparison also verified its trigger is at least 44px in both dimensions. |
| 2026-12-16 | SH05-01 | In progress. Super Admin Launch success notices and Organiser Analytics export confirmations use three-second toasts. The earlier Partner Projects success toast remains covered. |
| 2026-12-16 | SH05-01 | In progress. Browser checks on localhost confirmed the Launch ledger CSV and Organiser Analytics CSV and HTML still download and their three-second success toasts dismiss automatically. Other success messages remain under review. |
| 2026-12-16 | SH05-01 | In progress. Organiser success confirmations for invitations, reminders, invoices, branding, announcements, next-edition creation and Analytics downloads now use the same three-second toast. |
| 2026-12-16 | SH05-01 | In progress. Local browser comparisons verified the Organiser announcement success notice clears after its three-second timeout in light, dark and mobile layouts while the published announcement remains listed. The invitation reminder regression test also passed. |
| 2026-12-16 | SH07-10 | In progress. The N shortcut now focuses the first marked field when opening a create form, and returns to it when the form is already open. Added targets to Organiser and Exhibitor forms and to Super Admin inventory and marketplace listings. |
| 2026-12-16 | SH03-02 | In progress. Organiser CSV import now shows a persistent Paste invitation CSV label above the textbox and associates it with the field. |
| 2026-12-16 | SH03-03 | In progress. CSV import puts its column order, optional stand number and 25-invitation limit directly under the paste field and links them with aria-describedby. |
| 2026-12-16 | SH03-04 | In progress. CSV import now shows which line numbers were skipped and how to correct missing company or email information. Valid rows can still be recorded. |
| 2026-12-16 | SH07-10 | In progress. Local browser checks verify N opens and focuses the Announcements and Documents forms, focuses the CSV paste field, and remains a typing key inside text fields. Stand brief, Leads and mobile Connect regression checks passed. |
| 2026-12-16 | SH03-02 | In progress. The CSV import browser check finds the paste textbox by its visible label. The local comparison shows its position above the field on desktop and mobile. |
| 2026-12-16 | SH03-03 | In progress. The CSV import browser check verifies that the help below the paste field is linked through aria-describedby. |
| 2026-12-16 | SH03-04 | In progress. The CSV import browser check verifies an invalid second line is identified and linked to the textbox, the valid first line remains eligible to record, and the warning clears after editing. |
| 2026-12-16 | SH03-01 | In progress. The Organiser Create exhibition form now stacks fields into a single column within its Event, Venue and Commercials groups. |
| 2026-12-16 | SH07-10 | In progress. The Create exhibition shortcut is attached to the actual name input. N opens the form and reaches that input on Managed exhibitions. |
| 2026-12-16 | SH03-03 | In progress. Create exhibition now has linked hints under Start date, Expected exhibitors and Official website. The shared Field helper only links to visible help when a field has an error. |
| 2026-12-16 | SH03-04 | In progress. Create exhibition now lists each issue with a keyboard-accessible link and focuses the first invalid field in form order. The exhibitor-count message explains the existing 1–50,000 range and rejects fractions or out-of-range values before submission. |
| 2026-12-16 | SH03-01 | In progress. Desktop, dark and mobile comparisons show the Create exhibition form in one column. The browser check confirms the start and end date controls stack vertically. |
| 2026-12-16 | SH07-10 | In progress. The Managed exhibitions keyboard test verifies N opens Create exhibition and focuses the name input. |
| 2026-12-16 | SH03-03 | In progress. Checks confirm Expected exhibitors describes the allowed range under the field and points to the visible validation error after an invalid submission. |
| 2026-12-16 | SH03-04 | In progress. Browser checks confirm fractional and over-limit exhibitor counts show a corrective message, submission focuses the earliest invalid field, and activating the matching summary entry focuses the count control. |
| 2026-12-16 | SH04-02 | In progress. Help and Support keeps the loading skeleton and leaves the ticket count blank until the lookup settles, so a pending or failed request no longer implies zero tickets. |
| 2026-12-16 | SH04-04 | In progress. The empty My tickets view offers one Contact support action. Activating it opens the request form and focuses Subject. |
| 2026-12-16 | SH03-03 | In progress. Support request Subject and Details now show length and context help directly below each field. |
| 2026-12-16 | SH03-04 | In progress. Support request validation places each correction on its own field, focuses the first problem and clears the inline error once that field is corrected. Server errors remain form-level. |
| 2026-12-16 | SH06-09 | In progress. The All tickets control now has a 44px minimum height. |
| 2026-12-16 | SH06-03 | In progress. Opening a support ticket focuses All tickets, and returning to the list restores focus to the opened row. Both controls have visible keyboard focus. |
| 2026-12-16 | SH04-02 | In progress. A held support lookup displayed the history skeleton before its records arrived and hid the unresolved ticket count. Releasing the lookup displayed the ticket. |
| 2026-12-16 | SH04-04 | In progress. The browser check found one Contact support button in an empty ticket history. Keyboard activation moved focus to Subject. |
| 2026-12-16 | SH03-03 | In progress. Verified that support Details links to its visible hint again once corrected. |
| 2026-12-16 | SH03-04 | In progress. Support request browser checks confirm missing Details leaves a valid Subject unmarked, focuses Details and links only its inline correction. Editing Details clears that error. |
| 2026-12-16 | SH06-03 | In progress. A keyboard check opened a ticket, focused All tickets and restored visible focus to the original row when returning. |
| 2026-12-16 | SH06-09 | In progress. The support comparison measured the All tickets button at 44px or taller. |
| 2026-12-16 | SH02-15 | In progress. Quote brief and Revise quote stay inline. The revision editor now starts from the saved quotation amount, turnaround and scope. Existing unsaved drafts still take precedence. |
| 2026-12-16 | SH03-03 | In progress. The Partner quotation form shows the whole-dollar range and the 300-character scope limit directly beneath the associated fields. |
| 2026-12-16 | SH03-11 | In progress. Partner quotation actions wrap and align to the right on phones, with Cancel before the submission action. |
| 2026-12-16 | SH06-03 | In progress. Partner quotation actions focus the amount when opening the editor. Closing the editor restores focus to the inline brief action, including when editing began from another Partner tab. |
| 2026-12-16 | SH05-01 | In progress. A successful Partner stand quote save shows a three-second toast after the write succeeds. Failed writes keep the draft open for retry. |
| 2026-12-16 | SH05-01 | In progress. The quotation editor retains its draft on failure. While a save is pending it shows loading feedback and prevents another edit or close, so the submitted values stay stable. |
| 2026-12-16 | SH02-15 | In progress. Partner browser checks verified Revise quote opens inline from Stand briefs and Stand quotations, loads saved terms, and preserves an unsaved draft across close and reopen. |
| 2026-12-16 | SH03-03 | In progress. The local Partner quote comparison shows linked amount and scope guidance. A whole-dollar revision of USD 7,415 successfully saved. |
| 2026-12-16 | SH03-11 | In progress. At 375px the Partner quote browser check placed Save revision to the right of Cancel and within the viewport. |
| 2026-12-16 | SH06-03 | In progress. Browser checks verified visible focus on the amount on open and on the corresponding Stand briefs row after cancel, including when opening from Stand quotations. |
| 2026-12-16 | SH05-01 | In progress. A fixture rejected a revision, kept the draft and the original saved value, and allowed a retry. While the retry was pending, the editor was locked. The success toast appeared only after acknowledgement. |
| 2026-12-16 | SH06-03 | In progress. Provider quote replies focus the amount when opened. Cancelling or discarding the draft restores focus to the originating request action. |
| 2026-12-16 | SH03-03 | In progress. Provider quote replies place the existing amount and terms limits immediately below the relevant fields. |
| 2026-12-16 | SH05-01 | In progress. Provider quote replies keep their draft stable while a write is pending, and the Send quote button displays its loading spinner. |
| 2026-12-16 | SH05-01 | In progress. Successful marketplace writes now use a three-second confirmation, including provider replies, exhibitor requests and admin listing updates. |
| 2026-12-16 | SH06-03 | In progress. A browser check verified visible keyboard focus on Quote amount when opening the provider response and on the same Respond with quote control after Cancel. Reopening retains the response draft. |
| 2026-12-16 | SH03-03 | In progress. Desktop and phone comparisons show the provider response amount and terms limits below their fields. Marketplace form validation and retry checks passed. |
| 2026-12-16 | SH05-01 | In progress. A held provider write verified the response fields and Cancel stay disabled until acknowledgement. A successful send produced the expected normalized payload and the three-second confirmation dismissed automatically. |
| 2026-12-16 | SH04-03 | In progress. Exhibitor Leads now distinguishes a workspace with no captured leads from a search with no matches and explains how records enter the list. |
| 2026-12-16 | SH04-04 | In progress. Empty Exhibitor Leads offers Add lead. A search with no results offers Clear filters and returns focus to the search field. |
| 2026-12-16 | SH04-03 | In progress. The Leads qualification panel now follows the filtered list and is hidden when there are no matching records. Filtering and clearing filters retains the selected lead and its unsaved edits. |
| 2026-12-16 | SH06-04 | In progress. Lead rows spell out Overdue and Due today, and the qualification panel spells out Consent pending. |
| 2026-12-16 | SH04-03 | In progress. Local browser comparisons verified separate no-leads and no-matches views. When an active lead is filtered out, its qualification panel is hidden and its unsaved notes are still available after clearing filters. |
| 2026-12-16 | SH04-04 | In progress. Browser checks confirmed one Add lead action in an empty workspace and a Clear filters action for an unmatched search. |
| 2026-12-16 | SH06-03 | In progress. Keyboard activation of Add lead in the empty Leads view focuses Full name. Clearing unmatched filters returns visible focus to Search leads. |
| 2026-12-16 | SH06-04 | In progress. The Leads browser comparison verified that the sample overdue follow-up and missing consent appear as Overdue and Consent pending in text. |
| 2026-12-16 | SH04-01 | In progress. Super Admin loading tables now match the default visible column count for Accounts, Exhibitions, Licences and Audit, including selection and detail controls where present. |
| 2026-12-16 | SH04-04 | In progress. Super Admin tables place a single Clear filters action alongside a no-results message. Activating it restores the original list and returns keyboard focus to search. |
| 2026-12-16 | SH03-12 | In progress. Saved-view deletion now has a separate destructive confirmation before changing local storage. |
| 2026-12-16 | SH03-13 | In progress. The saved-view confirmation names the chosen view and provides Keep view and Delete view actions. |
| 2026-12-16 | SH04-01 | In progress. Held-load browser tests confirmed that Accounts and Exhibitions use six columns, Licences eight, Commissions five and Audit four. Each count matches the corresponding unfiltered table after records arrive. |
| 2026-12-16 | SH04-04 | In progress. The Accounts browser test verified that the no-results row shows one Clear filters action. It restores the records and the toolbar search. |
| 2026-12-16 | SH03-12 | In progress. The saved-view browser check confirmed Keep view preserves the view and Delete view removes it after the destructive confirmation. |
| 2026-12-16 | SH03-13 | In progress. The saved-view browser check verified that the confirmation identifies the saved view by name and offers Keep view. |
| 2026-12-16 | SH06-03 | In progress. Super Admin table tests verified visible focus returns to the search box after Clear filters or confirmed deletion, and returns to the original delete control after Keep view. |
| 2026-12-16 | SH05-01 | In progress. Confirmed saved-view deletion now produces a three-second success toast. The browser check verifies that it appears only after confirmed deletion. |
| 2026-12-16 | SH04-03 | In progress. The shared record lists now distinguish a no-match result from a list with no records and name the affected record type. |
| 2026-12-16 | SH04-04 | In progress. Shared record lists offer one Clear filters action beside the no-results message. Clearing search and status preserves the current sort. |
| 2026-12-16 | SH06-03 | In progress. Clearing a shared record list transfers visible keyboard focus to its search field. |
| 2026-12-16 | SH06-04 | In progress. Organiser invitation filters and status counts use the same Awaiting acceptance, Activated and Revoked labels as the rows. |
| 2026-12-16 | SH06-04 | In progress. Marketplace quote request filters, status counts and cards now share the same presentation labels for each status across roles. |
| 2026-12-16 | SH04-03 | In progress. Browser comparisons verified that unmatched invitation and provider quote searches name the relevant record type in the empty-results message. |
| 2026-12-16 | SH04-04 | In progress. Invitation and provider quote browser checks verified one Clear filters action restores the list and retains the previous sort. |
| 2026-12-16 | SH06-03 | In progress. Browser checks confirmed Clear filters returns visible focus to Search invitations and Search quote requests. |
| 2026-12-16 | SH06-04 | In progress. Browser checks verified invitation and marketplace status options use the same wording as their rows. Existing invitation reminder and quote search checks also passed. |
| 2026-12-17 | SH04-01 | In progress. Public Calendar now shows a month-grid placeholder on desktop and an agenda placeholder on phones when Calendar view is selected. List view keeps its exhibition cards. |
| 2026-12-17 | SH04-03 | In progress. Public Calendar keeps the month navigation available for empty months, labels those months explicitly, and shows the count for the displayed month once loading completes. |
| 2026-12-17 | SH04-04 | In progress. An unmatched public exhibition search shows one Clear filters action next to the message instead of duplicate reset actions. |
| 2026-12-17 | SH06-03 | In progress. Clearing public exhibition filters returns keyboard focus to Search exhibitions while preserving the active view and sort. |
| 2026-12-17 | SH04-01 | In progress. The held public exhibition lookup showed the Calendar month-grid placeholder on desktop and the agenda placeholder on mobile. List view retains the card placeholder. |
| 2026-12-17 | SH04-02 | In progress. The local Calendar browser check found its loading placeholder within one second and verified that the month view replaced it when records arrived. |
| 2026-12-17 | SH04-03 | In progress. Public Calendar browser checks verified an empty April remains navigable and Next month reveals the sample exhibition in May. |
| 2026-12-17 | SH04-04 | In progress. The public search comparison confirms one contextual Clear filters action for an unmatched search and verifies that it restores the exhibition. |
| 2026-12-17 | SH06-03 | In progress. A keyboard check on the public calendar confirmed Enter on Clear filters returns visible focus to Search exhibitions and preserves the name sort. |
| 2026-12-17 | SH06-03 | In progress. Clear filters in Exclusives now returns keyboard focus to Search Exclusives and keeps the selected sort. |
| 2026-12-17 | SH04-02 | In progress. Exclusives suppresses the result count while a relevant feed is still loading or unavailable, leaving the existing loading and retry states visible. |
| 2026-12-17 | SH04-03 | In progress. Exclusives distinguishes an empty catalog from an unmatched filter and evaluates status only for sources relevant to the current category. |
| 2026-12-17 | SH04-04 | In progress. Exclusives shows Clear filters for an unmatched search even if a feed excluded by the filter fails. A genuinely empty catalog does not show an ineffective reset. |
| 2026-12-17 | SH04-02 | In progress. A held service lookup shows the existing service loading cards without a premature zero-result count. |
| 2026-12-17 | SH04-03 | In progress. The browser comparison confirmed a failed service feed no longer controls the result state when Rentals is selected. |
| 2026-12-17 | SH04-04 | In progress. A browser comparison confirmed the rental no-results view offers one Clear filters action while the unrelated service feed is unavailable. |
| 2026-12-17 | SH06-03 | In progress. The storefront smoke test confirmed clearing filters restores visible focus to Search Exclusives, preserves name sorting and shows listings again. |
| 2026-12-17 | SH04-01 | In progress. Exclusives rental history now uses a list skeleton while the rental data is loading. |
| 2026-12-17 | SH04-02 | In progress. Rental history distinguishes loading, failure with retry, and a completed lookup with no orders. |
| 2026-12-17 | SH04-03 | In progress. The rental cart and order history now explain what appears in each empty state. |
| 2026-12-17 | SH04-04 | In progress. Both empty rental states offer Browse equipment rentals, which opens the equipment collection directly. |
| 2026-12-17 | SH06-02 | In progress. Cart quantity and removal controls now name their equipment. Quantity announces changes and the decrease control identifies when it removes the last unit. |
| 2026-12-17 | SH06-03 | In progress. Removing an equipment line transfers focus to the nearest item, or to Browse equipment rentals after the final removal. |
| 2026-12-17 | SH04-01 | In progress. The local rental history comparison shows list placeholders while records are held, followed by the completed empty view. |
| 2026-12-17 | SH04-02 | In progress. An interrupted rental lookup displayed an error with Try again. Retrying replaced it with the completed history state. |
| 2026-12-17 | SH04-03 | In progress. The cart and history browser comparisons verify separate empty messages for equipment to add and orders already placed. |
| 2026-12-17 | SH04-04 | In progress. Browser checks verified the empty history Browse equipment rentals action opens the equipment collection. |
| 2026-12-17 | SH06-02 | In progress. The storefront browser check completed cart quantity and removal actions through controls labelled with equipment names. |
| 2026-12-17 | SH06-03 | In progress. Removing the final equipment item with Enter moved visible focus to Browse equipment rentals in both the cart comparison and the storefront smoke test. |
| 2026-12-17 | SH06-02 | In progress. Rental packages have a Review package summary shortcut so keyboard users can reach pricing and checkout without tabbing through every quantity control. |
| 2026-12-17 | SH06-03 | In progress. The package shortcut visibly focuses Package summary. Reset package quantities restores focus to Package items and is disabled when quantities already match the default. |
| 2026-12-17 | SH03-03 | In progress. The rental package summary says when custom quantities remove the standard package discount. |
| 2026-12-17 | SH03-04 | In progress. The package summary now explains why Add to cart is disabled and how to resolve an empty selection, a quantity above 20, or a shortage. Out-of-stock standard items also trigger the incomplete setup notice. |
| 2026-12-17 | SH06-02 | In progress. Local browser and storefront tests reached the rental package summary directly through the keyboard shortcut. |
| 2026-12-17 | SH06-03 | In progress. Browser checks verified visible focus on Package summary and on Package items after resetting. Reset becomes unavailable once the default quantities are restored. |
| 2026-12-17 | SH03-03 | In progress. Desktop and phone comparisons show the discount eligibility message changes immediately when the standard quantities are edited. |
| 2026-12-17 | SH03-04 | In progress. Local comparisons verified that an empty package explains how to enable Add to cart, and that an out-of-stock standard item is identified while the available items remain selectable. |
| 2026-12-17 | SH08-01 | In progress. Manual exhibitor lead creation now writes the new lead and its audit entry in one batch. |
| 2026-12-17 | SH08-07 | In progress. Lead creation audit entries record the signed-in actor, server timestamp, Exhibitor Leads source, workspace and generated lead ID. |
| 2026-12-17 | SH08-01 | In progress. Exhibitor CSV import now writes an audit entry for each genuinely imported lead in the same batch. Duplicate rows generate no lead or audit entry. |
| 2026-12-17 | SH08-07 | In progress. CSV lead audit entries identify the import source, workspace and lead ID. Contact names, addresses, company names, estimated values and notes stay out of the audit payload. |
| 2026-12-17 | SH08-01 | In progress. Local browser checks confirmed a manual save creates one audit entry, a CSV with two new contacts and one duplicate creates two, and rejected writes leave both leads and audit entries unchanged. |
| 2026-12-17 | SH08-07 | In progress. The Audit view shows the correct actor, timestamp, workspace and lead ID for manual and CSV creation. Browser assertions confirmed contact names, email addresses and notes were absent from the audit payload. |
| 2026-12-17 | SH08-02 | In progress. Notes-only lead saves now queue the notes and a matching audit entry in one batch, without reading or overwriting qualification fields. |
| 2026-12-17 | SH08-02 | In progress. Lead qualification saves write only edited fields and attach an audit entry for other qualification edits. Audit details omit the edited values. |
| 2026-12-17 | SH08-04 | In progress. A lead rating change writes its own audit entry in the same transaction. The previous rating is read from the lead in that transaction, so it reflects the actual transition even if another save happened first. |
| 2026-12-17 | SH08-07 | In progress. Lead update entries identify the signed-in actor, server time, workspace, source and lead ID. The only changed field values recorded are the old and new rating on a rating transition. |
| 2026-12-17 | SH08-02 | In progress. Qualification changes are compared with the values loaded into the editor. This keeps the audit and saved patch limited to intentional edits when another session changes an unrelated field. |
| 2026-12-17 | SH08-02 | In progress. Verified localhost lead qualification changes and queued notes updates. A simulated failed write left the saved notes and Audit unchanged. Notes contents and contact details stay out of Audit. |
| 2026-12-17 | SH08-04 | In progress. Verified localhost rating audit captures Cold → Hot when another editor changes the stored rating after the form opens, and preserves the concurrently changed owner. Failed rating writes leave the previous rating and Audit unchanged. |
| 2026-12-17 | SH08-07 | In progress. Verified actor, time, action, source, lead ID and workspace ID are visible in Audit for the new lead actions. Before and after captures use isolated fixtures. Broader coverage remains open. |
| 2026-12-17 | SH08-01 | In progress. Manual Connect bookings now batch the appointment and its lead with separate creation entries for both records. |
| 2026-12-17 | SH08-02 | In progress. Connect appointment edits log the changed fields. Rescheduling checks the destination and moves the slot in the same transaction as the meeting and audit record. |
| 2026-12-17 | SH08-04 | In progress. Check-in, completion, cancellation and rescheduling log the stored and new statuses. A stale status or time blocks the save. |
| 2026-12-17 | SH08-07 | In progress. Connect audit entries include the actor, server time, source, workspace and appointment ID. Booking lead entries include the linked lead ID. |
| 2026-12-17 | SH08-01 | In progress. Local Connect test confirmed separate appointment and lead creation entries for a manual booking. |
| 2026-12-17 | SH08-02 | In progress. Local Connect test confirmed an occupied destination preserves the old reservation. Retry moved the slot and logged changed fields without note contents. Saving unchanged data added no entry. |
| 2026-12-17 | SH08-04 | In progress. Verified check-in, completion, cancellation and rescheduling transitions with simulated Firebase. Rejected check-in preserved the status and audit history. |
| 2026-12-17 | SH08-07 | In progress. Local browser tests checked actor, timestamp, workspace, source and appointment ID. Connect comparisons cover light, dark and phone layouts. |
| 2026-12-17 | SH03-01 | In progress. Connect availability now stacks the booking switches, stand details and limits in one column. |
| 2026-12-17 | SH03-02 | In progress. All ten availability fields use associated labels and the shared form error summary. |
| 2026-12-17 | SH03-03 | In progress. Dates, venue-local time slots and representative limits appear below their controls and are announced through aria-describedby. |
| 2026-12-17 | SH06-09 | In progress. Availability switches, fields and save button now have a minimum 44px target. |
| 2026-12-17 | SH05-01 | In progress. Connect confirms settings saves with the shared success toast, replacing the persistent dismissible banner. |
| 2026-12-17 | SH08-02 | In progress. Connect saves only edited booking settings and logs field names in the same transaction. Conflicting edits require a refresh. |
| 2026-12-17 | SH08-04 | In progress. Connect records public booking and QR check-in transitions separately, with Active and Paused labels. |
| 2026-12-17 | SH08-07 | In progress. Availability events include actor, server time, source and workspace ID. Representative names, location, headline and policy text stay private. |
| 2026-12-17 | SH03-04 | In progress. Availability blocks impossible dates, invalid times and incomplete lists. Inline errors explain the accepted format and limits before saving. |
| 2026-12-17 | SH03-04 | In progress. Mobile Connect tests rejected 30 February and 24:00 together, focused the date field and accepted corrected values. The local gallery covers light, dark and phone layouts. |
| 2026-12-17 | SH08-02 | In progress. Connect settings tests verified conflict handling, rollback, preservation of a concurrent booking limit edit, and zero new audit entries on an unchanged save. |
| 2026-12-17 | SH08-04 | In progress. Local Connect tests confirmed separate Active → Paused entries for public booking and QR check-in. A rejected save logged neither change. |
| 2026-12-17 | SH08-07 | In progress. Verified the saved Connect settings entries in Super Admin Audit using simulated Firebase, with actor, source, workspace, time and status changes. Private room text was excluded. |

## Directory

| Area | Sections | Items |
| --- | ---: | ---: |
| [Shared standards](#area-1) | 8 | 96 |
| [Super Admin](#area-2) | 11 | 211 |
| [Organiser](#area-3) | 7 | 110 |
| [Exhibitor](#area-4) | 10 | 206 |
| [Partner](#area-5) | 7 | 94 |
| [Public and shared views](#area-6) | 8 | 55 |
| [Proposed additions](#area-7) | 46 | 391 |

<a id="area-1"></a>

## Shared standards

[Page anatomy](#sh01) · [Tables and lists](#sh02) · [Forms](#sh03) · [States](#sh04) · [Notifications and feedback](#sh05) · [Accessibility and responsiveness](#sh06) · [Search, shortcuts and help](#sh07) · [Audit trail and permissions](#sh08)

<a id="sh01"></a>

### SH01 · Page anatomy

§3.1

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH01-01 | Show a page title and one-line purpose | Verified | 2026-12-15 | DashboardHeader.tsx supplies page-specific descriptions for the four dashboards. All 35 dashboard destinations rendered a heading and purpose. |
| SH01-02 | Identify the selected event or workspace in a chip | Verified | 2026-12-15 | DashboardHeader.tsx shows the selected event for organisers and adds the stand for exhibitors. No invented selection for platform or partner views. All 17 event and workspace checks passed. |
| SH01-03 | Place the primary action at the right of the header | Verified | 2026-12-15 | DashboardHeader.tsx positions page actions at the right. Organiser forms and the exhibitor checklist use the shared slot. Record-specific actions stay beside their records. Licence and announcement forms toggled correctly. The checklist shortcut opened its destination. |
| SH01-04 | Rank up to three actionable exceptions below the header | Verified | 2026-12-15 | StatusSummary.tsx ranks up to three non-empty exceptions above lists with status data. No strip for empty queues. Pending verification appeared first in the populated Accounts example. |
| SH01-05 | Apply the matching filter when an exception is clicked | Verified | 2026-12-15 | Selecting a priority starts at page one, clears conflicting filters and selects the matching status. Select it again to reset. Pending replaced conflicting search text and returned only matching accounts. |
| SH01-06 | Show three to five relevant summary metrics | Verified | 2026-12-15 | Show the total and up to four ranked counts from permitted records. Omit redundant summaries when only one non-actionable status exists. Three account statuses produced four controls including All. |
| SH01-07 | Filter the list from each metric | Verified | 2026-12-15 | All clears filters. Each count targets its own state and exposes the selection to keyboard and screen reader users. Verified narrowed the list and All restored three accounts. |
| SH01-08 | Place search and filters on the left | Verified | 2026-12-15 | AdminDataTable.tsx and RecordList.tsx keep search first and wrap filters at narrow widths. Checked desktop and 320px Accounts layouts. |
| SH01-09 | Reveal bulk actions only with a selection | Verified | 2026-12-15 | Already present in AdminDataTable.tsx. Accounts bulk controls stayed hidden until selection and disappeared when filtering hid the selection. |
| SH01-10 | Open row details in a right drawer without losing list position | Verified | 2026-12-15 | Click non-interactive cells in AdminDataTable.tsx to open the existing drawer. Keyboard users retain the detail button. The selected record follows live updates. Row and keyboard opening passed. Checkboxes stayed independent and Escape closed the drawer. |
| SH01-11 | Expose record history in the drawer | Verified | 2026-12-15 | Fetch history by target type and ID on drawer open. The global feed limit of 25 no longer constrains record history. Added retry. Local fixture showed all ten matching entries and excluded unrelated history. Live Firestore untested. |
| SH01-12 | Offer permitted record actions inside the drawer | Verified | 2026-12-15 | Place actions before long history lists and allow controls to wrap on phones. Verify opened the confirmation from the drawer. Cancel left the fixture unchanged. |

<a id="sh02"></a>

### SH02 · Tables and lists

§3.2

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH02-01 | Keep column headers visible while scrolling | Verified | 2026-12-15 | Already present in AdminDataTable.tsx. Accounts headers stayed pinned after scrolling 240px with 25 rows. |
| SH02-02 | Sort supported columns in both directions | Verified | 2026-12-15 | Already present in AdminDataTable.tsx. User and Organisation toggled descending and ascending with aria-sort. |
| SH02-03 | Choose visible columns | Verified | 2026-12-15 | tests/table-standards.mjs · Columns hid Role while keeping account names and controls visible. |
| SH02-04 | Toggle comfortable and compact row density | Verified | 2026-12-15 | tests/table-standards.mjs · Compact switched density and persisted through view restore. |
| SH02-05 | Save a named filter and sort combination | Verified | 2026-12-15 | tests/table-standards.mjs · Team list restored query, descending order, hidden Role and compact rows after reset. |
| SH02-06 | Provide role-specific default views | Verified | 2026-12-15 | tests/standards-flows.mjs filtered 32 invitations to 27 and restored the full list. Other roles use the same RecordList control. |
| SH02-07 | Match visible text columns immediately | Verified | 2026-12-15 | tests/table-standards.mjs · Searching organiser after hiding Role matched zero of 51 accounts. |
| SH02-08 | Highlight matching text | Verified | 2026-12-15 | tests/table-standards.mjs · Member 2 was marked in the matching text cells. |
| SH02-09 | Show filtered result count | Verified | 2026-12-15 | tests/table-standards.mjs · Already present. Accounts announced 11 matches from 51 and zero after an unmatched search. |
| SH02-10 | Offer 25, 50 and 100 rows per page | Verified | 2026-12-15 | tests/table-standards.mjs · Admin pagination displayed 25, 50 and all 51 rows at the three sizes. RecordList also uses these sizes. |
| SH02-11 | Virtualise large result sets | Verified | 2026-12-15 | KAPT_LARGE table-standards test reached row 100 and exported all 128 matches with fewer than 100 rows mounted. Tab restored full rendering. |
| SH02-12 | Export the entire filtered view as CSV | Verified | 2026-12-15 | tests/table-standards.mjs · CSV contained 48 filtered accounts across two pages in descending order, without hidden Role or unrelated accounts. |
| SH02-13 | Exclude unauthorised fields and records from exports | In progress | 2026-12-16 | Partner Projects and Commissions test confirms foreign rows and values are absent in CSV. Organiser licence and analytics data and exhibitor appointments now recheck actor ownership when reading the records. |
| SH02-14 | Put secondary row actions in a three-dot menu | In progress | 2026-12-16 | Checklist audit and phone checks reached the named row action menu and Delete task with keyboard and touch. Task completion remains the inline action. |
| SH02-15 | Keep the most frequent action inline | In progress | 2026-12-16 | Partner browser checks verified Revise quote opens inline from Stand briefs and Stand quotations, loads saved terms, and preserves an unsaved draft across close and reopen. |

<a id="sh03"></a>

### SH03 · Forms

§3.3

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH03-01 | Stack form fields in one column | In progress | 2026-12-17 | Connect availability now stacks the booking switches, stand details and limits in one column. |
| SH03-02 | Put labels above controls | In progress | 2026-12-17 | All ten availability fields use associated labels and the shared form error summary. |
| SH03-03 | Place help directly below each field | In progress | 2026-12-17 | Dates, venue-local time slots and representative limits appear below their controls and are announced through aria-describedby. |
| SH03-04 | Describe how to correct each error | In progress | 2026-12-17 | Mobile Connect tests rejected 30 February and 24:00 together, focused the date field and accepted corrected values. The local gallery covers light, dark and phone layouts. |
| SH03-05 | Wait for blur before first validation | Verified | 2026-12-16 | Shared validation defers the first currency error until blur or submit in tests/marketplace-forms.mjs. Existing lead duplicate and other form coverage is in tests/standards-flows.mjs and tests/lead-phone.mjs. |
| SH03-06 | Summarise errors on submit | Verified | 2026-12-16 | tests/marketplace-forms.mjs checks three linked errors appear on submit and that an error link focuses its field. The same shared summary is used by checklist and lead forms. |
| SH03-07 | Focus the first invalid control | Verified | 2026-12-16 | tests/marketplace-forms.mjs checks focus on the first invalid field on both phones and desktop. tests/amount-fields.mjs checks amount forms. |
| SH03-08 | Autosave long-form drafts every few seconds | Verified | 2026-12-15 | Session draft restored after navigating from Invitations to Overview and back. Writes happen immediately in useDraft.tsx. |
| SH03-09 | Show the last successful draft save time | Verified | 2026-12-15 | Invitation draft time parsed as a valid timestamp and appeared beside the saved state. |
| SH03-10 | Warn on leaving with unsaved edits | Verified | 2026-12-16 | tests/notes-navigation.mjs checks browser-exit warning, cancelling sidebar and hash navigation, cancelling workspace switching, explicit discard and navigation after saving. This check covers the unsaved team notes editor. |
| SH03-11 | Place primary actions to the right of secondary actions | In progress | 2026-12-16 | At 375px the Partner quote browser check placed Save revision to the right of Cancel and within the viewport. |
| SH03-12 | Separate destructive controls | In progress | 2026-12-16 | The saved-view browser check confirmed Keep view preserves the view and Delete view removes it after the destructive confirmation. |
| SH03-13 | Name the affected record in destructive confirmations | In progress | 2026-12-16 | The saved-view browser check verified that the confirmation identifies the saved view by name and offers Keep view. |
| SH03-14 | Display the currency beside amounts | Verified | 2026-12-15 | AmountInput displays the currency in eight fields. Checked USD in the budget, expense, ROI and inventory forms with tests/amount-fields.mjs. Service quotes use the entered currency. |
| SH03-15 | Format thousands separators | Verified | 2026-12-15 | Checked grouped amounts on blur, raw values during editing and submission of 12345.67. ROI retains fractional precision. |
| SH03-16 | Reject negative amounts except explicit credits | Verified | 2026-12-15 | Local browser fixtures rejected negative budget, expense, ROI and stock values. Verified cancellation, isolated budget saves and zero stock submission. |

<a id="sh04"></a>

### SH04 · States

§3.4

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH04-01 | Match skeletons to final layout | In progress | 2026-12-17 | The local rental history comparison shows list placeholders while records are held, followed by the completed empty view. |
| SH04-02 | Replace blank or spinner-only loads within one second | In progress | 2026-12-17 | An interrupted rental lookup displayed an error with Try again. Retrying replaced it with the completed history state. |
| SH04-03 | Explain why each empty list has no records | In progress | 2026-12-17 | The cart and history browser comparisons verify separate empty messages for equipment to add and orders already placed. |
| SH04-04 | Offer one relevant action in empty states | In progress | 2026-12-17 | Browser checks verified the empty history Browse equipment rentals action opens the equipment collection. |
| SH04-05 | Identify the failed operation | Verified | 2026-12-15 | Connect named the failed meeting and availability load in the offline fixture. |
| SH04-06 | Explain whether unsaved work is safe | Verified | 2026-12-15 | The retry panel describes saved session drafts. Invitation recovery passed on navigation. |
| SH04-07 | Retry the failed request in place | Verified | 2026-12-15 | Connect recovered in place on Retry and showed Upcoming meetings. |
| SH04-08 | Log an error reference visible to the user | Verified | 2026-12-15 | A simulated Connect failure displayed an eight-character reference. Log is local to the browser. |
| SH04-09 | Name the required role when access is denied | Verified | 2026-12-16 | tests/workspace-discovery.mjs checks the named Super Admin requirement on an exhibitor account and confirms email history does not render. |
| SH04-10 | Offer a valid role switch or access request | Verified | 2026-12-16 | tests/workspace-discovery.mjs checks the access-request link from the wrong role and the sign-in action on a signed-out dashboard link. |
| SH04-11 | Show slow or offline connection status | Verified | 2026-12-15 | Offline status appeared on disconnection and cleared on reconnection. Slow hints depend on browser network support. |
| SH04-12 | Queue offline notes for sync | Verified | 2026-12-15 | Phone fixtures verified offline team and lead notes, reconnect, isolated notes writes, failure retention and retry. Keep the tab open until sync finishes. Live Firebase not tested. |
| SH04-13 | Queue offline checklist changes for sync | Verified | 2026-12-15 | Phone fixtures verified offline add, toggle and deletion through reconnection, plus one atomic starter batch. Keep the tab open for acknowledgement. No live writes. |

<a id="sh05"></a>

### SH05 · Notifications and feedback

§3.5

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH05-01 | Confirm completed actions with a toast | In progress | 2026-12-17 | Connect confirms settings saves with the shared success toast, replacing the persistent dismissible banner. |
| SH05-02 | Allow ten seconds to undo reversible actions | Verified | 2026-12-16 | tests/admin-undo.mjs verifies partial success, restoration of successful writes only and rejection of a stale Undo. tests/checklist-phone.mjs verifies checklist Undo. Both use the shared ten-second toast. |
| SH05-03 | Group notifications by exhibition | Verified | 2026-12-16 | tests/workspace-discovery.mjs checks both exhibition groups and the Platform messages group for unassigned messages. Legacy logs only carry the exhibition name. |
| SH05-04 | Open the exact record from a notification | Verified | 2026-12-16 | tests/workspace-discovery.mjs opens two email records by ID and checks browser Back restores the exact preview. |
| SH05-05 | Send transactional emails for actions outside KAPT | To check | — | — |
| SH05-06 | Distinguish queued, sent and failed email from confirmed delivery | Verified | 2026-12-15 | Seeded Queued, Sent, Failed and Bounced states rendered. A legacy Delivered log without a receipt stayed Logged. |
| SH05-07 | Sales staff inbox and page badges | Verified | 2026-12-27 | Localhost Sales agent and lead tested at 1280 and 390px, admin at 1280px. Alert opened Clients and retained pending status after archive, reload and restore. |
| SH05-08 | Customer Care staff inbox and page badges | Verified | 2026-12-27 | Localhost agent and manager at 1280 and 390px, admin at 1280px. Ticket assignment reached both staff inboxes. Opening the thread preserved Assigned. See notification-audit.md. |

<a id="sh06"></a>

### SH06 · Accessibility and responsiveness

§3.6

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH06-01 | Check WCAG 2.2 AA across shared components | To check | — | — |
| SH06-02 | Reach every control by keyboard | In progress | 2026-12-17 | Local browser and storefront tests reached the rental package summary directly through the keyboard shortcut. |
| SH06-03 | Keep keyboard focus visible | In progress | 2026-12-17 | Browser checks verified visible focus on Package summary and on Package items after resetting. Reset becomes unavailable once the default quantities are restored. |
| SH06-04 | Convey status in text as well as colour | In progress | 2026-12-16 | Browser checks verified invitation and marketplace status options use the same wording as their rows. Existing invitation reminder and quote search checks also passed. |
| SH06-05 | Stack table records as cards on phones | Verified | 2026-12-15 | At 375px invitations stack without page overflow, and admin records passed at 320px. Other operational tables use the same CSS. |
| SH06-06 | Complete Connect tasks on a phone | Verified | 2026-12-16 | tests/connect-phone.mjs at 375px books an available slot, confirms the calendar update, and exercises keyboard check-in and cancellation with sample data. |
| SH06-07 | Complete lead capture on a phone | Verified | 2026-12-15 | tests/lead-phone.mjs at 375px rejected a duplicate on blur, focused the email on submit and saved the corrected contact with the right notes selected. Test data only. |
| SH06-08 | Complete checklist tasks on a phone | Verified | 2026-12-15 | tests/checklist-phone.mjs at 375px covered invalid input, offline add, completion, Undo, named deletion and starter tasks with a test store. |
| SH06-09 | Provide at least 44px touch targets | In progress | 2026-12-17 | Availability switches, fields and save button now have a minimum 44px target. |

<a id="sh07"></a>

### SH07 · Search, shortcuts and help

§3.7

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH07-01 | Open search with the slash key | Verified | 2026-12-15 | Slash opened search from Overview and remained ordinary input in the email field. |
| SH07-02 | Index permitted exhibitions | Verified | 2026-12-15 | Organiser search showed the loaded Design preview exhibition. |
| SH07-03 | Index permitted accounts | Verified | 2026-12-15 | A seeded admin account appeared in Admin search and was absent in the exhibitor session. |
| SH07-04 | Index permitted exhibitors | Verified | 2026-12-16 | tests/workspace-discovery.mjs searches for the permitted exhibitor by company and stand and confirms selection of its exhibition. |
| SH07-05 | Index permitted tasks | Verified | 2026-12-15 | Exhibitor search found Check lighting in the active workspace. |
| SH07-06 | Index permitted quotes | Verified | 2026-12-16 | tests/quote-search.mjs checks exact service requests and focus in each marketplace view. Non-admin search excludes other accounts and exhibitor search excludes other workspaces. The index covers records loaded in the current dashboard section. |
| SH07-07 | Index permitted tickets | Verified | 2026-12-16 | tests/workspace-discovery.mjs opens the second requester-owned ticket by ID. tests/standards-flows.mjs checks exact ticket navigation in the admin queue. |
| SH07-08 | Group search results by type | Verified | 2026-12-15 | Search grouped Invitations separately from exhibition records and page navigation. |
| SH07-09 | Support g then a letter for page jumps | Verified | 2026-12-15 | G then I returned to Invitations and the previous draft. |
| SH07-10 | Use n for the current page’s create action | In progress | 2026-12-16 | The Managed exhibitions keyboard test verifies N opens Create exhibition and focuses the name input. |
| SH07-11 | List shortcuts with the question mark key | Verified | 2026-12-15 | Question mark opened the shortcut guide. Escape closed it. |
| SH07-12 | Open Help & Support from every page | Verified | 2026-12-16 | Browser checks opened Help and Support through the shared entry points for all four dashboards, the public calendar and onboarding. The mobile onboarding test also verifies Escape restores focus to the opener. |
| SH07-13 | Prefill tickets with page, role, exhibition and browser context | Verified | 2026-12-15 | Contact support preview included organiser, announcements, Design preview and Chrome. No ticket sent. |

<a id="sh08"></a>

### SH08 · Audit trail and permissions

§3.8

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| SH08-01 | Log record creation | In progress | 2026-12-17 | Local Connect test confirmed separate appointment and lead creation entries for a manual booking. |
| SH08-02 | Log record updates | In progress | 2026-12-17 | Connect settings tests verified conflict handling, rollback, preservation of a concurrent booking limit edit, and zero new audit entries on an unchanged save. |
| SH08-03 | Log deletions | Verified | 2026-12-16 | Browser tests cover the two user-facing record deletion paths, checklist tasks and Budget expenses. Both require named confirmation and batch the deletion with the audit entry. A rejected batch preserves the record. Calendar slot locks are internal coordination records. |
| SH08-04 | Log status changes | In progress | 2026-12-17 | Local Connect tests confirmed separate Active → Paused entries for public booking and QR check-in. A rejected save logged neither change. |
| SH08-05 | Log exports | Verified | 2026-12-16 | Local browser checks cover all four dashboard roles, search export, direct organiser CSV and HTML, Admin ledger, Connect ICS, and Exhibitor Reports including print. One entry per action. Print is recorded as a request. Tests use simulated Firebase. |
| SH08-06 | Log impersonation | Blocked | 2026-12-16 | KAPT currently supports admin role previews on the same signed-in account. Acting as another user is separately proposed under NEW05-15 through NEW05-17. Its audit coverage requires that feature. |
| SH08-07 | Capture actor, time, source page and target for each action | In progress | 2026-12-17 | Verified the saved Connect settings entries in Super Admin Audit using simulated Firebase, with actor, source, workspace, time and status changes. Private room text was excluded. |
| SH08-08 | Store permitted before and after values | Verified | 2026-12-16 | Account and Marketplace audit tests confirm permitted before-and-after status and category values. Marketplace audit excludes descriptions and other free-text values. |
| SH08-09 | Prevent hash changes from granting access | Verified | 2026-12-16 | tests/workspace-discovery.mjs checks that changing the hash to an admin email route does not mount the admin dashboard on an exhibitor account. |
| SH08-10 | Check role and ownership on page load | In progress | 2026-12-16 | The Marketplace editor checks admin role and lists only verified partners on the client. Existing Firestore rules enforce listing access and provider requirements independently. |
| SH08-11 | Recheck access for each data call | In progress | 2026-12-16 | Partner stage changes reject a stale stage and reload the current stage. Read filters now also check actor scope for partner records, organiser records and exhibitor appointments. |
| SH08-12 | Enforce matching ownership and role rules in Firestore | To check | — | — |

<a id="area-2"></a>

## Super Admin

[Overview](#ad01) · [Exhibitions](#ad02) · [Accounts](#ad03) · [Marketplace](#ad04) · [Licences](#ad05) · [Exclusives](#ad06) · [Commissions](#ad07) · [Emails](#ad08) · [Support](#ad09) · [Launch](#ad10) · [Audit](#ad11)

<a id="ad01"></a>

### AD01 · Overview

§4.1 · [Open in matching role](http://localhost:3000/#admin/overview)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD01-01 | Count live, upcoming and closed events separately | To check | — | — |
| AD01-02 | Count active accounts by role | To check | — | — |
| AD01-03 | Compare monthly commercial volume by source | To check | — | — |
| AD01-04 | Switch reporting between 7, 30, 90 days and year to date | To check | — | — |
| AD01-05 | Open filtered records from each metric | To check | — | — |
| AD01-06 | Open a queue record | To check | — | — |
| AD01-07 | Show ticket load | To check | — | — |
| AD01-08 | Summarise outstanding balances by age | To check | — | — |
| AD01-09 | Chart revenue over time | To check | — | — |
| AD01-10 | The Needs attention queue is ranked by urgency — overdue invoices, expiring verification reviews, high-priority tickets, exhibitions launching within seven days that fail readiness checks | To check | — | — |
| AD01-11 | Each item shows its age and an owner | To check | — | — |
| AD01-12 | Staff can assign an item to themselves in one click | To check | — | — |
| AD01-13 | Empty queue shows "Nothing needs attention" with the time it was last checked | To check | — | — |
| AD01-14 | Failed metric cards degrade individually. one failing query must not blank the page | To check | — | — |
| AD01-15 | Figures use a single shared definition of revenue and status | To check | — | — |
| AD01-16 | Show the definition in a tooltip on each card | To check | — | — |
| AD01-17 | Measure median time to clear the queue | To check | — | — |

<a id="ad02"></a>

### AD02 · Exhibitions

§4.2 · [Open in matching role](http://localhost:3000/#admin/exhibitions)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD02-01 | Show event identity, venue, dates and organiser | To check | — | — |
| AD02-02 | Show publication and licence status | To check | — | — |
| AD02-03 | Display exhibitor count and activation rate | To check | — | — |
| AD02-04 | Search exhibitions | To check | — | — |
| AD02-05 | Filter by event status | To check | — | — |
| AD02-06 | Filter by date range | To check | — | — |
| AD02-07 | Filter by organiser | To check | — | — |
| AD02-08 | Filter by country | To check | — | — |
| AD02-09 | Open the exhibition drawer | To check | — | — |
| AD02-10 | Publish eligible events | To check | — | — |
| AD02-11 | Unpublish with affected booking count | To check | — | — |
| AD02-12 | Archive an event | To check | — | — |
| AD02-13 | Preview the organiser view | To check | — | — |
| AD02-14 | Open the organiser account | To check | — | — |
| AD02-15 | Open the licence batch | To check | — | — |
| AD02-16 | Jump to launch checks | To check | — | — |
| AD02-17 | A completeness meter on each row shows which required fields are missing (dates, venue, branding, licence) | To check | — | — |
| AD02-18 | Bulk publish is disabled for rows that fail the meter, with the reason shown on hover | To check | — | — |
| AD02-19 | Detect likely duplicate events (same organiser, overlapping dates, similar names) and offer to merge | To check | — | — |
| AD02-20 | No results shows the active filters as removable chips | To check | — | — |
| AD02-21 | Archived events are hidden by default with a toggle | To check | — | — |
| AD02-22 | An exhibition cannot be published without dates, venue, a verified organiser and at least one paid or waived licence batch | To check | — | — |
| AD02-23 | Unpublishing an event with active bookings requires a confirmation that states the number of affected bookings | To check | — | — |
| AD02-24 | Measure share of events published with a complete record | To check | — | — |

<a id="ad03"></a>

### AD03 · Accounts

§4.3 · [Open in matching role](http://localhost:3000/#admin/accounts)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD03-01 | Show identity, email, company and role | To check | — | — |
| AD03-02 | Show verification and last activity | To check | — | — |
| AD03-03 | Count linked exhibitions and open tickets | To check | — | — |
| AD03-04 | Filter by role | To check | — | — |
| AD03-05 | Filter by verification | To check | — | — |
| AD03-06 | Open the review panel | To check | — | — |
| AD03-07 | Inspect verification evidence | To check | — | — |
| AD03-08 | Approve one account | To check | — | — |
| AD03-09 | Approve selected accounts | To check | — | — |
| AD03-10 | Request more information | To check | — | — |
| AD03-11 | Reject with a reason | To check | — | — |
| AD03-12 | Suspend an account | To check | — | — |
| AD03-13 | Reinstate an account | To check | — | — |
| AD03-14 | Initiate sign-in recovery | To check | — | — |
| AD03-15 | Resend an invitation | To check | — | — |
| AD03-16 | Open linked exhibitions | To check | — | — |
| AD03-17 | Open linked tickets | To check | — | — |
| AD03-18 | Open user audit history | To check | — | — |
| AD03-19 | The review panel shows submitted organisation details beside the checks an admin should make (registration number, website, domain match to email, previous accounts at the same company) | To check | — | — |
| AD03-20 | Pre-written rejection and request-information messages are available and editable | To check | — | — |
| AD03-21 | Verification decisions send a transactional email automatically and log it | To check | — | — |
| AD03-22 | Pending reviews are pinned to the top with a count badge in the navigation | To check | — | — |
| AD03-23 | Super Admin cannot be self-selected during onboarding | To check | — | — |
| AD03-24 | Role changes require a reason | To check | — | — |
| AD03-25 | Suspending an account with an active workspace warns the admin and offers to notify the team | To check | — | — |
| AD03-26 | Measure median hours from submission to decision | To check | — | — |

<a id="ad04"></a>

### AD04 · Marketplace

§4.4 · [Open in matching role](http://localhost:3000/#admin/marketplace)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD04-01 | Show listing provider, category and price basis | To check | — | — |
| AD04-02 | Show visibility and verification | To check | — | — |
| AD04-03 | Show request age, response state and value | To check | — | — |
| AD04-04 | Approve a listing | To check | — | — |
| AD04-05 | Hide a listing | To check | — | — |
| AD04-06 | Feature a listing | To check | — | — |
| AD04-07 | Edit categories | To check | — | — |
| AD04-08 | Read the full request thread | To check | — | — |
| AD04-09 | Remind an unresponsive provider | To check | — | — |
| AD04-10 | Open provider account | To check | — | — |
| AD04-11 | Open authorised exhibitor workspace | To check | — | — |
| AD04-12 | Flag listings with missing images, vague descriptions or no price guidance | To check | — | — |
| AD04-13 | Show providers whose response time is worse than the platform median | To check | — | — |
| AD04-14 | Offer to reassign a stalled request to comparable providers, but only with the exhibitor's consent | To check | — | — |
| AD04-15 | Empty categories are shown in a separate list so admins can recruit providers | To check | — | — |
| AD04-16 | A service quote does not book a supplier or collect payment, and the interface must never imply it does | To check | — | — |
| AD04-17 | Unverified providers cannot be made visible | To check | — | — |
| AD04-18 | Measure quote response rate within 48 hours | To check | — | — |

<a id="ad05"></a>

### AD05 · Licences

§4.5 · [Open in matching role](http://localhost:3000/#admin/billing)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD05-01 | Identify batch, organiser and event | To check | — | — |
| AD05-02 | Show allocated and unused licence counts | To check | — | — |
| AD05-03 | Show invoice amount, due date and payment state | To check | — | — |
| AD05-04 | Filter by status | To check | — | — |
| AD05-05 | Filter by due date | To check | — | — |
| AD05-06 | Record a receipt with reference | To check | — | — |
| AD05-07 | Issue a credit note | To check | — | — |
| AD05-08 | Extend a deadline | To check | — | — |
| AD05-09 | Send a payment reminder | To check | — | — |
| AD05-10 | Download the invoice | To check | — | — |
| AD05-11 | Open the exhibition | To check | — | — |
| AD05-12 | Open launch deadlines | To check | — | — |
| AD05-13 | Group overdue batches by days late (1 to 7, 8 to 30, over 30) | To check | — | — |
| AD05-14 | Reminders use a template and a schedule. the log records each send | To check | — | — |
| AD05-15 | Show the revenue share owed to organisers per batch | To check | — | — |
| AD05-16 | Failed payment sync is shown as a warning on the affected row, never silently ignored | To check | — | — |
| AD05-17 | Payment status changes need a reference number and are irreversible except by a logged adjustment | To check | — | — |
| AD05-18 | Extending a deadline past the event start date requires a second approver | To check | — | — |
| AD05-19 | Measure days sales outstanding | To check | — | — |

<a id="ad06"></a>

### AD06 · Exclusives

§4.6 · [Open in matching role](http://localhost:3000/#admin/exclusives)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD06-01 | Show total, reserved, out and available stock | To check | — | — |
| AD06-02 | List orders by fulfilment stage | To check | — | — |
| AD06-03 | Add inventory | To check | — | — |
| AD06-04 | Edit inventory | To check | — | — |
| AD06-05 | Confirm orders | To check | — | — |
| AD06-06 | Create dispatch notes | To check | — | — |
| AD06-07 | Capture delivery evidence | To check | — | — |
| AD06-08 | Record return | To check | — | — |
| AD06-09 | Grade returned equipment | To check | — | — |
| AD06-10 | Raise a damage charge | To check | — | — |
| AD06-11 | Link to exhibitor order activity | To check | — | — |
| AD06-12 | Warn when confirmed orders exceed available stock for a date | To check | — | — |
| AD06-13 | Group dispatch by venue and day so one run covers many stands | To check | — | — |
| AD06-14 | Show a printable pick list and delivery note | To check | — | — |
| AD06-15 | A late return is highlighted and an automatic reminder is offered to the exhibitor | To check | — | — |
| AD06-16 | Stock cannot go below zero | To check | — | — |
| AD06-17 | A damage charge needs photos and a grade, and it notifies the exhibitor before it is billed | To check | — | — |
| AD06-18 | Measure on-time delivery rate | To check | — | — |
| AD06-19 | Measure damage rate | To check | — | — |

<a id="ad07"></a>

### AD07 · Commissions

§4.7 · [Open in matching role](http://localhost:3000/#admin/commissions)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD07-01 | Show project, partner, awarded value and commission rate | To check | — | — |
| AD07-02 | Show invoiced amount, due date and settlement state | To check | — | — |
| AD07-03 | Generate a milestone invoice | To check | — | — |
| AD07-04 | Record settlement with a reference | To check | — | — |
| AD07-05 | Dispute with a reason | To check | — | — |
| AD07-06 | Adjust with a reason | To check | — | — |
| AD07-07 | Export accounting data | To check | — | — |
| AD07-08 | Reconcile figures against the partner statement | To check | — | — |
| AD07-09 | Calculate commission automatically from the awarded quote and milestone percentage and show the working | To check | — | — |
| AD07-10 | Flag projects with completed milestones and no invoice | To check | — | — |
| AD07-11 | Projects with changed contract values show a banner explaining the effect on commission | To check | — | — |
| AD07-12 | Commission is based on the awarded value only, not on quotes that lost | To check | — | — |
| AD07-13 | Adjustments are additive records and never overwrite the original | To check | — | — |
| AD07-14 | Measure unbilled completed milestones | To check | — | — |

<a id="ad08"></a>

### AD08 · Emails

§4.8 · [Open in matching role](http://localhost:3000/#admin/communications)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD08-01 | Show template, recipient, subject, trigger and time | To check | — | — |
| AD08-02 | Show known provider state including bounces | To check | — | — |
| AD08-03 | Search by recipient | To check | — | — |
| AD08-04 | Preview rendered email | To check | — | — |
| AD08-05 | Resend a message | To check | — | — |
| AD08-06 | Copy the record link | To check | — | — |
| AD08-07 | Open recipient account | To check | — | — |
| AD08-08 | Open related ticket | To check | — | — |
| AD08-09 | Group by thread of related messages (invitation, reminder, activation) | To check | — | — |
| AD08-10 | Show the reason for a failure in plain words | To check | — | — |
| AD08-11 | Label clearly that a logged message does not establish delivery unless the provider has confirmed it | To check | — | — |
| AD08-12 | Resend is limited to three per message and records who triggered it | To check | — | — |
| AD08-13 | Email bodies containing personal data are visible only to roles with permission | To check | — | — |
| AD08-14 | Measure failure rate by template | To check | — | — |

<a id="ad09"></a>

### AD09 · Support

§4.9 · [Open in matching role](http://localhost:3000/#admin/support)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD09-01 | Show ticket, requester, role and event | To check | — | — |
| AD09-02 | Show priority, age, owner and last reply | To check | — | — |
| AD09-03 | Filter by priority | To check | — | — |
| AD09-04 | Filter by status | To check | — | — |
| AD09-05 | Open the conversation | To check | — | — |
| AD09-06 | Reply to requester | To check | — | — |
| AD09-07 | Add a staff-only note | To check | — | — |
| AD09-08 | Reassign a ticket | To check | — | — |
| AD09-09 | Change priority | To check | — | — |
| AD09-10 | Resolve a ticket | To check | — | — |
| AD09-11 | Reopen a ticket | To check | — | — |
| AD09-12 | Show satisfaction score | To check | — | — |
| AD09-13 | Open the requester account | To check | — | — |
| AD09-14 | Return to the originating page | To check | — | — |
| AD09-15 | Tickets arrive pre-filled with page, role, exhibition and browser details | To check | — | — |
| AD09-16 | Suggest saved replies and related help articles | To check | — | — |
| AD09-17 | Show a countdown to the response target and sort by it | To check | — | — |
| AD09-18 | Resolved tickets collapse into a history list | To check | — | — |
| AD09-19 | A resolved ticket reopens when the user replies | To check | — | — |
| AD09-20 | Internal notes are never visible to the requester | To check | — | — |
| AD09-21 | First response target is four business hours for high priority | To check | — | — |
| AD09-22 | Measure first response time | To check | — | — |
| AD09-23 | Measure resolution time | To check | — | — |

<a id="ad10"></a>

### AD10 · Launch

§4.10 · [Open in matching role](http://localhost:3000/#admin/launch)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD10-01 | Check public page completeness | To check | — | — |
| AD10-02 | Check licence payments | To check | — | — |
| AD10-03 | Check exhibitor activation | To check | — | — |
| AD10-04 | Check stand awards | To check | — | — |
| AD10-05 | Check equipment dispatch | To check | — | — |
| AD10-06 | Check support staffing | To check | — | — |
| AD10-07 | Pass a check with a note | To check | — | — |
| AD10-08 | Waive a check with a note | To check | — | — |
| AD10-09 | Fail a check with a note | To check | — | — |
| AD10-10 | Move an event live | To check | — | — |
| AD10-11 | Move an event to reporting | To check | — | — |
| AD10-12 | Archive an event | To check | — | — |
| AD10-13 | Keep readiness history per event | To check | — | — |
| AD10-14 | Link billing issues to Licences | To check | — | — |
| AD10-15 | Link dispatch issues to Exclusives | To check | — | — |
| AD10-16 | Link commission issues to Commissions | To check | — | — |
| AD10-17 | Each check calculates itself from live data and links to the page where it can be fixed | To check | — | — |
| AD10-18 | Show a single readiness score and the blocking items | To check | — | — |
| AD10-19 | Exhibitions past their end date with no reporting transition are listed as "overdue to close" | To check | — | — |
| AD10-20 | Moving to reporting requires all exclusives returned or accounted for | To check | — | — |
| AD10-21 | Archive makes workspaces read-only and needs confirmation naming the exhibition | To check | — | — |
| AD10-22 | Measure share of events launching with a fully green checklist | To check | — | — |

<a id="ad11"></a>

### AD11 · Audit

§4.11 · [Open in matching role](http://localhost:3000/#admin/audit)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| AD11-01 | Show time, actor, action, target, source and outcome | To check | — | — |
| AD11-02 | Filter by actor | To check | — | — |
| AD11-03 | Filter by action type | To check | — | — |
| AD11-04 | Filter by record | To check | — | — |
| AD11-05 | Filter by date | To check | — | — |
| AD11-06 | Compare before and after values | To check | — | — |
| AD11-07 | Export the filtered log | To check | — | — |
| AD11-08 | Open the affected record | To check | — | — |
| AD11-09 | Show a diff that highlights changed fields | To check | — | — |
| AD11-10 | Group repeated actions from one session | To check | — | — |
| AD11-11 | The log is read-only for everyone | To check | — | — |
| AD11-12 | Show a note when results are truncated and how to narrow them | To check | — | — |
| AD11-13 | Entries cannot be edited or deleted | To check | — | — |
| AD11-14 | Retention is set by policy and stated on the page | To check | — | — |
| AD11-15 | Measure share of actions with a recorded reason | To check | — | — |

<a id="area-3"></a>

## Organiser

[Overview](#or01) · [Exhibitions](#or02) · [Invitations](#or03) · [Licences](#or04) · [Analytics](#or05) · [Branding](#or06) · [Announcements](#or07)

<a id="or01"></a>

### OR01 · Overview

§5.1 · [Open in matching role](http://localhost:3000/#organiser/overview)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| OR01-01 | Show invited, accepted and activated counts as a funnel | To check | — | — |
| OR01-02 | Display days to opening | To check | — | — |
| OR01-03 | Display licence utilisation | To check | — | — |
| OR01-04 | Show latest notices | To check | — | — |
| OR01-05 | Remind inactive invitees | To check | — | — |
| OR01-06 | Filter Invitations by funnel stage | To check | — | — |
| OR01-07 | Open Licences | To check | — | — |
| OR01-08 | Open Announcements | To check | — | — |
| OR01-09 | Map readiness by hall | To check | — | — |
| OR01-10 | A "Next best action" card names the one most valuable step (for example, "37 invited exhibitors have not activated | To check | — | — |
| OR01-11 | Send a reminder") | To check | — | — |
| OR01-12 | Show a week-by-week activation chart against the target | To check | — | — |
| OR01-13 | A brand new exhibition shows a four-step setup guide that disappears when complete | To check | — | — |
| OR01-14 | Revenue share shows earned and pending separately | To check | — | — |
| OR01-15 | Measure activation rate at fourteen days before open | To check | — | — |

<a id="or02"></a>

### OR02 · Exhibitions

§5.2 · [Open in matching role](http://localhost:3000/#organiser/exhibitions)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| OR02-01 | Show dates, venue, state and activation on event cards | To check | — | — |
| OR02-02 | Create a new exhibition | To check | — | — |
| OR02-03 | Edit exhibition information | To check | — | — |
| OR02-04 | Duplicate a past event | To check | — | — |
| OR02-05 | Select the active event | To check | — | — |
| OR02-06 | Submit for publication | To check | — | — |
| OR02-07 | Open public event preview | To check | — | — |
| OR02-08 | Creation is a stepped flow — basics, venue and dates, public description, branding, review | To check | — | — |
| OR02-09 | Duplicating copies the structure and branding but never exhibitors or money | To check | — | — |
| OR02-10 | Address and venue fields suggest known venues | To check | — | — |
| OR02-11 | Draft, in review, published, live, reporting and archived each have a distinct badge and the actions allowed | To check | — | — |
| OR02-12 | End date cannot precede start date | To check | — | — |
| OR02-13 | Time zone follows the venue | To check | — | — |
| OR02-14 | Public descriptions have a length limit and a live preview | To check | — | — |
| OR02-15 | Measure time from creation to publication | To check | — | — |

<a id="or03"></a>

### OR03 · Invitations

§5.3 · [Open in matching role](http://localhost:3000/#organiser/invitations)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| OR03-01 | Show company, contact and invitation date | To check | — | — |
| OR03-02 | Track invited, opened, accepted, activated, declined and bounced states | To check | — | — |
| OR03-03 | Show last reminder | To check | — | — |
| OR03-04 | Invite one exhibitor | To check | — | — |
| OR03-05 | Upload invitation CSV | To check | — | — |
| OR03-06 | Resend a single invitation | To check | — | — |
| OR03-07 | Revoke an invitation | To check | — | — |
| OR03-08 | Remind a filtered group | To check | — | — |
| OR03-09 | Download status report | To check | — | — |
| OR03-10 | Schedule reminders | To check | — | — |
| OR03-11 | Edit reminder templates | To check | — | — |
| OR03-12 | Link exhausted allocations to Licences | To check | — | — |
| OR03-13 | CSV import shows a preview with row-by-row validation, highlights duplicates and bad emails, and imports only valid rows after confirmation | To check | — | — |
| OR03-14 | Provide a downloadable template | To check | — | — |
| OR03-15 | Suggested reminder timing is shown, and reminders cap at three per exhibitor | To check | — | — |
| OR03-16 | Bounced addresses are grouped so they can be corrected in one pass | To check | — | — |
| OR03-17 | An invitation requires a company name and a valid email | To check | — | — |
| OR03-18 | Invitations consume nothing until a workspace is activated against a licence | To check | — | — |
| OR03-19 | Measure invited-to-activated conversion | To check | — | — |

<a id="or04"></a>

### OR04 · Licences

§5.4 · [Open in matching role](http://localhost:3000/#organiser/licences)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| OR04-01 | Show ordered, assigned and remaining licences | To check | — | — |
| OR04-02 | Show amount, due date and payment state | To check | — | — |
| OR04-03 | Order a batch | To check | — | — |
| OR04-04 | Download invoice | To check | — | — |
| OR04-05 | Inspect allocation by exhibitor | To check | — | — |
| OR04-06 | Release an unused licence | To check | — | — |
| OR04-07 | Jump to Invitations | To check | — | — |
| OR04-08 | Open revenue share on Overview | To check | — | — |
| OR04-09 | Show a live price calculation before ordering | To check | — | — |
| OR04-10 | Warn when remaining licences are fewer than un-activated invitations | To check | — | — |
| OR04-11 | Show payment deadlines on a timeline | To check | — | — |
| OR04-12 | Overdue batches display a warning and the consequence stated in policy | To check | — | — |
| OR04-13 | Quantity must be a positive whole number | To check | — | — |
| OR04-14 | A released licence returns to stock only if the workspace has not been activated | To check | — | — |
| OR04-15 | Measure licence utilisation | To check | — | — |

<a id="or05"></a>

### OR05 · Analytics

§5.5 · [Open in matching role](http://localhost:3000/#organiser/analytics)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| OR05-01 | Rank stand engagement | To check | — | — |
| OR05-02 | Break down QR, booking and enquiry activity | To check | — | — |
| OR05-03 | Plot interactions over time | To check | — | — |
| OR05-04 | Filter date range | To check | — | — |
| OR05-05 | Filter hall | To check | — | — |
| OR05-06 | Filter category | To check | — | — |
| OR05-07 | Export aggregate figures | To check | — | — |
| OR05-08 | Compare hall traffic | To check | — | — |
| OR05-09 | Identify peak hours | To check | — | — |
| OR05-10 | Open the public stand page | To check | — | — |
| OR05-11 | Highlight the most improved stands and the quietest ones so the organiser can help | To check | — | — |
| OR05-12 | Compare against the previous edition of the same event when it exists | To check | — | — |
| OR05-13 | Before the event opens, show expected data and what will appear | To check | — | — |
| OR05-14 | The organiser sees aggregate counts only | To check | — | — |
| OR05-15 | Individual lead details stay in the exhibitor's private CRM and must never be exposed here | To check | — | — |
| OR05-16 | Measure share of stands with at least one interaction | To check | — | — |

<a id="or06"></a>

### OR06 · Branding

§5.6 · [Open in matching role](http://localhost:3000/#organiser/branding)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| OR06-01 | Choose accent colour | To check | — | — |
| OR06-02 | Edit subtitle | To check | — | — |
| OR06-03 | Set venue time zone | To check | — | — |
| OR06-04 | Save branding | To check | — | — |
| OR06-05 | Reset defaults | To check | — | — |
| OR06-06 | Open public exhibition | To check | — | — |
| OR06-07 | Warn when the chosen accent fails contrast against text and suggest the nearest accessible shade | To check | — | — |
| OR06-08 | The preview updates as the user edits | To check | — | — |
| OR06-09 | Unsaved changes are flagged | To check | — | — |
| OR06-10 | Subtitle has a character limit | To check | — | — |
| OR06-11 | Time zone is required because it controls every displayed deadline | To check | — | — |
| OR06-12 | Measure share of events with custom branding applied | To check | — | — |

<a id="or07"></a>

### OR07 · Announcements

§5.7 · [Open in matching role](http://localhost:3000/#organiser/announcements)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| OR07-01 | Separate published and scheduled notices | To check | — | — |
| OR07-02 | Show audience, date and read count | To check | — | — |
| OR07-03 | Draft a notice | To check | — | — |
| OR07-04 | Schedule a notice | To check | — | — |
| OR07-05 | Publish a notice | To check | — | — |
| OR07-06 | Edit a notice | To check | — | — |
| OR07-07 | Withdraw a notice | To check | — | — |
| OR07-08 | Pin a deadline | To check | — | — |
| OR07-09 | View read receipts | To check | — | — |
| OR07-10 | Track explicit acknowledgements | To check | — | — |
| OR07-11 | Open affected exhibitors | To check | — | — |
| OR07-12 | Offer templates for common notices (move-in times, security rules) | To check | — | — |
| OR07-13 | Allow audience targeting by hall or by activation state | To check | — | — |
| OR07-14 | Publishing optionally sends an email | To check | — | — |
| OR07-15 | Pinned deadlines also appear in the exhibitor's Checklist as tasks | To check | — | — |
| OR07-16 | Withdrawn announcements remain visible to staff in history | To check | — | — |
| OR07-17 | Scheduled times use the venue time zone | To check | — | — |
| OR07-18 | Measure read rate within 48 hours | To check | — | — |

<a id="area-4"></a>

## Exhibitor

[Overview](#ex01) · [Checklist](#ex02) · [Budget](#ex03) · [Exclusives](#ex04) · [Stand builders](#ex05) · [Connect](#ex06) · [Leads](#ex07) · [Reports](#ex08) · [Team](#ex09) · [Documents](#ex10)

<a id="ex01"></a>

### EX01 · Overview

§6.1 · [Open in matching role](http://localhost:3000/#exhibitor/overview)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX01-01 | Count down to move-in | To check | — | — |
| EX01-02 | Count down to opening | To check | — | — |
| EX01-03 | Derive readiness ring from checklist | To check | — | — |
| EX01-04 | Show committed spend against cap | To check | — | — |
| EX01-05 | Count leads | To check | — | — |
| EX01-06 | Count booked meetings | To check | — | — |
| EX01-07 | Show organiser announcements | To check | — | — |
| EX01-08 | Link shortcuts to filtered tools | To check | — | — |
| EX01-09 | Complete a task inline | To check | — | — |
| EX01-10 | Open the next appointment | To check | — | — |
| EX01-11 | A "Do this next" list shows the three most urgent items (overdue task, unanswered quote, unapproved document) | To check | — | — |
| EX01-12 | The overview changes emphasis by phase — preparation before the event, engagement during it, reporting after it | To check | — | — |
| EX01-13 | A new workspace shows a guided setup (add team, set budget, publish availability) | To check | — | — |
| EX01-14 | Completed steps collapse | To check | — | — |
| EX01-15 | Spend shown is committed plus external expenses | To check | — | — |
| EX01-16 | State the difference between committed and paid | To check | — | — |
| EX01-17 | Measure share of workspaces with all milestones complete before opening day | To check | — | — |

<a id="ex02"></a>

### EX02 · Checklist

§6.2 · [Open in matching role](http://localhost:3000/#exhibitor/tasks)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX02-01 | Group tasks by event stage | To check | — | — |
| EX02-02 | Order tasks by deadline | To check | — | — |
| EX02-03 | Show owner and completion state | To check | — | — |
| EX02-04 | Create a task | To check | — | — |
| EX02-05 | Edit a task | To check | — | — |
| EX02-06 | Assign a task | To check | — | — |
| EX02-07 | Complete a task | To check | — | — |
| EX02-08 | Reorder tasks | To check | — | — |
| EX02-09 | Add a private team note | To check | — | — |
| EX02-10 | Filter by owner | To check | — | — |
| EX02-11 | Filter by status | To check | — | — |
| EX02-12 | Switch to calendar view | To check | — | — |
| EX02-13 | Apply a task template | To check | — | — |
| EX02-14 | Pre-seed the checklist from a template that fits the exhibition (shipping, power, passes, graphics, staffing) | To check | — | — |
| EX02-15 | Organiser deadlines appear automatically as locked tasks | To check | — | — |
| EX02-16 | Tasks can link to the Budget, Documents or a supplier request | To check | — | — |
| EX02-17 | Remind owners by email a day before the due date | To check | — | — |
| EX02-18 | Overdue tasks sort to the top in a clearly marked group | To check | — | — |
| EX02-19 | A completed list shows a short summary rather than empty space | To check | — | — |
| EX02-20 | Notes are visible only to the exhibitor's team and never to the organiser | To check | — | — |
| EX02-21 | Locked tasks can be completed but not deleted | To check | — | — |
| EX02-22 | Measure share of tasks completed before their due date | To check | — | — |

<a id="ex03"></a>

### EX03 · Budget

§6.3 · [Open in matching role](http://localhost:3000/#exhibitor/budget)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX03-01 | Show remaining budget | To check | — | — |
| EX03-02 | Show category breakdown | To check | — | — |
| EX03-03 | Set a spending cap | To check | — | — |
| EX03-04 | Change the cap | To check | — | — |
| EX03-05 | Record an external expense with supplier, category and amount | To check | — | — |
| EX03-06 | Attach a receipt | To check | — | — |
| EX03-07 | Export budget | To check | — | — |
| EX03-08 | Set category limits | To check | — | — |
| EX03-09 | Request approval for large expenses | To check | — | — |
| EX03-10 | Commitments from Exclusives and Stand builders appear automatically with a link back to the source | To check | — | — |
| EX03-11 | Warn at 80 percent and 100 percent of cap | To check | — | — |
| EX03-12 | Show forecast to the end of preparation based on open quotes | To check | — | — |
| EX03-13 | An empty budget prompts the user to set a cap and shows typical category splits as a guide only | To check | — | — |
| EX03-14 | Amounts are positive | To check | — | — |
| EX03-15 | Currency is fixed per workspace | To check | — | — |
| EX03-16 | Edited or deleted expenses keep history | To check | — | — |
| EX03-17 | Measure variance between budget and final spend | To check | — | — |

<a id="ex04"></a>

### EX04 · Exclusives

§6.4 · [Open in matching role](http://localhost:3000/#exhibitor/exclusives)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX04-01 | Browse categories | To check | — | — |
| EX04-02 | Search listings | To check | — | — |
| EX04-03 | Filter by price | To check | — | — |
| EX04-04 | Filter by availability | To check | — | — |
| EX04-05 | Filter by type | To check | — | — |
| EX04-06 | Show image, price, stock and lead time per item | To check | — | — |
| EX04-07 | Show cart count | To check | — | — |
| EX04-08 | Rent equipment via cart | To check | — | — |
| EX04-09 | Request a service quote | To check | — | — |
| EX04-10 | Add a package | To check | — | — |
| EX04-11 | Review requests | To check | — | — |
| EX04-12 | Review orders | To check | — | — |
| EX04-13 | Save item lists | To check | — | — |
| EX04-14 | Reorder a rental | To check | — | — |
| EX04-15 | Maintain a wishlist | To check | — | — |
| EX04-16 | Subscribe to price alerts | To check | — | — |
| EX04-17 | Post confirmed rental commitments to Budget | To check | — | — |
| EX04-18 | Detail views follow the route suffixes `category/<slug>`, `rent/<id>`, `service/<id>`, `package/<id>`, `cart` and `activity` | To check | — | — |
| EX04-19 | Show availability for the event dates before the user adds to cart | To check | — | — |
| EX04-20 | Suggest commonly paired items | To check | — | — |
| EX04-21 | Keep the cart across sessions | To check | — | — |
| EX04-22 | Show a clear difference between a rental (cart, dispatch), a service request (provider quote) and a package | To check | — | — |
| EX04-23 | Out-of-stock items stay visible with a notify-me option | To check | — | — |
| EX04-24 | The activity view shows each request or order with its stage | To check | — | — |
| EX04-25 | A service quote does not book a supplier or collect payment. label this on service pages | To check | — | — |
| EX04-26 | Checkout shows dates, quantities, total, delivery and return terms before confirmation | To check | — | — |
| EX04-27 | Measure conversion from item view to order | To check | — | — |
| EX04-28 | Measure time from request to quote | To check | — | — |

<a id="ex05"></a>

### EX05 · Stand builders

§6.5 · [Open in matching role](http://localhost:3000/#exhibitor/builders)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX05-01 | Show brief state and quote count | To check | — | — |
| EX05-02 | Create a design brief | To check | — | — |
| EX05-03 | Invite selected builders | To check | — | — |
| EX05-04 | Open a brief to eligible partners | To check | — | — |
| EX05-05 | Compare proposals side by side | To check | — | — |
| EX05-06 | Ask a question | To check | — | — |
| EX05-07 | Award a contract | To check | — | — |
| EX05-08 | Track build milestones | To check | — | — |
| EX05-09 | Approve a stage | To check | — | — |
| EX05-10 | Open drawings in Documents | To check | — | — |
| EX05-11 | Send the commitment to Budget | To check | — | — |
| EX05-12 | The brief form collects stand size, location, hall rules, budget range, brand assets, deadline and special needs, and saves as a draft | To check | — | — |
| EX05-13 | The comparison table normalises price, scope, timeline and inclusions so differences are obvious | To check | — | — |
| EX05-14 | Warn when a quote is far below or above the others | To check | — | — |
| EX05-15 | Briefs with no quotes after a set period suggest widening the audience | To check | — | — |
| EX05-16 | After award, losing partners are notified | To check | — | — |
| EX05-17 | Awarding requires explicit confirmation of the value | To check | — | — |
| EX05-18 | Commission and contract terms are visible before awarding | To check | — | — |
| EX05-19 | Milestone approval cannot be undone without partner agreement | To check | — | — |
| EX05-20 | Measure quotes per brief | To check | — | — |
| EX05-21 | Measure days from brief to award | To check | — | — |

<a id="ex06"></a>

### EX06 · Connect

§6.6 · [Open in matching role](http://localhost:3000/#exhibitor/connect)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX06-01 | Show upcoming appointments | To check | — | — |
| EX06-02 | Show the public stand link | To check | — | — |
| EX06-03 | Count check-ins | To check | — | — |
| EX06-04 | Set day and slot availability | To check | — | — |
| EX06-05 | Toggle bookings | To check | — | — |
| EX06-06 | Toggle QR check-in | To check | — | — |
| EX06-07 | Confirm a meeting | To check | — | — |
| EX06-08 | Reschedule a meeting | To check | — | — |
| EX06-09 | Cancel a meeting | To check | — | — |
| EX06-10 | Download a calendar invitation | To check | — | — |
| EX06-11 | Print QR sign | To check | — | — |
| EX06-12 | Download QR code | To check | — | — |
| EX06-13 | Convert an appointment to a lead | To check | — | — |
| EX06-14 | Convert a check-in to a lead | To check | — | — |
| EX06-15 | Manage a waiting list | To check | — | — |
| EX06-16 | Record no-shows | To check | — | — |
| EX06-17 | Rotate staff assignments | To check | — | — |
| EX06-18 | Availability uses the venue time zone | To check | — | — |
| EX06-19 | Prevent double booking | To check | — | — |
| EX06-20 | Send visitors confirmation and reminder emails | To check | — | — |
| EX06-21 | Offer a printable QR sign with the stand name | To check | — | — |
| EX06-22 | Show a live view for the day with the next three meetings | To check | — | — |
| EX06-23 | If booking is off, explain what visitors will see | To check | — | — |
| EX06-24 | Past appointments move into a history tab with notes | To check | — | — |
| EX06-25 | The public link uses `ws`, the public workspace parameter, and never exposes the private `workspace` selection | To check | — | — |
| EX06-26 | Visitors share only what they choose | To check | — | — |
| EX06-27 | Measure show-up rate | To check | — | — |
| EX06-28 | Measure bookings per day | To check | — | — |

<a id="ex07"></a>

### EX07 · Leads

§6.7 · [Open in matching role](http://localhost:3000/#exhibitor/leads)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX07-01 | Show contact, company and capture source | To check | — | — |
| EX07-02 | Show qualification, status, owner and follow-up date | To check | — | — |
| EX07-03 | Scan lead details | To check | — | — |
| EX07-04 | Enter a lead manually | To check | — | — |
| EX07-05 | Set hot, warm or cold qualification | To check | — | — |
| EX07-06 | Add notes | To check | — | — |
| EX07-07 | Tag a contact | To check | — | — |
| EX07-08 | Set a follow-up | To check | — | — |
| EX07-09 | Assign a colleague | To check | — | — |
| EX07-10 | Export allowed contacts | To check | — | — |
| EX07-11 | Open originating appointment | To check | — | — |
| EX07-12 | View leads on a pipeline board | To check | — | — |
| EX07-13 | Automate scheduled follow-ups | To check | — | — |
| EX07-14 | The add-lead form works with one hand on a phone — name, email or phone, and a qualification tap, with everything else optional | To check | — | — |
| EX07-15 | Detect duplicates by email | To check | — | — |
| EX07-16 | Voice notes or quick tags speed capture | To check | — | — |
| EX07-17 | After the event, offer a follow-up email template | To check | — | — |
| EX07-18 | Empty state shows how to collect leads through Connect | To check | — | — |
| EX07-19 | Offline capture syncs when the connection returns | To check | — | — |
| EX07-20 | Leads are private to the exhibitor's team | To check | — | — |
| EX07-21 | Collect consent where required and record when it was given | To check | — | — |
| EX07-22 | Exports respect the same consent rules | To check | — | — |
| EX07-23 | Measure leads per staff hour | To check | — | — |
| EX07-24 | Measure follow-up completion rate | To check | — | — |

<a id="ex08"></a>

### EX08 · Reports

§6.8 · [Open in matching role](http://localhost:3000/#exhibitor/reports)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX08-01 | Summarise lead performance | To check | — | — |
| EX08-02 | Summarise meetings | To check | — | — |
| EX08-03 | Break down spend by category | To check | — | — |
| EX08-04 | Choose reporting dates | To check | — | — |
| EX08-05 | Preview the report | To check | — | — |
| EX08-06 | Export HTML | To check | — | — |
| EX08-07 | Export CSV | To check | — | — |
| EX08-08 | Export ZIP | To check | — | — |
| EX08-09 | Open each metric’s source | To check | — | — |
| EX08-10 | Schedule reports | To check | — | — |
| EX08-11 | Track ROI against a target | To check | — | — |
| EX08-12 | Generate a plain-language summary at the top ("You collected 84 leads, 31 hot, at a cost of 42 per lead") | To check | — | — |
| EX08-13 | Include charts that print cleanly | To check | — | — |
| EX08-14 | ZIP bundles the report, raw CSVs and receipts | To check | — | — |
| EX08-15 | Before data exists, show a sample report labelled as a sample | To check | — | — |
| EX08-16 | Reporting access follows the workspace lifecycle, and archived workspaces are read-only | To check | — | — |
| EX08-17 | Metrics use one shared definition | To check | — | — |
| EX08-18 | Cost per lead uses committed and external spend, stated on the page | To check | — | — |
| EX08-19 | Measure share of exhibitors who export a report | To check | — | — |

<a id="ex09"></a>

### EX09 · Team

§6.9 · [Open in matching role](http://localhost:3000/#exhibitor/team)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX09-01 | Show member roles and invitation states | To check | — | — |
| EX09-02 | Show last activity and assigned tasks | To check | — | — |
| EX09-03 | Invite by email | To check | — | — |
| EX09-04 | Change a role | To check | — | — |
| EX09-05 | Remove a member | To check | — | — |
| EX09-06 | Resend an invitation | To check | — | — |
| EX09-07 | Transfer ownership | To check | — | — |
| EX09-08 | Filter tasks by member | To check | — | — |
| EX09-09 | Filter leads by member | To check | — | — |
| EX09-10 | Role presets (owner, manager, booth staff, finance) explain access in one sentence each | To check | — | — |
| EX09-11 | Removing a member offers to reassign their tasks and leads | To check | — | — |
| EX09-12 | Pending invitations show their expiry | To check | — | — |
| EX09-13 | At least one owner must remain | To check | — | — |
| EX09-14 | Team members are limited to this exhibition and company | To check | — | — |
| EX09-15 | Measure share of workspaces with more than one active member | To check | — | — |

<a id="ex10"></a>

### EX10 · Documents

§6.10 · [Open in matching role](http://localhost:3000/#exhibitor/documents)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| EX10-01 | List plans, drawings, shipping documents and insurance | To check | — | — |
| EX10-02 | Show version, approval state and deadline | To check | — | — |
| EX10-03 | Link an external document | To check | — | — |
| EX10-04 | Upload a file | To check | — | — |
| EX10-05 | Replace with a new version | To check | — | — |
| EX10-06 | Submit for approval | To check | — | — |
| EX10-07 | Respond to requested changes | To check | — | — |
| EX10-08 | Link approved drawings to stand brief | To check | — | — |
| EX10-09 | Show the required document list for the exhibition with a checkmark for each | To check | — | — |
| EX10-10 | Keep version history | To check | — | — |
| EX10-11 | Notify the team when status changes | To check | — | — |
| EX10-12 | Missing required documents appear first with their deadline | To check | — | — |
| EX10-13 | Allowed file types and size limits are stated before upload | To check | — | — |
| EX10-14 | Approved documents are locked unless a new version is submitted | To check | — | — |
| EX10-15 | Measure share of documents approved before deadline | To check | — | — |

<a id="area-5"></a>

## Partner

[Overview](#pa01) · [Stand briefs](#pa02) · [Stand quotations](#pa03) · [Service quote requests](#pa04) · [Projects](#pa05) · [Commissions](#pa06) · [Profile](#pa07)

<a id="pa01"></a>

### PA01 · Overview

§7.1 · [Open in matching role](http://localhost:3000/#partner/overview)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| PA01-01 | Count new enquiries | To check | — | — |
| PA01-02 | Count undecided quotes | To check | — | — |
| PA01-03 | Summarise active builds | To check | — | — |
| PA01-04 | Show revenue | To check | — | — |
| PA01-05 | Open a matching enquiry | To check | — | — |
| PA01-06 | Open a project | To check | — | — |
| PA01-07 | Link to verification resolution | To check | — | — |
| PA01-08 | Link metrics to filtered results | To check | — | — |
| PA01-09 | Forecast pipeline value | To check | — | — |
| PA01-10 | Forecast delivery capacity | To check | — | — |
| PA01-11 | Highlight enquiries closing soon and quotes with no exhibitor response | To check | — | — |
| PA01-12 | Show win rate and average response time | To check | — | — |
| PA01-13 | An unverified partner sees a prominent verification step and which features it unlocks | To check | — | — |
| PA01-14 | Show only enquiries relevant to the partner's categories and service areas | To check | — | — |
| PA01-15 | Measure time to first quote | To check | — | — |

<a id="pa02"></a>

### PA02 · Stand briefs

§7.2 · [Open in matching role](http://localhost:3000/#partner/enquiries)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| PA02-01 | Show brief requirements and attachments | To check | — | — |
| PA02-02 | Show deadline, budget range and venue rules | To check | — | — |
| PA02-03 | Submit price and delivery timeline | To check | — | — |
| PA02-04 | Revise a submission | To check | — | — |
| PA02-05 | Ask the exhibitor a question | To check | — | — |
| PA02-06 | Decline with a reason | To check | — | — |
| PA02-07 | List submitted offers in Stand quotations | To check | — | — |
| PA02-08 | Quote form has line items, inclusions, exclusions, validity period and timeline | To check | — | — |
| PA02-09 | Warn if the quote exceeds the stated budget range | To check | — | — |
| PA02-10 | Save drafts | To check | — | — |
| PA02-11 | Expired briefs are read-only | To check | — | — |
| PA02-12 | Revisions create a new version while keeping the old | To check | — | — |
| PA02-13 | Required fields are enforced before submission | To check | — | — |
| PA02-14 | Measure share of briefs quoted | To check | — | — |

<a id="pa03"></a>

### PA03 · Stand quotations

§7.3 · [Open in matching role](http://localhost:3000/#partner/quotations)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| PA03-01 | Show value, version and decision state | To check | — | — |
| PA03-02 | Display available exhibitor feedback | To check | — | — |
| PA03-03 | Revise an offer | To check | — | — |
| PA03-04 | Withdraw an offer | To check | — | — |
| PA03-05 | Send a follow-up | To check | — | — |
| PA03-06 | View award | To check | — | — |
| PA03-07 | Open source brief | To check | — | — |
| PA03-08 | Prompt a follow-up before the quote's validity ends | To check | — | — |
| PA03-09 | Show anonymised reasons for declined quotes when available | To check | — | — |
| PA03-10 | Awarded quotes move into Projects | To check | — | — |
| PA03-11 | Withdrawal after shortlisting needs a reason | To check | — | — |
| PA03-12 | Measure win rate | To check | — | — |

<a id="pa04"></a>

### PA04 · Service quote requests

§7.4 · [Open in matching role](http://localhost:3000/#partner/service_quotes)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| PA04-01 | Show requested service, quantity and dates | To check | — | — |
| PA04-02 | Display venue, notes and response deadline | To check | — | — |
| PA04-03 | Send a quote | To check | — | — |
| PA04-04 | Ask a clarification question | To check | — | — |
| PA04-05 | Decline the request | To check | — | — |
| PA04-06 | Pre-fill from the listing's price guidance | To check | — | — |
| PA04-07 | Alert when a request is unanswered after 24 hours | To check | — | — |
| PA04-08 | The exhibitor may withdraw a request and the partner sees this clearly | To check | — | — |
| PA04-09 | Unverified providers see the page locked with next steps | To check | — | — |
| PA04-10 | A service quote does not book a supplier or collect payment | To check | — | — |
| PA04-11 | The response states validity and what is included | To check | — | — |
| PA04-12 | Measure response time | To check | — | — |

<a id="pa05"></a>

### PA05 · Projects

§7.5 · [Open in matching role](http://localhost:3000/#partner/projects)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| PA05-01 | Show contract value and approval status | To check | — | — |
| PA05-02 | Show milestones and next deadline | To check | — | — |
| PA05-03 | Update project stage | To check | — | — |
| PA05-04 | Attach progress photos | To check | — | — |
| PA05-05 | Add stage notes | To check | — | — |
| PA05-06 | Request milestone approval | To check | — | — |
| PA05-07 | Report a delay | To check | — | — |
| PA05-08 | Open commission record | To check | — | — |
| PA05-09 | Show a timeline against move-in date and flag risk | To check | — | — |
| PA05-10 | Milestone completion can trigger the commission statement | To check | — | — |
| PA05-11 | Completed projects move to history with a summary | To check | — | — |
| PA05-12 | Stage order is enforced | To check | — | — |
| PA05-13 | Delay reports notify the exhibitor automatically | To check | — | — |
| PA05-14 | Measure on-time milestone rate | To check | — | — |

<a id="pa06"></a>

### PA06 · Commissions

§7.6 · [Open in matching role](http://localhost:3000/#partner/commissions)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| PA06-01 | Show project, amount, due date and status | To check | — | — |
| PA06-02 | Open a statement | To check | — | — |
| PA06-03 | Download a statement | To check | — | — |
| PA06-04 | Record payment reference | To check | — | — |
| PA06-05 | Raise a dispute | To check | — | — |
| PA06-06 | Open the project | To check | — | — |
| PA06-07 | Show the calculation and match the figures in Super Admin Commissions exactly | To check | — | — |
| PA06-08 | Disputes show status and a message thread | To check | — | — |
| PA06-09 | Statements are read-only | To check | — | — |
| PA06-10 | Corrections are separate adjustments | To check | — | — |
| PA06-11 | Measure settlement time | To check | — | — |

<a id="pa07"></a>

### PA07 · Profile

§7.7 · [Open in matching role](http://localhost:3000/#partner/profile)

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| PA07-01 | Display verification state | To check | — | — |
| PA07-02 | Edit company details | To check | — | — |
| PA07-03 | Edit capabilities | To check | — | — |
| PA07-04 | Add portfolio work | To check | — | — |
| PA07-05 | Manage service listings | To check | — | — |
| PA07-06 | Update service areas | To check | — | — |
| PA07-07 | Open Marketplace listings | To check | — | — |
| PA07-08 | Maintain certifications | To check | — | — |
| PA07-09 | Maintain insurance records | To check | — | — |
| PA07-10 | Maintain references | To check | — | — |
| PA07-11 | Show profile completeness and its effect on visibility | To check | — | — |
| PA07-12 | Preview what exhibitors see | To check | — | — |
| PA07-13 | Changes to verified fields may trigger re-review and say so before saving | To check | — | — |
| PA07-14 | Required company details and at least one service area before listings go live | To check | — | — |
| PA07-15 | Measure profile completeness | To check | — | — |
| PA07-16 | Measure enquiry rate | To check | — | — |

<a id="area-6"></a>

## Public and shared views

[Public calendar](#vi01) · [Exhibition detail](#vi02) · [Stand visitor page](#vi03) · [Sign-in and onboarding](#vi04) · [Terms and privacy](#vi05) · [Shared workspace tools](#vi06) · [Exclusives detail views](#vi07) · [Design system](#vi08)

<a id="vi01"></a>

### VI01 · Public calendar

§8.1

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI01-01 | Search public events | To check | — | — |
| VI01-02 | Switch between list and month views | To check | — | — |
| VI01-03 | Show event dates and venue | To check | — | — |
| VI01-04 | Display a clear event action | To check | — | — |
| VI01-05 | Persist date filters in shared URLs | To check | — | — |
| VI01-06 | Persist location filters in shared URLs | To check | — | — |
| VI01-07 | Persist category filters in shared URLs | To check | — | — |
| VI01-08 | Suggest broader filters for empty results | To check | — | — |

<a id="vi02"></a>

### VI02 · Exhibition detail

§8.2

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI02-01 | Load event details from the exhibition parameter | To check | — | — |
| VI02-02 | Display event branding | To check | — | — |
| VI02-03 | Show the schedule | To check | — | — |
| VI02-04 | Offer eligible workspace activation | To check | — | — |
| VI02-05 | Offer visitor access to exhibitors | To check | — | — |
| VI02-06 | Link to meeting booking where enabled | To check | — | — |
| VI02-07 | Share the event link | To check | — | — |
| VI02-08 | Add the event to a calendar | To check | — | — |

<a id="vi03"></a>

### VI03 · Stand visitor page

§8.3

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI03-01 | Resolve public stands using exhibition and ws only | To check | — | — |
| VI03-02 | Allow account-free appointment booking when enabled | To check | — | — |
| VI03-03 | Allow account-free QR check-in when enabled | To check | — | — |
| VI03-04 | Explain data collection before submission | To check | — | — |
| VI03-05 | Include a calendar file in confirmation | To check | — | — |
| VI03-06 | Check mobile stand page load time | To check | — | — |

<a id="vi04"></a>

### VI04 · Sign-in and onboarding

§8.4

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI04-01 | Explain each requested onboarding detail | To check | — | — |
| VI04-02 | Keep Super Admin out of self-service onboarding | To check | — | — |
| VI04-03 | Save progress between steps | To check | — | — |
| VI04-04 | Validate each step before advancing | To check | — | — |
| VI04-05 | Review entered details before submission | To check | — | — |
| VI04-06 | Verify Google sign-in on localhost | To check | — | — |

<a id="vi05"></a>

### VI05 · Terms and privacy

§8.5

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI05-01 | Show Terms during onboarding | To check | — | — |
| VI05-02 | Show Privacy during onboarding | To check | — | — |
| VI05-03 | Reopen current documents from account review | To check | — | — |
| VI05-04 | Record the accepted document version | To check | — | — |
| VI05-05 | Record acceptance time | To check | — | — |
| VI05-06 | Request new acceptance when the version changes | To check | — | — |

<a id="vi06"></a>

### VI06 · Shared workspace tools

§8.6

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI06-01 | Make search accessible from the workspace | To check | — | — |
| VI06-02 | Expose account controls | To check | — | — |
| VI06-03 | Switch themes | To check | — | — |
| VI06-04 | Show the current role in the switcher | To check | — | — |
| VI06-05 | Revalidate access on role change | To check | — | — |
| VI06-06 | Route submitted tickets to Admin Support | To check | — | — |

<a id="vi07"></a>

### VI07 · Exclusives detail views

§8.7

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI07-01 | Deep-link category results | To check | — | — |
| VI07-02 | Deep-link rental detail | To check | — | — |
| VI07-03 | Deep-link service detail | To check | — | — |
| VI07-04 | Deep-link package customisation | To check | — | — |
| VI07-05 | Deep-link the cart | To check | — | — |
| VI07-06 | Deep-link order and request activity | To check | — | — |
| VI07-07 | Restore the originating view on browser Back | To check | — | — |

<a id="vi08"></a>

### VI08 · Design system

§8.8

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| VI08-01 | Demonstrate the shared layout and drawer states | To check | — | — |
| VI08-02 | Demonstrate table and list states | To check | — | — |
| VI08-03 | Demonstrate form validation and save states | To check | — | — |
| VI08-04 | Demonstrate loading, empty, offline, error and access states | To check | — | — |
| VI08-05 | Demonstrate notification and undo states | To check | — | — |
| VI08-06 | Demonstrate keyboard and responsive behaviour | To check | — | — |
| VI08-07 | Demonstrate search and help states | To check | — | — |
| VI08-08 | Demonstrate permission-aware actions with sample data | To check | — | — |

<a id="area-7"></a>

## Proposed additions

[Quotation detail](#new01) · [Invoice detail](#new02) · [Invoices and payments list](#new03) · [Exhibition detail (management view)](#new04) · [Exhibitor company detail](#new05) · [Stand brief detail](#new06) · [Rental order detail](#new07) · [Notifications centre](#new08) · [Messages inbox](#new09) · [Account and company settings](#new10) · [Project detail](#new11) · [Ticket detail](#new12) · [Lead detail](#new13) · [Appointment detail](#new14) · [Floor plan and stand allocation](#new15) · [Exhibitor directory (organiser)](#new16) · [Exhibitor directory (public)](#new17) · [Passes and badges](#new18) · [Exhibitor manual and rules](#new19) · [Schedule and timeline](#new20) · [Licence batch detail](#new21) · [Account detail (admin)](#new22) · [Partner public profile](#new23) · [Partner reviews and ratings](#new24) · [Service quote detail](#new25) · [Delivery and dispatch note detail](#new26) · [Refunds and disputes](#new27) · [Finance overview](#new28) · [Roles and permissions](#new29) · [Document review (organiser)](#new30) · [Visitor registration list](#new31) · [Programme and sessions](#new32) · [Sponsorship packages](#new33) · [Surveys and feedback](#new34) · [Help centre](#new35) · [Integrations and API keys](#new36) · [Import and export centre](#new37) · [Platform settings and feature flags](#new38) · [System health and status](#new39) · [Content management](#new40) · [Post-event report (organiser)](#new41) · [Exhibitor onboarding progress](#new42) · [Partner availability calendar](#new43) · [Partner team](#new44) · [Templates library](#new45) · [Activity feed](#new46)

<a id="new01"></a>

### NEW01 · Quotation detail · P1

§11.1 #1 · §12.1 · Exhibitor, Partner, Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW01-01 | Show partner, brief, status, validity and version | Proposed | — | — |
| NEW01-02 | Calculate each line subtotal from quantity and unit price | Proposed | — | — |
| NEW01-03 | Calculate total and display currency | Proposed | — | — |
| NEW01-04 | List inclusions and exclusions | Proposed | — | — |
| NEW01-05 | Show delivery milestones | Proposed | — | — |
| NEW01-06 | Show payment terms | Proposed | — | — |
| NEW01-07 | Open attachments | Proposed | — | — |
| NEW01-08 | Keep earlier versions readable | Proposed | — | — |
| NEW01-09 | Show Q&A history | Proposed | — | — |
| NEW01-10 | Rank competing offers for the exhibitor only | Proposed | — | — |
| NEW01-11 | Shortlist a quote | Proposed | — | — |
| NEW01-12 | Ask a question | Proposed | — | — |
| NEW01-13 | Request a revision | Proposed | — | — |
| NEW01-14 | Confirm amount and commission before award | Proposed | — | — |
| NEW01-15 | Decline with a reason | Proposed | — | — |
| NEW01-16 | Download PDF | Proposed | — | — |
| NEW01-17 | Create a new revision | Proposed | — | — |
| NEW01-18 | Withdraw an offer | Proposed | — | — |
| NEW01-19 | Answer a question | Proposed | — | — |
| NEW01-20 | Attach drawings | Proposed | — | — |
| NEW01-21 | Restrict admins to viewing and mediation notes | Proposed | — | — |
| NEW01-22 | Compare two quotes side by side | Proposed | — | — |
| NEW01-23 | Highlight line items differing from median | Proposed | — | — |
| NEW01-24 | Summarise scope risks | Proposed | — | — |
| NEW01-25 | Convert an accepted stand quote into a project with a draft contract | Proposed | — | — |
| NEW01-26 | Count down to expiry | Proposed | — | — |
| NEW01-27 | Request an extension | Proposed | — | — |
| NEW01-28 | Gate actions by quote state | Proposed | — | — |
| NEW01-29 | Prevent partners from reading competing quotes | Proposed | — | — |
| NEW01-30 | Open brief | Proposed | — | — |
| NEW01-31 | Open project | Proposed | — | — |
| NEW01-32 | Open invoice | Proposed | — | — |
| NEW01-33 | Open partner profile | Proposed | — | — |
| NEW01-34 | Measure time to decision | Proposed | — | — |
| NEW01-35 | Count revisions per quote | Proposed | — | — |
| NEW01-36 | Open the permitted record from the parent list | Proposed | — | — |
| NEW01-37 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW01-38 | Open the permitted record from global search | Proposed | — | — |

<a id="new02"></a>

### NEW02 · Invoice detail · P1

§11.1 #2 · §12.2 · All roles

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW02-01 | Assign unique sequential invoice numbers | Proposed | — | — |
| NEW02-02 | Show issue date and due date | Proposed | — | — |
| NEW02-03 | Show bill-to and bill-from | Proposed | — | — |
| NEW02-04 | Itemise charges and tax | Proposed | — | — |
| NEW02-05 | Reconcile total, paid and outstanding balance | Proposed | — | — |
| NEW02-06 | Show invoice status | Proposed | — | — |
| NEW02-07 | Open the charge source | Proposed | — | — |
| NEW02-08 | List payment history | Proposed | — | — |
| NEW02-09 | Show notes and terms | Proposed | — | — |
| NEW02-10 | Download PDF | Proposed | — | — |
| NEW02-11 | Print invoice | Proposed | — | — |
| NEW02-12 | Email invoice | Proposed | — | — |
| NEW02-13 | Restrict receipt recording to finance with reference and date | Proposed | — | — |
| NEW02-14 | Issue credit note | Proposed | — | — |
| NEW02-15 | Void with a reason | Proposed | — | — |
| NEW02-16 | Open a dispute | Proposed | — | — |
| NEW02-17 | Duplicate to draft for admins | Proposed | — | — |
| NEW02-18 | Offer online payment only with configured provider | Proposed | — | — |
| NEW02-19 | Otherwise show bank details and reference | Proposed | — | — |
| NEW02-20 | Display automatic reminder schedule | Proposed | — | — |
| NEW02-21 | Send pre-due reminders | Proposed | — | — |
| NEW02-22 | Send overdue reminders | Proposed | — | — |
| NEW02-23 | Reconcile partial payments | Proposed | — | — |
| NEW02-24 | Show audit history | Proposed | — | — |
| NEW02-25 | Show days overdue and policy consequence | Proposed | — | — |
| NEW02-26 | Watermark readable void invoices | Proposed | — | — |
| NEW02-27 | Lock issued invoice values including tax and currency | Proposed | — | — |
| NEW02-28 | Open refunds and disputes | Proposed | — | — |
| NEW02-29 | Measure days to payment | Proposed | — | — |
| NEW02-30 | Measure overdue share | Proposed | — | — |
| NEW02-31 | Open the permitted record from the parent list | Proposed | — | — |
| NEW02-32 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW02-33 | Open the permitted record from global search | Proposed | — | — |

<a id="new03"></a>

### NEW03 · Invoices and payments list · P1

§11.1 #3 · §12.3 · Exhibitor, Partner, Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW03-01 | Summarise outstanding balance | Proposed | — | — |
| NEW03-02 | Summarise overdue amount | Proposed | — | — |
| NEW03-03 | Summarise payments this month | Proposed | — | — |
| NEW03-04 | List number, counterparty, source, amount, due date and status | Proposed | — | — |
| NEW03-05 | Plot upcoming due dates | Proposed | — | — |
| NEW03-06 | Filter by status | Proposed | — | — |
| NEW03-07 | Filter by date | Proposed | — | — |
| NEW03-08 | Filter by charge source | Proposed | — | — |
| NEW03-09 | Select multiple eligible invoices for payment | Proposed | — | — |
| NEW03-10 | Remind selected counterparties | Proposed | — | — |
| NEW03-11 | Export selected invoices | Proposed | — | — |
| NEW03-12 | Open invoice detail | Proposed | — | — |
| NEW03-13 | Group by exhibition | Proposed | — | — |
| NEW03-14 | Export statement of account | Proposed | — | — |
| NEW03-15 | Show admin ageing buckets for current, 1–30, 31–60 and over 60 days | Proposed | — | — |
| NEW03-16 | Restrict invoices by ownership and role | Proposed | — | — |
| NEW03-17 | Reconcile summary totals to filtered rows | Proposed | — | — |
| NEW03-18 | Measure on-time payment share | Proposed | — | — |

<a id="new04"></a>

### NEW04 · Exhibition detail (management view) · P1

§11.1 #4 · §12.4 · Admin, Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW04-01 | Show event name, dates, venue and publication state | Proposed | — | — |
| NEW04-02 | Show readiness score | Proposed | — | — |
| NEW04-03 | List blockers | Proposed | — | — |
| NEW04-04 | Surface the next three deadlines | Proposed | — | — |
| NEW04-05 | Open People tab | Proposed | — | — |
| NEW04-06 | Open Exhibitors tab | Proposed | — | — |
| NEW04-07 | Combine authorised balances in Money | Proposed | — | — |
| NEW04-08 | Summarise dispatch, returns and support in Operations | Proposed | — | — |
| NEW04-09 | Open Communications tab | Proposed | — | — |
| NEW04-10 | Show event activity | Proposed | — | — |
| NEW04-11 | Edit event details | Proposed | — | — |
| NEW04-12 | Publish event | Proposed | — | — |
| NEW04-13 | Unpublish event | Proposed | — | — |
| NEW04-14 | Download event pack | Proposed | — | — |
| NEW04-15 | Compare against last year | Proposed | — | — |
| NEW04-16 | Restrict organiser tabs by ownership | Proposed | — | — |
| NEW04-17 | Hide individual exhibitor finances from organisers | Proposed | — | — |
| NEW04-18 | Measure hub usage | Proposed | — | — |
| NEW04-19 | Open the permitted record from the parent list | Proposed | — | — |
| NEW04-20 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW04-21 | Open the permitted record from global search | Proposed | — | — |

<a id="new05"></a>

### NEW05 · Exhibitor company detail · P1

§11.1 #5 · §12.5 · Organiser, Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW05-01 | Show company contacts | Proposed | — | — |
| NEW05-02 | Show activation state | Proposed | — | — |
| NEW05-03 | Show stand allocation and dimensions | Proposed | — | — |
| NEW05-04 | Show document approval state | Proposed | — | — |
| NEW05-05 | Count outstanding tasks without exposing notes | Proposed | — | — |
| NEW05-06 | Restrict order and invoice details by permission | Proposed | — | — |
| NEW05-07 | Show permitted support tickets | Proposed | — | — |
| NEW05-08 | Show last activity | Proposed | — | — |
| NEW05-09 | Send a message | Proposed | — | — |
| NEW05-10 | Send a targeted reminder | Proposed | — | — |
| NEW05-11 | Resend invitation | Proposed | — | — |
| NEW05-12 | Change stand allocation | Proposed | — | — |
| NEW05-13 | Approve a document | Proposed | — | — |
| NEW05-14 | Open a ticket for the company | Proposed | — | — |
| NEW05-15 | Require a reason for admin-only impersonation | Proposed | — | — |
| NEW05-16 | Expire impersonation automatically | Proposed | — | — |
| NEW05-17 | Audit impersonation activity | Proposed | — | — |
| NEW05-18 | Flag readiness risks | Proposed | — | — |
| NEW05-19 | Prepare a reminder listing missing items | Proposed | — | — |
| NEW05-20 | Keep leads, notes and budgets private | Proposed | — | — |
| NEW05-21 | Measure readiness seven days before opening | Proposed | — | — |
| NEW05-22 | Open the permitted record from the parent list | Proposed | — | — |
| NEW05-23 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW05-24 | Open the permitted record from global search | Proposed | — | — |

<a id="new06"></a>

### NEW06 · Stand brief detail · P1

§11.1 #6 · §12.6 · Exhibitor, Partner

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW06-01 | Present requirements, stand location and size | Proposed | — | — |
| NEW06-02 | Display budget and deadline | Proposed | — | — |
| NEW06-03 | Open brand assets and organiser rules | Proposed | — | — |
| NEW06-04 | List received quotes for authorised viewers | Proposed | — | — |
| NEW06-05 | Share Q&A among invited partners | Proposed | — | — |
| NEW06-06 | Separate exhibitor-private notes | Proposed | — | — |
| NEW06-07 | Republish edits with change history | Proposed | — | — |
| NEW06-08 | Invite additional partners | Proposed | — | — |
| NEW06-09 | Require a reason to close | Proposed | — | — |
| NEW06-10 | Compare quotes | Proposed | — | — |
| NEW06-11 | Lock the brief on award | Proposed | — | — |
| NEW06-12 | Notify partners after material changes | Proposed | — | — |
| NEW06-13 | Flag existing quotes for review | Proposed | — | — |
| NEW06-14 | Display completeness | Proposed | — | — |
| NEW06-15 | Count quotes per brief | Proposed | — | — |
| NEW06-16 | Open the permitted record from the parent list | Proposed | — | — |
| NEW06-17 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW06-18 | Open the permitted record from global search | Proposed | — | — |

<a id="new07"></a>

### NEW07 · Rental order detail · P1

§11.1 #7 · §12.7 · Exhibitor, Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW07-01 | Show items, quantities, dates, stand and price | Proposed | — | — |
| NEW07-02 | Track stages from request through inspection | Proposed | — | — |
| NEW07-03 | Open delivery note | Proposed | — | — |
| NEW07-04 | Show on-site contact | Proposed | — | — |
| NEW07-05 | Open related invoices | Proposed | — | — |
| NEW07-06 | Edit before confirmation | Proposed | — | — |
| NEW07-07 | Show cancellation fees before cancellation | Proposed | — | — |
| NEW07-08 | Report an issue | Proposed | — | — |
| NEW07-09 | Confirm delivery | Proposed | — | — |
| NEW07-10 | Request extension | Proposed | — | — |
| NEW07-11 | Download documents | Proposed | — | — |
| NEW07-12 | Show estimated delivery window | Proposed | — | — |
| NEW07-13 | Notify on delivery changes | Proposed | — | — |
| NEW07-14 | Show dispatch photos | Proposed | — | — |
| NEW07-15 | Show return photos | Proposed | — | — |
| NEW07-16 | Attach evidence to damage charges | Proposed | — | — |
| NEW07-17 | Allow damage appeals | Proposed | — | — |
| NEW07-18 | Route post-dispatch changes to support | Proposed | — | — |
| NEW07-19 | Measure order-to-delivery time | Proposed | — | — |
| NEW07-20 | Open the permitted record from the parent list | Proposed | — | — |
| NEW07-21 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW07-22 | Open the permitted record from global search | Proposed | — | — |

<a id="new08"></a>

### NEW08 · Notifications centre · P1

§11.1 #8 · §12.8 · All roles

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW08-01 | Show unread total in header | Proposed | — | — |
| NEW08-02 | Group notices by exhibition and type | Proposed | — | — |
| NEW08-03 | Open contextual actions | Proposed | — | — |
| NEW08-04 | Mark notices read | Proposed | — | — |
| NEW08-05 | Snooze notices | Proposed | — | — |
| NEW08-06 | Filter by action, mention or system event | Proposed | — | — |
| NEW08-07 | Open linked records | Proposed | — | — |
| NEW08-08 | Combine repeated events | Proposed | — | — |
| NEW08-09 | Show time remaining on deadlines | Proposed | — | — |
| NEW08-10 | Configure email categories | Proposed | — | — |
| NEW08-11 | Configure in-app categories | Proposed | — | — |
| NEW08-12 | Keep security and payment notices enabled | Proposed | — | — |
| NEW08-13 | Measure time to action | Proposed | — | — |

<a id="new09"></a>

### NEW09 · Messages inbox · P1

§11.1 #9 · §12.9 · Exhibitor, Partner, Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW09-01 | List participants, source, last message and unread state | Proposed | — | — |
| NEW09-02 | Open the conversation on its source record | Proposed | — | — |
| NEW09-03 | Reply to a thread | Proposed | — | — |
| NEW09-04 | Attach a file | Proposed | — | — |
| NEW09-05 | Mention a teammate | Proposed | — | — |
| NEW09-06 | Mute a thread | Proposed | — | — |
| NEW09-07 | Archive a thread | Proposed | — | — |
| NEW09-08 | Search conversations | Proposed | — | — |
| NEW09-09 | Thread incoming email replies | Proposed | — | — |
| NEW09-10 | Isolate competing partner conversations | Proposed | — | — |
| NEW09-11 | Retain messages for the audit period | Proposed | — | — |
| NEW09-12 | Measure median reply time | Proposed | — | — |

<a id="new10"></a>

### NEW10 · Account and company settings · P1

§11.1 #10 · §12.10 · All roles

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW10-01 | Edit personal profile | Proposed | — | — |
| NEW10-02 | Edit company details | Proposed | — | — |
| NEW10-03 | Verify email changes | Proposed | — | — |
| NEW10-04 | Enable two-step sign-in | Proposed | — | — |
| NEW10-05 | Manage sessions | Proposed | — | — |
| NEW10-06 | Update billing and tax details | Proposed | — | — |
| NEW10-07 | Manage notification preferences | Proposed | — | — |
| NEW10-08 | Select language | Proposed | — | — |
| NEW10-09 | Select time zone | Proposed | — | — |
| NEW10-10 | Download personal data | Proposed | — | — |
| NEW10-11 | Request personal data deletion | Proposed | — | — |
| NEW10-12 | Show security score and next step | Proposed | — | — |
| NEW10-13 | Warn before retriggering company verification | Proposed | — | — |
| NEW10-14 | Require recent sign-in for sensitive edits | Proposed | — | — |
| NEW10-15 | Explain active workspace impact before deletion | Proposed | — | — |
| NEW10-16 | Measure two-step sign-in adoption | Proposed | — | — |

<a id="new11"></a>

### NEW11 · Project detail · P1

§11.1 #11 · §12.11 · Exhibitor, Partner, Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW11-01 | Show contract value and payment schedule | Proposed | — | — |
| NEW11-02 | Track dated milestones and approvals | Proposed | — | — |
| NEW11-03 | Display progress photo history | Proposed | — | — |
| NEW11-04 | Open project drawings | Proposed | — | — |
| NEW11-05 | Show risk and delay history | Proposed | — | — |
| NEW11-06 | Open project messages | Proposed | — | — |
| NEW11-07 | Update stage in allowed order | Proposed | — | — |
| NEW11-08 | Upload photos | Proposed | — | — |
| NEW11-09 | Request approval | Proposed | — | — |
| NEW11-10 | Approve milestone | Proposed | — | — |
| NEW11-11 | Reject with a reason | Proposed | — | — |
| NEW11-12 | Report delay | Proposed | — | — |
| NEW11-13 | Flag risks against move-in | Proposed | — | — |
| NEW11-14 | Trigger eligible commission on approval | Proposed | — | — |
| NEW11-15 | Generate the corresponding invoice | Proposed | — | — |
| NEW11-16 | Assign snag owners and deadlines | Proposed | — | — |
| NEW11-17 | Require exhibitor sign-off for handover | Proposed | — | — |
| NEW11-18 | Measure on-time milestone share | Proposed | — | — |
| NEW11-19 | Open the permitted record from the parent list | Proposed | — | — |
| NEW11-20 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW11-21 | Open the permitted record from global search | Proposed | — | — |

<a id="new12"></a>

### NEW12 · Ticket detail · P1

§11.1 #12 · §12.12 · All roles

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW12-01 | Show subject, priority, status and submission context | Proposed | — | — |
| NEW12-02 | Display requester-visible replies | Proposed | — | — |
| NEW12-03 | Reply to ticket | Proposed | — | — |
| NEW12-04 | Attach files | Proposed | — | — |
| NEW12-05 | Close ticket | Proposed | — | — |
| NEW12-06 | Reopen ticket | Proposed | — | — |
| NEW12-07 | Rate the response | Proposed | — | — |
| NEW12-08 | Suggest help articles while composing | Proposed | — | — |
| NEW12-09 | Show expected response time | Proposed | — | — |
| NEW12-10 | Exclude staff notes from requester views | Proposed | — | — |
| NEW12-11 | Measure satisfaction | Proposed | — | — |
| NEW12-12 | Open the permitted record from the parent list | Proposed | — | — |
| NEW12-13 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW12-14 | Open the permitted record from global search | Proposed | — | — |

<a id="new13"></a>

### NEW13 · Lead detail · P1

§11.1 #13 · §12.13 · Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW13-01 | Show contact, company, source and qualification | Proposed | — | — |
| NEW13-02 | Show owner and tags | Proposed | — | — |
| NEW13-03 | Display consent record | Proposed | — | — |
| NEW13-04 | Combine notes, meetings and email in one timeline | Proposed | — | — |
| NEW13-05 | Show next follow-up | Proposed | — | — |
| NEW13-06 | Edit contact | Proposed | — | — |
| NEW13-07 | Add a note | Proposed | — | — |
| NEW13-08 | Schedule follow-up | Proposed | — | — |
| NEW13-09 | Send template email | Proposed | — | — |
| NEW13-10 | Assign lead | Proposed | — | — |
| NEW13-11 | Merge duplicate records | Proposed | — | — |
| NEW13-12 | Export an individual record | Proposed | — | — |
| NEW13-13 | Delete on authorised request | Proposed | — | — |
| NEW13-14 | Log deletion | Proposed | — | — |
| NEW13-15 | Suggest follow-up date from qualification | Proposed | — | — |
| NEW13-16 | Surface contacts from the same company | Proposed | — | — |
| NEW13-17 | Measure time to first follow-up | Proposed | — | — |
| NEW13-18 | Open the permitted record from the parent list | Proposed | — | — |
| NEW13-19 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW13-20 | Open the permitted record from global search | Proposed | — | — |

<a id="new14"></a>

### NEW14 · Appointment detail · P2

§11.1 #14 · Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW14-01 | Show meeting attendees | Proposed | — | — |
| NEW14-02 | Capture preparation notes | Proposed | — | — |
| NEW14-03 | Record meeting outcome | Proposed | — | — |
| NEW14-04 | Open the permitted record from the parent list | Proposed | — | — |
| NEW14-05 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW14-06 | Open the permitted record from global search | Proposed | — | — |

<a id="new15"></a>

### NEW15 · Floor plan and stand allocation · P2

§11.1 #15 · §12.14 · Organiser, Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW15-01 | Show hall plan with stand numbers and dimensions | Proposed | — | — |
| NEW15-02 | Distinguish available, reserved and allocated stands | Proposed | — | — |
| NEW15-03 | Show permitted exhibitor names | Proposed | — | — |
| NEW15-04 | Upload plan | Proposed | — | — |
| NEW15-05 | Allocate a stand | Proposed | — | — |
| NEW15-06 | Move a stand by drag and drop | Proposed | — | — |
| NEW15-07 | Reserve a stand | Proposed | — | — |
| NEW15-08 | Export stand list | Proposed | — | — |
| NEW15-09 | Publish allocations to directory | Proposed | — | — |
| NEW15-10 | Detect assignment conflicts | Proposed | — | — |
| NEW15-11 | Flag size mismatches | Proposed | — | — |
| NEW15-12 | Show allocated location on exhibitor Overview | Proposed | — | — |
| NEW15-13 | Prevent double allocation unless sharing is enabled | Proposed | — | — |
| NEW15-14 | Notify affected exhibitors after publication changes | Proposed | — | — |
| NEW15-15 | Measure allocation rate at deadline | Proposed | — | — |

<a id="new16"></a>

### NEW16 · Exhibitor directory (organiser) · P2

§11.1 #16 · Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW16-01 | Search organiser’s exhibitors | Proposed | — | — |
| NEW16-02 | Display status, stand and authorised contact details | Proposed | — | — |

<a id="new17"></a>

### NEW17 · Exhibitor directory (public) · P2

§11.1 #17 · Visitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW17-01 | Search published exhibitors | Proposed | — | — |
| NEW17-02 | Locate a public stand | Proposed | — | — |

<a id="new18"></a>

### NEW18 · Passes and badges · P2

§11.1 #18 · Organiser, Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW18-01 | Allocate pass quotas | Proposed | — | — |
| NEW18-02 | Register badge names | Proposed | — | — |
| NEW18-03 | Track badge collection | Proposed | — | — |

<a id="new19"></a>

### NEW19 · Exhibitor manual and rules · P2

§11.1 #19 · Organiser, Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW19-01 | Publish deadlines | Proposed | — | — |
| NEW19-02 | Distribute regulations and forms | Proposed | — | — |
| NEW19-03 | Record acknowledgement | Proposed | — | — |

<a id="new20"></a>

### NEW20 · Schedule and timeline · P2

§11.1 #20 · Exhibitor, Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW20-01 | Combine deadlines and show hours | Proposed | — | — |
| NEW20-02 | Show move-in slots | Proposed | — | — |
| NEW20-03 | Include scheduled meetings | Proposed | — | — |

<a id="new21"></a>

### NEW21 · Licence batch detail · P2

§11.1 #21 · Admin, Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW21-01 | Show allocation by exhibitor | Proposed | — | — |
| NEW21-02 | Show payment history | Proposed | — | — |
| NEW21-03 | Show deadline extensions | Proposed | — | — |
| NEW21-04 | Open the permitted record from the parent list | Proposed | — | — |
| NEW21-05 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW21-06 | Open the permitted record from global search | Proposed | — | — |

<a id="new22"></a>

### NEW22 · Account detail (admin) · P2

§11.1 #22 · Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW22-01 | Inspect account profile | Proposed | — | — |
| NEW22-02 | Review verification evidence | Proposed | — | — |
| NEW22-03 | Inspect activity history | Proposed | — | — |
| NEW22-04 | Open related tickets | Proposed | — | — |
| NEW22-05 | Open account audit log | Proposed | — | — |
| NEW22-06 | Open the permitted record from the parent list | Proposed | — | — |
| NEW22-07 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW22-08 | Open the permitted record from global search | Proposed | — | — |

<a id="new23"></a>

### NEW23 · Partner public profile · P2

§11.1 #23 · Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW23-01 | Show supplier credentials before enquiry | Proposed | — | — |
| NEW23-02 | Open a quote request from the profile | Proposed | — | — |
| NEW23-03 | Open the permitted record from the parent list | Proposed | — | — |
| NEW23-04 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW23-05 | Open the permitted record from global search | Proposed | — | — |

<a id="new24"></a>

### NEW24 · Partner reviews and ratings · P2

§11.1 #24 · Exhibitor, Partner, Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW24-01 | Submit a review | Proposed | — | — |
| NEW24-02 | Show partner ratings | Proposed | — | — |
| NEW24-03 | Moderate marketplace reviews | Proposed | — | — |

<a id="new25"></a>

### NEW25 · Service quote detail · P2

§11.1 #25 · Exhibitor, Partner

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW25-01 | Open the service request thread | Proposed | — | — |
| NEW25-02 | Inspect quote versions | Proposed | — | — |
| NEW25-03 | Withdraw an eligible request | Proposed | — | — |
| NEW25-04 | Open the permitted record from the parent list | Proposed | — | — |
| NEW25-05 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW25-06 | Open the permitted record from global search | Proposed | — | — |

<a id="new26"></a>

### NEW26 · Delivery and dispatch note detail · P2

§11.1 #26 · Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW26-01 | Print a dispatch note | Proposed | — | — |
| NEW26-02 | Capture delivery signature | Proposed | — | — |
| NEW26-03 | Attach delivery photos | Proposed | — | — |
| NEW26-04 | Open the permitted record from the parent list | Proposed | — | — |
| NEW26-05 | Open the permitted record from a notification or email | Proposed | — | — |
| NEW26-06 | Open the permitted record from global search | Proposed | — | — |

<a id="new27"></a>

### NEW27 · Refunds and disputes · P2

§11.1 #27 · Admin, Exhibitor, Partner

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW27-01 | Open a dispute against a charge | Proposed | — | — |
| NEW27-02 | Track dispute resolution | Proposed | — | — |
| NEW27-03 | Record approved refunds | Proposed | — | — |

<a id="new28"></a>

### NEW28 · Finance overview · P2

§11.1 #28 · Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW28-01 | Summarise revenue | Proposed | — | — |
| NEW28-02 | Show receivables | Proposed | — | — |
| NEW28-03 | Track payouts | Proposed | — | — |
| NEW28-04 | Reconcile payments | Proposed | — | — |

<a id="new29"></a>

### NEW29 · Roles and permissions · P2

§11.1 #29 · Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW29-01 | Define custom roles | Proposed | — | — |
| NEW29-02 | Assign permitted staff access | Proposed | — | — |
| NEW29-03 | Revoke staff access | Proposed | — | — |

<a id="new30"></a>

### NEW30 · Document review (organiser) · P2

§11.1 #30 · Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW30-01 | Queue submitted documents | Proposed | — | — |
| NEW30-02 | Approve a document | Proposed | — | — |
| NEW30-03 | Request corrections | Proposed | — | — |

<a id="new31"></a>

### NEW31 · Visitor registration list · P2

§11.1 #31 · Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW31-01 | Count registrations by event | Proposed | — | — |
| NEW31-02 | Export only consent-eligible registration data | Proposed | — | — |

<a id="new32"></a>

### NEW32 · Programme and sessions · P3

§11.1 #32 · Organiser, Visitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW32-01 | Publish sessions and workshops | Proposed | — | — |
| NEW32-02 | Show speakers | Proposed | — | — |
| NEW32-03 | Include exhibitor-hosted sessions | Proposed | — | — |

<a id="new33"></a>

### NEW33 · Sponsorship packages · P3

§11.1 #33 · Organiser, Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW33-01 | Publish sponsorship inventory | Proposed | — | — |
| NEW33-02 | Track package sales | Proposed | — | — |

<a id="new34"></a>

### NEW34 · Surveys and feedback · P3

§11.1 #34 · Organiser, Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW34-01 | Collect post-event feedback | Proposed | — | — |
| NEW34-02 | Report satisfaction and NPS | Proposed | — | — |

<a id="new35"></a>

### NEW35 · Help centre · P3

§11.1 #35 · All roles, Public

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW35-01 | Search public help articles | Proposed | — | — |
| NEW35-02 | Show role-specific guidance | Proposed | — | — |

<a id="new36"></a>

### NEW36 · Integrations and API keys · P3

§11.1 #36 · Organiser, Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW36-01 | Configure CRM sync | Proposed | — | — |
| NEW36-02 | Manage webhook destinations | Proposed | — | — |
| NEW36-03 | Manage integration keys | Proposed | — | — |
| NEW36-04 | Configure payment provider settings | Proposed | — | — |

<a id="new37"></a>

### NEW37 · Import and export centre · P3

§11.1 #37 · All roles

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW37-01 | List import jobs | Proposed | — | — |
| NEW37-02 | List export jobs | Proposed | — | — |
| NEW37-03 | Display bulk job status | Proposed | — | — |

<a id="new38"></a>

### NEW38 · Platform settings and feature flags · P3

§11.1 #38 · Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW38-01 | Manage platform settings | Proposed | — | — |
| NEW38-02 | Control feature availability | Proposed | — | — |

<a id="new39"></a>

### NEW39 · System health and status · P3

§11.1 #39 · Admin, Public

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW39-01 | Show queue depth | Proposed | — | — |
| NEW39-02 | Report email failures | Proposed | — | — |
| NEW39-03 | Display public uptime | Proposed | — | — |

<a id="new40"></a>

### NEW40 · Content management · P3

§11.1 #40 · Admin

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW40-01 | Edit public copy | Proposed | — | — |
| NEW40-02 | Edit message templates | Proposed | — | — |
| NEW40-03 | Maintain help articles | Proposed | — | — |

<a id="new41"></a>

### NEW41 · Post-event report (organiser) · P3

§11.1 #41 · Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW41-01 | Summarise event outcomes | Proposed | — | — |
| NEW41-02 | Share an organiser report with stakeholders | Proposed | — | — |

<a id="new42"></a>

### NEW42 · Exhibitor onboarding progress · P3

§11.1 #42 · Organiser

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW42-01 | Track completed onboarding steps per exhibitor | Proposed | — | — |
| NEW42-02 | Highlight incomplete steps | Proposed | — | — |

<a id="new43"></a>

### NEW43 · Partner availability calendar · P3

§11.1 #43 · Partner

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW43-01 | Show project capacity by date | Proposed | — | — |
| NEW43-02 | Mark unavailable dates | Proposed | — | — |

<a id="new44"></a>

### NEW44 · Partner team · P3

§11.1 #44 · Partner

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW44-01 | Manage partner staff membership | Proposed | — | — |
| NEW44-02 | Assign partner team roles | Proposed | — | — |

<a id="new45"></a>

### NEW45 · Templates library · P3

§11.1 #45 · Organiser, Exhibitor

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW45-01 | Reuse checklist templates | Proposed | — | — |
| NEW45-02 | Reuse brief templates | Proposed | — | — |
| NEW45-03 | Reuse email templates | Proposed | — | — |
| NEW45-04 | Reuse announcement templates | Proposed | — | — |

<a id="new46"></a>

### NEW46 · Activity feed · P3

§11.1 #46 · All roles

| ID | Change or acceptance check | Status | Updated | Evidence or blocker |
| --- | --- | --- | --- | --- |
| NEW46-01 | Show chronological workspace events | Proposed | — | — |
| NEW46-02 | Show chronological exhibition events | Proposed | — | — |
