# KAPT notification and budget checks

## Trigger matrix

These are code paths, not evidence of successful delivery. Runtime evidence follows below. Component paths are under src/components, service paths under src/firebase.

| Producer | Recipient and destination | Treatment |
| --- | --- | --- |
| OrganiserOperationsPanel, AdminLaunchSupportPanels | Organiser Analytics CSV and HTML, admin Launch ledger CSV | Local success confirmation and existing activity logging. No new self badge for routine exports. Previous records remain. |
| care/exhibitor.mjs, OrganiserOperationsPanel | Access requests and invite activity → organiser Invitations. Batches → Licences. Verification, renewal and compliance → Exhibitions. Branding → Branding. | Explicit page takes precedence over category. Informational self branding edits are quiet. |
| phase2Service, OrganiserOperationsPanel | Published announcements → exhibitor and partner Announcements. Organiser operations also log publication, edits, pin, delete and urgent broadcast. | Essential. Match the announcement entity ID against the legacy copy. See audience caveat below. |
| care/visitor.mjs, phase4Service, ExhibitorConnectPanel | Visitor QR check-in, appointment, lead capture, triage, meeting status, schedule, settings, SLA → exhibitor Leads | Suppress routine self imports, lead edits, meeting notes and settings confirmations. Retain escalations, pending actions and other recipients. |
| ExhibitorPlanWorkspace | Checklist changes → Checklist, expenses → Budget, invitations → Team, document changes → Documents, delivery/SLA → Orders or Overview | Routine self task and expense confirmations stay out of the bell. Expose Orders on the rail. |
| phase3Service | Rental and delivery → exhibitor Orders. Quotes and project updates → Stand builders. Brief publication/cancellation → partner Stand briefs. Award → Projects. Decline → Stand quotations. Profile → Profile. | Keep commercial changes. Suppress informational self profile edits. |
| marketplaceService | Listing, request and withdrawal → partner Service quote requests. Quote returned → exhibitor Exclusives activity. | Keep requests and responses. Suppress routine self listing updates. |
| phase5Service, AdminLaunchSupportPanels | Replies → requester Help & Support. Triage, status and escalations → admin Support. Reminders, reporting window, closure and launch flags → admin Launch. | Essential support remains available. Read and resolved are independent. |
| Sales.tsx | Sales operations, transfers, follow-ups and SLA → sales/clients, addressed to the actor | StaffInbox limits links to authorised pages. Clients maps to Direct exhibitors for Sales admins. Team leads can open team notices without gaining client access. No new team-wide recipients. |
| care/index.mjs, CustomerCare.tsx | Ticket assignment, change, overdue and escalation signals → eligible assignee or manager → Notifications and accessible thread | Personal shared receipts for new staff alerts. The existing feed supplies older alerts with per-account browser flags. Customer ticket history and queue counts stay independent. |
| Visitor | Separate booking workflow | No staff inbox or staff badges. |
| useSyncedNotifications, App, NotificationCenter | Legacy email logs and announcements → role-specific matching page | Browser-local read state per UID and role, inheriting existing read and dismissal records. Unknown or ambiguous targets require manual review. |

## Read and delivery contract

- notificationService.ts reads recipient events, preferences and personal rows. It waits for server inbox and preference snapshots before creating personal copies. Explicit keys retain producer deduplication. Unkeyed events get distinct IDs.
- App.tsx scopes the rail to the selected exhibition for exhibitors and organisers. The bell spans the account’s current role. Admin and partner pages aggregate across events. Opening a page acknowledges only matching, unmuted, unarchived unread entries older than its entry cutoff. Switching an exhibition starts a new visit. Manual mark-all is an explicit role-wide operation.
- A read patch changes only read and readAt. The Action filter still lists unresolved work. Quiet hours use event time in the browser’s local zone. Nonessential disabled topics do not raise badges. Urgent, support, system and announcement events bypass optional delivery settings. No email or push delivery was tested.

## Evidence

Isolated Chrome sessions on localhost:3000 used a separate demo-kapt-audit emulator, synthetic accounts and blocked external requests. No production records or existing preview accounts were used.

| Reproduction | Observed |
| --- | --- |
| Seed an existing report, pending report, invitation, other exhibition, different role and other account. Open organiser Analytics. | Matching rail count went from 2 to 0. Both matching rows persisted as read, including one still pending. Invitation and other exhibition stayed unread. Other role and account did not enter the inbox. |
| Add another report while viewing Analytics. Download Performance report with Reports & exports enabled. | Count rose to 1. HTML downloaded. Bell count stayed at 6 across export and the emulator contained zero export events. |
| Mark the new row read, then unread. Reload with delivery enabled. | Rail changed from 1 to 0 to 1. Reload acknowledged the existing row. Prior reads persisted. |
| Disable Reports, enable quiet hours covering test time, add report, message and system notice. Reload and open Invitations. | Report and message remained muted. System notice raised a count and became read on entry. No pending action was resolved. |
| Open bell and Preferences using the keyboard. Tab, then Escape. | Focus entered and stayed in the dialog on Tab and returned to the bell on Escape. At viewport widths 1220, 768, 390 and 320, dialog widths were 896, 736, 358 and 288 without horizontal overflow. At 390 the bell panel measured 366 instead of 124. |
| Exhibitor Budget → Add expense → estimated $123.45 → Mark committed → Mark paid | Emulator tuples (estimated, committed, paid) were (123.45, 0, 0), (123.45, 123.45, 0), (123.45, 123.45, 123.45). Previously one field populated all three. No historical reclassification. |

Repeatable synthetic check with no network backend — run `node tests/notification-visits.mjs`. It checks the exact read patch across organiser Analytics, exhibitor Budget, partner Projects and admin Billing, including unrelated, archived, muted, other-account and new arrivals. TypeScript, build and both UI standards suites passed. Bundle-size and test-bundle import.meta warnings remain.

## Staff inbox checks · SH05-07 and SH05-08

Verified on localhost:3000 with a disposable emulator and separate browser contexts. No production accounts or real messages. Browser checks used synthetic authorised staff sessions, so they do not certify the sign-in flow.

| Staff view | Browser checks and results |
| --- | --- |
| Sales agent and lead, Care agent and manager | Passed at 1280 and 390px. Page entry acknowledged existing matching notices. New arrivals remained unread. Manual read and unread, history and preferences worked. Preferences measured 896px and 358px respectively without horizontal overflow. |
| Sales and Care admin | Same checks passed at 1280px. The Care-only session lacked the separate admin grant for the operations listener. The dashboard retained the authorised list and displayed the polling fallback. |
| Sales persistence | A local test event emitted through the platform service opened Clients. After archive, reload and restore, its read state and pending action survived. No payment, transfer or sale was made. |
| Care assignment | Created a synthetic technical support ticket with mail disabled. The assignee and eligible manager each received a personal notice. Opening the agent notice displayed the authorised conversation, saved the read receipt and left the ticket Assigned. |

The emulator-backed care/care.test.mjs suite also checks individual recipients, route, ticket reference and the separation of staff notices from customer signals. Older ticket signals use browser-local receipts for the existing 30-entry feed. The new server-side mirror requires the updated Care function. No production deployment was made.

## Next priorities and limits

1. Verify mixed organiser audiences with product owners. Organiser broadcast and compliance helpers can address exhibitor owners using organiser destinations. Keep separate role-specific payloads and avoid exposing internal compliance details. Verify fan-out above 50 recipients and duplicate deliveries before changing audience logic.
2. Test simultaneous tabs, clock skew, delayed/offline writes, different time zones, real account switching and large inboxes. The cutoff compares client time to stored event timestamps. Move to a server sequence or cursor if clocks differ. Existing producer time buckets and truncated keys can still merge retries. Add a retry control for sync failures.
3. Verify long translations, screen readers, manager access changes, and actual email/push configuration separately. Care admins without the operations listener fall back to the authorised minute refresh. No permissions were changed.
4. Review historical manual expenses against receipts before correcting any. The old amounts do not establish payment intent. Test direct paid entry, partial payments, concurrent edits and exported totals independently.
