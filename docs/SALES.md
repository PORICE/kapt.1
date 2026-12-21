# Direct sales tracker

The preview runs only against demo-kapt-local on localhost. It must never move funds or send customer mail. Standard pricing is USD 50 per exhibition with 10% commission after discounts. Organiser-covered participants must not be charged again.

- [x] Staff access and event assignments
- [x] Direct registration, eligibility and pricing
- [x] Cash, remittances, commissions and payout approvals
- [x] Activation and stand links
- [x] Mobile seller workspace
- [x] Sales Management
- [x] Chrome mobile browser and emulator transaction tests. See tests/sales-preview.mjs and tests/sales-policy.mjs.
- [ ] Provider sandbox and production credentials

- [x] Local English business card scanning for phone and email, optional logo and stand photo. Media is restricted to the assigned agent and admin.
- [x] Scheduled workspace and public QR closure after the fifth post-event day. Run the expiry job manually in emulator tests.
- [x] Event leaderboard and unpaid-client ownership transfer.
- [x] Sync contact and stand drafts on reconnect. Keep photographs and payment input local until submission.

## Try it on localhost

Start `npm run sales:local` and `npm run dev` in separate terminals. Use the [sales agent](http://localhost:3000/?salesLocal=seller#sales/home) and [admin](http://localhost:3000/?salesLocal=admin#sales/sales-overview) links in separate tabs. Use fictitious contact details only. Preview data lives in the Firebase emulators and can disappear on restart. Clear site storage on a shared device after testing.

1. Choose Register New Client. Use a unique stand, company and email. Choose Cash and enter 60 USD. Expect 10 USD change, a 50 USD receipt and 5 USD awaiting reconciliation.
2. Open Preview stand to check the visitor profile. Open the private link separately and activate once. A second attempt should fail. Localhost links only work on the computer running the preview.
3. Open Earnings and remit the cash, then confirm the reference under Cash reconciliation in admin. Request the commission in Earnings. Confirm it under Payout requests.
4. Run `node tests/sales-policy.mjs` and `node tests/sales-preview.mjs` while the emulators and app are running. The browser test adds example records and settles the test seller's outstanding balance. Use an isolated preview.

## Outstanding before production

- [ ] Connect hosted payment provider sandboxes, verify callbacks, handle reversals after payout and restrict methods by provider, country and currency. Electronic labels simulate success locally only. Cash and bank confirmation are manual records.
- [ ] Connect real payout processing, schedules, partial withdrawals, fees and suspicious transaction alerts. Confirmations in the preview record decisions only.
- [ ] Complete automated delivery and retry reporting for email, SMS and WhatsApp. Sharing links open a composer. No messages are sent in the tests.
- [ ] Finish production MFA enrollment and challenge UX, credential recovery and returning-account tests. Production activation uses a verified account matching the email instead of sharing a reusable password.
- [ ] Connect venue floor plans when available. The current stand directory is built from recorded visits. Complete organiser handoff permissions beyond the managed-event sales block.
- [ ] Complete cross-dashboard ledger and notifications, server-side expiry enforcement across related records, privacy review, full deployment and production verification. Run scheduled jobs outside the emulator.

## Mobile field sales revision

- [x] Independent exhibition creation and versioned image maps with unique stand pins.
- [x] Manager access restricted to assigned team performance and daily targets.
- [x] Duplicate checks on draft sync, stand correction before activation and transfer requests.
- [x] Field map, manager dashboard, three-step registration, optional email, WhatsApp welcome and agent performance.
- [x] Optional one-time activation password with link rotation. Only the digest is stored. Google remains the permanent sign-in method.
- [x] Optional public brochure link. Internal notes and stand photos remain private.
- [x] Mobile map and manager smoke test in tests/sales-field.mjs.
- [x] Compact mobile header, prominent registration shortcut and fixed bottom bar.

Manager preview at [localhost](http://localhost:3000/?salesLocal=lead#sales/team). In Sales Management, select Exhibitions & maps to create an event or upload a floor plan. Use Sales agents to assign its hall and manager email.
- [x] Sales Dashboard and Customer Care share the KAPT role picker, floating rail, desktop shortcuts and mobile theme. On localhost, role selection opens isolated agent previews.
