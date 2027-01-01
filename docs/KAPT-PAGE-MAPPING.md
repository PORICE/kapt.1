# KAPT PAGE-MAPPING

AUDIT THE EXISTING PLATFORM

Before restructuring, inspect the entire current KAPT application.

Review:

- Existing folder structure.
- Frontend architecture.
- Backend architecture.
- Database schema.
- Authentication.
- Existing dashboards.
- Navigation.
- User roles.
- Permissions.
- API endpoints.
- Payment integrations.
- Existing marketplace.
- Existing lead collection.
- Existing QR code functionality.
- Existing onboarding.
- Existing developer mode.
- Existing responsive behavior.
- Existing design components.
- Existing animations.

Create an inventory of every current route and feature.

## 3.1 Page mapping

Document how existing pages will be reorganized.

| Existing functionality | New parent page | Presentation |
|---|---|---|
| Stand Builders | My Stand | Internal tab |
| Quotations | My Stand | Subpage |
| Construction Progress | My Stand | Progress cards |
| Contracts | My Stand | Documents tab |
| Furniture Rentals | Marketplace | Category |
| Electronics | Marketplace | Category |
| Accommodation | Marketplace | Category |
| Transport | Marketplace | Category |
| KAPT Exclusives | Marketplace | Featured category |
| Budget Planner | Finances | Internal tab |
| Payments | Finances | Internal tab |
| Invoices | Finances | Internal tab |
| Lead Classification | Leads | Filters |
| Follow-ups | Leads | Internal tab |
| ROI Calculator | Reports | Internal tab |
| Export Leads | Leads | Contextual action |
| License Generation | Exhibitors | Nested workflow |
| License Distribution | Exhibitors | Nested workflow |
| Profile | Account menu | Drawer |
| Settings | Account menu | Nested page |

Expand this mapping to cover every existing feature discovered during the audit.

Preserve useful routes through redirects where necessary.

---

## Current dashboard paths · source inspection, not permission tests

| Route | Current | Proposed parent |
|---|---|---|
| #admin/overview | Overview | Overview |
| #admin/tenant | Tenant | Settings |
| #admin/exhibitions | Exhibitions | Exhibitions |
| #admin/accounts | Accounts | Accounts |
| #admin/requests | Requests | Accounts |
| #admin/marketplace | Marketplace | Commerce |
| #admin/billing | Licences | Licensing |
| #admin/exclusives | Exclusives | Commerce |
| #admin/commissions | Commissions | Finances |
| #admin/communications | Emails | Settings |
| #admin/support | Support | Support |
| #admin/launch | Launch | Settings |
| #admin/audit | Audit | Settings |
| #organiser/overview | Overview | Overview |
| #organiser/exhibitions | Exhibitions | Event Management |
| #organiser/invitations | Invitations | Exhibitors |
| #organiser/licences | Licences | Exhibitors |
| #organiser/analytics | Analytics | Reports |
| #organiser/branding | Branding | Event Management |
| #organiser/announcements | Announcements | Communications |
| #exhibitor/overview | Overview | Overview |
| #exhibitor/tasks | Checklist | My Stand |
| #exhibitor/budget | Budget | Finances |
| #exhibitor/orders | Orders | Orders |
| #exhibitor/exclusives | Exclusives | Marketplace |
| #exhibitor/builders | Stand builders | My Stand |
| #exhibitor/leads | Leads | Leads |
| #exhibitor/reports | Reports | Reports |
| #exhibitor/team | Team | Team |
| #exhibitor/documents | Documents | My Stand |
| #exhibitor/announcements | Announcements | Header |
| #partner/overview | Overview | Overview |
| #partner/enquiries | Stand briefs | Requests |
| #partner/quotations | Stand quotations | Requests |
| #partner/service_quotes | Service quote requests | Requests |
| #partner/projects | Projects | Orders |
| #partner/commissions | Commissions | Finances |
| #partner/announcements | Announcements | Header |
| #partner/profile | Profile | Account |
| #care/overview | Overview | Overview |
| #care/team | Team | Users |
| #care/all-tickets | All tickets | Tickets |
| #care/live-queue | Live queue | Tickets |
| #care/departments | Departments | Users |
| #care/escalations | Escalations | Tickets |
| #care/shifts | Shifts | Users |
| #care/performance | Performance | Activity |
| #care/satisfaction | Satisfaction | Activity |
| #care/knowledge-base | Knowledge base | Knowledge Base |
| #care/saved-replies | Saved replies | Knowledge Base |
| #care/incidents | Incidents | Activity |
| #care/automation | Automation | Activity |
| #care/settings | Settings | Activity |
| #care/activity-logs | Activity logs | Activity |
| #care/my-tickets | My tickets | Tickets |
| #care/live-inbox | Live inbox | Tickets |
| #care/ticket-queue | Ticket queue | Tickets |
| #care/priority | Priority | Tickets |
| #care/pending | Pending | Tickets |
| #care/resolved | Resolved | Tickets |
| #care/exhibitions | Exhibitions | Activity |
| #care/notifications | Notifications | Activity |
| #care/new-request | New request | Tickets |
| #sales/sales-overview | Sales overview | Overview / management |
| #sales/sales-agents | Sales agents | Overview / management |
| #sales/exhibitions-and-maps | Exhibitions & maps | Overview / management |
| #sales/sales-teams | Sales teams | Overview / management |
| #sales/direct-exhibitors | Direct exhibitors | Customers |
| #sales/exhibition-assignments | Exhibition assignments | Overview / management |
| #sales/transactions | Transactions | Earnings |
| #sales/cash-reconciliation | Cash reconciliation | Earnings |
| #sales/commissions | Commissions | Earnings |
| #sales/payout-requests | Payout requests | Earnings |
| #sales/sales-targets | Sales targets | Overview / management |
| #sales/sales-leaderboard | Sales leaderboard | Overview / management |
| #sales/discounts-and-promotions | Discounts & promotions | Overview / management |
| #sales/sales-reports | Sales reports | Overview / management |
| #sales/sales-settings | Sales settings | Overview / management |

## Public, setup and nested entry points

The table above lists dashboard destinations. These additional paths are handled by the application entry point, hash listeners or individual features. Hashes follow the query string. Retain workspace and organiserEvent when moving between tabs.

| Entry | Behaviour | Implementation |
|---|---|---|
| / and #top | Discovery or signed-in workspace according to account context | main.tsx, App.tsx |
| /?exhibition=:event&ws=:workspace&mode=qr | Visitor stand. The public event and booking profile must match. An unavailable stand provides retry and directory recovery. | pages/visitor/Stand.tsx |
| Same URL with mode=book | Start the meeting journey. A stand display number alone cannot authorise a booking. | pages/visitor/Stand.tsx |
| /onboarding | Account setup and role selection | pages/OnboardingView.tsx |
| /onboarding?setup=partner or setup=organiser | Role-specific setup | App.tsx, pages/OnboardingView.tsx |
| /onboarding?setup=exhibitor | Direct setup. Optional exhibition preselection or workspace entry. | pages/onboarding/exhibitorFlow.ts |
| /onboarding?invite=:invitation | Exhibitor invite entry. Keep invitation values private. | pages/onboarding/exhibitorFlow.ts |
| #switch/:role | Allowed Super Admin role change, then #top | App.tsx, components/RolePicker.tsx |
| #admin/communications/:message | Encoded email record ID | pages/SuperAdminPage.tsx |
| ?ticket=:id#admin/support | Support record selection | components/AdminLaunchSupportPanels.tsx |
| #admin/marketplace/:request and #partner/service_quotes/:request | Authorised quote detail or unavailable state | components/ServiceMarketplacePanel.tsx |
| #exhibitor/services and #exhibitor/connect | Legacy aliases for Exclusives and Leads | App.tsx |
| #exhibitor/exclusives/category/:slug | Rentals, services, travel or experiences. Slugs are lowercase. | components/ExclusivesStore.tsx |
| #exhibitor/exclusives/packages and #exhibitor/exclusives/package/:id | Package list and customisation | components/ExclusivesStore.tsx |
| #exhibitor/exclusives/rent/:id and #exhibitor/exclusives/service/:id | Rental item or service detail. The item prefix is rent, not product. | components/ExclusivesStore.tsx |
| #exhibitor/exclusives/cart | Bag | components/ExclusivesStore.tsx |
| #exhibitor/exclusives/activity and #exhibitor/exclusives/activity/:request | Order history and scoped quote detail | components/ServiceMarketplacePanel.tsx |
| #sales/activate/:id/:token | Buyer activation requires both segments and verified identity. Never include a real token in logs or screenshots. | components/Sales.tsx |
| #sales/home, clients, register, earnings, profile | Agent pages under #sales/. Lead entry uses #sales/team. | components/Sales.tsx |
| #care/:queue | Staff gate then ticket view, including open, overdue, in-progress, awaiting-customer, escalations and resolved. Availability depends on staff role. | components/CustomerCare.tsx |
| /design-system, /design-system/corbel, /design-system-2 and /rollout.html | Design tools. DS2 uses section hashes and #exclusives/ detail paths. | main.tsx, preview/DesignSystem2.tsx |

Local Chrome coverage in tests/kapt-routes.mjs exercises all four category URLs, package list, package detail, rental and service detail, cart, activity, valid and missing sample stands and the DS2 Leads anchor. Remaining entries here are mapped from source. No onboarding, booking, purchase, role change or code redemption was submitted in this check.
