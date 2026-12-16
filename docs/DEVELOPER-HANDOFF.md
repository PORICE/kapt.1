# KAPT developer handoff

KAPT manages exhibitions from publication through post-event reporting. An organiser runs an event, each exhibitor prepares a stand in a private workspace, partners quote for work, and KAPT staff oversee accounts and operations. Visitors discover events, book meetings and check in at stands without needing a dashboard.

**35 dashboard pages** across four roles. This inventory follows the navigation arrays in [App.tsx](../src/App.tsx) at commit `b25999f`. It counts each sidebar destination once. Tabs, drawers, public screens and detail views are listed separately below.

For the process used to implement improvements, update the tracker, and produce localhost comparisons, see the [improvement implementation guide](IMPLEMENTATION-WORKFLOW.md).

## Follow one exhibition through the system

1. An organiser creates an exhibition, configures its public information and branding, orders licences and invites exhibitors. Admin staff review verification and billing.
2. An exhibitor activates a workspace tied to the exhibition and company. Its team manages tasks, documents, costs and suppliers together.
3. Equipment rentals, service enquiries and stand construction have different lifecycles. A rental goes through a cart and dispatch. A service request goes to a provider for a quote. A stand brief can receive competing quotes and become an awarded build.
4. The exhibitor publishes appointment availability and a stand QR link. Visitors book or check in. The exhibitor qualifies leads and exports results. The organiser sees aggregate stand activity while the exhibitor retains its private CRM.
5. Admin staff monitor outstanding invoices, support and event closure. Reporting access and archival follow the workspace lifecycle.

## Dashboard directory

Choose the corresponding authenticated role or permitted demo role on [localhost](http://localhost:3000/) before opening a link. The hash selects a tab inside that role. It cannot grant access. Some pages need a selected event, an active workspace or a verified provider account.

### Super Admin · 11 pages

[SuperAdminPage.tsx](../src/pages/SuperAdminPage.tsx) handles platform-wide administration.

| Page | What it does |
| --- | --- |
| [Overview](http://localhost:3000/#admin/overview) | Summarises exhibition counts, commercial volume and operations awaiting attention. |
| [Exhibitions](http://localhost:3000/#admin/exhibitions) | Searches event records and reviews publication status and organiser partnerships. |
| [Accounts](http://localhost:3000/#admin/accounts) | Filters users by role and verification status and handles account reviews. |
| [Marketplace](http://localhost:3000/#admin/marketplace) | Manages provider service listings and visibility, and monitors quote requests. |
| [Licences](http://localhost:3000/#admin/billing) | Reviews organiser licence batches, invoice amounts and payment status. |
| [Exclusives](http://localhost:3000/#admin/exclusives) | Manages equipment inventory, dispatch, delivery, returns and condition inspections. |
| [Commissions](http://localhost:3000/#admin/commissions) | Reviews stand project commission invoices and settlement status. |
| [Emails](http://localhost:3000/#admin/communications) | Shows transactional email history and previews. A logged message does not establish delivery. |
| [Support](http://localhost:3000/#admin/support) | Filters tickets by priority and status, opens conversations and sends replies. |
| [Launch](http://localhost:3000/#admin/launch) | Checks operational readiness, payment deadlines and transitions to reporting or archive. |
| [Audit](http://localhost:3000/#admin/audit) | Filters recorded administrative actions and inspects affected records. |

### Organiser · 7 pages

[OrganiserOperationsPanel.tsx](../src/components/OrganiserOperationsPanel.tsx) handles the selected exhibition. The selection key is `organiserEvent`.

| Page | What it does |
| --- | --- |
| [Overview](http://localhost:3000/#organiser/overview) | Tracks exhibitor onboarding, workspace activations, invitations and licence revenue share. |
| [Exhibitions](http://localhost:3000/#organiser/exhibitions) | Creates and manages events and selects the exhibition to work on. |
| [Invitations](http://localhost:3000/#organiser/invitations) | Adds exhibitors individually or from CSV and tracks invitation and activation progress. |
| [Licences](http://localhost:3000/#organiser/licences) | Orders licence batches and shows allocation, invoices and deadlines. |
| [Analytics](http://localhost:3000/#organiser/analytics) | Compares stand engagement and interaction channels using aggregate counts. |
| [Branding](http://localhost:3000/#organiser/branding) | Sets the portal accent, subtitle and venue time zone and previews the workspace. |
| [Announcements](http://localhost:3000/#organiser/announcements) | Publishes deadlines and updates to linked exhibitor workspaces. |

### Exhibitor · 10 pages

[RoleWorkspacePage.tsx](../src/pages/RoleWorkspacePage.tsx) selects the company workspace using `workspace`. [ExhibitorPlanWorkspace.tsx](../src/components/ExhibitorPlanWorkspace.tsx) and the specialist panels implement the workspace.

| Page | What it does |
| --- | --- |
| [Overview](http://localhost:3000/#exhibitor/overview) | Shows preparation milestones, committed expenditure, lead collection and shortcuts to workspace tools. |
| [Checklist](http://localhost:3000/#exhibitor/tasks) | Tracks preparation tasks, due dates, completion and private team notes. |
| [Budget](http://localhost:3000/#exhibitor/budget) | Compares the spending cap with commitments and records external expenses. |
| [Exclusives](http://localhost:3000/#exhibitor/exclusives) | Combines equipment rentals, packages, services and experiences with search, filters, requests and orders. |
| [Stand builders](http://localhost:3000/#exhibitor/builders) | Creates design briefs, compares quotations, awards contracts and follows project milestones. |
| [Connect](http://localhost:3000/#exhibitor/connect) | Configures meeting availability and QR check-in, manages appointments and downloads calendar invitations. |
| [Leads](http://localhost:3000/#exhibitor/leads) | Captures and qualifies contacts in the company’s private CRM. |
| [Reports](http://localhost:3000/#exhibitor/reports) | Calculates lead, meeting and expenditure metrics and exports HTML, CSV or ZIP reports. |
| [Team](http://localhost:3000/#exhibitor/team) | Manages the company team assigned to this exhibition. |
| [Documents](http://localhost:3000/#exhibitor/documents) | Tracks linked floor plans, drawings, shipping documents and approval status. |

### Partner · 7 pages

[PartnerDashboardPanel.tsx](../src/components/PartnerDashboardPanel.tsx) handles suppliers. Available actions depend on verification and whether the partner provides stand construction or other services.

| Page | What it does |
| --- | --- |
| [Overview](http://localhost:3000/#partner/overview) | Summarises relevant enquiries, quotation activity, active builds and revenue. |
| [Stand briefs](http://localhost:3000/#partner/enquiries) | Reviews exhibitor requirements and submits or revises pricing and delivery timelines. |
| [Stand quotations](http://localhost:3000/#partner/quotations) | Tracks submitted construction offers and exhibitor decisions. |
| [Service quote requests](http://localhost:3000/#partner/service_quotes) | Lets verified providers review requests for their listings and return quotes. |
| [Projects](http://localhost:3000/#partner/projects) | Tracks awarded builds, delivery stages and milestone progress. |
| [Commissions](http://localhost:3000/#partner/commissions) | Shows partner commission statements and payment status. |
| [Profile](http://localhost:3000/#partner/profile) | Maintains company details, service areas, capabilities and portfolio. |

## Public, shared and nested views

| Screen or flow | Entry point and purpose |
| --- | --- |
| Public calendar | [PublicCalendarPage.tsx](../src/pages/PublicCalendarPage.tsx) at `/` for visitors. Search, filter and switch between list and month views. |
| Exhibition detail | `/?exhibition=<eventId>` opens event information and access to the workspace activation flow. |
| Stand visitor page | `/?exhibition=<eventId>&ws=<workspaceId>` opens appointment booking and QR check-in where enabled. The public `ws` parameter differs from the private `workspace` selection. |
| Sign-in and onboarding | [OnboardingView.tsx](../src/pages/OnboardingView.tsx) collects the role, personal and organisation details, consent and final review. Super Admin is outside self-service role selection. |
| Terms and privacy | Onboarding and account review provide document views and versioned acceptance. |
| Workspace tools | Search, account menu, theme controls, available role switches and Help & Support are shared controls. Users open tickets here. Admins handle them in Support. |
| Exclusives detail views | [ExclusivesStore.tsx](../src/components/ExclusivesStore.tsx) reads suffixes after `#exhibitor/exclusives/` including `category/<slug>`, `rent/<id>`, `service/<id>`, `package/<id>`, `cart` and `activity`. Activity contains requests and orders. |
| Design system | [Local design reference](http://localhost:3000/design-system) provides the component and theme reference outside normal dashboard navigation. |

## Where to start in the code

- **Run locally.** From the repository root run `npm run dev` and use [localhost:3000](http://localhost:3000/). Keep the localhost hostname for Google sign-in. Use `npm run lint` for TypeScript, `npm run build` for production output and `npm run test:dashboards` for dashboard smoke checks.
- **Routing and identity.** [main.tsx](../src/main.tsx) selects the app or design reference. [App.tsx](../src/App.tsx) owns page state, dashboard hashes, search and mobile shortcuts. [authContext.tsx](../src/firebase/authContext.tsx) provides authentication and effective role.
- **Data and permissions.** Start in [Firebase services](../src/firebase) and [Firestore rules](../firestore.rules). Check both the role and record ownership before changing access. Keep visitor-facing data separate from private team records.
- **Quotes.** [ServiceMarketplacePanel.tsx](../src/components/ServiceMarketplacePanel.tsx) and [marketplaceService.ts](../src/firebase/marketplaceService.ts) handle service requests, withdrawal and provider responses. A service quote does not book a supplier or collect payment. [StandMarketplacePanel.tsx](../src/components/StandMarketplacePanel.tsx) handles construction separately.
- **UI.** The app uses React, TypeScript, Vite, Tailwind and shared shadcn/Radix controls. Start with [tokens](../src/design-system/tokens.ts), [shared components](../src/design-system/components), [styles](../src/index.css) and the [UI handbook](UI-HANDBOOK.md).
- **Test boundaries.** [Dashboard fixtures](../tests/workspace-fixture.mjs) supply local records without a production sign-in. Use a separate authorised integration environment to verify real permissions, delivery or cross-account persistence.
