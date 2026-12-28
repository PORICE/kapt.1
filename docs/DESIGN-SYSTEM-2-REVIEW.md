# KAPT · Design System 2 review tracker

**All 133 decisions approved by the owner.** Follow the [implementation plan and individual rollout checklist](DESIGN-SYSTEM-2-ROLLOUT.md). The [Review](http://localhost:3000/design-system-2#review) counter and notes remain personal to each browser. The gallery is still a preview.

| Section | Implementation | Review scope |
|---|---|---|
| [Exclusives](http://localhost:3000/design-system-2#exclusives) | Built in preview | Cards, shelves, saved listings, galleries, package extras, rental details, service and experience profiles, preview bag |
| [Kanban board](http://localhost:3000/design-system-2#leads) | Built in preview | Columns, cards, drag between ratings, filters and lead capture |
| [Lead dialog](http://localhost:3000/design-system-2#leads) | Built in preview | Contact, rating, priority, owner, estimate, follow-up and notes |
| [Foundations](http://localhost:3000/design-system-2#foundations) | Built in preview | Solid work cards, Night palette, Blue action, Charcoal action, Data typography, Status colours |
| [Forms](http://localhost:3000/design-system-2#forms) | Built in preview | Contact fields, Company lookup, Hall selector, Event date, Currency entry, Invitation type, Reminder checkbox, File picker, Invitation notes, Inline validation, Draft recovery, Review step |
| [Tables](http://localhost:3000/design-system-2#tables) | Built in preview | Invitation records, Record search, Status filtering, Sortable headers, Column visibility, Page selection, Bulk export, Record detail, Pagination, No matching records |
| [Feedback](http://localhost:3000/design-system-2#feedback) | Built in preview | Loading placeholder, First use, Offline view, Partial failure, Error recovery, Access denied, Unsaved changes, Success toast, Remove confirmation, Undo removal |

## Verification

- Exclusives cards and product pages share the Motion liquid heart. Save a card, open its page, then unsave it and check the Saved filter. Reduced motion skips the wave and droplets.

- Exclusives adds 10 individual decisions, bringing the preview to 133. Confirmed 23 cards, package gallery navigation, $874 + $520 = $1,394, and a sample service enquiry added to the preview bag.

- Shared the Forms tint and placeholder treatment across lead editing, assignment, search, visitor details, support, review notes and motion examples. Search wrappers carry the tint once.

- Forms fields use a soft 5% charcoal tint without a resting outline. Keyboard focus and validation remain visible.

- Leads adds 12 decisions for a total of 123. Verified Cold to Warm dragging, inline dates on all six cards, switching ratings and updating totals, and filtering the sales team with keyboard selection.

- Aligned the calendar and follow-up date in a single row opposite the amount. Added Escape and lost-window drag recovery.

- Assigned to now offers a searchable sample sales team, keyboard selection and Unassigned.

- Kanban drag tilt uses the Motion sample spring and speed curve. Reduced motion removes rotation. Opening a card still lets you change its rating without dragging.

- Forms step 02 now uses a borderless yellow pill.

- Foundations invoice card spacing revised with 24px insets, a 4px amount-to-reference gap and a separated footer.

- Tables revised to share Directory's summary, filter pills, portraits and yellow row selection.

- Forms revised with pill inputs, optional fields tucked away and a graphite invitation summary.

- Foundations revised with an Urbanist specimen, capsule swatches, invoice typography and live colour switches.

TypeScript, production build and UI standards passed. The build warned about large chunks.
Local preview showed 111 choices including 38 additions. Checked first-error focus, draft restore, fee formatting, selection across pages, removal and undo, and retry. Rechecked revised layouts on desktop and for page overflow at 768 px. No user votes changed. File export and persistence of new votes were not exercised.
