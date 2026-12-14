# KAPT · Orange and charcoal rollout

Typography continued in the [Geist Sans tracker](GEIST-ROLLOUT.md).

[Application](http://localhost:3000/) · [Approved reference](http://localhost:3000/design-system)

| Stage | Status | Review |
| --- | --- | --- |
| Foundations | Implemented | Inter, shared theme, palette and gradients |
| Layout | Implemented | Top bar, rail, mobile navigation |
| Components | Implemented | Controls, forms, tables, statuses, charts and dialogs |
| Super Admin | Implemented | Overview, exhibitions, accounts, marketplace, licences, Exclusives, commissions, emails, support, launch, audit |
| Organiser | Implemented | Overview, exhibitions, invitations, licences, analytics, branding, announcements |
| Exhibitor | Implemented | Overview, checklist, budget, team, documents, Exclusives, builders, Connect, leads, reports |
| Partner | Implemented | Overview, briefs, quotations, service requests, projects, commissions, profile |
| Public | Implemented | Calendar, detail, booking, onboarding and consent |
| Verification | Checked | Mobile and desktop checks in both themes |

## Implementation log
- **Foundations** — The preview and application now read the same palette. Inter replaces General Sans. The account reference loads the approved page.
- **Layout** — Grouped the role and theme controls, module rail and help actions. Added desktop shortcuts and a mobile shortcut bar using existing destinations.
- **Components** — Soft card shadows, nested tiles, status dots, hatched bars and tracks, rounded table headers, delta chips and orange focus states.
- **Super Admin** — Grouped exhibition and commercial totals into one panel with the exhibition count highlighted. Shared controls and table styling cover management and operations.
- **Organiser** — Restyled the invitation empty state and emphasised the invitation action. Applied the shared chart and progress treatments.
- **Exhibitor** — Paired the Exclusives and stand build tiles. Kept the preparation, budget, marketplace and report flows intact.
- **Partner** — Highlighted active builds with the orange gradient while retaining the Projects shortcut. Applied shared form and table styles to partner modules.
- **Public** — Neutral calendar search panel, Inter headings, onboarding accent and shared booking and consent controls.
- **Review fixes** — Constrained Connect link details on narrow phones, corrected empty percentage tracks and removed the extra bar edge. Kept the opposite theme accessible on short screens.
- **Verification** — TypeScript, production build, UI standards, dashboard navigation, Phase 9 and Exclusives tests passed. The standalone reference passed interaction and responsive checks. The reference emitted a development warning about a script tag.
- [Local light and dark gallery](http://localhost:3000/build/orange/index.html) · 35 dashboard destinations and two public views at 1380px. Checked all 37 for page overflow at 320px in both themes. Used sample records. Onboarding and consent use the shared styles and were not separately captured.
