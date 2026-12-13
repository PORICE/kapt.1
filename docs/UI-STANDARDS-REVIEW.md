# KAPT interface checks

[Handbook](UI-HANDBOOK.md) · [Local preview](http://localhost:3000/)

| Area | Before | Current behaviour and local check |
|---|---|---|
| Layout | Mixed spacing and fractional gaps | Compare the calendar and each Overview at phone and desktop widths. Layout gaps use 8, 16 and 24px. Compact controls and icon offsets use the full six-step scale. |
| Navigation | Secondary account tools always visible | Open your avatar, then More for the design reference and demo settings. Dashboard destinations stay directly accessible. |
| Frequent actions | Menus animated on entry | Press Ctrl or Cmd + K, then Escape. Open the exhibition picker. Both should respond immediately. |
| Dialogs | Faint backdrop | Open Help & Support. The page dims and blurs. Use Escape to return. |
| Calendar | Abrupt change to a detail page | In list view choose Exhibition details. Supporting browsers carry the same card into the detail view. Enable reduced motion for an immediate switch. |
| Confirmation | A failed copy could appear successful | Use Exhibitor → Connect → Copy link. Allow or block clipboard access and check for confirmation or an error. Partner profile saves also use the checkmark and one pulse. |
| Contact details | Surrounding whitespace was trimmed | In a sample booking review a name with repeated spaces and an international number starting with 00. Local prefixes and extensions are preserved. Manual leads use the same cleanup. |
| Checklist | Completion waited for network writes | Toggle a sample task. Completion updates immediately. Task and readiness save together. A rejected save restores the prior state. |
| Touch | Hard stop in long lists | On a touch device pull past a scrollable command list boundary and release. Reduced motion disables the effect. |

## Repeatable checks

- Build first. Run `node tests/ui-standards.mjs` for spacing utilities, durations and input formatting.
- Run `node tests/ui-standards-browser.mjs` for the calendar and organiser controls, then `node tests/shadcn-smoke.mjs` for dashboard widths and rendered flex/grid gaps.
- Run `node tests/ui-smoke.mjs`, `node tests/phase9-smoke.mjs` and `node tests/phase9-services.mjs` for the public calendar, quotes, workspace actions and simulated writes.

These checks use sample records. They do not certify every nested margin, all hit areas, response times on slow devices, screen-reader announcements or physical touch behaviour.

## Exhibitor overview

[Open the overview](http://localhost:3000/#exhibitor/overview). The title now leads directly into readiness. The header controls, Next actions and Exhibitor footer have been removed. Use workspace search to switch exhibitions or join another one.

The ROI widget shows estimated pipeline and captured leads. Open ROI report goes to Reports. Use each widget arrow to open its related page. The insight arrow changes destination with the slide. The checklist button and quick actions still go directly to their tools.

## Exclusives

The separate rental catalogue and service directory now share [Exclusives](http://localhost:3000/#exhibitor/exclusives). The former Services link also opens this storefront.

- Search by provider, destination or item. Filter by Exhibition hostesses, Hotels, Transport, Experiences or a rental category.
- Open a listing. Rent adds equipment to the event cart. Hire and Enquire start a quote request. Check My requests & orders for quotes and delivery status.
- Exhibitor demo fills missing categories with illustrated samples. Sample requests stay in memory and disappear when leaving Exclusives. Published listings use the provider quote workflow.
- Run `node tests/exclusives-smoke.mjs` for mobile and desktop profiles, cart changes and checkout confirmation. Run `node tests/ui-smoke.mjs` for the exhibitor and provider quote flow. Both use isolated data.

Exclusives now groups cards into horizontal rows. Swipe, use the arrows or focus a row and use Left and Right. View all opens the complete category. Rental packages have a separate row and full listing page. Verify with `node tests/exclusives-smoke.mjs`.

Rental packages appear first. Click any package to customize quantities, add equipment or reset to the original bundle. The standard discount applies only to the unchanged bundle. Review the deposit before applying. Edit package reopens the selection in the cart. In Exhibitor demo, an empty inventory uses the sample catalogue and preview checkout makes no order.

### Exclusives photos and quote requests

- Open [Freight & storage](http://localhost:3000/#exhibitor/exclusives/service/sample-logistics) in Exhibitor demo. Switch between four illustrative photos, choose Enquire and tick one or more services. Check the selection in My requests & orders. Notes are optional.
- Open Essential package. The full page shows photos for included and recommended items. Change a quantity, add to cart and select Edit package to verify the saved selection.
