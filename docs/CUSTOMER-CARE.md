# KAPT Customer Care tracker

Support covers KAPT software, accounts and platform billing. A failed lead export during an exhibition can be urgent. Building stands, supplying equipment, transport, power and fixing physical installations belong with organisers and suppliers. An event affects urgency and access, not the scope of support.

## Interactive localhost preview

- [x] Added explicit development-only preview links for [Customer](http://localhost:3000/?careLocal=customer#care/overview), [Agent](http://localhost:3000/?careLocal=agent#care/overview), [Manager](http://localhost:3000/?careLocal=manager#care/overview) and [Admin](http://localhost:3000/?careLocal=admin#care/overview). Regular KAPT sessions keep the connected project.
- [x] Added `npm run care:local` to start the emulators or reuse them and prepare four test accounts. `npm run dev` starts the emulators and seed data automatically when they are missing, and local preview pages wait for them instead of showing the unavailable page. Local data is temporary and mail stays in the emulator.
- [x] Verified four simultaneous tabs in one browser using `node tests/care-preview.mjs`. The agent becomes available on opening the preview. Verified request assignment, live reply, manager and admin visibility, resolution and rating with no off-device requests.

## Local implementation

- [x] Offer only platform categories when opening requests. Preserve historical support records. Restrict new categories on the server and in Firestore rules. Free text still needs human review.
- [x] Replace physical-service examples in help articles, demo requests and the browser review. Provide a response for referring unrelated requests to the organiser or supplier.
- [x] Open staff pages from the Super Admin Customer Care menu or /#care/overview. Use /#care/activate for invited employees. Keep existing KAPT roles separate from staff grants.
- [x] Invite verified work accounts, assign capacity and responsibilities, edit shifts and suspend or reactivate staff.
- [x] Give customers a Customer Care tab in Help & Support. Verify workspace ownership or organiser identity on the server.
- [x] Allocate tickets transactionally using skill, workload, availability, event access, language, prior contacts and priority. Keep unassigned requests queued and retry on availability changes and scheduled checks.
- [x] Show deadlines, escalation alerts and per-ticket status changes. Preserve deadlines across transfers.
- [x] Provide conversation history in 40-message pages, internal notes, saved replies, notification history and drafts.
- [x] Link incidents and publish updates to up to 75 linked open tickets at a time. Restrict articles to published content for customers.
- [x] Support resolutions, reopening, ratings and basic filtered performance reporting.
- [x] Add an optional outgoing mail queue and trusted inbound adapter with address verification and delivery deduplication.

## Verification

Use Node 22 with the root dependencies and care dependencies installed. From the repository root, run a local Firestore emulator on 127.0.0.1 port 8187 and set FIRESTORE_EMULATOR_HOST to 127.0.0.1:8187. Use isolated demo project IDs only.

1. Run `node --test care/care.test.mjs` for policy and transactional tests.
2. Run `node tests/customer-care-rules.mjs` for direct access and retired category tests. Expected denied writes are logged by Firebase.
3. Build the app and run `node tests/customer-care.mjs`. Chrome uses isolated test accounts, a callable bridge to the local transaction handler and simulated update signals. Review [local screenshots](http://localhost:3000/build/care-review/index.html) with the dev server running.
4. Run the UI standards checks. The broader standards-flows and shadcn-smoke tests encountered timeouts on Lead notes and Priority contacts respectively.

## Remaining before production

- [ ] Deploy the care functions using firebase.care.json with --only functions:care. Do not overwrite live rules with the repository version. Verify real authentication, signal listeners, scheduled checks and production permissions in staging. The named database rules are live. Functions are still blocked.
- [ ] Set CARE_ORIGIN and CARE_MAILBOX only after configuring a mail delivery service for careMail and a trusted inbound provider. The provider must verify sender authenticity and webhook signatures, reject loops, extract plain text and write server-only careInbound documents with authenticated, automatic, bulk, from, to, token, deliveryId and text. Use stable delivery IDs. Never trust these fields from a browser.
- [ ] Review legacy supportTickets separately. Existing Contact support and My tickets still use that queue. New Customer Care requests use careTickets. Plan migration and deduplication before retiring the legacy entry point.
- [ ] Provision private file storage, malware scanning and expiring downloads before enabling attachments for new Customer Care requests.
- [ ] Complete workload forecasts, staffing exceptions, advanced reports, retention controls and additional page-specific entry points. Benchmark large queues and partition the open-ticket transaction and list reads before high-volume use.
- [ ] Complete the full acceptance matrix, including end-to-end mail delivery and regression checks.

## Deployment log

- [x] Verified the Firebase project and named database against the app configuration. The deployment account is signed in.
- [ ] Cloud Functions deployment attempted. Firebase requires Blaze billing for Artifact Registry, Cloud Build and Cloud Functions. The CLI stopped before publishing the functions.
- [x] Compared the live release with the repository. The live release differs beyond support, including consent and legacy ticket validation. Used a scoped release from the live baseline.

- [x] Tested the scoped rules with Firestore Emulator, deployed only the Customer Care additions and read the live release back. The named database matches the scoped rules exactly. Release c795a593-8e58-4b72-9477-4ffc4c870d51 replaces 39809f13-ea62-4ef7-aec2-2c3682926ea6. Legacy supportTickets validation remains stricter in production than in the repository.
- [x] Checked for provider settings. The project has Firebase Extensions and Secret Manager APIs disabled. No local SMTP or transactional mail configuration was present.

- [x] Configured loopback Firebase Authentication, Firestore and Functions emulators in firebase.care.json using demo-kapt-local.
- [x] Fixed invitation activation when the Firebase SDK appends an HTTP status to its error message.
- [x] Ran tests/care-local.mjs against the running Vite app at http://localhost:3000 with test-only Firebase connections. Verified authenticated invitations, activation, automatic assignment, Firestore notifications, customer and staff replies, note isolation, mobile conversation, resolution, reopening and five-star feedback. [Screenshots](http://localhost:3000/build/care-local/index.html)
- [x] Verified invitation and resolution messages in the emulator careMail queue with example.invalid addresses. Private notes were excluded. No email left the emulator.

- [x] Submitted an authenticated test delivery to careInbound in the named emulator database. The Firestore trigger processed the reply and the agent saw it in the original thread without refreshing. This verifies the adapter boundary, not the external provider.
- [ ] Pending production billing and the mailbox provider connection. No live test invitations or replies sent.

### Repeat the full local run

Start the app at http://localhost:3000. In a separate PowerShell window at the repository root, run the following for local testing only.

```powershell
$env:CARE_MAILBOX = 'support@example.invalid'
$env:CARE_ORIGIN = 'http://localhost:3000'
firebase.cmd emulators:start --config firebase.care.json --project demo-kapt-local --only auth,functions,firestore --non-interactive
```

Once the emulators are ready, run `node tests/care-local.mjs` in another terminal. The test isolates Firebase connections inside its own Chrome contexts. The initial staff access request is expected to return HTTP 400 before activation. The browser outside the test still points to the connected Firebase project. The scheduled clock is not emulated in this run.

- [x] Customer Care is accessible from the shared role switcher. Staff use the dashboard rail and shortcuts. Embedded customer support retains its customer-only controls.
