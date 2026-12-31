# KAPT — Master Development Instructions
## Complete Platform Restructuring, Adaptive Dashboards, Modular Licensing, Desktop Experience, Mobile Companion and Developer Mode

**Project:** KAPT  
**Priority:** Complete platform restructuring  
**Implementation approach:** Incremental, tracked, tested and verified  
**Design direction:** Premium, minimal, card-based Liquid Glass  
**Primary platform:** Desktop and laptop  
**Secondary platform:** Mobile Companion

---

# SECTION 01 — PROJECT OBJECTIVE

We are undertaking a comprehensive restructuring of the existing KAPT platform.

The objective is to create an exhibition management platform that feels intelligent, personal, lightweight, visually beautiful and exceptionally easy to use.

KAPT should automatically understand:

- Who the user is.
- Which exhibition they are participating in.
- What stage the exhibition is currently in.
- Which modules they have purchased.
- Which permissions they have.
- Which device they are using.
- What information is currently relevant to them.
- What action they are most likely to perform next.

The interface should adapt automatically using this information.

An exhibitor preparing for an exhibition four months away should have a different workspace from an exhibitor standing at their booth during an exhibition.

An exhibitor reviewing their results after an exhibition should have a different experience from both.

Similarly, someone opening KAPT on their computer should have a different experience from someone checking exhibition statistics on their phone.

The platform must remain simple even as its functionality expands.

### Fundamental principles

1. Fewer primary pages.
2. More intelligent organization.
3. More visual information.
4. Less unnecessary text.
5. Card-based interfaces.
6. Automatic exhibition lifecycle transitions.
7. Modular licensing.
8. Effortless onboarding.
9. Desktop-first administration.
10. Lightweight mobile companionship.
11. Consistent Liquid Glass design.
12. Excellent performance.
13. Centralized configuration.
14. Secure access management.
15. Incremental, verifiable implementation.

Preserve the existing application, brand identity, working features and valid user information throughout this restructuring.

---

# SECTION 02 — MANDATORY DEVELOPMENT TRACKER

## 2.1 Create the implementation tracker before writing feature code

The first task is to create a permanent development tracker inside the project repository.

Create the following documentation structure.

```text
/docs/
    KAPT-MASTER-IMPLEMENTATION.md
    KAPT-DEVELOPMENT-TRACKER.md
    KAPT-PAGE-MAPPING.md
    KAPT-MODULE-MATRIX.md
    KAPT-DESIGN-SYSTEM.md
    KAPT-TESTING-REPORT.md
    KAPT-CHANGELOG.md
```

The tracker must remain updated throughout implementation.

It should serve as the authoritative record of what has been completed, what is currently being implemented, what remains outstanding and what requires testing.

Do not rely on conversation history alone to remember development progress.

## 2.2 Tracker statuses

Every task must have one of the following statuses.

| Status | Meaning |
|---|---|
| ⚪ Pending | Implementation has not started |
| 🔵 In Progress | Currently being implemented |
| 🟣 Testing | Implementation completed and awaiting verification |
| 🟢 Completed | Implemented and successfully verified |
| 🟠 Blocked | A genuine dependency prevents completion |
| 🔴 Failed | Testing identified an unresolved problem |
| ⚫ Deferred | Intentionally postponed with a documented reason |

## 2.3 Master implementation tracker

Create the following initial tracker and expand each phase into smaller individual tasks.

| ID | Development phase | Initial status |
|---|---|---|
| 01 | Existing platform audit | ⚪ Pending |
| 02 | Page mapping and consolidation | ⚪ Pending |
| 03 | Shared architecture | ⚪ Pending |
| 04 | Developer mode and dashboard simulator | ⚪ Pending |
| 05 | Global design system | ⚪ Pending |
| 06 | Liquid Glass optimization | ⚪ Pending |
| 07 | Card-based component system | ⚪ Pending |
| 08 | Exhibition lifecycle engine | ⚪ Pending |
| 09 | Pricing and billing restructure | ⚪ Pending |
| 10 | License generation service | ⚪ Pending |
| 11 | License inventory management | ⚪ Pending |
| 12 | License activation | ⚪ Pending |
| 13 | Account and authentication improvements | ⚪ Pending |
| 14 | Exhibitor Prepare dashboard | ⚪ Pending |
| 15 | Exhibitor Live dashboard | ⚪ Pending |
| 16 | Exhibitor Results dashboard | ⚪ Pending |
| 17 | Organizer Prepare dashboard | ⚪ Pending |
| 18 | Organizer Live dashboard | ⚪ Pending |
| 19 | Organizer Results dashboard | ⚪ Pending |
| 20 | Organizer license distribution | ⚪ Pending |
| 21 | Partner dashboards | ⚪ Pending |
| 22 | Visitor experience | ⚪ Pending |
| 23 | Salesperson dashboard | ⚪ Pending |
| 24 | Sales and commission management | ⚪ Pending |
| 25 | Customer Care dashboard | ⚪ Pending |
| 26 | Super Admin dashboard | ⚪ Pending |
| 27 | Desktop and mobile separation | ⚪ Pending |
| 28 | Mobile Companion | ⚪ Pending |
| 29 | Companion device pairing | ⚪ Pending |
| 30 | Role-specific onboarding | ⚪ Pending |
| 31 | Intelligent greetings and notifications | ⚪ Pending |
| 32 | Reports and analytics | ⚪ Pending |
| 33 | Download and export centre | ⚪ Pending |
| 34 | Workspace closure and archiving | ⚪ Pending |
| 35 | Multiple exhibition management | ⚪ Pending |
| 36 | Performance optimization | ⚪ Pending |
| 37 | Security and permission verification | ⚪ Pending |
| 38 | Data migration and compatibility | ⚪ Pending |
| 39 | End-to-end testing | ⚪ Pending |
| 40 | Final visual and functional audit | ⚪ Pending |

## 2.4 Individual task tracking

Every task should contain:

- Task ID.
- Task description.
- Relevant dashboard.
- Dependencies.
- Current status.
- Files affected.
- Database changes.
- Acceptance criteria.
- Testing performed.
- Outstanding issues.
- Completion date.
- Relevant commit reference.

### Example

```markdown
### KAPT-14.03 — Prepare Dashboard Budget Card

Status: Pending

Dependencies
- Shared card system
- Finances API
- Exhibition context

Requirements
- Display allocated budget
- Display amount spent
- Display remaining budget
- Display visual progress
- Open Finances when selected

Acceptance criteria
- Uses actual financial information
- Handles missing budgets gracefully
- Does not duplicate expenses
- Respects exhibition permissions
- Matches the design system

Verification
- Desktop tested
- Empty state tested
- Loading state tested
- Error state tested
```

## 2.5 Implementation rules

Implement the changes one by one.

For every individual task:

1. Read the relevant requirements.
2. Inspect the existing implementation.
3. Identify dependencies.
4. Update the tracker to In Progress.
5. Implement the functionality.
6. Test the functionality.
7. Verify the visual appearance.
8. Check for regressions.
9. Correct identified problems.
10. Update documentation.
11. Mark the task Completed only when verified.
12. Continue to the next task.

Do not mark unfinished functionality as completed.

Do not use decorative buttons, simulated functionality or temporary placeholders as substitutes for working features.

If a task is genuinely blocked, document the specific reason and continue with independent tasks.

**Do not stop after creating the tracker. Proceed with implementation and continue through the entire development plan without repeatedly requesting approval for routine implementation decisions.**

---

# SECTION 03 — AUDIT THE EXISTING PLATFORM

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

# SECTION 04 — DEVELOPER MODE AND DASHBOARD SIMULATOR

## 4.1 Upgrade the existing developer mode

This is a high-priority development requirement.

I need to be able to test the entire platform conveniently throughout implementation.

Create a powerful but simple developer mode that can be opened using **one button** from anywhere in the application.

I should never need to repeatedly sign out, create different accounts, change exhibition dates manually or edit database records in order to inspect different dashboards.

Implement this early so that it can be used to test every subsequent development phase.

## 4.2 Developer mode button

Introduce a small floating Liquid Glass developer button.

Preferred location:

- Bottom-right corner of the desktop interface.
- Positioned away from important actions.
- Movable if necessary.
- Clearly identifiable using a code or developer icon.

Suggested collapsed appearance:

**〈/〉 Dev**

One click opens a beautiful floating developer control panel.

The panel should appear above the current dashboard without navigating away or refreshing the page unnecessarily.

## 4.3 Developer control panel

The developer panel should contain the following controls.

### A. Dashboard role switcher

Allow instant switching between:

- Exhibitor.
- Organizer.
- Partner.
- Visitor.
- Salesperson.
- Customer Care.
- Super Admin.

Use selectable icon cards instead of long text lists where space permits.

### B. Exhibition phase switcher

Provide three prominent segmented controls.

| Prepare | Live | Results |
|---|---|---|
| Before Exhibition | During Exhibition | After Exhibition |

Selecting any phase should immediately update the current simulated workspace.

For example, while viewing the Exhibitor dashboard, I should be able to switch directly between Prepare, Live and Results using a single click.

The following should automatically update:

- Sidebar.
- Dashboard cards.
- Available actions.
- Notifications.
- Greetings.
- Statistics.
- Onboarding.
- Available features.
- Exhibition countdown.
- Relevant dates.
- License information.

### C. Device simulator

Allow switching between:

- Desktop.
- Laptop.
- Mobile Companion.
- Visitor Mobile.
- Tablet preview.

Provide common viewport presets.

This will allow me to inspect the mobile experience without repeatedly leaving the application.

### D. License simulator

Provide simulated license configurations.

- No license.
- Prepare only.
- Live only.
- Results only.
- Prepare + Live.
- Live + Results.
- Prepare + Results.
- Complete Experience.
- Upcoming license.
- Expired license.
- Suspended license.
- Unactivated license.

### E. Exhibition date simulator

Allow quick simulation of:

- Four months before opening.
- One month before opening.
- Seven days before opening.
- Tomorrow.
- Exhibition opening day.
- Exhibition Day 2.
- Final exhibition day.
- Exhibition just ended.
- Seven days after exhibition.
- One day before workspace closure.
- Expired workspace.

Also provide a custom simulated date and time.

### F. Data simulator

Allow switching between:

- Empty account.
- New exhibitor.
- Few records.
- Standard exhibition.
- Large exhibition.
- Fully populated dashboard.
- Incomplete profile.
- Pending payments.
- Pending activation.
- Loading states.
- Error states.
- Slow-network simulation where supported.

### G. Quick developer actions

Include:

- Reload current dashboard.
- Replay onboarding.
- Replay opening animation.
- Replay phase transition.
- Preview notifications.
- Preview empty states.
- Reset simulated data.
- Open current development tracker.
- Restore actual user session.
- Exit developer mode.

## 4.4 Developer mode layout

The panel should remain simple and organized.

| Control | Example selection |
|---|---|
| Dashboard | Exhibitor |
| Exhibition | Demo Exhibition |
| Phase | Live |
| Device | Desktop |
| License | Complete Experience |
| Data | Populated |
| Event day | Day 2 |

Selections should be remembered between page refreshes until reset.

Display a subtle indicator while simulation is active.

**Developer Preview · Exhibitor · Live**

## 4.5 Developer mode security

Developer mode must be isolated from genuine customer activity.

- Restrict access to explicitly authorized developer accounts and environments.
- Enforce authorization through the backend.
- Use isolated demonstration data.
- Never alter actual exhibition dates through simulation.
- Never generate genuine commercial licenses through preview controls.
- Never process real payments.
- Never send real emails or notifications.
- Never modify real customer records.
- Never bypass production authorization.
- Do not expose developer mode to ordinary users.

The existing genuine user session should be restored when simulation ends.

---

# SECTION 05 — GLOBAL DESIGN SYSTEM

## 5.1 Design philosophy

KAPT should look simple, exceptionally polished and aesthetically pleasing.

I prefer an interface that communicates through carefully designed cards, visual indicators, icons, progress and meaningful numbers.

Avoid dashboards filled with paragraphs, unnecessary descriptions and excessive tables.

**A well-designed card should communicate information that would otherwise require several lines of text.**

The interface should feel spacious, confident and intentional.

Every component must justify its presence.

---

## 5.2 Card-first dashboard architecture

Create a reusable card component system that can be used throughout every dashboard.

### Card types

| Card | Purpose |
|---|---|
| Hero card | Primary exhibition information |
| Statistic card | Important numerical information |
| Progress card | Completion and preparation |
| Action card | Important user action |
| Countdown card | Time remaining |
| Financial card | Budget and expenditure |
| Activity card | Recent updates |
| Meeting card | Next appointment |
| Status card | Current operational status |
| Product card | Marketplace item |
| License card | Module and access information |
| Download card | Document availability |
| Achievement card | Exhibition results |
| Alert card | Important issue requiring action |
| Empty-state card | Guidance when information is unavailable |

Do not create completely different card designs for every page.

Build a consistent reusable system with controlled variations.

## 5.3 Anatomy of a good card

Each card should normally contain:

- A small meaningful icon.
- A short title.
- One dominant piece of information.
- A supporting visual indicator.
- A short contextual label where necessary.
- A clear interaction.

### Example — Lead card

> **Total Leads**
>
> # 284
>
> 🟢 46 today  
> View leads →

### Example — Preparation card

> **Exhibition readiness**
>
> # 78%
>
> 12 of 15 tasks completed  
> Continue preparation →

### Example — Financial card

> **Remaining budget**
>
> # $3,450
>
> $6,550 of $10,000 spent  
> View finances →

### Example — Meeting card

> **Next meeting**
>
> # 2:30 PM
>
> Swissport · Stand B24  
> In 18 minutes

Use actual interface elements, progress rings, avatars, subtle graphs and icons to communicate these summaries visually.

These examples illustrate information hierarchy. Do not simply reproduce them as plain text blocks.

---

## 5.4 Reduce unnecessary text

Follow these rules throughout KAPT.

- Keep card titles short.
- Use concise labels.
- Avoid repetitive explanations.
- Avoid introductory paragraphs on every page.
- Use icons where their meaning is familiar.
- Use tooltips for additional explanations.
- Use progressive disclosure for detailed information.
- Use numbers prominently.
- Use visual indicators for progress.
- Use meaningful empty states.
- Use understandable language.
- Avoid unnecessary technical terminology.
- Give important actions clear text labels.

For example:

| Avoid | Preferred |
|---|---|
| Total number of leads collected during this exhibition | Total Leads |
| Click here to view your scheduled appointments | Meetings |
| The total amount of your allocated budget remaining | Remaining Budget |
| Download all your exhibition-related documents | Download Everything |
| Manage the members of your exhibition team | Team |
| Your license is currently active | Active |

Keep additional explanations available when users genuinely need them.

---

## 5.5 Desktop dashboard layout

Use a flexible, asymmetrical card grid.

Consider a 12-column desktop layout with responsive card spans.

### Recommended information hierarchy

**First row**

- Personalized greeting.
- Exhibition selector.
- Current phase.
- Important primary action.

**Second row**

- One large hero card.
- Two or three supporting statistic cards.

**Third row**

- Progress or performance card.
- Upcoming meeting.
- Important outstanding actions.

**Fourth row**

- Recent activity.
- Relevant recommendations.
- Secondary information.

Ensure the most important information is visible without scrolling on common laptop displays.

Do not force every statistic onto the first screen.

Avoid excessive symmetry where it creates a repetitive grid of identical boxes.

Use larger cards for high-priority information and smaller cards for supporting information.

---

## 5.6 Liquid Glass visual specifications

Maintain the existing light-only Liquid Glass direction.

### Visual requirements

- Beautiful soft-white background.
- Subtle atmospheric gradients.
- Translucent surfaces.
- Refined glass borders.
- Soft shadows.
- Controlled reflections.
- Gentle depth.
- Consistent corner radii.
- Premium typography.
- Generous spacing.
- Smooth transitions.
- Beautiful interactive states.

### Suggested design tokens

| Property | Recommended range |
|---|---|
| Small radius | 10–12px |
| Standard card radius | 18–24px |
| Hero card radius | 24–32px |
| Card padding | 18–28px |
| Grid gaps | 16–24px |
| Body typography | 14–16px |
| Card headings | 15–18px |
| Important statistics | 28–44px |
| Page headings | 26–34px |
| Standard animation | 180–300ms |

Adapt these measurements to the existing design system.

Use one consistent typography family and a coherent icon library.

Do not mix unrelated visual styles.

Blue action buttons must always have readable white text.

Ensure adequate contrast, keyboard accessibility and visible focus states.

---

# SECTION 06 — NAVIGATION AND PAGE CONSOLIDATION

## 6.1 Reduce the number of primary pages

Every dashboard should contain a limited number of primary navigation items.

| Dashboard | Target primary pages |
|---|---:|
| Exhibitor | 5–7 |
| Organizer | 5–7 |
| Partner | 4–6 |
| Visitor | 3–4 |
| Salesperson | 4–5 |
| Customer Care | 4–5 |
| Super Admin | 7–9 |
| Mobile Companion | 1 |

## 6.2 Three-level navigation hierarchy

### Level 1 — Main page

Appears in the primary sidebar.

Example: Marketplace.

### Level 2 — Related sections

Displayed using tabs, segmented controls or category cards.

Example: Furniture, Electronics, Accommodation and Transport.

### Level 3 — Individual details

Displayed through detail views, drawers, bottom sheets or nested routes.

Example: Furniture → Sofa → Rental options.

```mermaid
flowchart TD
    A["Marketplace"] --> B["Furniture"]
    A --> C["Electronics"]
    A --> D["Accommodation"]
    A --> E["Transport"]
    B --> F["Product Details"]
    F --> G["Rental Options"]
    G --> H["Add to Cart"]
```

### General consolidation rules

| Function | Preferred placement |
|---|---|
| Settings | Profile menu |
| Notifications | Header |
| Global search | Header |
| Exhibition selector | Header |
| QR code | My Stand and quick action |
| Support | Persistent help button |
| Export | Relevant page |
| Filters | Current page |
| Profile editing | Account drawer |
| Shopping cart | Header during Prepare |
| Follow-ups | Leads |
| ROI calculator | Reports |
| License management | Exhibitors |
| Invoices | Finances |
| Team permissions | Team |
| Customer tickets | Support |

Every nested view should preserve the previous position, filters, selections and navigation context.

---

# SECTION 07 — ADAPTIVE EXHIBITION LIFECYCLE

## 7.1 Three official modules

| Module | Stage | Primary purpose |
|---|---|---|
| **Prepare** | Before exhibition | Planning and procurement |
| **Live** | During exhibition | Exhibition activity |
| **Results** | After exhibition | Performance and reporting |

```mermaid
flowchart TD
    A["Prepare"] --> B["Exhibition opens"]
    B --> C["Live"]
    C --> D["Exhibition closes"]
    D --> E["Results"]
    E --> F["Access expires"]
    F --> G["Workspace archived"]
```

The dashboard should automatically adapt to the exhibition lifecycle.

Each exhibition has its own independent lifecycle.

## 7.2 Phase-specific visual identity

| Element | Prepare | Live | Results |
|---|---|---|---|
| Accent | Electric blue | Emerald green | Royal violet |
| Status | Upcoming | Live | Completed |
| Main indicator | Countdown | Live statistics | Performance |
| Primary action | Continue setup | Capture lead | Review results |

Maintain the same light Liquid Glass foundation throughout.

## 7.3 Current and future visibility

Past modules should disappear from primary navigation.

| Situation | Prepare | Live | Results |
|---|---|---|---|
| Before exhibition | Active if licensed | Upcoming | Upcoming |
| During exhibition | Hidden | Active if licensed | Upcoming |
| After exhibition | Hidden | Hidden | Active if licensed |
| Expired workspace | Hidden | Hidden | Hidden |

Show eligible future purchases discreetly through license summary cards.

Do not clutter navigation with locked modules.

Preserve relevant historical records within current authorized pages.

## 7.4 Transition behavior

When the exhibition officially begins, display a brief personalized transition.

> **Welcome to exhibition day, Bennie.**
>
> Your stand is now live.

When the exhibition ends:

> **That's a wrap, Bennie!**
>
> Your exhibition results are ready.

Smoothly update the navigation, widgets, actions and relevant information.

Use the exhibition's official timezone and authoritative backend time.

Support postponements, extensions and authorized schedule overrides.

---

# SECTION 08 — OFFICIAL PRICING AND LICENSING

## 8.1 Revised pricing

Replace conflicting standard legacy pricing with the following.

| Package | Access | Price |
|---|---|---:|
| Prepare | Four months before exhibition | $40 |
| Live | Minimum seven days | $40 |
| Results | One month after exhibition | $40 |
| Prepare + Live | Combined | $80 |
| Prepare + Results | Combined | $80 |
| Live + Results | Combined | $80 |
| **Complete Experience** | **All three modules** | **$100** |

The Complete Experience costs exactly $100 when all three modules are purchased together.

Standard value: $120.

Customer saving: $20.

Discount: approximately 16.67%.

### Pricing presentation

Use attractive selectable pricing cards.

#### Prepare

**$40**

- Four months of preparation.
- Stand management.
- Marketplace.
- Budget planning.

#### Live

**$40**

- Lead collection.
- Stand QR code.
- Live statistics.
- Meetings.

#### Results

**$40**

- One month of access.
- Reports.
- Follow-ups.
- Complete exports.

#### Complete Experience

**$100 · Best Value**

- All three modules.
- Automatic transitions.
- Full exhibition journey.
- Save $20.

The complete package should receive subtle premium visual emphasis.

## 8.2 Commercial rules

- One module costs $40.
- Two modules cost $80.
- Three modules purchased together cost $100.
- Never charge twice for the same entitlement.
- Do not sell expired modules.
- Do not show Prepare as an available purchase after opening.
- Show exact access dates before payment.
- Preserve previously paid licenses and agreements.
- Maintain transaction history.
- Keep pricing centrally configurable.
- Preserve agreed commercial contracts.
- Keep organizer bulk pricing separately configurable.

## 8.3 Access duration

### Prepare

Begins four calendar months before exhibition opening and ends when the exhibition begins.

Late purchases receive the remaining preparation period.

### Live

Provides a minimum seven-day access period covering the official exhibition.

For shorter exhibitions, provide the remaining access for reviewing existing leads and operational information.

Live exhibition capture should close with the exhibition unless officially extended.

### Results

Begins immediately after exhibition closure.

Remains available for one calendar month.

This replaces the earlier five-day access arrangement.

When Live review access overlaps Results, Results becomes the primary interface for licensed users.

---

# SECTION 09 — LICENSE KEY GENERATION

## 9.1 Software-style license keys

Every purchased exhibitor license must generate a unique activation key.

The activation key should resemble a traditional professional software license.

### Format

```text
KAPT-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX
```

Example:

```text
KAPT-7XF92-MK4QP-8HW3D-T6YNP-5RC9V-2BJ7K
```

The example is illustrative and must never function as a genuine license.

Requirements:

- KAPT prefix.
- Six groups of five characters.
- Thirty randomly generated characters.
- Uppercase letters and numbers.
- Easily readable grouping.
- Exclude visually ambiguous characters.
- Automatic formatting when entered.
- Support direct copy and paste.

## 9.2 License generation service

Create a centralized backend license generation service using the backend platform's established cryptographically secure random-number generator.

Implementation procedure:

1. Validate the authorized commercial allocation.
2. Validate the exhibition.
3. Verify available license inventory.
4. Identify the purchased module package.
5. Generate the random key.
6. Format the key.
7. Enforce database uniqueness.
8. Create the license record.
9. Create associated module entitlements.
10. Record the transaction and issuance history.
11. Deliver the key securely.

Do not use predictable sequential numbers, timestamps or ordinary frontend random functions.

License validity must be determined by the backend.

## 9.3 One key per package

| Purchase | Keys issued |
|---|---:|
| Prepare | 1 |
| Live | 1 |
| Results | 1 |
| Live + Results | 1 |
| Complete Experience | 1 |

A customer purchasing all three modules should receive one key.

Additional purchases should extend the existing exhibition workspace after appropriate verification.

## 9.4 License information

Maintain:

- License ID.
- Secure license verification value.
- Masked key.
- Exhibition.
- Issuing organizer.
- Assigned exhibitor.
- Activated account.
- Package.
- Included modules.
- Payment information.
- Issue date.
- Assignment date.
- Activation date.
- Individual entitlement dates.
- Status.
- Salesperson association.
- Revocation and adjustment history.

Avoid exposing raw license keys through logs, public URLs or ordinary dashboard listings.

## 9.5 License statuses

- Available.
- Generated.
- Assigned.
- Invitation sent.
- Awaiting activation.
- Activated.
- Upcoming.
- Expired.
- Suspended.
- Revoked.
- Refunded.

Separate key redemption status from module access status where necessary.

---

# SECTION 10 — ORGANIZER LICENSE MANAGEMENT

Place license management inside:

**Exhibitors → Manage Licenses**

## 10.1 License dashboard

Use visual cards to summarize inventory.

| Card | Example |
|---|---:|
| Purchased | 300 |
| Generated | 250 |
| Assigned | 220 |
| Activated | 180 |
| Awaiting activation | 40 |
| Unassigned | 30 |
| Available to generate | 50 |

Include a visual activation progress indicator.

### Primary actions

- Purchase Licenses.
- Generate Licenses.
- Assign Licenses.
- Import Exhibitors.

## 10.2 Generating licenses

1. Select exhibition.
2. Select package.
3. Enter quantity.
4. Review available inventory.
5. Confirm generation.
6. Generate keys.
7. Display completion summary.
8. Offer distribution options.

Support individual and bulk generation.

Ensure organizers cannot generate licenses beyond their authorized inventory.

## 10.3 Distribution methods

### Individual assignment

Request only:

- Exhibitor name.
- Contact email.
- Stand number, if available.
- Assigned license.

### Bulk assignment

Support Excel and CSV uploads.

The system must:

- Provide a template.
- Map columns.
- Validate information.
- Detect duplicate exhibitors.
- Check inventory.
- Display a preview.
- Allow corrections.
- Assign licenses.
- Send authorized invitations.
- Provide an error report.

Valid rows should be processed without forcing the organizer to restart because of isolated invalid rows.

### Direct distribution

Allow authorized users to:

- Copy a license key.
- Send through email.
- Share through WhatsApp.
- Generate an activation QR code.
- Download an authorized distribution file.

Any bulk file containing unredeemed license keys must receive appropriate access controls.

---

# SECTION 11 — ACTIVATION AND ONBOARDING

## 11.1 License activation interface

Create a beautiful, minimal activation card.

> **Welcome to KAPT**
>
> Activate your exhibition workspace.
>
> `KAPT-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX`
>
> **Activate Workspace**
>
> Already activated? Sign in

The input should accept an entire pasted code.

Automatically manage capitalization, hyphens and spacing.

## 11.2 Activation process

```mermaid
flowchart TD
    A["Receive license"] --> B["Enter key"]
    B --> C["Validate key"]
    C --> D["Verify account"]
    D --> E["Confirm exhibition"]
    E --> F["Activate modules"]
    F --> G["Determine phase"]
    G --> H["Open workspace"]
```

Prevent duplicate activation and simultaneous redemption by different accounts.

An activated customer should sign in normally during future visits.

## 11.3 Organizer-to-exhibitor handoff

A typical exhibitor invitation should resemble:

> **Welcome to KAPT, Bennie!**
>
> Your exhibition workspace is ready.
>
> **ProPak East Africa**
>
> Stand B24
>
> Your license includes Live and Results.
>
> **Activate Workspace**

Automatically inherit existing exhibition and assignment information.

The activation process should ideally take less than one minute.

## 11.4 Remove unnecessary company information collection

Do not introduce company questionnaires during onboarding.

Do not request:

- Company website.
- Company description.
- Industry classification.
- Company size.
- Business objectives.
- Marketing preferences.
- Unnecessary company profile information.

Request only information essential to identity, authentication and the specific operation being performed.

## 11.5 Role-based onboarding

| Role | Initial onboarding priorities |
|---|---|
| Organizer | Create exhibition, purchase licenses, distribute access |
| Prepare exhibitor | Stand, preparation, budget and marketplace |
| Live exhibitor | QR code, lead capture and meetings |
| Results exhibitor | Performance, follow-ups and downloads |
| Partner | Manage services and respond to inquiries |
| Visitor | Explore and interact |
| Salesperson | Register sale and activate customer |
| Customer Care | Receive and manage tickets |
| Super Admin | Platform management and oversight |

Use short, visual onboarding cards.

Allow users to skip optional guidance and reopen it through Help.

---

# SECTION 12 — EXHIBITOR DESKTOP DASHBOARDS

## 12.1 Prepare dashboard

### Greeting

> **Good morning, Bennie 👋**
>
> 42 days until your exhibition.

### Primary navigation

| Page | Nested functionality |
|---|---|
| Overview | Countdown, readiness, tasks |
| My Stand | Stand details, builders, contracts, construction |
| Marketplace | Exclusives, rentals, accommodation, transport |
| Orders | Purchases, bookings, deliveries |
| Finances | Budget, expenses, payments, invoices |
| Meetings | Appointments, availability, booking links |
| Team | Members, invitations, permissions |

### Dashboard cards

| Card | Presentation |
|---|---|
| Exhibition countdown | Large hero card |
| Preparation progress | Circular progress |
| Remaining budget | Financial progress bar |
| Stand status | Construction timeline |
| Pending approvals | Action card |
| Confirmed bookings | Summary card |
| Upcoming meetings | Appointment card |
| KAPT Exclusives | Featured product carousel |

### My Stand

Consolidate:

- Stand number.
- Hall.
- Dimensions.
- Location.
- Floor plan.
- Contractor discovery.
- Quotations.
- Design proposals.
- Approvals.
- Construction progress.
- Contracts.
- Documents.

### Marketplace

Include:

- KAPT Exclusives.
- Furniture.
- Electronics.
- Display equipment.
- Accommodation.
- Transport.
- Drivers.
- Other approved services.

Use image-led product cards.

Provide unified cart and checkout functionality.

### Finances

Include:

- Budget allocation.
- Actual expenditure.
- Estimated expenditure.
- Expense categories.
- Payments.
- Outstanding balances.
- Invoices.
- Receipts.

Prevent duplicate expense counting.

### Hide during Prepare

- Live lead collection.
- Live attendance.
- Advanced performance reports.
- ROI reports.
- Post-exhibition export centre.
- Post-exhibition follow-ups.

---

## 12.2 Live dashboard

This should be the simplest exhibitor desktop dashboard.

### Greeting

> **You're live, Bennie!**
>
> Day 2 · ProPak East Africa

### Primary navigation

| Page | Nested functionality |
|---|---|
| Overview | Live statistics and quick actions |
| Leads | Capture, manage, classify and review |
| Meetings | Schedule and appointments |
| My Stand | QR code and active services |
| Team | Members and activity |

### Dashboard cards

| Card | Presentation |
|---|---|
| Total leads | Dominant statistic |
| Leads today | Live counter |
| Hot leads | Priority indicator |
| Stand visits | Mini activity graph |
| Next meeting | Appointment card |
| Stand QR code | Large interactive QR card |
| Team activity | Avatar-based summary |
| Recent leads | Compact activity list |

Primary actions:

- **Capture Lead**
- **Display QR Code**

Both must remain immediately accessible.

### Leads

Include:

- QR capture.
- Manual entry.
- Visitor self-registration.
- Lead details.
- Notes.
- Tags.
- Classification.
- Assignment.
- Follow-up reminders.
- Search.
- Filters.

### My Stand

Include:

- Stand QR code.
- Fullscreen QR display.
- Stand location.
- Existing orders.
- Active rentals.
- Service requests.
- Urgent assistance.
- Relevant contracts.

Hide general shopping functionality.

### Hide during Live

- Stand builder discovery.
- Preparation shopping.
- Accommodation browsing.
- Budget creation.
- Construction procurement.
- Preparation checklists.
- Advanced post-event analytics.

---

## 12.3 Results dashboard

### Greeting

> **That's a wrap, Bennie! 🎉**
>
> Your exhibition results are ready.

### Primary navigation

| Page | Nested functionality |
|---|---|
| Overview | Performance summary and download progress |
| Leads | Qualification, follow-ups and conversions |
| Meetings | Outcomes and meeting history |
| Reports | Analytics, team performance and ROI |
| Finances | Expenditure and financial statements |
| Downloads | Exports and complete archive |

### Dashboard cards

- Total leads.
- Qualified leads.
- Meetings completed.
- Follow-ups outstanding.
- Conversion rate.
- Estimated opportunities.
- Exhibition expenditure.
- Cost per lead.
- ROI.
- Download progress.
- Remaining access.

Use appropriate visualizations.

Clearly distinguish actual revenue from potential revenue.

Never invent statistics when the underlying information is missing.

---

# SECTION 13 — ORGANIZER DESKTOP DASHBOARDS

## 13.1 Prepare

| Page | Nested features |
|---|---|
| Overview | Event readiness and progress |
| Exhibitors | Invitations, licenses, onboarding |
| Event Management | Venue, dates, floor plan, stand allocation |
| Partners | Applications and approvals |
| Visitors | Registrations |
| Finances | Billing, purchases, invoices |
| Communications | Announcements |

### Recommended cards

- Exhibition countdown.
- Registered exhibitors.
- License activation progress.
- Stand allocation progress.
- Pending applications.
- Visitor registrations.
- Outstanding tasks.
- Event readiness.

## 13.2 Live

| Page | Nested features |
|---|---|
| Overview | Live exhibition information |
| Exhibitors | Active stands and new activations |
| Visitors | Check-ins and attendance |
| Operations | Floor plan and incidents |
| Communications | Announcements and alerts |
| Support | Urgent assistance |

### Recommended cards

- Live attendance.
- Active exhibitors.
- Visitor check-ins.
- Busy stands.
- Hall activity.
- Important alerts.
- Open support requests.
- Recent activations.

## 13.3 Results

| Page | Nested features |
|---|---|
| Overview | Exhibition performance |
| Exhibitors | Participation summary |
| Reports | Attendance, engagement and rankings |
| Finances | Reconciliation and invoices |
| Feedback | Visitor and exhibitor feedback |
| Downloads | Authorized reports |

Organizers should access authorized exhibition-level information.

Do not automatically disclose individual exhibitors' private lead databases.

---

# SECTION 14 — OTHER DESKTOP DASHBOARDS

## 14.1 Partner dashboard

| Page | Nested features |
|---|---|
| Overview | Requests, performance and upcoming work |
| Services | Listings, availability and pricing |
| Requests | Quotations and negotiations |
| Orders | Contracts, deliveries and completed work |
| Finances | Earnings, commissions and invoices |
| Support | Tickets and disputes |

Adapt partner priorities according to exhibition phase.

- Prepare — quotations and bookings.
- Live — deliveries, installations and assistance.
- Results — collections, returns, settlements and reports.

## 14.2 Visitor dashboard

| Page | Nested features |
|---|---|
| Explore | Exhibitors, categories and floor plan |
| My Event | Registration, QR code and event details |
| Meetings | Booking and appointments |
| Saved | Saved exhibitors and resources |

Visitors must have complete supported functionality on both phones and computers.

## 14.3 Salesperson dashboard

| Page | Nested features |
|---|---|
| Overview | Sales, targets and recent activity |
| New Sale | Customer creation and payment |
| Customers | Accounts and activation |
| Earnings | Commissions and payouts |
| Support | Assistance |

## 14.4 Customer Care dashboard

- Overview.
- Tickets.
- Users.
- Knowledge Base.
- Activity.

Use ticket status filters instead of individual pages.

Support automatic assignment, workload management, escalation and resolution history.

## 14.5 Super Admin dashboard

| Page | Nested features |
|---|---|
| Overview | Platform health and statistics |
| Exhibitions | Organizers, events and schedules |
| Accounts | Users and permissions |
| Licensing | Packages, pricing and access |
| Commerce | Marketplace and orders |
| Finances | Payments, refunds and commissions |
| Support | Agents, routing and escalations |
| Reports | Revenue, usage and performance |
| Settings | Integrations, administration and audit logs |

Keep operational dashboards continuously accessible where exhibition lifecycle restrictions do not apply.

---

# SECTION 15 — DIRECT SALES AND COMMISSIONS

## 15.1 On-site sale workflow

Salespeople must be able to sell KAPT directly to exhibitors during exhibitions.

The entire process should ideally take less than two minutes.

1. Select the active exhibition.
2. Enter the exhibitor's name.
3. Enter the stand number.
4. Enter an email address or phone number.
5. Check for existing access.
6. Select the package.
7. Confirm payment.
8. Generate or assign the license.
9. Activate the workspace.
10. Generate the stand QR code.
11. Share access.
12. Record the commission.

### Available packages during the exhibition

| Package | Price |
|---|---:|
| Live | $40 |
| Live + Results | $80 |

Prepare must be hidden.

## 15.2 Payment methods

Support configured payment methods including:

- Cash.
- M-Pesa.
- Visa.
- Mastercard.
- Bank transfer.
- PayPal.
- Other supported providers.

Use genuine payment confirmation and authorized cash reconciliation.

Prevent duplicate payment processing.

## 15.3 Commissions

Maintain the 10% salesperson commission.

| Sale | Commission | Revenue before expenses |
|---|---:|---:|
| $40 | $4 | $36 |
| $80 | $8 | $72 |
| $100 | $10 | $90 |

Support pending, confirmed, paid, reversed and refunded commissions.

Maintain separate accounting for service provider commissions and salesperson commissions.

---

# SECTION 16 — DESKTOP AND MOBILE SEPARATION

## 16.1 Official device strategy

The full KAPT management platform is desktop-first.

Phones should provide simplified companion experiences for dashboard owners.

Do not squeeze the complete desktop interface into a mobile-sized screen.

| Role | Desktop | Phone |
|---|---|---|
| Exhibitor | Full dashboard | Companion |
| Organizer | Full dashboard | Companion |
| Partner | Full dashboard | Companion |
| Super Admin | Full dashboard | Companion |
| Customer Care | Full dashboard | Companion |
| Salesperson | Full dashboard | Dedicated mobile sales |
| Visitor | Full experience | Full experience |

Large tablets may support the desktop workspace when sufficient space is available.

---

# SECTION 17 — KAPT MOBILE COMPANION

## 17.1 General requirements

Build a dedicated experience called **KAPT Companion**.

The primary objective is to create one beautiful mobile screen that communicates everything the user needs to know.

Requirements:

- One primary screen wherever possible.
- No administrative sidebar.
- No complicated navigation.
- No large tables.
- No unnecessary forms.
- No horizontal scrolling.
- Minimal vertical scrolling.
- Large touch targets.
- Lightweight loading.
- Card-based presentation.
- Consistent Liquid Glass styling.
- Bottom sheets for secondary information.
- Fullscreen overlays for essential actions.

## 17.2 Prepare Companion

Display:

- Personalized greeting.
- Exhibition countdown.
- Preparation progress.
- Pending approvals.
- Confirmed bookings.
- Outstanding tasks.
- Next meeting.

Use four to six carefully arranged cards.

Allow simple review actions.

Complex procurement and administration should direct the user to desktop.

## 17.3 Live Companion

The most important mobile experience.

### Recommended layout

**Top section**

- Greeting.
- Exhibition name.
- Live indicator.
- Exhibition day.

**Primary card**

- Total leads.
- Leads collected today.
- Small activity visualization.

**Supporting cards**

- Hot leads.
- Meetings.
- Stand visits.

**Next meeting card**

- Time.
- Attendee.
- Location.

**Primary actions**

- Display QR Code.
- Capture Lead.

**Recent activity**

- Latest leads and relevant updates.

Opening a lead or meeting should use a bottom sheet.

### QR code display

The fullscreen display should include:

- Large QR code.
- White background.
- Exhibitor name.
- Stand number.
- Short visitor instruction.
- Clear close control.

Keep the screen awake where supported and permitted.

## 17.4 Results Companion

Display:

- Total leads.
- Qualified leads.
- Completed meetings.
- Follow-ups outstanding.
- Download progress.
- Remaining access.

Include:

**Remind me on desktop**

Comprehensive reporting and archive generation remain on desktop.

## 17.5 Organizer Companion

| Prepare | Live | Results |
|---|---|---|
| Registered exhibitors | Live attendance | Total attendance |
| Activated licenses | Active stands | Participation |
| Pending activations | Check-ins | Engagement |
| Readiness | Incidents | Reports |
| Countdown | Support requests | Download progress |

## 17.6 Other companions

### Partner

- Active requests.
- Upcoming deliveries.
- Orders.
- Collection schedules.
- Earnings.

### Super Admin

- Active exhibitions.
- Active users.
- Revenue.
- Licenses sold.
- Critical alerts.
- Platform health.

### Customer Care

- Assigned tickets.
- Urgent tickets.
- Pending escalations.
- Recent responses.

Keep full administration on desktop.

---

# SECTION 18 — COMPANION DEVICE CONNECTION

## 18.1 Pairing workflow

Place the feature under:

**Profile → Connected Devices → Connect Phone**

1. User opens Connect Phone.
2. Desktop generates a temporary QR code.
3. User scans the QR code.
4. KAPT Companion opens.
5. Desktop displays the requesting device.
6. User approves the connection.
7. Companion receives a restricted session.
8. Mobile information synchronizes.

### Confirmation card

> **Connect your iPhone?**
>
> View exhibition activity and perform permitted companion actions.
>
> **Connect Device**

## 18.2 Device management

Allow users to:

- View connected phones.
- View last activity.
- Rename devices.
- Revoke individual sessions.
- Disconnect all phones.

The companion must continue working when the desktop browser is closed.

Connecting a phone must never consume another commercial license.

Keep account pairing codes, license activation codes and visitor-facing stand QR codes separate.

## 18.3 On-site activation exception

Customers purchasing KAPT on-site must be able to activate their license directly on mobile.

They should immediately enter the Companion experience and begin collecting leads.

The full desktop workspace can be accessed later through their normal account.

---

# SECTION 19 — RESULTS, DOWNLOADS AND WORKSPACE CLOSURE

## 19.1 Guided completion experience

After exhibition closure, display a personalized performance summary.

Example:

> **What an exhibition, Bennie!**
>
> 284 leads · 42 opportunities · 16 meetings
>
> Your results are ready.
>
> **Explore Results**

Use real data.

## 19.2 Download progress

Create a prominent visual progress card.

> **Your exhibition records**
>
> **70% secured**
>
> 7 of 10 files completed
>
> **Download Everything**

Use a progress ring or progress bar.

Provide a personalized checklist underneath.

| Download | Format |
|---|---|
| Complete leads database | Excel / CSV |
| Qualified leads | Excel / CSV |
| High-priority leads | Excel / CSV |
| Follow-ups | Excel / CSV |
| Meeting history | PDF / Excel |
| Performance report | PDF |
| Team performance | PDF / Excel |
| ROI report | PDF |
| Financial statement | PDF / Excel |
| Invoices | ZIP |
| Contracts | ZIP |
| Stand documents | ZIP |
| Complete archive | ZIP |

Only display relevant and available documents.

## 19.3 Download Everything

Generate an organized archive.

```text
KAPT_Exhibition_Archive/
    01_Leads/
    02_Meetings/
    03_Reports/
    04_Finances/
    05_Invoices/
    06_Contracts/
    07_Stand_Documents/
```

Use background processing for large exports.

Support progress, retries, secure download delivery and confirmation.

If information changes after downloading, indicate that an updated version is available.

## 19.4 Live-only customers

Allow Live-only customers to retrieve their basic captured contacts during their authorized access period.

Reserve advanced analytics, extended access, comprehensive reports and combined archives for Results customers.

## 19.5 Closure reminders

| Remaining access | Notification |
|---|---|
| Exhibition closure | Results welcome |
| 14 days | Review records |
| 7 days | Outstanding downloads |
| 3 days | Upcoming closure |
| 24 hours | Final reminder |
| Expiry | Workspace closed |

Suppress unnecessary reminders when downloads have already been completed.

## 19.6 Completion screen

> **You're all caught up, Bennie!**
>
> Your exhibition records have been downloaded.
>
> Your workspace will close on 30 April.
>
> **Close Workspace**
>
> Keep exploring

Use the actual closing date.

Do not automatically terminate paid access when downloads are completed.

## 19.7 Closed workspace

> **Until your next exhibition, Bennie.**
>
> Thank you for exhibiting with KAPT.
>
> **Join Another Exhibition**
>
> **Activate a License**

The user account remains available.

Workspace closure, historical archiving and permanent data deletion must be managed independently.

---

# SECTION 20 — PERSONALIZATION AND MICROINTERACTIONS

## 20.1 Intelligent greetings

Use personal, contextual greetings.

Examples:

| Situation | Greeting |
|---|---|
| Morning | Good morning, Bennie. |
| Afternoon | Good afternoon, Bennie. |
| Returning user | Welcome back, Bennie. |
| Prepare | 18 days until your exhibition. |
| Live | You're live, Bennie! |
| Results | Let's explore your results. |
| Completed | Until your next exhibition. |

Keep greetings short.

Avoid repetitive paragraphs and excessive emojis.

## 20.2 Forms

Forms should have distinct states.

### Empty

- Clear field label.
- Subtle placeholder.
- Glass input surface.

### Completed

- Clean information presentation.
- Distinct completed appearance.
- Pencil icon where editable.

### Editing

- Visible focus.
- Save and cancel actions.
- Immediate validation.
- Unsaved changes protection.

## 20.3 Microinteractions

Add subtle animations when:

- Selecting a card.
- Opening a drawer.
- Adding an item to the cart.
- Capturing a lead.
- Confirming payment.
- Activating a license.
- Completing a task.
- Downloading documents.
- Switching exhibitions.
- Changing exhibition phases.
- Opening developer mode.

Animations must be smooth, short and responsive.

Respect reduced-motion preferences.

Preserve the existing slide-to-open and welcome experience, while ensuring it does not unnecessarily delay returning users.

---

# SECTION 21 — TECHNICAL ARCHITECTURE

## 21.1 Shared dashboard architecture

Build one configurable framework.

```mermaid
flowchart TD
    A["KAPT Application"] --> B["Authentication"]
    B --> C["Role and exhibition"]
    C --> D["Lifecycle engine"]
    D --> E["License validation"]
    E --> F["Permission engine"]
    F --> G["Device experience"]
    G --> H["Desktop"]
    G --> I["Companion"]
    G --> J["Visitor"]
    G --> K["Mobile sales"]
```

Reuse components and business services across the different experiences.

Avoid duplicating the entire platform for each role or exhibition phase.

## 21.2 Centralized configuration

Create centralized definitions for:

- Roles.
- Modules.
- Packages.
- Prices.
- Access durations.
- Navigation items.
- Permissions.
- Dashboard cards.
- Quick actions.
- Onboarding.
- Notifications.
- Device capabilities.
- Exhibition phases.

## 21.3 Database architecture

Review and adapt the existing database to support:

| Entity | Responsibility |
|---|---|
| Users | Account identity |
| Exhibitions | Exhibition information |
| Memberships | User participation |
| Modules | Available services |
| Packages | Pricing combinations |
| Licenses | Commercial access |
| Entitlements | Feature permissions |
| Assignments | License distribution |
| Invitations | Account activation |
| Transactions | Payments and refunds |
| Commissions | Salesperson earnings |
| Devices | Connected companions |
| Sessions | Authorized access |
| Export jobs | File generation |
| Download records | Completion history |
| Notifications | Contextual communication |
| Audit logs | Operational history |
| Workspace status | Active and archived states |

Preserve price snapshots on completed transactions.

Use safe migrations and maintain compatibility with existing valid accounts.

---

# SECTION 22 — MULTIPLE EXHIBITIONS

A single customer may participate in multiple exhibitions simultaneously.

For example:

| Exhibition | Status |
|---|---|
| Exhibition A | Prepare |
| Exhibition B | Live |
| Exhibition C | Results |

Create a beautiful exhibition switcher using compact selectable cards.

Each card should display:

- Exhibition name.
- Date.
- Venue.
- Current phase.
- Relevant status indicator.

Switching exhibitions should update the entire workspace, including:

- Navigation.
- Licenses.
- Permissions.
- Dashboard cards.
- Lead records.
- Meetings.
- Finances.
- Reports.
- Documents.
- Notifications.
- Companion information.

Never mix information between exhibitions.

---

# SECTION 23 — PERFORMANCE OPTIMIZATION

The platform must become measurably lighter and faster.

## 23.1 Conditional loading

Load only the features required for the current role, device and exhibition phase.

A Live exhibitor should not load Marketplace catalogs, accommodation listings or unnecessary reporting libraries.

A mobile companion should not download the full desktop application.

## 23.2 Lazy loading

Lazy-load:

- Advanced charts.
- Maps.
- Reports.
- Export libraries.
- Large forms.
- Product details.
- Document viewers.
- Inactive modules.

## 23.3 API improvements

- Eliminate duplicate requests.
- Implement pagination.
- Cache appropriate information.
- Use server-side filtering.
- Cancel outdated requests.
- Stop unnecessary polling.
- Stop inactive subscriptions.
- Avoid fetching unauthorized information.
- Process large exports in the background.

## 23.4 Liquid Glass performance

- Reduce overlapping blur layers.
- Reuse shared glass surfaces.
- Avoid unnecessary backdrop filters.
- Optimize expensive animations.
- Minimize component rerenders.
- Prefer transform and opacity animations.

## 23.5 Performance targets

Measure performance before and after restructuring.

| Metric | Target |
|---|---|
| Navigation response | Under 200ms where cached |
| Initial meaningful content | Within 2.5 seconds on representative connections |
| Interaction responsiveness | 200ms or better where practical |
| Animation smoothness | Approximately 60fps on supported devices |
| Layout shift | Minimal |
| Mobile Companion bundle | Significantly smaller than desktop |
| Duplicate API requests | Eliminated where unnecessary |

Document actual measurements in the testing report.

---

# SECTION 24 — MANDATORY TESTING

Before considering implementation complete, verify the following scenarios.

| Test | Expected result |
|---|---|
| Open developer mode | One-click access |
| Switch developer role | Correct dashboard appears |
| Switch Prepare to Live | Navigation and cards update |
| Switch Live to Results | Reporting experience appears |
| Preview Companion | Single-screen mobile experience |
| Exit developer mode | Original session restored |
| Simulate payment | No genuine transaction |
| Purchase one module | $40 |
| Purchase two modules | $80 |
| Purchase three together | $100 |
| Purchase during exhibition | Prepare unavailable |
| Generate 300 authorized keys | 300 unique keys |
| Exceed license inventory | Generation rejected |
| Redeem license | Correct workspace activated |
| Redeem key twice | Unauthorized reuse prevented |
| Activate on mobile | Companion opens |
| Connect companion | Device synchronizes |
| Disconnect companion | Access revoked |
| Visitor opens phone | Complete visitor experience |
| Salesperson opens phone | Mobile sales interface |
| Sale worth $100 | $10 commission |
| Sale worth $40 | $4 commission |
| Exhibition opens | Appropriate Live transition |
| Exhibition ends | Appropriate Results transition |
| Live-only customer | Basic lead retrieval available |
| Download everything | Complete authorized archive |
| Finish downloads early | Paid access remains valid |
| Results expires | Workspace closes |
| Switch exhibitions | Data remains isolated |
| Unauthorized route | Backend rejects access |
| Missing information | Meaningful empty state |
| Slow network | Appropriate loading feedback |
| Failed export | Retry available |
| Existing customer migration | Existing valid access preserved |

Test across desktop browsers, common laptop screen sizes, iPhone Safari, Android Chrome and supported tablets.

Capture visual evidence for important screens and record the results.

---

# SECTION 25 — FINAL IMPLEMENTATION DIRECTIVE

**Begin implementation immediately after completing the initial audit and creating the tracker.**

Use the tracker as the permanent development plan.

Implement each task individually, test it, verify it, document it and proceed to the next task.

Prioritize the developer mode early so that I can inspect each role, module, dashboard, license configuration and device experience throughout development using a single control panel.

Throughout implementation, continuously evaluate whether:

- A page is genuinely necessary.
- Two related pages can be combined.
- A paragraph can become a visual card.
- A complicated interaction can be simplified.
- A feature belongs in the current exhibition phase.
- A phone genuinely needs access to that feature.
- An API request is necessary.
- A component can be reused.
- The interface feels visually balanced.
- The platform remains fast and responsive.

Do not introduce unnecessary features, complexity or repetitive information.

Do not consider a feature complete because it looks finished. Verify that the underlying functionality works.

At the end of implementation, provide:

1. Completed development tracker.
2. Summary of implemented changes.
3. Updated page and navigation mapping.
4. Updated database documentation.
5. Licensing and pricing verification.
6. Developer mode usage instructions.
7. Desktop and mobile screenshots.
8. Performance comparison.
9. Automated and manual testing results.
10. Outstanding issues and genuine limitations.
11. Final release readiness assessment.

---

# THE KAPT PRODUCT PHILOSOPHY

KAPT should be powerful enough to manage an entire international exhibition while remaining simple enough for a first-time exhibitor to understand within minutes.

The desktop experience should feel like a beautifully designed professional workspace.

The mobile companion should feel like carrying the most important parts of that workspace in your pocket.

The dashboard should communicate through beautiful cards, meaningful numbers, intelligent actions and carefully selected information.

**Before the exhibition, help users prepare.**

**During the exhibition, help users connect.**

**After the exhibition, help users understand their results.**

And when their exhibition is complete, gracefully close the workspace until their next opportunity.

**More capability. Fewer pages. Less text. Better visuals. Faster interactions. One intelligent exhibition platform.**
## Baseline architecture · 5e9578e

Vite loads src/main.tsx, Launch and tenant identity. App.tsx owns dashboard hashes, unsaved navigation, role checks and inbox routing. Stand and onboarding have separate entries. LocalCare uses emulator auth and QuickLogin, which currently navigates away. Compare frames have separate staff auth names. Keep those paths reachable.

Database boundary: firebase/app.ts selects the named Firestore database. Auth context, verified identities, admins and staffSessions constrain roles. firestore.rules validates complete documents and restricts workspace ownership. Workspace children include leads, appointments, expenses, tasks, documents and teamMembers. Exhibitions, invitations, licenceBatches and engagementStats span organisations. Do not expose private CRM rows to organisers. Marketplace service separates rentalOrders, standBriefs, quotations and serviceQuoteRequests. Visitor Stand consumes ws QR links and visitorMeeting. legalService and onboardingDrafts gate setup.

care/index.mjs exposes staffAccess, organiserSetup, exhibitorSetup, partnerSetup, visitorMeeting, directSales and customerCare plus staff mail, visitor triggers, expiry, care clock and inbound handlers. Scheduled jobs need separate testing. care/sales.mjs defaults to $50 and 10%. No provider settlement verified. phase5Service.ts still uses five reporting days. Do not reinterpret historical deals. New entitlements need an immutable purchased price, time zone, official opening/closing instants, server-sourced now, versioned access bounds and audited overrides before enforcing closure. Keep device grants, QR visits and redemption separate.

DS2 and classic share navigation actions. dashboard.css, Launch, Radix popovers and motion transitions require desktop, tablet, reduced motion and small viewport checks. The existing full dashboard is too heavy for a standalone phone entry. New preview controls must be dev-only and independent of production auth.

## Local developer access

The workstation owner opts into the local Vite plugin by placing the OS username in ignored .env.kapt-workstation. Remove it and reload to disable. Only use on a private workstation. This checks the server account, not individual people using its browser. No hosted account access is granted. Tracker and simulator are development tools, never authorisation for paid operations.

## Updated implementation direction

Use only existing Design System 2 components and motion. This takes precedence over the original styling proposals.

## Using Dev locally

On localhost:3000 select Dev. Simulation shows synthetic data. Choose a role, phase, date, exhibition, device and license. Select a metric to expand its sample breakdown. Reset restores the default exhibitor example. Current dashboard opens the existing emulator app in an embedded frame with its own real emulator records. Its workflows can edit emulator data. Close with Escape or X. Tracker reads the repository plan. No simulated selection modifies a commercial agreement. Device sizes are CSS previews only.
