# KAPT · Corbel review

Compared the current app to the Corbel preview at /design-system/corbel. Urbanist, the warm canvas, dark floating dock, blue accent and Pulse charts are largely consistent. The main differences are in how screens group content, especially on phones and when lists are empty.

## What changed

The supplied glass switch now controls public booking, stand QR check-in, directory publication, single-key shortcuts and rendering all rows on a table page. It uses KAPT blue, supports drag, click and Space, and respects reduced motion. Checkboxes still record consent, select rows and choose quote options. The page inventory below records the original findings. See the Priority 1 and 2 implementation trackers below for completed work.

## Shared fixes in priority order

1. Give empty lists one surface, a clear explanation and one relevant action. Remove the second grey panel and avoid drawing empty charts.
2. Keep search and the primary action visible on narrow screens. Put secondary filters, display options and exports in labelled menus. Keep selected filters visible and easy to clear.
3. Use one form width and align the action row with the fields. Give fields, segmented controls and nested panels the same shape as the Corbel examples.
4. Use one page title on mobile. Keep the first navigation shortcuts stable and give errors space below the header. A missing legal record triggered a notice over the title in the test fixture.

## Super Admin

| Page | Remaining difference and recommended change |
|---|---|
| Overview | The empty monthly chart reserves a full plot and repeats zero totals. Collapse the plot to a short message until dated activity exists. |
| Exhibitions | On phones the partnership, status, density, columns and export controls push results down. Consolidate the toolbar first. |
| Accounts | The empty verification queue has a second panel inside the card. Use a single surface. |
| Marketplace | Stacked empty sections look identical. Give each a distinct heading and a relevant action. |
| Licences | The ledger export floats above an empty area. Align it with the ledger heading. |
| Exclusives | Logistics and inventory tabs use a different shape from the pill navigation. Unify the selected state. |
| Commissions | The fee rate is easy to miss beside the title. Pair the rate with the amount. |
| Emails | The empty delivery log repeats the card background. Use the compact list treatment. |
| Support | Status and priority controls dominate the empty queue. Keep active filters visible and condense the rest. |
| Launch | Reconciliation actions are tightly packed. Align actions in one column and let long descriptions wrap. |
| Audit | The empty log has an extra inset panel. Keep filters and the message on the same surface. |

## Organiser

| Page | Remaining difference and recommended change |
|---|---|
| Overview | The funnel repeats the selected stage below the plot. Keep the explanation and accessible data table, show the value once visually. |
| Exhibitions | The large filter strip outweighs a short event list. Move filters into the list header. |
| Invitations | Individual and CSV modes leave unused space beside the form. Constrain the card and align Send with the fields. |
| Licences | The empty state repeats the purchase action. Keep one primary button. |
| Analytics | The action strip and two empty panels occupy most of the screen before engagement starts. Use a single explanation. |
| Branding | The embedded preview uses older navigation and panel shapes. Match the actual workspace while retaining the organiser's chosen colours. |
| Announcements | The compose button is separated from the empty list. Put it beside the list title. |

## Exhibitor

| Page | Remaining difference and recommended change |
|---|---|
| Overview | Quick actions repeat destinations already on tiles. Keep shortcuts for distinct tasks. |
| Checklist | Notes and empty tasks leave uneven columns. Let the notes panel fit its content. |
| Budget | Zero expenditure repeats beside the dark summary. Use a compact explanation before the first expense. |
| Team | The invite action repeats in the empty panel. Keep one clear entry point. |
| Documents | The add action and inset empty panel repeat the header. Use a single upload surface. |
| Exclusives | Chips, category and sorting wrap into several rows on phones. Keep the category rail horizontal and combine secondary filters. |
| Stand builders | Four summaries compete with the empty project panel. Prioritise the next brief or quotation action. |
| Connect | The unavailable state leaves a large gap. Keep retry close to the explanation. Group the two new switches with the availability fields. |
| Leads | Filter pills have inconsistent corners and wrap densely. Use the shared toolbar. |
| Reports | Six equally weighted metrics, nested downloads and exports compete. Group exports and emphasise the primary result. |

## Partner

| Page | Remaining difference and recommended change |
|---|---|
| Overview | The sparse activity panel sits beside a much heavier dark chart. Reduce both when activity is empty. |
| Stand briefs | The empty card is unusually tall. Explain when briefs appear in a compact panel. |
| Stand quotations | The verification label competes with the title. Move it to account context and link to eligible briefs. |
| Service quote requests | Distinguish incoming enquiries from stand quotations with a service-specific explanation and directory link. |
| Projects | The generic empty card does not show how work reaches this page. Explain the accepted quotation step. |
| Commissions | The blank ledger looks like the other empty queues. Explain when fees appear. |
| Profile | Fields occupy half a wide surface. Constrain the form or pair related fields and align Save. |

## Onboarding, visitor and public screens

| Screen | Remaining difference and recommended change |
|---|---|
| Role selection | Three roles form an uneven two-plus-one grid. Give the roles equal space and keep the visitor path visually separate. |
| Organisation and contact details | Field guidance, validation summary and consent have different panel treatments. Align the field edges and use one error pattern across roles. |
| Review and legal acceptance | Use a consistent summary panel and pill document selector. Keep explicit agreement and both document links visible. |
| Public discovery | The introductory panel and filter area take up most of the first view with few events. Bring results closer to search. |
| Exhibition detail and stand directory | Align the date, stand cards and actions with the discovery cards. Reduce nested containers. |
| Booking, review and pass | The form mixes 40px fields, bordered summaries and separate consent boxes. Use one control height and group pass details together. |
| Stand QR check-in | Reuse the booking contact fields and consent spacing. Preserve the separate permission. |
| Invitation activation | Simplify the bordered access summary and align the acceptance action with the consent text. |

## Evidence and limits

The local browser fixture rendered all 35 dashboard destinations plus role selection and discovery at 1440 and 390 CSS pixels. No main region overflowed horizontally in those 74 captures. These are first views with sample records. Some media requests were blocked, so missing images were excluded from findings. The Connect overview fixture showed an error state. A separate populated fixture exercised availability and meetings. Browser tests also covered onboarding validation, discovery and opening an exhibition. Review, legal, visitor booking, pass, QR and activation details include source inspection and still need a full visual pass with valid records. No production actions were submitted.

## Priority 1 implementation tracker

| Area | Before | After | Status |
|---|---|---|---|
| All roles · empty lists | Large centered dashed grey panel | Single inline message, 20px icon and wrapping action | Implemented |
| Shared tables | Tall centered no-match row | Compact row with Clear filters beside the message | Implemented |
| All roles · breakdowns | Empty line above zero totals | Skip the plot when all shares are zero, retain amounts and data table | Implemented |
| Super Admin · Overview | Empty period stretches into unused plot space | Message follows period selector directly | Implemented |
| Partner · Overview | Empty activity and brief panels stretch to adjacent cards | Fit empty activity and brief cards to content | Implemented |
| Organiser · first exhibition | Tall centered card | Inline introduction with New exhibition action | Implemented |
| Organiser · Overview | Inset invitation message and empty graph | Inline guidance and only render invitation chart with records | Implemented |
| Organiser · Analytics | Separate action and empty cards | One card with privacy note, exports and compact guidance | Implemented |
| Organiser · Licences and Announcements | Descriptions repeat headings | Direct guidance under each title | Implemented |
| Exhibitor · Overview | Large centered checklist placeholder | Inline message with starter checklist action | Implemented |
| Exhibitor · Team | Two identical create buttons | Keep the header action and compact guidance | Implemented |
| Exhibitor · Documents | Two identical create buttons | Keep the header action and compact guidance | Implemented |
| Exhibitor · Stand builders | Three extra inset surfaces | Inline brief, award and directory guidance | Implemented |
| Exhibitor · Connect | Tall centered appointment notice | Shared inline calendar message | Implemented |
| Partner · Overview alignment | Short activity card leaves a gap above briefs | Stack briefs under activity and builds under revenue independently | Implemented |

### Priority 1 verification

[Compare the 27 selected screens on localhost](http://localhost:3000/build/empty-review/index.html) using the Desktop and Phone buttons. These local captures use sample data and are kept in the ignored build directory. Unavailable media and the legal notice reflect the fixture. The screenshots do not exercise every conditional state.

Checked all 35 destinations before and after at 1440 and 390 CSS pixels. No horizontal overflow in the main content. Measured shared desktop placeholders went from 133–230 px to 39–84 px. All 108 gallery images loaded. TypeScript, production build, UI standards, browser standards, tables, mobile checklist, mobile Connect, shared flows and partner export scope passed.

## Priority 2 implementation tracker

| Area | Before | After | Status |
|---|---|---|---|
| Shared toolbar | All controls wrap on narrow screens | Card-width disclosure with active labels, counts and Escape to close | Implemented |
| Shared status counts | Summary buttons wrap across rows | One horizontally scrollable, keyboard-accessible row | Implemented |
| Super Admin · Exhibitions, Accounts, Licences and Audit | Facets, view controls and exports crowd search | Keep search visible and group options under Filters & tools in constrained cards | Implemented |
| Partner, Organiser and Marketplace · quotes, commissions, invitations and invoices | Presets, status and sort take multiple rows | Search first, collapsible options, active status and sort labels, one reset | Implemented |
| Super Admin · Support | Two selects competing with the ticket heading | One filter control with selected priority and status in compact layouts | Implemented |
| Organiser · Exhibitions | Large nested strip with two filters | Single count and filter line with reset | Implemented |
| Exhibitor · Leads | Rating, source, sort, export and import occupy multiple rows | Search and create stay accessible with secondary tools grouped | Implemented |
| Exhibitor · Exclusives | Wrapped category chips and two visible selects | Scrollable category rail with compact category and sort controls | Implemented |
| Exhibitor · Connect | Date, period and appointment status compete with search | Keep result count and search visible above date and status options | Implemented |
| Visitor · Public discovery | Country, industry, month and sort stack above results | Keep search and count visible with collapsible filters and sort | Implemented |
| Super Admin and Leads · wide screens | Dense action strips still wrapped at desktop widths | Keep advanced tools behind the same disclosure at every width | Implemented |

### Priority 2 verification

[Compare nine toolbars on localhost](http://localhost:3000/build/toolbar-review/index.html). Select Phone or Desktop. All 36 local gallery images loaded. The comparison uses sample records. Blocked images and the test legal notice are fixture limitations. Connect uses a populated appointment fixture with the earlier toolbar restored for the before image.

The 35 dashboard destinations and visitor discovery were checked at 390 and 1440 CSS pixels. No main content overflow was detected in the captured states. The production build, TypeScript, UI standards, browser checks, shared flows, data table, Connect and partner export tests passed. Added regression coverage for mobile filter visibility, Escape, focus return, reset and desktop table tools.

## Card opacity

Replaced translucent card and tile backgrounds with solid Corbel surface and panel colours. Kept the dotted page background, navigation and dark cards.

## Primary actions

Applied Corbel blue (#2455EE) to primary actions across dashboards, including package customization and report downloads. Kept secondary and destructive variants distinct.

## Dashboard navigation and exhibitor overview

- Restored six stable quick links per role, with horizontal scrolling on smaller screens. Leads now comes second for exhibitors.
- Replaced repeated overview tiles and the rotating insight panel with lead totals, estimated pipeline, three priority contacts and direct access to capture or review leads. Kept preparation, stand activity and Exclusives below.
- [Compare the four dashboards](http://localhost:3000/build/lead-review/index.html). Verified all 35 destinations at 320, 390, 820 and 1440 px. Tested opening a priority contact and adding a lead on phone and desktop with sample data.
