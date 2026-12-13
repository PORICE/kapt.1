# KAPT • shadcn/ui migration

Baseline `19a4d91` on 13 December 2026. Production build before migration measured 1,425,013 bytes of JS and 61,759 bytes of CSS. [Local preview](http://localhost:3000/)

The status records implementation. Verification is recorded separately. Use Super Admin’s role switcher for demo dashboards. Use existing sample records and cancel destructive actions.

| ID | Component | Before | After target | Where to check | Status |
|---|---|---|---|---|---|
| A1 | Radix foundation | Project-root imports, no component registry | Source aliases, shadcn config and shared utility | Design system reference → component samples | Implemented |
| A2 | Theme | Separate CSS and literal colours | KAPT tokens shared with shadcn | Compare light surfaces and amber action in the reference | Implemented |
| B1 | Buttons and spinners | Independent button and busy styles | Shared sizes, variants, press and loading states | Service directory → Request a quote and reference buttons | Implemented |
| B2 | Icons and tooltips | Unlabelled destructive icons and hover-only hints | Named actions and focusable hints | Budget expense removal and collapsed sidebar | Implemented |
| C1 | Input, textarea and field | Local field classes | Shared focus, validation and text styling | Service directory → Search services and request details | Implemented |
| C2 | Account menu | Custom focus handling | Keyboard menu with constrained scrolling | Avatar → Arrow Down, End, Escape | Implemented |
| C3 | Select and search | Native filter lists | Select for short filters and searchable long lists | Public exhibition country and industry filters | Implemented |
| D1 | Choice controls | Custom toggles and role cards | Accessible choices and checked states | Onboarding roles, marketplace publishing and demo menu | Implemented |
| D2 | Dates | Browser-dependent date inputs | Calendar with editable date fallback | Organiser → Create exhibition → dates | Implemented |
| D3 | Form pilot | Local request validation | React Hook Form and Zod with existing submission logic | Quote editor → short text, valid text and retry | Implemented |
| E1 | Dialogs and sheets | Native overlay helpers | Managed focus and consistent sheets | Help & Support and an expense confirmation, then cancel | Implemented |
| E2 | Notifications | Custom toast stack | Sonner through the shared notification API | Copy a reference colour | Implemented |
| E3 | Feedback | Local status, alert and progress styles | Shared badge, alert, skeleton and progress | Empty quote search and exhibitor readiness | Implemented |
| F1 | Cards and tabs | Custom surfaces and segments | Shared cards and selection controls | Calendar → List view / By month | Implemented |
| F2 | Tables | Custom admin table markup | Shared table presentation with existing sorting and saved views | Admin → Accounts → sort and page controls | Implemented |
| F3 | Navigation | Custom rail and account identity | Shared navigation, breadcrumb, avatar and scrolling | Collapse sidebar, check mobile menu and breadcrumb | Implemented |
| G1 | Chart pilot | Custom chart rendering | Compare Recharts pilot with signature charts | Design system reference → charts | Implemented |
| G2 | Motion | CSS entrance rules | Motion preferences and coordinated transitions | Switch dashboard views, then repeat with reduced motion | Implemented |
| H1 | Reference and regression checks | Existing smoke tests | Migration samples, before/after evidence and test results | Open Design system reference and review the checks below | Implemented |

## Change log

- **A1** Configured Radix Nova with Lucide, a shared class merger and matching source aliases. Saved five baseline images under docs/shadcn.

- **A2** Mapped shadcn colours to KAPT tokens. Light mode remains active. A public dark-mode switch is out of scope.

- **B1** Unified action sizes and variants behind Button. Preserved legacy aliases and button type defaults. Busy quote controls now show a spinner.

- **B2** Added contextual names to cancel appointment and delete expense. Shared keyboard hints cover compact navigation and icon utilities. Lucide now uses a common stroke.

- **C1** Migrated text controls to shadcn Input and Textarea and the existing Field to FieldLabel. Kept native file, colour and choice inputs.

- **C2** Replaced the timed account menu with keyboard navigation, grouped actions, a mobile radio list and constrained scrolling. Super Admin checks retained.

- **C3** Shared filter dropdowns now use Select or a searchable Command inside Popover for countries and lists over eight. Native data-entry selects retain FormData behaviour.

- **D1** Onboarding role cards are one radio group. Publishing uses a form checkbox and demo mode uses the menu checkbox. Visitor links remain outside the group.

- **D2** Added a lazy Calendar and Popover for exhibition dates. Editable native date fields remain available, including on mobile. Dates stay local ISO calendar dates.

- **D3** Quote requests use React Hook Form and Zod with field-level feedback. Drafts remain keyed by listing. The provider and other forms retain current validation.

- **E1** Sheet replaces workspace, admin detail and legal drawers. Confirmations use AlertDialog with Cancel first and a required reason where applicable.

- **E2** Sonner now handles notifications and undo actions through the existing API. Success lasts 4s and errors 8s.

- **E3** Reused status tones in Badge, errors in Alert, loading in Skeleton and readiness in Progress with a numeric accessible value.

- **F1** SurfaceCard wraps Card with existing padding. Segmented choices use single-value ToggleGroup so display filters keep their existing controlled values.

- **F2** AdminDataTable uses shadcn Table, headers, rows and pagination. Retained the current state engine for saved views, sorting, CSV, selection, bulk actions and paging. No second table engine needed.

- **F3** Dashboard breadcrumbs, avatar, separators and sidebar scroll area now use shared components. Retained role-specific routes, tablet behaviour and Help & Support placement.

- **G1** Added an on-demand Recharts comparison to the reference funnel using its actual sample counts, keyboard support and a data table. Dashboard charts are preserved.

- **G2** Motion pilot runs on the reference sample only. Switch to Feedback for the animated sample amount. Reduced motion skips the animation. Live financial amounts stay exact.

- **C3** Organiser event selection and verified provider lookup are searchable by display text. Provider selection still submits the original UID and requires a valid choice.

- **H1** Split dashboard, onboarding, admin and reference modules so visitors do not need the entire workspace on first load.

- **B1/B2** Moved standalone action controls through the shared button. Structural controls keep their specialised layout. Added focus hints for icon actions and busy indicators on form submissions.

- **F3** Kept the breadcrumb action quiet. Moved the tooltip provider to the shared toolkit so isolated panels and complete dashboards use identical configuration.

- **C1/F1** At 320px the exhibition action row now wraps. Corrected a competing 44px rule so quote text areas keep a 112px minimum.

- **H1** Extended quote QA to cover short text, cancel and reopen, simulated failure, retained draft and retry.

- **H1** Fixed 320px overflow in the Partner header and the Leads activity chart. The summary and chart can stack, and the status and action can wrap.

- **H1** Added a repeatable, isolated dashboard smoke test, plus separate checks for all existing service quote states.

- **B1/C3** The Service directory category now uses Select, with All categories preserved. Provider sending and listing saving expose busy states.

- **H1** Published the [interactive localhost checklist](http://localhost:3000/docs/shadcn/index.html) with 19 checks and five screenshot pairs from isolated sample records.

## Verification results · 13 December 2026

- Lint, production build and eight formatting tests passed. Vite warned about the configuration and large chunks. CSS increased from 61,759 to approximately 135,044 bytes. Review chunk sizes again before release.
- Dashboard smoke tests passed on 36 destinations across Organiser, Exhibitor, Partner and Super Admin at 320, 390, 820 and 1440px. These checks use simulated authentication and sample data. They include account keyboard navigation, support, the organiser calendar and reference interactions.
- Public page and isolated service quote smoke tests passed, including invalid requests, draft retention, retry after simulated failure, submission and provider response. No live Firebase requests or messages to providers were needed for the quote tests.
- The comparison guide loaded 19 checks and all ten images. The counter updated and the guide fit 320, 390 and 1440px.
- Remaining manual checks include live signed-in data, screen readers and 200% browser zoom. The chart, count-up and form pilots are limited to the reference examples or quote request as described above. Existing specialist charts and table behaviour remain in place.
