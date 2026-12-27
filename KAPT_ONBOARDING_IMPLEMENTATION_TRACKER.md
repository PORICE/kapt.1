# KAPT onboarding

Shared foundation and visitor flow approved • Exhibitor approved • Organiser approved • Partner review on localhost:3000

- [x] Capture the original setup at 1440×940 and 390×844.
- [x] Protect private drafts and close them on profile creation.
- [x] Configure roles, required steps, validation and skip logic.
- [x] Restore drafts, import device progress and sync changes.
- [x] Add email registration, sign-in, verification and recovery alongside Google.
- [x] Integrate the step shell, preview, progress, editing and consent.
- [x] Apply responsive light styling and reduced motion.
- [x] Verify access rules, completion, resume and responsive layouts.
- [x] Present the before and after for approval.

## Review

[Desktop](http://localhost:3000/build/onboarding-review.html#desktop) · [Mobile](http://localhost:3000/build/onboarding-review.html#mobile) · [Try the flow](http://localhost:3000/onboarding?salesLocal=buyer)

The comparison uses local captures in build/. The original role picker followed sign-in. The new picker also works before registration. The live link requires the local Firebase emulators. Email links appear in their local output.

## Verification

- Passed TypeScript, Vite build, UI standards, browser checks and keyboard onboarding.
- tests/setup-foundation.mjs passed with an emulator exhibitor account. Tested registration, verification, reset email generation, sign-in, validation, skip, editing, cancellation, server resume after clearing browser storage, draft isolation, completion and returning session.
- Local test only. Before release, confirm the Firebase email provider and deploy the named database rules before the frontend. Existing Google sign-in was retained. Live mail and production sign-in were not tested.
- Shared foundation approved. Visitor work approved for local implementation.

## Visitor journey

- [x] Capture the existing public QR landing on desktop and mobile using isolated emulator records.
- [x] Route scans directly to the exact public stand and reject mismatched links.
- [x] Add explicit consent, optional purpose and contact capture.
- [x] Restore event-scoped details, handle expiry and allow switching identities.
- [x] Add venue-time booking with review, saved passes and confirmation.
- [x] Protect guest rescheduling and cancellation with booking-specific credentials.
- [x] Unify directory entry and include QR-only stands.
- [x] Apply mobile and desktop layouts, focus handling and reduced motion.
- [x] Test with local Firebase and compare both viewport sizes.

### Visitor review

[Desktop comparison](http://localhost:3000/build/visitor-review.html#desktop) · [Mobile comparison](http://localhost:3000/build/visitor-review.html#mobile) · [Live scan](http://localhost:3000/?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&mode=qr) · [Second stand](http://localhost:3000/?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-second&mode=qr)

- Before, a scan led to exhibition details and the directory above the contact form. After, the stand opens directly. Full-page captures at 1440px wide went from 1451px to 940px high. At 390px wide, they went from 2765px to 1107px.
- Passed TypeScript, Vite build, UI standards, browser regression checks and tests/visitor-flow.mjs. Local emulator coverage includes first share, new stand consent, expiry, reset, booking, invalid key rejection, reschedule, cancel and invalid scan recovery.
- Local fixtures only. Start care:local and run node tests/visitor-local.mjs to recreate the two example stands. The named database needs the updated Firestore rules. Production also needs visitorMeeting, visitorLeadCreated and visitorAppointmentCreated. Existing bookings without a private key remain viewable and cannot be changed anonymously.
- The current public profile has no logo or configurable field schema. Display the company initial and collect the existing required name, company and email. Only show a brochure when provided. Physical device testing and slow-network performance measurements remain for the performance pass.

## Exhibitor onboarding

- [x] Reproduce the private draft access error at localhost:3000. When the shared draft read is denied, offer basic account creation in the current tab without reading, overwriting or deleting a protected draft. Keep verification and legal consent checks. Tested with draft access disabled in an isolated Firebase emulator database. Invite and activation links still require the full setup service.

Visitor review approved. Working locally with Firebase emulators.

- [x] Capture the previous setup after sign-in at desktop and mobile widths.
- [x] Route invitation, registration, returning account and sales entries into one setup.
- [x] Save private drafts, enforce ownership and check assignments at completion.
- [x] Show the invitation, exhibition context and start action.
- [x] Prefill verified contact details and collect the contact’s position.
- [x] Add business details, industry and a compressed logo preview.
- [x] Select a permitted show or request association without granting access.
- [x] Lock allocated stands and preview editable space details.
- [x] Save optional exhibition goals.
- [x] Preview the digital stand and require an explicit publishing choice.
- [x] Generate a stable stand QR with download, copy and share controls.
- [x] Offer available services only.
- [x] Prepare named team invitations with limited roles and explicit confirmation.
- [x] Review, edit, complete and show relevant arrival actions.
- [x] Verify access controls, recovery, completion and both viewport comparisons.

- [x] Notify the organiser of public requests and reuse the applicant’s draft after invitation.
- [x] Keep the sales QR inactive until publication and reuse registered business details.
- [x] Send completed workspace links back to the dashboard to prevent duplicate setup.

### Local review

[Desktop comparison](http://localhost:3000/build/exhibitor-review.html#desktop) · [Mobile comparison](http://localhost:3000/build/exhibitor-review.html#mobile) · [Sign in to try setup](http://localhost:3000/onboarding?salesLocal=buyer&setup=exhibitor)

Before, invited exhibitors landed on a generic personal details form. After, they see their exhibition, company and allocated stand immediately. The comparisons also link to the stand, QR, review and arrival screens.

Passed in Chrome at 1440×940 and 390×844. Checked invitation prefill, locked allocation, resume after reload, QR download, cancelled edits, consent, team creation, publication, dashboard entry and completed setup recovery. Confirmed a public request creates no workspace or public page, notifies the organiser and resumes with an invitation. Wrong-email and reused links were rejected. Sales activation, visitor link, shared onboarding, TypeScript, build and UI checks passed.

Local Firebase emulators only. Team invitations create pending records without sending external email or granting permissions. Production requires the updated functions and rules.

## Organiser onboarding

- [x] Capture the original organiser flow on desktop and mobile.
- [x] Protect private drafts, reuse owned organisations and validate workspace creation.
- [x] Connect registration and New exhibition to the shared shell with save and resume.
- [x] Set up the contact, authority and organisation preview.
- [x] Select an owned exhibition or enter event details and optional estimates.
- [x] Build a timeline and preview event branding.
- [x] Prepare exhibitor invitations, partner requirements and announcements.
- [x] Show licence terms, editable review and a private command centre checklist.
- [x] Verify new and returning organisers and compare both layouts.

### Organiser review

[Desktop](http://localhost:3000/build/organiser-review.html#desktop) · [Mobile](http://localhost:3000/build/organiser-review.html#mobile) · [Local sign-in](http://localhost:3000/onboarding?salesLocal=buyer&setup=organiser)

The old setup started with a generic name field. Organisers now see a workspace introduction, event preview and private launch plan. The comparison includes event details, branding, review and arrival.

- [x] Keep skipped attendance estimates distinct from actual targets and allow adding an estimate to a draft.
- [x] Confirm Chrome layouts at 1440 × 940 and 390 × 844, including all comparison links. Mobile used viewport emulation.
- [x] Check date validation, reload, cancelled edits, one organisation with two exhibitions, existing show reuse and dashboard entry. Verify no automatic invites, announcements or invoices.
- [x] Reject anonymous calls, stale revisions, missing consent, foreign exhibition selection and unauthorised plan reads. TypeScript, production build, UI checks and shared onboarding tests passed.

Prepared contacts can be loaded from the Invitations CSV form. Confirmation records invitations in KAPT and enables individual links. No external mail is sent. The announcements tool supports exhibitors. Other audience choices remain private planning preferences.

Local emulators only. The organiser function and Firestore rules still need deployment before production use. Organiser onboarding approved.

## Partner onboarding

- [x] Capture the original partner registration on desktop and mobile.
- [x] Reuse the shared private draft, consent and resume infrastructure.
- [x] Add owner-checked partner setup, profile reuse and optional verification submission.
- [x] Connect the partner entry, personal details and business preview.
- [x] Tailor capability questions to the selected services.
- [x] Add a private portfolio with cover selection and reordering.
- [x] Show policy requirements, eligible shows, private interests and commercial preferences.
- [x] Add editable review and a project-free arrival checklist.
- [x] Restrict stand briefs and quotes and connect the partner dashboard.
- [x] Test signup, recovery, access and both layout comparisons.
- [x] Seed the current terms and privacy policy on a fresh local emulator so a verified user can finish setup.

### Partner review

[Desktop comparison](http://localhost:3000/build/partner-review.html#desktop) · [Mobile comparison](http://localhost:3000/build/partner-review.html#mobile) · [Local sign-in](http://localhost:3000/onboarding?salesLocal=buyer&setup=partner)

Before, all partners answered the same short account form. After, the private business profile asks about the selected services, previews the portfolio and separates account creation from verification. The gallery covers services, portfolio, review and arrival.

Chrome checks passed at 1440 × 940 and 390 × 844 (emulated). Tested transport and mixed furniture/construction profiles, portfolio cover changes, recovery after clearing browser storage, editing, consent, submission and dashboard entry. Confirmed a transport-only profile creates no stand builder record. A pending account could not access an open stand brief. The same request succeeded after emulator approval.

- [x] Add private verification attachments and test with a temporary local registration requirement. Confirmed explicit submission stores the image separately from the business profile. Removed the temporary policy after testing.

Interests are a private shortlist. They do not notify organisers or create projects. Payout collection is deferred. Verification accepts up to four compressed JPG, PNG or WebP images when a policy requests them. No production partner function or rule deployment was performed.

### Visitor stand recovery

- [x] Restore the two dedicated sample stands on local startup, even after an emulator reset.
- [x] Mark local QR and meeting links in the shared URL builder across Connect, Sales, setup and the directory.
- [x] Recognise older localhost sample QR links. Offer an explicit link to sample A14 for unavailable test stands. Keep live stand permissions unchanged.
- [x] Added a legacy QR regression test. Verified recovery at 1440 and 390 px, consent, repeat scans, booking changes, cancellation and directory access. [Open A14](http://localhost:3000/?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&stand=A14&mode=qr).

## Workspace reveal

- [x] Preserve desktop and mobile arrival screens for all three roles before changing dashboard entry.
- [x] Request the reveal only on first workspace launch. Skip visitor, pending stand requests, previously completed workspaces and returning business setups. No change to access checks.
- [x] Connect the meter to authentication, profile, organisation and invitation records, role context, active navigation and the dashboard’s own data request. Observe existing reads without fetching twice.
- [x] Add the accessible loading, recovery, glass slider and welcome states. Retry reloads dashboard data without resubmitting setup. Keyboard and single-tap entry are available.
- [x] Constrain the decorative slider lens on narrow screens after detecting a 45 px canvas overhang at 390 px.
- [x] Add dismissible first-visit guidance for Leads, Team, Invitations, Announcements, Partner Profile and Service quote requests. Store visits per account in this browser.
- [x] Invited exhibitor passed creation, pointer slide, desktop/mobile layout, return visit and used invitation checks.
- [x] Pending partner passed setup, tap alternative, dashboard return, portfolio recovery and desktop/mobile checks.
- [x] Organiser passed keyboard entry, reload, existing exhibition edits and creating a second exhibition. Confirmed mobile touch drag and recovery with a simulated dashboard failure.
- [x] [Compare all three roles on desktop and mobile](http://localhost:3000/build/workspace-reveal.html). Before shows the last setup screen. After shows the new first entry. Screenshots use local test accounts.

## Final onboarding review and staff access

- [x] Save desktop and mobile baselines for the shared flow, visitor, exhibitor, organiser and partner.
- [x] Save staff dashboard baselines before introducing the separate staff entry screens.
- [x] Create owner-only approval and denial with active account checks, single-use eight-digit codes, a ten-minute expiry, five guesses, request limits and an audit trail. Queue mail to verified addresses only.
- [x] Require a verified staff session in privileged Firestore rules, Sales and Customer Care callables. Preserve customer tickets, invitation activation and sales buyer activation.
- [x] Add separate staff sign-in routes and an owner-only request queue on Super Admin Overview. Preserve public browsing, self-service support and buyer links.
- [x] Three local Chrome accounts passed owner verification, pending request, denial, approval, email queue recipient, wrong code, single-use consumption and access expiry checks. No live mail sent.
- [x] Split exhibitor setup and its preview into lazy chunks. Other roles no longer import the whole exhibitor flow on entry.
- [x] Defer mobile preview rendering until opened. Relate the toggle to its region and respond to viewport changes.
- [x] Align the shared step meter with the current required step. Display role, save state and readable labels. Add screen-reader context, visible focus, error panels, narrow-screen wrapping and short-screen action placement.
- [x] Tighten the mobile stand summary. Highlight explicit sharing consent, link invalid contact fields to their messages and focus the relevant field or confirmation.
- [x] Separate visitor session storage and public exhibition status constants from the full dashboard services. Use Firestore Lite for initial public reads. Load the full SDK for submitting details and appointments only. Initial baseline measured 273,624 gzip bytes.
- [x] Measured initial public stand JavaScript after splitting at 113,850 gzip bytes, down from 273,624. Fixed the configuration connection check to identify the emulator from the app instance.
- [x] Invalidate matching staff sessions across roles when signing out of the staff dashboard. Offline sign-out still clears the client.
- [x] Verified all three real setup forms with the updated shared layout, including resume, editing, consent, mobile overflow and dashboard entry.
- [x] Confirm Firestore denies client writes and reads of codes, approvals, sessions and audit. Verified expired and earlier login sessions cannot read other admin records.
- [x] Add npm run staff:inbox for the emulator-only test addresses. Live mail requires a delivery provider connected to careMail.
- [x] Rechecked shared registration, verification, password recovery, private drafts, reload and completion. Visitor links, consent, sessions, repeat scans, bookings and cancellation passed after code splitting.
- [x] Add shared error focus for setup alerts and keep focus on fields that already identify their own errors.
- [x] Focus the staff code field when approval arrives and after a wrong code. Explain the local-only mailbox in preview mode.
- [x] Consolidate shared onboarding card styles and make browser tests select the main stylesheet explicitly after splitting bundles.
- [x] Recheck approval on returning to the tab. Update staff feature test fixtures for local verified sessions, separate from the end-to-end sign-in tests.
- [x] Production build, type checks, rendered UI standards and keyboard onboarding checks passed. Desktop and mobile comparison galleries include the three staff entry points.
- [x] Verify 16 images in each gallery, no horizontal overflow, a 320 px reduced-motion preview and visitor invalid-field focus. Staff navigation across desktop and mobile passed.
- [x] Final production visitor entry measures 113,848 bytes gzip including the launch module. This excludes optional meeting and submission code. Check with a Vite manifest build and node tests/visitor-size.mjs.

[Desktop comparisons](http://localhost:3000/build/polish-desktop.html) · [Mobile comparisons](http://localhost:3000/build/polish-mobile.html)

### Staff preview

Run npm run staff:inbox from the project directory to watch new test messages. Use the [owner account](http://localhost:3000/?careLocal=admin#admin/overview) first. Enter your private six-digit owner code. Only other staff receive emailed codes after approval. Keep Overview open. Request approval in the [Sales](http://localhost:3000/?salesLocal=seller#sales/home) and [Customer Care](http://localhost:3000/?careLocal=agent#care/overview) previews. Review the role and email before approving. The mailbox accepts only emulator preview addresses. Production requires the verified platform owner account. Existing staff assignments are still mandatory.

### Release checks still open

- [ ] Configure and verify delivery from the server-only careMail queue in the named database. Check retention for expired messages. No real emails sent in this pass.
- [ ] Deploy functions and Firestore rules alongside the app after verifying owner access in staging. No production changes made.
- [ ] Validate with a physical mid-range Android phone on slow 4G and a screen reader. Browser emulation and keyboard checks do not establish full WCAG conformance.
- [x] Reserve the owner verifier for server use. Exclude the local secret file from Git, static serving and function uploads.
- [x] Replace owner self-approval and email with a fixed six-digit owner code, limited to the verified owner identity. Lock for 15 minutes after five incorrect attempts across roles. Keep eight-digit email approval for all other staff.
- [x] Mask the private owner field and remove the owner email action. Staff cannot use the owner code. The local verifier is configured. Set KAPT_OWNER_VERIFIER in Firebase Secret Manager before production deployment.
- [x] Verified owner login, wrong-code rejection and no owner email in the Firebase emulators. Confirmed Sales and Customer Care are blocked before approval and after expiry, and their codes are single-use. Refreshed the desktop and mobile owner previews.
- [x] Queue one email per decision in the same transaction. Return the generated code only to the approving owner. Include rejections in the local inbox.
- [x] Move staff approvals from the overview to Super Admin → Requests, with a direct #admin/requests route and sidebar entry.
- [x] Show the approved code for up to 60 seconds with Hide code and automatic clearing on tab change. Show the email destination and distinguish local test delivery.
- [x] Add automatic staff-only delivery via Resend with a stable request key, stale-code checks and retries. Emulators keep mail local. Production needs KAPT_STAFF_RESEND_KEY and KAPT_STAFF_FROM (verified sender). Exclude staffDecision messages from other delivery workers to avoid duplicates.
- [x] Tested Requests on localhost with Sales and Care. The owner code display matched the queued staff message, rejection contained no code, and Hide code removed the display. Mocked delivery passed retry, duplicate and expiry checks. No live mail sent.

- [x] Add local organiser and partner test identities to the development seed alongside the existing exhibitor and staff accounts.

- [x] Provide a one-hour preview session for fixed synthetic staff accounts on localhost only. Normal login URLs retain the owner and approval checks.

- [x] Add the Quick login menu to localhost across onboarding, public pages and dashboards, including sales lead and care manager shortcuts and the public visitor stand.

- [x] Checked all nine shortcuts on localhost at 390px and 1440px. Confirmed the mobile admin, organiser and exhibitor dashboards after page startup. TypeScript, UI standards, browser checks and production build passed. No quick-login menu or preview endpoint found in the built browser assets.
