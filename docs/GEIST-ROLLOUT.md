# Phase 1 · Geist Sans typography

[Local app](http://localhost:3000/) · [Design system](http://localhost:3000/design-system)

| Area | Status |
| --- | --- |
| Foundation | Implemented |
| Shared UI | Implemented |
| Super Admin | Implemented |
| Organiser | Implemented |
| Exhibitor | Implemented |
| Partner | Implemented |
| Public | Implemented |
| Onboarding | Implemented |
| Consent | Implemented |
| Verification | Passed |

## Implementation log
- **Foundation** — Replaced Inter with locally bundled variable Geist Sans. Updated the reference and separated heading, numeric, body, table and caption line heights.
- **Shared UI** — Responsive 28–40px page headings, 20px card titles, 24–36px figures and 13px medium table headings. Gave mobile navigation labels space to wrap and reduced mobile section gaps.
- **Super Admin** — Raised operational labels, reconciliation details, queue filters and support text to 14px. Kept compact badges and icons separate.
- **Organiser** — Aligned funnel values under wrapping labels. Increased invitation, CSV, filter, analytics and branding detail text.
- **Exhibitor** — Improved workspace labels, shopping prices, builder details, QR, leads and report captions. Wrapped long build stages and separated unavailable ROI from numeric totals.
- **Partner** — Improved brief, quote, profile, commission and service request text with the same shared sizes and spacing.
- **Public** — Adjusted exhibition metadata, calendar labels and booking information. The booking section now sits below the event title in the heading hierarchy.
- **Onboarding** — Separated role selection feedback from titles, added step-specific instructions, removed the duplicate review heading and stacked long values on narrow screens.
- **Consent** — Made legal headings larger than the body, increased document contrast, and removed duplicate dates from tab labels. Version information remains in the document and acceptance statement.
- **Mobile review** — Restored 16px section gaps, corrected 12px table heading padding and used short funnel labels below 560px. Screen readers and the full data table keep the complete descriptions.
- **Consent spacing** — Separated the two document links into full-width rows, kept version dates together and labelled the checkbox with the full acceptance statement.
- **Verification** — TypeScript, production build, spacing, navigation, browser UI and Exclusives checks passed. Verified Geist on 35 dashboard destinations and two public views, plus light and dark captures of 11 onboarding and consent states. Tested at 320px with local fixtures. No live accounts created or consent recorded.
- [Local before and after comparison](http://localhost:3000/build/geist/compare.html) · 48 sample views. Onboarding mobile screenshots use 375px before and 320px after.
