# Approved General Sans rollout

The reference is available under Account → More → Design system reference. Check the theme switch in the top bar. Review each role through the role switcher at [localhost](http://localhost:3000/).

| Stage | Status | Local check |
| --- | --- | --- |
| Shared layout | Implemented | Top bar, floating rail, mobile drawer and themes |
| Components | Implemented | Button states, controls, cards, tables and charts |
| Super Admin | Implemented | Overview through Audit |
| Organiser | Implemented | Overview through Announcements |
| Exhibitor | Implemented | Overview through Reports |
| Partner | Implemented | Overview through Profile |
| Public | Implemented | Calendar, detail, booking and onboarding |
| Verification | Passed | Compare both themes and check smaller screens |

## Implementation log
- **Organiser overview** — Increased the empty invitation message from muted 14px to 16px with a semibold first line. Verified foreground contrast in light and dark modes.
- **Shared layout** — The header groups theme, search and account controls. The floating rail uses outline icons and an inverse selection pill. Check the role selector, compact mode and mobile drawer.
- **Components** — Replaced legacy button colors, press springs and expanding loaders. Updated card padding, tabs, fields, chart fills, tables and keyboard rings. Check loading width, focus and reduced motion in the reference.
- **Super Admin** — Check Total exhibitions, operations, marketplace listings, account tables, billing, inventory, commissions, mail, support, launch and audit.
- **Organiser** — Check the funnel, exhibitions, invitation forms, invoices, analytics, branding and announcements. Event colors remain configurable.
- **Exhibitor** — Check the featured Exclusives tile, checklist, budget, team, documents, catalog, builders, Connect, leads and reports.
- **Partner** — Check revenue, stand enquiries, quotations, service requests, projects, commissions and profile.
- **Public** — Check public discovery, event details, appointment choices, onboarding and consent.
- **Spacing review** — Consolidated Connect and Stand builders gaps to 4, 8 and 16px. QR codes keep black modules on white in either theme.
- **Visual comparison** — The 320px Analytics export controls now wrap. The calendar header and text fields use theme surfaces in dark mode. Reviewed 35 role destinations and the public calendar and booking detail with sample records.
- **Contrast review** — Restored the transparent inner search field on Exclusives. Kept illustration colors and event branding independent of the selected theme.
- **Control review** — Calendar labels and chart figures use the shared scale. Button labels stay accessible to screen readers while the spinner is visible.
- **Verification** — TypeScript, Vite production build, spacing, keyboard focus, reduced motion, 35 dashboard destinations, public booking, quotes, rental cart and invitation drafts passed using local fixtures.

## Local review

[Compare light and dark screens](http://localhost:3000/build/review/index.html) · [Open the application](http://localhost:3000/)

The local gallery contains 74 screenshot previews of 35 workspace pages and two public views. It uses sample data and stays outside the production build. The navigation checks cover 1440, 820, 390 and 320px. Onboarding and every possible populated or error state were not separately captured. No production writes were tested.

General Sans and Lucide are the UI font and icon set. The legacy reference, separate filled navigation glyphs and external font links were removed. Event-specific branding, existing data defaults, artwork, exported documents and special layout dimensions remain independent of the interface theme.

## File inventory

Includes the approved reference work and the rollout. Existing Connect edits were preserved.

- Updated `index.html`
- Updated `src/App.tsx`
- Updated `src/components/AccountMenu.tsx`
- Updated `src/components/AdminLaunchSupportPanels.tsx`
- Removed `src/components/ComponentLab.tsx`
- Updated `src/components/ErrorBoundary.tsx`
- Updated `src/components/ExclusivesArt.tsx`
- Updated `src/components/ExclusivesCatalogPanel.tsx`
- Updated `src/components/ExclusivesStore.tsx`
- Updated `src/components/ExclusivesWidget.tsx`
- Updated `src/components/ExhibitorConnectPanel.tsx`
- Updated `src/components/ExhibitorLeadsPanel.tsx`
- Updated `src/components/ExhibitorPlanWorkspace.tsx`
- Updated `src/components/ExhibitorReportsPanel.tsx`
- Updated `src/components/FunnelComparison.tsx`
- Updated `src/components/LegalAcceptancePanel.tsx`
- Updated `src/components/LegalDocumentView.tsx`
- Updated `src/components/MonthGridCalendar.tsx`
- Removed `src/components/NavigationIcon.tsx`
- Updated `src/components/OrganiserOperationsPanel.tsx`
- Updated `src/components/PartnerDashboardPanel.tsx`
- Updated `src/components/QrCodeSvg.tsx`
- Updated `src/components/RentalPackageEditor.tsx`
- Updated `src/components/ServiceMarketplacePanel.tsx`
- Updated `src/components/ShopSection.tsx`
- Updated `src/components/Skeletons.tsx`
- Updated `src/components/StandMarketplacePanel.tsx`
- Updated `src/components/SupportCenterPanel.tsx`
- Updated `src/components/SupportConversation.tsx`
- Updated `src/components/WorkspaceSearch.tsx`
- Updated `src/components/motion/MotionProvider.tsx`
- Updated `src/components/ui/badge.tsx`
- Updated `src/components/ui/button.tsx`
- Updated `src/components/ui/calendar.tsx`
- Updated `src/components/ui/chart.tsx`
- Updated `src/components/ui/checkbox.tsx`
- Updated `src/components/ui/field.tsx`
- Updated `src/components/ui/input.tsx`
- Updated `src/components/ui/skeleton.tsx`
- Updated `src/components/ui/textarea.tsx`
- Updated `src/components/ui/toggle.tsx`
- Updated `src/components/ui/tooltip.tsx`
- Updated `src/design-system/components/AdminDataTable.tsx`
- Updated `src/design-system/components/DataViz.tsx`
- Updated `src/design-system/components/Feedback.tsx`
- Updated `src/design-system/components/Primitives.tsx`
- Updated `src/design-system/tokens.ts`
- Updated `src/index.css`
- Updated `src/pages/OnboardingView.tsx`
- Updated `src/pages/PublicCalendarPage.tsx`
- Updated `src/pages/RoleWorkspacePage.tsx`
- Updated `src/pages/SuperAdminPage.tsx`
- Updated `src/sections/DesignSystemSections.tsx`
- Removed `src/sections/RoleBlueprintsSection.tsx`
- Updated `tests/exclusives-smoke.mjs`
- Updated `tests/phase9-smoke.mjs`
- Updated `tests/shadcn-smoke.mjs`
- Updated `tests/ui-standards-browser.mjs`
- Added `docs/DESIGN-ROLLOUT.md`
- Added `public/design-reference/DesignSystemReference.css`
- Added `public/design-reference/GeneralSans.woff2`
