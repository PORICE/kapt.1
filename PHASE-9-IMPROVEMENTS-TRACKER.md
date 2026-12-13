# Phase 9 · Data accuracy and dashboard productivity

Baseline `cab1abe` · [Local application](http://localhost:3000/) · [Comparison guide](http://localhost:3000/docs/phase-9/)

Use sample data for review. Status records implementation separately from verification.

| ID | Change | Before | After | Local check | Status |
|---|---|---|---|---|---|
| 9.01 | Commercial history | An artificial $2,300 peak could appear with $0 activity. | Dated records, monthly totals and payment status with a period selector. | Super Admin → Overview. Change period and compare the data table with the ledger. | Implemented |
| 9.02 | Exhibition scope | Invitation, licence and portal totals covered multiple shows. | The selected exhibition controls each operational view. | Organiser → Overview. Switch between two shows and check Invitations and Licences. | Implemented |
| 9.03 | Licence allocation | The first batch with space could belong to another show. | Only matching batches can be consumed. Recheck capacity before committing invitations. | Organiser → Invitations. Inspect capacity for each show. Use the isolated check for writes. | Implemented |
| 9.04 | Funnel | Five fixed heights suggested activity at zero. | Bars scale to counts. Select a stage to inspect the related records. | Organiser → Overview. Compare each bar with Show data table and select Invited. | Implemented |
| 9.05 | Readiness | Zero tasks could say complete. Halfway counted as ready. | Empty lists show Not started. Completed checklists are distinct from partial progress. | Exhibitor → Overview and Checklist. Compare a new workspace with a completed one. | Implemented |
| 9.06 | Meeting times | Slot labels followed the browser and ICS treated local times as UTC. | Venue time is primary. Visitor time and calendar exports use the same instant. | Public calendar → Exhibition details → Book appointment. Check a slot from another time zone. | Implemented |
| 9.07 | Notification status | Internal logs suggested delivery. | Logged activity is explicitly distinguished from external delivery. | Super Admin → Emails and Overview. Inspect a preview. | Implemented |
| 9.08 | Load recovery | A missing booking profile could leave a permanent spinner. | Failed loads explain what happened and offer a retry. | Exhibitor → Connect. Use the simulated failure example without changing live data. | Implemented |
| 9.09 | Empty states | Some prompts referred to records that did not exist. | Empty lists explain what to do and link to the next available action. | Partner → Stand briefs, Projects and Service quote requests. Check a new profile. | Implemented |
| 9.10 | Workspace context | Returning could select the first exhibition or workspace. | Selected IDs are remembered per user and validated against available records. | Choose an exhibition or workspace, refresh, then move between modules. | Implemented |
| 9.11 | Command palette | Navigation required finding each item in the sidebar. | Search available destinations, current records and quick actions with Ctrl/⌘ K. | On a dashboard press Ctrl+K. Search for a module, select with Enter and dismiss with Escape. | Implemented |
| 9.12 | Action queues | Outstanding work was spread across modules. | Overview links surface outstanding tasks with counts. | Open each role’s Overview. Follow a nonzero queue item. | Implemented |
| 9.13 | Searchable lists | Many long lists required manual scanning. | Shared search, filtering, sorting and paging for operational lists. | Try Invitations, Service quote requests and Stand quotations. Clear filters to restore the list. | Implemented |
| 9.14 | Draft protection | Switching screens lost unfinished edits. | Scoped drafts and exit protection keep unfinished work separate. | Type a sample quote without sending. Leave, return and reopen the editor. Discard the sample afterward. | Implemented |

## Implementation log

- **9.02** Scope invitations, licence batches, workspaces, announcements and engagement to the selected event. Ignore stale responses.

- **9.03** Single and bulk invitations use a Firestore transaction. Validate ownership, event, cancellation and remaining capacity on fresh snapshots. Show unallocated invitations explicitly.

- **9.01** Replaced modelled history with dated UTC monthly activity. Paid, open, partially paid and unclassified order amounts remain separate. Removed the 50-record cutoff on commercial totals.

- **9.04** Scale stages to a common maximum. Real monthly activations and invitation weekday counts replace sample charts. Provide stage-specific inspection.

- **9.05** Use actual tasks for the exhibitor status. Organiser completion requires a 100% stored checklist score, not 50%. No additional approval rules imposed.

- **9.06** IANA event zones, local preview, DST validation and UTC instants for bookings, reschedules and ICS. Firestore field rules prepared locally. Existing events use mapped venue zones when known.

- **9.06** Organisers can assign a missing time zone in Branding. Existing appointments retain their original instant for export.

- **9.07** Admin email previews, invitation activity and reminder confirmations describe the internal log. No delivery integration added.

- **9.08** Reusable retry state on the public calendar and directory, workspace, Connect, exhibitor, organiser, partner and administration loaders.

- **9.09** Updated next steps on empty partner, marketplace, admin and workspace lists. Removed left-column instructions.

- **9.10** Remember per-account exhibition and workspace selections. URL overrides take precedence and stale IDs fall back to accessible records.

- **9.12** Added overview queues for all roles with counts and navigation to the relevant modules.

- **9.13** Shared list search, status filters, ordering, reset and pagination for invitations, licences, requests, partner quotations and commissions. Existing admin table and exports retained.

- **9.11** Ctrl/Command K opens role navigation, quick actions and records from mounted role data. No cross-role queries or writes.

- **9.14** Tab-scoped, account- and record-specific drafts with status, discard and storage failure warnings. Clear on successful submission. Attachments are excluded.

- **9.06** Validated the optional zone and instant field schema against the local rules grammar.

- **Verification** Added isolated two-show browser fixtures shared with the dashboard smoke suite.

- **9.07** New internal notification records use Logged. Historical Delivered labels remain stored unchanged and are shown as internal logs. Updated local rules to accept Logged.

- **9.14** Scoped onboarding drafts to signed-in users. Legacy unscoped drafts are not automatically restored.

- **9.08** Connection and permission failures have plain-language recovery steps. Checklist reordering edits were retained in the existing workspace.

- **9.04** The incomplete checklist action opens a list of affected stands. Readiness stage names now reflect the actual metric.

- **9.03** Include each invitation notification in the same transaction as its licence allocation. Prevent duplicate submissions while pending.

## Verification · 14 December 2026

- TypeScript and production build passed. Vite still warns about bundle size.
- `node --import tsx --test tests/phase9.test.ts tests/format.test.ts` passed all 13 checks.
- `node tests/phase9-services.mjs` passed single and bulk allocations, atomic notification logging, stale capacity rejection and UTC calendar export using a simulated database.
- `node tests/phase9-smoke.mjs` passed the Phase 9 browser scenarios. `node tests/shadcn-smoke.mjs` covered 36 dashboard destinations at four widths. `node tests/ui-smoke.mjs` covered public pages and the quote flow with sample data.
- [Review all 14 changes](http://localhost:3000/docs/phase-9/index.html). All 28 screenshots loaded. Review filtering worked and there was no horizontal overflow at 320, 390, 820 or 1440 px.
- Firestore rules parsed locally. No live writes or emulator authorization tests were performed. Deploy and validate the updated rules before live use of Logged notifications, event timeZone and appointment startsAt/timeZone fields.

## Dashboard review · 14 December 2026

- Removed the desktop header. Check Search and the account avatar in the sidebar. Role switching is in the account menu. Phones retain a compact navigation bar.
- Replaced the full-width policy banner with an avatar dot and Review terms & privacy when acceptance is pending. No acceptance is recorded by this change.
- Next actions used the text colour for its border. Open Overview to compare its neutral outline with nearby cards.
- Removed the amber inset and tint from the Organiser onboarding funnel. Check [Overview](http://localhost:3000/#organiser/overview) and select a stage.

- Replaced the edge-to-edge light sidebar with a floating black pill. Open Overview, then Invitations. The selected icon fills white and the previous icon returns to outline. Expand the pill for labels.
- Softened the dark exhibition picker outline to the same grey as cards. Open the exhibition list by mouse or keyboard and switch shows.
- Moved Switch role view from the dashboard account menu to the top of the sidebar for Super Admins. Check the selector above Search, the user settings icon in compact mode and the selector inside mobile navigation.

- Removed the yellow demo banner. Switch to My account at the top of the sidebar to leave a demo. The account menu also retains its Demo mode control.
- Both sidebar widths now fill the viewport with a 16px floating margin. Menu rows adapt to available height. Check Exhibitor demo at 1458 x 947 and toggle the sidebar. All 11 destinations, including Reports, should be visible. Mobile also shows all modules directly.
