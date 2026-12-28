# Design System 2 implementation plan

Status: approved review decisions exported. No app code changed yet.

Source of approved decisions:
- `docs/design-system-2-review-export.json`
- 123 approved items
- Browser review key: `kapt.design-system-2.review.v1`

Scope of approved decisions:
- Foundations
- Forms
- Tables
- Feedback
- Leads
- Motion
- Overview
- Navigation
- Directory
- Schedule
- Insights

## Goal

Apply the approved Design System 2 visual language across the app. Keep existing KAPT values as defaults and fallbacks until each token is migrated and checked.

## Rules for implementation

1. Change one layer at a time.
2. Keep the live app usable after each phase.
3. Keep sidebar destinations directly accessible.
4. Run `npm.cmd run lint`, `node tests/ui-standards.mjs`, and `npm.cmd run build` after each phase.
5. Measure main interactions in the browser after each phase.
6. Do not remove old styles until the new styles are checked.

## Phase 1: Foundations and tokens

Tasks:
- Add Design System 2 color tokens.
- Add typography tokens and samples.
- Add spacing, radius, shadow, border, and focus tokens.
- Add icon size and stroke rules.
- Add button, navigation, and brand treatment tokens.
- Keep KAPT values as fallback values.

Likely files:
- `src/index.css`
- `src/design-system/tokens.ts` or a new token file
- `src/design-system/components/Primitives.tsx`

Checks:
- Token names are consistent.
- Focus outline remains visible.
- Reduced motion still works.

## Phase 2: Surfaces and layout

Tasks:
- Apply solid work cards.
- Apply the Night palette where needed.
- Apply card radius, spacing, and shadow rules.
- Apply the brand treatment.
- Apply the navigation capsule style.

Likely files:
- `src/design-system/components/Primitives.tsx`
- `src/design-system/Glass.tsx`
- `src/design-system/glass.css`
- `src/App.tsx`

Checks:
- Cards stay legible over gradients.
- Sidebar and top navigation remain usable.
- No layout overflow at 768 px.

## Phase 3: Forms

Tasks:
- Migrate text fields, labels, hints, and validation.
- Migrate company lookup, selectors, date, currency, radio, checkbox, file picker, and notes.
- Migrate draft recovery and review step styles.
- Apply the approved soft tint and placeholder treatment.

Likely files:
- `src/components/ui/input.tsx`
- `src/components/ui/select.tsx`
- `src/components/ui/checkbox.tsx`
- `src/components/ui/textarea.tsx`
- Form components in `src/components`

Checks:
- Keyboard focus stays visible.
- Validation errors are clear.
- Draft recovery still works.

## Phase 4: Tables

Tasks:
- Migrate table rows, headers, filters, search, and pagination.
- Migrate row selection, bulk actions, column visibility, and detail expansion.
- Migrate empty states.

Likely files:
- `src/design-system/components/AdminDataTable.tsx`
- Table components in `src/components`

Checks:
- Sorting and filtering still work.
- Selection clears when filters change.
- No performance regression.

## Phase 5: Feedback states

Tasks:
- Migrate loading, empty, offline, partial failure, error, access denied, unsaved changes, toast, remove confirmation, and undo styles.

Likely files:
- `src/design-system/components/Feedback.tsx`
- `src/components/LoadFailure.tsx`
- Toast and dialog components

Checks:
- Retry and recovery actions still work.
- Undo restores the correct item.

## Phase 6: Leads and kanban

Tasks:
- Add the lead dialog.
- Add lead rating, priority, value, owner, and follow-up controls.
- Add kanban columns, cards, drag, filters, and lead capture.
- Apply the approved card and motion details.

Likely files:
- New lead components under `src/components`
- `src/components/ExclusivesCatalogPanel.tsx` or a new leads module

Checks:
- Drag works with mouse and keyboard.
- Board totals update correctly.
- Reduced motion removes tilt.

## Phase 7: Motion

Tasks:
- Add approved motion samples.
- Add toggle squash, hold to delete, gliding tab, menu reveal, skeleton handoff, button progress, search unroll, drag tilt, elastic pull, and liquid heart.
- Respect reduced motion.

Likely files:
- `src/components/motion/*`
- `src/components/ui/*`

Checks:
- Motion does not block interaction.
- Reduced motion disables animation.

## Phase 8: Overview dashboard

Tasks:
- Apply the four-column dashboard layout.
- Apply greeting, summary, profile, chart, timer, preparation, task stack, accordion, and agenda styles.

Likely files:
- `src/pages/SuperAdminPage.tsx`
- Dashboard widget components

Checks:
- Content remains readable.
- No tab switch performance regression.

## Phase 9: Navigation, directory, schedule, and insights

Tasks:
- Migrate navigation overflow, page finder, groups, tablet navigation, support shortcut, bell, inbox, profile menu, and role switcher.
- Migrate directory filters, table, selected row, and status badges.
- Migrate schedule team selector, document chips, month view, and profile details.
- Migrate location map, trend comparison, allocation gauge, and activity list.

Likely files:
- `src/App.tsx`
- `src/components/WorkspaceSearch.tsx`
- `src/components/NotificationCenter.tsx`
- Role and dashboard components

Checks:
- All destinations remain reachable.
- Keyboard navigation works.

## Verification after each phase

Run:
- `npm.cmd run lint`
- `node tests/ui-standards.mjs`
- `npm.cmd run build`

Then check in the browser:
- Main interactions feel fast.
- Sidebar destinations are directly accessible.
- Reduced motion works.
- Forms, tables, feedback, and dialogs work.

## Not done yet

This plan does not change app code. Implementation starts only after a phase is approved.