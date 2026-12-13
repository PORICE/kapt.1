# KAPT UI/UX implementation tracker

Approved on 13 December 2026 · Baseline `1506d46` · 20 improvements

This document tracks presentation changes only. Preserve existing data, roles, permissions, workflows and financial rules. Service requests end at quotation. Booking and payments are outside the marketplace scope.

**Progress** — 20 of 20 implemented.

Keep each audit ID stable. After each change, update its row and append a dated entry below. Implemented means the source changed. Record checks separately and keep any untested states visible. Reopen an item if a check fails.

## Work plan

| ID | Improvement | Phase | Impact | Effort | Status |
|---|---|---|---|---|---|
| 1 | Unified page headers | A | High | Low | Implemented |
| 2 | Service quote experience | B | High | Medium | Implemented |
| 3 | Accessible colours | A | High | Low | Implemented |
| 4 | Standardised forms | B | High | Medium | Implemented |
| 5 | Sidebar and navigation | A | High | Medium | Implemented |
| 6 | Responsive dashboard layouts | C | High | High | Implemented |
| 7 | Dashboard hierarchy | C | High | Medium | Implemented |
| 8 | Data tables | B | High | Medium | Implemented |
| 9 | Button hierarchy | A | High | Low | Implemented |
| 10 | Status system | A | High | Low | Implemented |
| 11 | Typography | A | High | Low | Implemented |
| 12 | Loading, empty and error states | B | High | Medium | Implemented |
| 13 | Charts and KPIs | C | Medium | Medium | Implemented |
| 14 | Card geometry and elevation | A | Medium | Low | Implemented |
| 15 | Mobile calendar | C | High | High | Implemented |
| 16 | Drawers and dialogs | B | Medium | Medium | Implemented |
| 17 | Public brand and onboarding | D | Medium | Medium | Implemented |
| 18 | Motion and micro-interactions | D | Medium | Medium | Implemented |
| 19 | Copy and formatting | A | Medium | Low | Implemented |
| 20 | Design Reference and visual QA | D | High | Medium | Implemented |

A covers shared foundations, B covers quotes and workflows, C covers layouts, D covers public pages and quality checks.

## Acceptance checks

1. Dashboard pages share a 28px title, 24px on phones, with context and wrapping actions. Provider requests retain a heading in restricted states.
2. Compare service, provider, request status, quoted amount and terms across exhibitor, partner and admin views. Check request and response editors.
3. Check white text on amber at 4.5:1 or higher, readable status colours, visible input boundaries and report footers.
4. Check 44px fields, 16px mobile text, visible labels, required markers, hints and inline error states.
5. Check grouped destinations, 232px expanded and 72px compact navigation, labels, active state and mobile access.
6. Verify sidebar-aware grids, wrapping actions and readable content from 320px to 1920px.
7. Prioritise operational attention, exhibitor activation, preparation progress and incoming requests on their respective overview pages.
8. Check consistent headers, aligned numbers, hover, constrained horizontal scrolling and readable actions.
9. Verify primary, secondary, quiet, accent, destructive and disabled treatments and 44px targets.
10. Check text and icons alongside semantic colours for operational states and service quotes.
11. Verify heading, body, numeric, legal reading and interface weights and sizes.
12. Check consistent feedback, retry actions, success confirmation and restricted views without exposing data.
13. Verify readable axes, tabular values, labels, patterns and existing chart alternatives.
14. Check 20px main cards, 16px mobile cards, quieter nested sections and elevated menus.
15. Check grouped event dates on phones, month navigation, event selection and the desktop grid.
16. Check responsive widths, spacing, accessible close controls, scrolling, Escape and focus return.
17. Check discovery hero, exhibition information, sign-in, selected roles, review and booking confirmation.
18. Check short transitions and entrance feedback with reduced motion enabled and disabled.
19. Compare navigation and headings, British English, dates, financial labels and identifiers. Preserve currency values.
20. Reconcile live components with the reference and record reproducible responsive, keyboard and state checks.

## Implementation log

| Date | ID | Changes and evidence |
|---|---|---|
| 13 Dec 2026 | 3 | Updated amber button contrast to 5.02:1, input outlines, muted report ink and reference guidance. |
| 13 Dec 2026 | 1 | Standardised dashboard H1 sizing and restored a page title above both partner request states. |
| 13 Dec 2026 | 11 | Loaded DM Sans medium and semibold, set a readable legal measure and updated the font request. |
| 13 Dec 2026 | 9 | Shared buttons now use 14px text, 44px minimum targets, wrapping labels, legible disabled colours and a danger variant. |
| 13 Dec 2026 | 10 | SemanticStatus pairs labelled icons with five tinted, wrapping status treatments. |
| 13 Dec 2026 | 14 | SurfaceCard now has responsive padding and radius, with a shared restrained shadow and nested card treatment. |
| 13 Dec 2026 | 2 | Shared request list, quote amount and terms hierarchy, inset request and response editors. Provider access checks retained. |
| 13 Dec 2026 | 4 | Standardised editable control sizes, required labels, mobile text, invalid styling and quote metadata. Native constraints remain unchanged. |
| 13 Dec 2026 | 12 | Marketplace feeds use shared empty, error and skeleton states. Restricted requests and saved feedback have labelled icons. |
| 13 Dec 2026 | 8 | Admin tables have bounded scrolling, sticky headings, numeric alignment and 56px rows. Reject account uses the danger variant. |
| 13 Dec 2026 | 5 | Sidebar groups follow existing role destinations. Compact mode uses 72px, full navigation 232px, plus mobile page context. |
| 13 Dec 2026 | 6 | Tablet navigation defaults to compact with a manual override. Dashboard grids respond to usable width and cards wrap actions. |
| 13 Dec 2026 | 7 | Highlighted admin tasks, activation funnel, readiness and new partner briefs with restrained visual emphasis. |
| 13 Dec 2026 | 13 | Chart captions and axes use 13px, funnel has more plotting room and financial figures scale down on small screens. |
| 13 Dec 2026 | 15 | Phones show existing events grouped by day with weekday, today and location. Larger screens retain the month grid. |
| 13 Dec 2026 | 16 | Responsive drawer sizing, safe-area notifications and confirmation action dividers preserve native dialog behaviour. |
| 13 Dec 2026 | 17 | Added warm discovery header, selected role indicator, explicit Google sign-in label and wrapping booking confirmation. |
| 13 Dec 2026 | 18 | Added motion-safe button, sidebar, input, card, panel and notification transitions. Reduced motion bypasses entrance animations. |
| 13 Dec 2026 | 19 | Aligned partner titles, documents, budgeting, admin headings and report labels. Existing date and currency formatters retained. |
| 13 Dec 2026 | 20 | Updated role blueprints, surface rules and examples. Added tests/ui-smoke.mjs for public and isolated quote, calendar and dialog checks. |

## Follow-up on 13 December 2026 — Sidebar support and Overview spacing

**Before** — Help & Support occupied a separate 44px row above workspace content, followed by a 24px gap.

**After** — Organiser, Exhibitor and Partner now have Help & Support at the bottom of navigation. The compact rail shows a question mark. Removing the row frees 68 CSS pixels above Overview. Existing notices and the Super Admin Support queue remain in place.

**Check on [localhost](http://localhost:3000/)** — Open Organiser demo → Overview. Find Help & Support above Collapse sidebar, open it and press Escape. Collapse the sidebar and try the question mark. On a phone, open the navigation menu and select Help & Support.

**Verification** — TypeScript and production build passed. An isolated Chrome check with sample workspace content exercised the actual shell and drawer at 1422px expanded and collapsed, 820px and 390px. Only one dialog stayed open. Closing returned focus to Help & Support on desktop and tablet, or Open navigation on mobile. Live support records were not tested.

## Verification on 13 December 2026

| Check | Result | Coverage |
|---|---|---|
| TypeScript and production build | Passed | Application type check and Vite build. Main JavaScript bundle still triggers a size warning at 1,425 kB before compression. |
| Formatting | 8 of 8 passed | Date, currency and number utilities. |
| Chrome layout checks | Passed | No document-level horizontal overflow at 1920, 1440, 1280, 1024, 768, 430, 390 and 320 CSS pixels on the localhost public page and isolated calendar, quote editors and submitted quote. |
| Service request and reply | Passed with local fixtures | Tested no search results, empty required request, long text, submission, provider response and both displays of KES 45,000 and terms. No real accounts, emails or Firestore writes. |
| Keyboard and mobile interaction | Passed for sampled controls | Escape dismissed a native drawer and focus returned. The mobile date entry opened the sample event. The mobile request textarea computed to 16px. |

Run the production build, start the development server at http://localhost:3000 and run `npm run test:ui` with Chrome installed. The test loads the public page and then mounts isolated React components with the built CSS and in-memory sample records. Run `node --import tsx --test tests/format.test.ts` for formatting checks.

### Remaining manual verification

- [ ] Walk all 36 signed-in modules, including the real verified provider and exhibitor account handoff. Check admin, organiser and partner permissions visually without changing records.
- [ ] Inspect full and compact navigation, sticky tables, all onboarding steps, account menus, chart interactions, long legal content and export previews with live data.
- [ ] Check keyboard order, screen reader announcements, motion preferences, 200% zoom and long translations. The smoke tests do not establish WCAG conformance.
- [ ] Review the production bundle warning and the Vite configuration compatibility warning separately. Node 22 also produced engine warnings for Firebase packages during installation.
